// Two-fighter teams: one fights, the partner waits off stage.
//  - assist: the partner jumps in, does its move and leaves
//  - duo: both attack together, spending part of the super bar
//  - swap: they trade places; health % and super bar are shared, so swapping
//    changes the moveset without changing who is winning
import { Character } from '../characters/Character.js';
import { getFighter } from '../characters/roster.js';
import { DUO_COST, NO_INPUT, STAGE_LEFT, STAGE_RIGHT } from '../utils/constants.js';

export const ASSIST_COOLDOWN = 60 * 6;
export const SWAP_COOLDOWN = 60 * 3;

export class TeamSystem {
  /** members: [[leadId, partnerId], [leadId, partnerId]] */
  constructor(members, combat) {
    this.combat = combat;
    this.sides = members.map(([lead, partner]) => ({
      lead,
      initialPartner: partner,
      partner,
      assist: null,
      assistCooldown: 0,
      swapCooldown: 0
    }));
    this.fighters = null;
  }

  attach(fighters) {
    this.fighters = fighters;
    // the same character twice on screen always gets different colors
    this.palettes = new Map();
    const seen = {};
    this.sides.forEach((side, i) => {
      for (const id of [side.lead, side.initialPartner]) {
        this.palettes.set(`${i}:${id}`, seen[id] && seen[id] !== i + 1 ? 1 : 0);
        seen[id] = seen[id] || i + 1;
      }
    });
    fighters.forEach((f, i) => {
      f.team = true;
      f.palette = this.paletteOf(i, f.data.id);
    });
  }

  paletteOf(index, id) {
    return this.palettes.get(`${index}:${id}`) || 0;
  }

  /** Back to the starting pair, before a new round resets the fighters. */
  resetRound() {
    this.sides.forEach((side, i) => {
      const f = this.fighters[i];
      if (f.data.id !== side.lead) f.swapTo(getFighter(side.lead), this.paletteOf(i, side.lead));
      side.partner = side.initialPartner;
      side.assist = null;
      side.assistCooldown = 0;
      side.swapCooldown = 0;
    });
  }

  /** Handles a fighter's partner event; returns the effects to show. */
  handle(type, fighter) {
    const side = this.sides[fighter.playerIndex];
    const index = fighter.playerIndex;

    if (type === 'swap') {
      if (side.swapCooldown > 0) return [];
      const incoming = getFighter(side.partner);
      side.partner = fighter.data.id;
      side.swapCooldown = SWAP_COOLDOWN;
      fighter.swapTo(incoming, this.paletteOf(index, incoming.id));
      return [{ k: 'swap', x: Math.round(fighter.x), a: index }, { k: 'sfx', s: 'tag' }];
    }

    if (type === 'assist') {
      if (side.assist || side.assistCooldown > 0) return [];
      const data = getFighter(side.partner);
      this.spawn(side, fighter, data, data.assist);
      side.assistCooldown = ASSIST_COOLDOWN;
      return [{ k: 'sfx', s: 'tag' }];
    }

    if (type === 'duo') {
      if (side.assist || fighter.meter < DUO_COST) return [];
      fighter.meter -= DUO_COST;
      fighter.startAttack('duo');
      this.spawn(side, fighter, getFighter(side.partner), 'duo');
      side.assistCooldown = ASSIST_COOLDOWN;
      return [{ k: 'super', name: `Dupla: ${fighter.data.name} + ${getFighter(side.partner).name}` }];
    }
    return [];
  }

  spawn(side, owner, data, moveKey) {
    const x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, owner.x - owner.facing * 62));
    const ally = new Character(data, {
      playerIndex: owner.playerIndex,
      x,
      facing: owner.facing,
      palette: this.paletteOf(owner.playerIndex, data.id)
    });
    ally.owner = owner;
    ally.opponent = this.fighters[1 - owner.playerIndex];
    ally.startAttack(moveKey);
    ally.facing = owner.facing;
    side.assist = ally;
  }

  /** Advances partners on stage. Returns effects to show. */
  update(dt) {
    const effects = [];
    this.sides.forEach((side, i) => {
      if (side.assistCooldown > 0) side.assistCooldown -= 1;
      if (side.swapCooldown > 0) side.swapCooldown -= 1;
      const ally = side.assist;
      if (!ally) return;
      const opponent = this.fighters[1 - i];
      ally.update(dt, NO_INPUT, opponent);
      for (const ev of ally.events) {
        if (ev.type === 'projectile') this.combat.spawnProjectile(ally, ev.key);
        else if (ev.type === 'sfx') effects.push({ k: 'sfx', s: ev.sound });
        else if (ev.type === 'quake') effects.push({ k: 'quake', x: Math.round(ally.x) });
      }
      ally.events.length = 0;
      this.combat.resolveAssist(ally, opponent);
      if (!['attack', 'jump', 'land'].includes(ally.state)) {
        effects.push({ k: 'swap', x: Math.round(ally.x), a: i });
        side.assist = null;
      }
    });
    return effects;
  }

  allies() {
    return this.sides.map((s) => s.assist).filter(Boolean);
  }
}
