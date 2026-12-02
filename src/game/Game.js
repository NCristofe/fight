import { Storage } from '../utils/Storage.js';
import { GROUND_Y, MAX_METER, FIXED_DT, LOGICAL_WIDTH, HELD_KEYS, PRESS_KEYS, INPUT_KEYS, NO_INPUT } from '../utils/constants.js';
import { Renderer } from './Renderer.js';
import { GameLoop } from './GameLoop.js';
import { CombatSystem } from './CombatSystem.js';
import { TeamSystem } from './TeamSystem.js';
import { IntroSequence } from './IntroSequence.js';
import { RoundManager } from './RoundManager.js';
import { AIController } from './AIController.js';
import { packSnapshot, applySnapshot } from './netSync.js';
import { ARENAS } from './arenas.js';
import { Character } from '../characters/Character.js';
import { sprites } from '../characters/sprites/SpriteLibrary.js';
import { getFighter, ROSTER } from '../characters/roster.js';
import { InputManager } from '../controls/InputManager.js';
import { AudioManager } from '../audio/AudioManager.js';
import { NetClient } from '../net/NetClient.js';
import { MainMenu } from '../ui/MainMenu.js';
import { OnlineLobby } from '../ui/OnlineLobby.js';
import { CharacterSelect } from '../ui/CharacterSelect.js';
import { StageSelect } from '../ui/StageSelect.js';
import { MoveListScreen } from '../ui/MoveListScreen.js';
import { FightHUD } from '../ui/FightHUD.js';
import { SettingsMenu } from '../ui/SettingsMenu.js';
import { CreditsScreen } from '../ui/CreditsScreen.js';

const isTouchDevice = () => 'ontouchstart' in window || navigator.maxTouchPoints > 0;

const SUPER_FREEZE_FRAMES = 36;
const SKIP_PRESSES = ['lpPressed', 'hpPressed', 'lkPressed', 'hkPressed', 'specialPressed'];

/*
 * Online play (2 devices) is host-authoritative:
 *  - The room creator ("host") runs the whole fight (p1 = host, p2 = guest)
 *    and streams a snapshot of the state every step, plus the one-shot
 *    effects (hits, sounds) that happened since the last snapshot.
 *  - The joiner ("guest") runs no simulation: it sends its inputs every step
 *    and just draws the latest snapshot and replays the effects.
 * The guest therefore sees its own actions after one network round trip.
 */
export class Game {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.uiRoot = document.getElementById('ui-root');
    this.settings = Storage.loadSettings();
    this.records = Storage.loadRecords();

    this.renderer = new Renderer(this.canvas);
    this.audio = new AudioManager(this.settings);
    this.input = new InputManager(this.settings);
    this.combat = new CombatSystem();

    this.net = null;
    this.online = null;
    this.installEvent = null;
    this.wireInstall();

    this.sceneName = null;
    this.scene = null;
    this.bgTime = 0;
    this.bgArena = ARENAS[0];
    this.fight = null;

    // fighters with sprite art in public/sprites/<id>/ use it; the rest keep the drawn body
    sprites.load(ROSTER.map((f) => f.id)).then(() => {
      if (this.sceneName === 'select') this.scene.refresh?.();
    });

