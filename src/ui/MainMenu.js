function wireButtonNav(container, audio) {
  container.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('mouseenter', () => audio.sfx('menu'));
    btn.addEventListener('focus', () => audio.sfx('menu'));
  });
  // re-queried on every key press: the install button can appear later
  const enabled = () => [...container.querySelectorAll('button:not([disabled]):not(.hidden)')];
  container.addEventListener('keydown', (e) => {
    const buttons = enabled();
    const idx = buttons.indexOf(document.activeElement);
    if (e.code === 'ArrowDown') {
      e.preventDefault();
      buttons[(idx + 1 + buttons.length) % buttons.length]?.focus();
    } else if (e.code === 'ArrowUp') {
      e.preventDefault();
      buttons[(idx - 1 + buttons.length) % buttons.length]?.focus();
    }
  });
  const first = enabled()[0];
  if (first) first.focus();
}

export class MainMenu {
  constructor(root, audio, callbacks) {
    this.el = document.createElement('div');
    this.el.className = 'screen main-menu';
    this.el.innerHTML = `
      <div class="screen-shade"></div>
      <div class="menu-content">
        <h1 class="logo">VALE<br /><span>TUDO</span><small>LUTA DE RUA</small></h1>
        <nav class="menu-buttons">
          <button data-action="play">LUTAR CONTRA A CPU</button>
          <button data-action="training">TREINAMENTO</button>
          <button data-action="pvp">PVP LOCAL <em>MESMO TECLADO</em></button>
          <button data-action="online">PVP ONLINE <em>OUTRO DISPOSITIVO</em></button>
          <button data-action="moves">GOLPES</button>
          <button data-action="settings">CONFIGURACOES</button>
          <button data-action="credits">CREDITOS</button>
          <button data-action="install" class="hidden">INSTALAR JOGO</button>
        </nav>
        <p class="install-hint hidden">Para instalar no iPhone/iPad: toque em Compartilhar e depois em "Adicionar a Tela de Inicio".</p>
      </div>
    `;
    root.appendChild(this.el);

    const wire = (action, handler) => {
      this.el.querySelector(`[data-action="${action}"]`).addEventListener('click', () => {
        audio.sfx('confirm');
        handler();
      });
    };
    wire('play', callbacks.onPlay);
    wire('training', callbacks.onTraining);
    wire('pvp', callbacks.onPvp);
    wire('online', callbacks.onOnline);
    wire('moves', callbacks.onMoves);
    wire('settings', callbacks.onSettings);
    wire('credits', callbacks.onCredits);
    wire('install', callbacks.onInstall);
    this.el.querySelector('.install-hint').classList.toggle('hidden', !callbacks.showIosHint);
    this.setInstallAvailable(Boolean(callbacks.canInstall));

    wireButtonNav(this.el.querySelector('.menu-buttons'), audio);
  }

  setInstallAvailable(available) {
    this.el.querySelector('[data-action="install"]').classList.toggle('hidden', !available);
  }

  destroy() {
    this.el.remove();
  }
}
