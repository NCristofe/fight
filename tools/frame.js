// Dev tool: one transparent 300x300 frame of a drawn fighter (used to make test sprite PNGs).
// ?id=raio&pose=guard  or  ?id=raio&pose=lp&phase=windup|strike
import { getFighter } from '../src/characters/roster.js';
import { drawCharacter } from '../src/characters/CharacterSprite.js';
const q = new URLSearchParams(location.search);
const f = getFighter(q.get('id') || 'raio');
const key = q.get('pose') || 'guard';
const pose = f.poses[key] || f.moves[key]?.[q.get('phase') || 'strike'];
drawCharacter(document.getElementById('c').getContext('2d'), 130, 280, 1, pose, f.look, {});