    this.loop = new GameLoop(this.update.bind(this), this.render.bind(this));
    this.wireVisibility();
    this.wireFirstGesture();
    this.loop.start();
    this.goToMainMenu();
  }

  wireFirstGesture() {
    const unlock = () => {
      this.audio.ensureContext();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }

  // PWA install: Chrome/Edge/Android fire beforeinstallprompt; iOS Safari never does,
  // so there we only show a hint about "Add to Home Screen".
  wireInstall() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.installEvent = e;
      if (this.sceneName === 'menu') this.scene.setInstallAvailable(true);
    });
    window.addEventListener('appinstalled', () => {
      this.installEvent = null;
      if (this.sceneName === 'menu') this.scene.setInstallAvailable(false);
    });
  }

  isInstalled() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      navigator.standalone === true
    );
  }

  isIos() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  async promptInstall() {
    if (!this.installEvent) return;
    const ev = this.installEvent;
    this.installEvent = null;
    if (this.sceneName === 'menu') this.scene.setInstallAvailable(false);
    ev.prompt();
    await ev.userChoice.catch(() => {});
  }

  wireVisibility() {
    // Offline fights pause when the window loses focus. Online fights can't:
    // pausing the host would freeze the opponent's game too.
    const pauseIfOffline = () => {
      if (this.fight && this.fight.online) return;
      this.loop.setPaused(true);
      if (this.fight && this.hud) this.hud.setPaused(true);
    };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pauseIfOffline();
    });
    window.addEventListener('blur', pauseIfOffline);
  }

  clearScene() {
    if (this.scene && this.scene.destroy) this.scene.destroy();
    this.scene = null;
    if (this.hud) {
      this.hud.destroy();
      this.hud = null;
    }
    this.uiRoot.innerHTML = '';
    this.input.disableTouch();
    this.renderer.particles.clear();
    this.fight = null;
    this.loop.setPaused(false);
  }

  shouldShowTouch() {
    if (this.settings.controlMode === 'touch') return true;
    if (this.settings.controlMode === 'keyboard') return false;
    return isTouchDevice();
  }

  showToast(message) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('is-leaving'), 3200);
    setTimeout(() => el.remove(), 3800);
  }

  // ----- Menu / navigation -----

  setScene(name, create) {
    this.clearScene();
    this.sceneName = name;
    this.scene = create();
    return this.scene;
  }

  goToMainMenu() {
    this.leaveOnline();
    this.audio.startMusic('menu');
    this.setScene('menu', () => new MainMenu(this.uiRoot, this.audio, {
      onPlay: () => this.goToSelect({ isTraining: false, pvp: false }),
      onTraining: () => this.goToSelect({ isTraining: true, pvp: false }),
      onPvp: () => this.goToSelect({ isTraining: false, pvp: true }),
      onOnline: () => this.goToOnlineLobby(),
      onSettings: () => this.goToSettings(),
      onCredits: () => this.goToCredits(),
      onMoves: () => this.goToMoves(),
      onInstall: () => this.promptInstall(),
      canInstall: Boolean(this.installEvent) && !this.isInstalled(),
      showIosHint: this.isIos() && !this.isInstalled()
    }));
  }

  goToSelect(mode) {
    const { isTraining, pvp } = mode;
    this.setScene('select', () => new CharacterSelect(this.uiRoot, this.audio, this.settings, {
      sides: pvp
        ? [{ label: 'JOGADOR 1', keys: 'p1' }, { label: 'JOGADOR 2', keys: 'p2' }]
        : [{ label: 'SEU LUTADOR', keys: 'p1' }, { label: isTraining ? 'PARCEIRO DE TREINO' : 'ADVERSARIO', keys: 'p1' }],
      team: this.lastTeamChoice,
      allowTeam: true,
      onDone: ({ teams, team }) => {
        this.lastTeamChoice = team;
        this.goToStageSelect({ isTraining, pvp, teams, team });
      },
      onBack: () => this.goToMainMenu()
    }));
  }

  goToStageSelect(config) {
    this.setScene('stage', () => new StageSelect(this.uiRoot, this.audio, {
      onDone: (arenaIndex) => this.startFight({ ...config, arenaIndex }),
      onBack: () => this.goToSelect(config)
    }));
  }

  goToMoves() {
    this.setScene('moves', () => new MoveListScreen(this.uiRoot, this.audio, this.settings, {
      onBack: () => this.goToMainMenu()
    }));
  }

  goToSettings() {
    this.setScene('settings', () => new SettingsMenu(this.uiRoot, this.audio, this.settings, {
      onBack: () => this.goToMainMenu(),
      onKeymapChange: () => this.input.refreshGameCodes(),
      onControlModeChange: () => {}
    }));
  }

  goToCredits() {
    this.setScene('credits', () => new CreditsScreen(this.uiRoot, this.audio, { onBack: () => this.goToMainMenu() }));
  }

  // ----- Online lobby / connection -----

  goToOnlineLobby() {
    this.leaveOnline();
    this.setScene('lobby', () => new OnlineLobby(this.uiRoot, this.audio, {
      onCreate: (team) => this.openRoom({ t: 'create' }, team),
      onJoin: (code) => this.openRoom({ t: 'join', code }),
      onBack: () => this.goToMainMenu()
    }));
  }

  async openRoom(firstMessage, team = false) {
    const lobby = this.scene;
    this.roomTeam = team;
    try {
      const net = new NetClient();
      net.onmessage = (m) => this.handleNetMessage(m);
      net.onclose = () => this.handlePeerGone('A conexao com o servidor foi perdida.');
      await net.connect();
      this.net = net;
      net.send(firstMessage);
    } catch (err) {
      if (lobby && lobby === this.scene) lobby.showError(err.message);
    }
  }

  leaveOnline() {
    if (this.net) {
      this.net.close();
      this.net = null;
    }
    this.online = null;
  }

  handlePeerGone(message) {
    if (!this.net) return;
    this.showToast(message);
    this.goToMainMenu();
  }

  handleNetMessage(m) {
    const role = this.online?.role;
    switch (m.t) {
      case 'created':
        this.online = { role: 'host', team: this.roomTeam };
        if (this.sceneName === 'lobby') this.scene.showCode(m.code);
        break;
      case 'error':
        if (this.sceneName === 'lobby') this.scene.showError(m.message);
        break;
      case 'joined':
        this.online = { role: 'guest' };
        if (this.sceneName === 'lobby') this.scene.setStatus('Conectado! Aguardando o anfitriao...');
        break;
      case 'peer-joined':
        if (role === 'host') {
          this.net.send({ t: 'setup', team: this.online.team });
          this.goToOnlineSelect();
        }
        break;
      case 'setup':
        if (role === 'guest') {
          this.online.team = Boolean(m.team);
          this.goToOnlineSelect();
        }
        break;
      case 'peer-left':
        this.handlePeerGone('O oponente saiu da partida.');
        break;
      case 'ready':
        if (role === 'host') {
          this.online.guestTeam = this.cleanTeam(m.c);
          this.maybeStartOnline();
        }
        break;
      case 'go':
      case 'rematch':
        if (role === 'guest') this.startFight({ online: 'guest', teams: m.teams, team: m.team, arenaIndex: m.arena });
        break;
      case 'rematch-req':
        if (role === 'host') this.startOnlineAsHost('rematch');
        break;
      case 'in':
        this.onRemoteInput(m.i);
        break;
      case 'snap':
        this.onSnapshot(m);
        break;
      default:
        break;
    }
  }

  // never trust ids coming over the network
  cleanTeam(ids) {
    const list = Array.isArray(ids) ? ids : [];
    return (this.online.team ? [0, 1] : [0]).map((i) => getFighter(list[i]).id);
  }

  goToOnlineSelect() {
    const { role, team } = this.online;
    const select = this.setScene('select', () => new CharacterSelect(this.uiRoot, this.audio, this.settings, {
      sides: [{ label: 'SEU LUTADOR', keys: 'p1' }],
      team,
      allowTeam: false,
      onDone: ({ teams }) => {
        if (role === 'guest') {
          select.setWaiting();
          this.net.send({ t: 'ready', c: teams[0] });
        } else {
          this.online.hostTeam = teams[0];
          this.goToOnlineStageSelect();
        }
      },
      onBack: () => this.goToMainMenu()
    }));
  }

  goToOnlineStageSelect() {
    const stage = this.setScene('stage', () => new StageSelect(this.uiRoot, this.audio, {
      onDone: (arenaIndex) => {
        stage.setWaiting();
        this.online.arenaChoice = arenaIndex;
        this.maybeStartOnline();
      },
      onBack: () => this.goToMainMenu()
    }));
  }

  maybeStartOnline() {
    const o = this.online;
    if (o.hostTeam && o.guestTeam && o.arenaChoice !== undefined) this.startOnlineAsHost('go');
  }

  startOnlineAsHost(type) {
    const { hostTeam, guestTeam, team, arenaChoice } = this.online;
    const teams = [hostTeam, guestTeam];
    const arena = this.pickArena(arenaChoice);
    this.net.send({ t: type, teams, team, arena });
    this.startFight({ online: 'host', teams, team, arenaIndex: arena });
  }

  // ----- Fight -----

  /** -1 (or nothing) means a random stage. */
  pickArena(index) {
    return ARENAS[index] ? index : Math.floor(Math.random() * ARENAS.length);
  }

  startFight(config) {
    const { isTraining = false, pvp = false, online = null, team = false, arenaIndex = -1 } = config;
    const teams = config.teams || [[ROSTER[0].id], [ROSTER[1].id]];
    this.clearScene();
    this.sceneName = 'fight';
    const arena = ARENAS[this.pickArena(arenaIndex)];

    let tags = pvp ? ['J1', 'J2'] : ['VOCE', 'CPU'];
    if (online === 'host') tags = ['VOCE', 'OPONENTE'];
    if (online === 'guest') tags = ['OPONENTE', 'VOCE'];

    const [p1, p2] = [0, 1].map((i) => {
      const data = getFighter(teams[i][0]);
      return new Character(data, {
        playerIndex: i,
        x: i === 0 ? 310 : 650,
        facing: i === 0 ? 1 : -1,
        tag: tags[i],
        label: `${data.name} · ${tags[i]}`,
        // mirror matches use the alternate colors so both can be told apart
        palette: i === 1 && teams[0][0] === teams[1][0] ? 1 : 0
      });
    });

    this.combat.reset();
    this.renderer.trails.clear();
    const teamSystem = team ? new TeamSystem(teams.map((t) => [t[0], t[1] || t[0]]), this.combat) : null;
    teamSystem?.attach([p1, p2]);
    const round = new RoundManager(p1, p2, { infiniteTime: isTraining, trainingMode: isTraining });
    round.startRound();

    this.fight = {
      p1,
      p2,
      round,
      arena,
      isTraining,
      pvp,
      online,
      team: teamSystem,
      intro: new IntroSequence([p1, p2]),
      introStep: -1,
      skipRequested: false,
      ai: !pvp && !online ? new AIController(this.settings.difficulty) : null,
      matchEndHandled: false,
      freeze: 0,
      superFreeze: 0,
      netEvents: [],
      remote: { held: {}, pressed: {} },
      latest: null
    };

    if (this.shouldShowTouch()) {
      this.input.enableTouch(pvp ? [0, 1] : [0], pvp ? 'dual' : 'single', this.uiRoot, team);
    }

    const again = () => this.startFight(config);
    this.hud = new FightHUD(this.uiRoot, this.fight, {
      audio: this.audio,
      settings: this.settings,
      showHints: this.settings.showHints && !this.shouldShowTouch(),
      onRestart: again,
      onMenu: () => this.goToMainMenu(),
      onRematch: () => {
        if (online === 'host') this.startOnlineAsHost('rematch');
        else if (online === 'guest') this.net.send({ t: 'rematch-req' });
        else again();
      },
      onSkipIntro: () => {
        this.fight.skipRequested = true;
      },
      onPauseToggle: (paused) => {
        if (!online) this.loop.setPaused(paused);
      }
    });

    this.renderer.camera = { x: LOGICAL_WIDTH / 2, zoom: 1 };
    this.audio.startMusic('fight');
  }

  // ----- Loop -----

  update(dt) {
    this.bgTime += dt * 1000;
    if (this.sceneName === 'fight' && this.fight) {
      this.updateFight(dt);
    } else if (this.scene && typeof this.scene.update === 'function') {
      this.scene.update(dt);
    }
  }

  readInputs() {
    const { p1, p2, online, pvp, ai } = this.fight;
    const input1 = online === 'host' ? this.pollLocalOnline() : this.input.pollPlayer(0);
    let input2;
    if (online === 'host') input2 = this.takeRemoteInput();
    else if (pvp) input2 = this.input.pollPlayer(1);
    else input2 = ai.getInput(p2, p1, this.combat.projectiles);
    return [input1, input2];
  }

  updateIntro(dt) {
    const f = this.fight;
    const inputs = [this.pollLocalOnline()];
    if (f.online === 'host') inputs.push(this.takeRemoteInput());
    const kb = this.input.keyboard;
    const skip = f.skipRequested || kb.wasPressed('Enter') || kb.wasPressed('Space') || inputs.some((i) => SKIP_PRESSES.some((k) => i[k]));
    f.skipRequested = false;
    for (const effect of f.intro.update(skip)) this.fx(effect);
    if (f.intro.done) {
      // positions and the round banner start fresh after the cutscene
      f.round.startRound();
    }
    this.showIntroStep(f.intro.done ? -1 : f.intro.step);
    this.renderer.particles.update(dt);
    this.input.endStep();
  }

  showIntroStep(step) {
    const f = this.fight;
    const changed = step !== f.introStep;
    f.introStep = step;
    if (changed) this.hud.showIntro(step);
    if (step === 0 || step === 1) {
      const subject = step === 0 ? f.p1 : f.p2;
      this.renderer.moveCamera({ x: subject.x, zoom: 2 }, changed);
    } else if (step === 2) {
      this.renderer.moveCamera({ x: LOGICAL_WIDTH / 2, zoom: 1 }, changed);
    }
  }

  updateFight(dt) {
    const f = this.fight;
    if (f.online === 'guest') {
      this.updateGuest(dt);
      return;
    }
    const { p1, p2, round, team } = f;
    const isHost = f.online === 'host';
    const finish = () => {
      this.input.endStep();
      this.hud.refresh();
      if (isHost) this.sendSnapshot();
    };

    if (!f.intro.done) {
      this.updateIntro(dt);
      finish();
      return;
    }

    this.renderer.moveCamera(this.renderer.frameFighters(p1, p2));

    if (f.freeze > 0) {
      // hit-stop / super flash: nothing moves, but presses are still buffered
      f.freeze -= 1;
      if (f.superFreeze > 0) f.superFreeze -= 1;
      for (const c of [p1, p2]) {
        c.holdStill();
        if (c.flashTimer > 0) c.flashTimer -= 1;
      }
      if (round.isActive()) {
        const [input1, input2] = f.ai ? [this.input.pollPlayer(0), null] : this.readInputs();
        p1.bufferInput(input1);
        if (input2) p2.bufferInput(input2);
      }
      this.renderer.particles.update(dt * 0.35);
      finish();
      return;
    }

    // fighters keep animating between rounds, they just stop taking commands
    const [input1, input2] = round.isActive() ? this.readInputs() : [NO_INPUT, NO_INPUT];
    p1.update(FIXED_DT, input1, p2);
    p2.update(FIXED_DT, input2, p1);
    this.processEvents(p1);
    this.processEvents(p2);

    this.combat.beginStep();
    if (team) for (const effect of team.update(FIXED_DT)) this.fx(effect);
    // also between rounds, so throws and projectiles in flight finish cleanly
    this.combat.update([p1, p2]);
    for (const ev of this.combat.hitEvents) {
      this.fx({
        k: 'hit',
        x: Math.round(ev.x),
        y: Math.round(ev.y),
        a: ev.attackerIndex,
        blocked: ev.blocked,
        armored: ev.armored,
        counter: Boolean(ev.counter),
        parried: Boolean(ev.parried),
        punish: Boolean(ev.punish),
        heavy: ev.heavy,
        slam: Boolean(ev.slam),
        ko: ev.ko
      });
      f.freeze = Math.max(f.freeze, ev.stop);
    }
    this.processEvents(p1);
    this.processEvents(p2);
    // training: the player's super bar is always full
    if (f.isTraining) p1.meter = MAX_METER;

    this.spawnRunDust(p1);
    this.spawnRunDust(p2);
    this.renderer.particles.update(dt);

    const prevPhase = round.phase;
    round.update(dt);
    if (round.phase !== prevPhase) {
      if (round.phase === 'intro') {
        this.combat.reset();
        team?.resetRound();
      }
      if (round.phase === 'fight') this.fx({ k: 'sfx', s: 'round' });
      if (round.phase === 'roundend') this.onRoundEnd();
    }
    finish();

    if (round.phase === 'matchend' && !f.matchEndHandled) {
      f.matchEndHandled = true;
      this.onMatchEnd(round.matchWinner);
    }
  }

  onRoundEnd() {
    const { p1, p2, round } = this.fight;
    this.fx({ k: 'sfx', s: round.message === 'K.O.' ? 'ko' : 'round' });
    const r1 = p1.health / p1.maxHealth;
    const r2 = p2.health / p2.maxHealth;
    if (r1 > r2) p1.celebrate();
    else if (r2 > r1) p2.celebrate();
  }

  // One-shot effects. On the host they are also queued for the guest.
  fx(ev) {
    if (this.fight && this.fight.online === 'host') this.fight.netEvents.push(ev);
    this.applyEffect(ev);
  }

  applyEffect(ev) {
    const particles = this.renderer.particles;
    switch (ev.k) {
      case 'sfx':
        this.audio.sfx(ev.s);
        break;
      case 'hit': {
        if (ev.parried) {
          this.audio.sfx('armor');
          particles.spawnBurst(ev.x, ev.y, '#ffffff', 50);
          particles.spawnRing(ev.x, ev.y, '#7dffb0', 70);
          particles.spawnSpark(ev.x, ev.y, '#7dffb0', 12);
          this.hud?.announce('Parry!');
          this.renderer.shake(5, 140);
          break;
        }
        if (ev.counter) {
          this.audio.sfx('armor');
          particles.spawnBurst(ev.x, ev.y, '#5fd4ff', 52);
          this.hud?.announce('Contragolpe!');
          this.renderer.shake(6, 160);
          break;
        }
        if (ev.blocked) {
          this.audio.sfx('block');
          particles.spawnBurst(ev.x, ev.y, '#6fc3ff', 20);
          particles.spawnSpark(ev.x, ev.y, '#cfeaff', 8);
          this.renderer.shake(2, 70);
          break;
        }
        this.audio.sfx(ev.slam ? 'slam' : ev.armored ? 'armor' : 'hit');
        if (ev.punish) this.hud?.announce('Punicao!');
        const color = ev.armored ? '#ffd23f' : ev.heavy ? '#ff7a1a' : '#ffd23f';
        particles.spawnBurst(ev.x, ev.y, color, ev.heavy ? 46 : 28);
        particles.spawnImpact(ev.x, ev.y, color, ev.heavy ? 14 : 6);
        particles.spawnSpark(ev.x, ev.y, '#ffffff', ev.heavy ? 14 : 6);
        if (ev.ko) this.renderer.shake(14, 450);
        else if (ev.slam) this.renderer.shake(12, 300);
        else this.renderer.shake(ev.heavy ? 7 : 3, ev.heavy ? 160 : 80);
        break;
      }
      case 'dust':
        particles.spawnDust(ev.x, ev.y, ev.f);
        break;
      case 'quake':
        this.audio.sfx('slam');
        this.renderer.shake(9, 260);
        particles.spawnDust(ev.x, GROUND_Y, 1);
        particles.spawnDust(ev.x, GROUND_Y, -1);
        break;
      case 'ex':
        this.audio.sfx('special');
        particles.spawnRing(ev.x, ev.y - 70, '#ffb347', 54);
        particles.spawnSpark(ev.x, ev.y - 70, '#ffe08a', 10);
        break;
      case 'power':
        this.audio.sfx('super');
        particles.spawnRing(ev.x, GROUND_Y - 80, '#ff9a2a', 100);
        particles.spawnSpark(ev.x, GROUND_Y - 80, '#ffd23f', 16);
        this.hud?.announce('Modo Furia!');
        this.renderer.shake(5, 160);
        break;
      case 'swap':
        particles.spawnRing(ev.x, GROUND_Y - 80, ev.a === 0 ? '#ffd23f' : '#ff5b6b', 60);
        particles.spawnSpark(ev.x, GROUND_Y - 80, '#ffffff', 14);
        break;
      case 'sparks':
        particles.spawnSpark(ev.x, GROUND_Y - 100, ev.c, 10);
        break;
      case 'roar':
        particles.spawnRing(ev.x, GROUND_Y - 130, '#ffe9a8', 90);
        this.renderer.shake(4, 120);
        break;
      case 'super':
        this.audio.sfx('super');
        this.fight.superFreeze = SUPER_FREEZE_FRAMES;
        this.hud?.announce(ev.name);
        break;
      default:
        break;
    }
  }

  processEvents(character) {
    const f = this.fight;
    const x = Math.round(character.x);
    const y = Math.round(character.y);
    // a partner command can add events while being handled
    for (const ev of character.events.splice(0)) {
      if (ev.type === 'sfx') {
        // the super sound is played by its own effect below
        if (ev.sound !== 'super') this.fx({ k: 'sfx', s: ev.sound });
      } else if (ev.type === 'projectile') {
        this.combat.spawnProjectile(character, ev.key);
      } else if (ev.type === 'dust') {
        this.fx({ k: 'dust', x, y, f: character.facing });
      } else if (ev.type === 'quake') {
        this.fx({ k: 'quake', x });
      } else if (ev.type === 'ex') {
        this.fx({ k: 'ex', x, y });
      } else if (ev.type === 'power') {
        this.fx({ k: 'power', x });
        f.freeze = Math.max(f.freeze, 20);
      } else if (ev.type === 'super') {
        this.fx({ k: 'super', name: ev.name });
        f.freeze = Math.max(f.freeze, SUPER_FREEZE_FRAMES);
      } else if (f.team && (ev.type === 'assist' || ev.type === 'duo' || ev.type === 'swap')) {
        for (const effect of f.team.handle(ev.type, character)) {
          this.fx(effect);
          if (effect.k === 'super') f.freeze = Math.max(f.freeze, SUPER_FREEZE_FRAMES);
        }
      }
    }
  }

  spawnRunDust(character) {
    const running = character.state === 'dash' || character.state === 'run' || (character.isAttacking() && character.activeMove.lunge && !character.moveConnected);
    if (!running || !character.grounded || character.frame % 4 !== 0) return;
    this.renderer.particles.spawnDust(character.x, character.y, character.facing);
  }

  // ----- Online: host side -----

  // The local player on an online match may use either keyboard layout.
  pollLocalOnline() {
    const a = this.input.pollPlayer(0);
    const b = this.input.pollPlayer(1);
    const out = {};
    for (const key of Object.keys(a)) out[key] = Boolean(a[key] || b[key]);
    return out;
  }

  onRemoteInput(i) {
    if (!this.fight || this.fight.online !== 'host' || !i) return;
    const r = this.fight.remote;
    // keep every direction the guest passed through, for motion inputs
    if (this.fight.intro.done && this.fight.round.isActive()) this.fight.p2.recordDirection(i);
    for (const key of HELD_KEYS) r.held[key] = Boolean(i[key]);
    // press edges are latched until the host simulation consumes them, so a tap is never lost
    for (const key of PRESS_KEYS) r.pressed[key] = r.pressed[key] || Boolean(i[key]);
  }

  takeRemoteInput() {
    const r = this.fight.remote;
    const out = { ...NO_INPUT, ...r.held, ...r.pressed };
    r.pressed = {};
    return out;
  }

  sendSnapshot() {
    if (!this.net) return;
    const { netEvents } = this.fight;
    const snap = packSnapshot(this.fight, this.combat);
    if (netEvents.length) {
      snap.ev = netEvents.slice();
      netEvents.length = 0;
    }
    this.net.send(snap);
  }

  // ----- Online: guest side -----

  updateGuest(dt) {
    const f = this.fight;
    const { p1, p2 } = f;

    const input = this.pollLocalOnline();
    const msg = { t: 'in', i: {} };
    for (const key of INPUT_KEYS) msg.i[key] = input[key] ? 1 : 0;
    if (this.net) this.net.send(msg);
    this.input.endStep();

    p1.holdStill();
    p2.holdStill();
    if (f.latest) {
      const step = f.latest.in;
      applySnapshot(f, this.combat, f.latest);
      f.latest = null;
      f.intro.done = step < 0;
      f.intro.step = step;
      this.showIntroStep(step);
    }
    if (f.introStep < 0) this.renderer.moveCamera(this.renderer.frameFighters(p1, p2));
    this.spawnRunDust(p1);
    this.spawnRunDust(p2);
    this.renderer.particles.update(dt);
    this.hud.refresh();
  }

  onSnapshot(m) {
    if (!this.fight || this.fight.online !== 'guest') return;
    if (m.ev) for (const ev of m.ev) this.applyEffect(ev);
    this.fight.latest = m;
  }

  onMatchEnd(winner) {
    this.records.matches += 1;
    this.records.wins[winner.data.id] = (this.records.wins[winner.data.id] || 0) + 1;
    Storage.saveRecords(this.records);
  }

  render(now = performance.now(), alpha = 1) {
    const r = this.renderer;
    r.beginFrame(now);
    if (this.sceneName !== 'fight' || !this.fight) {
      r.drawArena(this.bgArena, this.bgTime);
      return;
    }
    const { p1, p2, superFreeze, round, team, arena, introStep } = this.fight;
    r.applyCamera();
    r.drawArena(arena, this.bgTime);
    if (superFreeze > 0) r.dim(0.6);
    const allies = team ? team.allies() : [];
    for (const fighter of [...allies, p1, p2]) r.drawShadow(fighter, alpha);
    // animation holds still during hit-stop, positions keep interpolating
    const animAlpha = this.fight.freeze > 0 ? 0 : alpha;
    for (const ally of allies) r.drawFighter(ally, alpha, now, 0.9, animAlpha);
    // whoever is attacking is drawn on top
    const order = p1.isAttacking() || p1.state === 'throwing' ? [p2, p1] : [p1, p2];
    for (const fighter of order) r.drawFighter(fighter, alpha, now, 1, animAlpha);
    if (introStep < 0 && round.phase !== 'intro') for (const proj of this.combat.projectiles) r.drawProjectile(proj, now);
    r.particles.draw(r.ctx);
  }
}
