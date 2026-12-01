export const ACTION_LABELS = {
  left: 'Esquerda',
  right: 'Direita',
  up: 'Pular',
  down: 'Agachar',
  lp: 'Soco fraco',
  hp: 'Soco forte',
  lk: 'Chute fraco',
  hk: 'Chute forte',
  special: 'Especial',
  assist: 'Parceiro',
  tag: 'Trocar'
};

const KEY_LABELS = {
  ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Espaco',
  NumpadAdd: 'Num+', NumpadSubtract: 'Num-', NumpadEnter: 'NumEnter', Semicolon: 'Ç'
};

export function keyLabel(code) {
  if (!code) return '-';
  if (KEY_LABELS[code]) return KEY_LABELS[code];
  return code.replace('Numpad', 'Num').replace('Key', '').replace('Digit', '');
}
