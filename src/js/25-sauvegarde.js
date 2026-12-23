/* =====================================================================
   16 bis. EXPORT / IMPORT — une partie dans un fichier .json, pour la
           garder à l'abri ou la reprendre sur un autre appareil.
           Un fichier importé vient de l'extérieur : seuls les champs et
           identifiants connus sont repris, avec le bon type.
   ===================================================================== */
import { GRIOTS, OBJECTS, WORLDS } from './10-config-data.js';
import { ACHIEVEMENTS, LEVELS, QUESTS } from '../data/b-quests.js';
import { MG_INFO } from '../data/d-minigames.js';
import { GameState } from './20-core.js';

const APP = 'voyage-des-griots-3d', FORMAT = 1, MAX_SIZE = 1024 * 1024;
const MAX_XP = 1e6, MAX_TIME = 1e9, ID = /^[\w:-]{1,60}$/;

const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v, min, max, def = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def);
const date = v => num(v, 0, 8.6e15, Date.now());
const ids = (v, ok = () => true) => (Array.isArray(v) ? [...new Set(v.filter(x => typeof x === 'string' && ID.test(x) && ok(x)))].slice(0, 500) : []);
/** Garde les entrées dont la clé est un identifiant accepté ; `fn` nettoie la valeur (undefined = entrée ignorée) */
const entries = (v, ok, fn) => Object.fromEntries(Object.entries(isObj(v) ? v : {}).filter(([k]) => ID.test(k) && k !== '__proto__' && ok(k)).slice(0, 500)
  .map(([k, x]) => [k, fn(x)]).filter(([, x]) => x !== undefined));
const flag = x => (typeof x === 'boolean' ? x : typeof x === 'number' && Number.isFinite(x) ? x : undefined);
const known = (table, k) => Object.prototype.hasOwnProperty.call(table, k);

function clean(d) {
  const questIds = new Set(QUESTS.map(q => q.id)), achIds = new Set(ACHIEVEMENTS.map(a => a.id)), any = () => true;
  const three = (v, fn) => [0, 1, 2].map(i => fn(Array.isArray(v) ? v[i] : undefined));
  const xp = Math.round(num(d.xp, 0, MAX_XP));
  const out = {
    v: 2, world: Math.round(num(d.world, 0, WORLDS.length - 1)), xp, started: d.started === true,
    pos: isObj(d.pos) && [d.pos.world, d.pos.x, d.pos.z, d.pos.f].every(Number.isFinite) ? { world: d.pos.world, x: num(d.pos.x, -500, 500), z: num(d.pos.z, -500, 500), f: d.pos.f } : null,
    seen: entries(d.seen, k => known(GRIOTS, k), x => Math.round(num(x, 0, 1e6))),
    quests: entries(d.quests, k => questIds.has(k), q => (isObj(q) && ['active', 'done'].includes(q.s)
      ? { s: q.s, t0: date(q.t0), ...(q.s === 'done' ? { t1: date(q.t1) } : {}), flags: entries(q.flags, any, flag) } : undefined)),
    tracked: questIds.has(d.tracked) ? d.tracked : null,
    minigames: entries(d.minigames, k => known(MG_INFO, k), m => (isObj(m) ? { plays: Math.round(num(m.plays, 0, 1e6)), wins: Math.round(num(m.wins, 0, 1e6)),
      best: three(m.best, x => num(x, 0, 1e9)), stars: three(m.stars, x => Math.round(num(x, 0, 3))), won: three(m.won, x => x === true) } : undefined)),
    achievements: entries(d.achievements, k => achIds.has(k), date),
    stories: entries(d.stories, any, s => (isObj(s) ? entries(s, any, flag) : undefined)),
    playTime: Math.round(num(d.playTime, 0, MAX_TIME)), timeOfDay: num(d.timeOfDay, 0, 1, 0.3),
    museumVisited: d.museumVisited === true, sawNight: d.sawNight === true, created: date(d.created), updated: date(d.updated),
    level: LEVELS.filter(L => xp >= L.xp).length,
    collected: ids(d.collected, k => known(OBJECTS, k)), heard: ids(d.heard, k => known(GRIOTS, k)),
    visited: Array.isArray(d.visited) ? [...new Set(d.visited.filter(i => Number.isInteger(i) && WORLDS[i]))] : [],
  };
  for (const k of ['missionNotified', 'zones', 'fiches', 'npcTalked', 'items', 'cines', 'answers']) out[k] = ids(d[k]);
  let done = 0; const got = new Set(out.collected);
  while (done < WORLDS.length && out.quests[WORLDS[done].id + '-m2']?.s === 'done' && WORLDS[done].objects.every(o => got.has(o.id))) done++;
  out.chapter = done + 1;
  return out;
}

/** Contenu du fichier pour un emplacement, ou null s'il est vide */
export function exportSave(n) {
  const save = GameState.readSlot(n); if (!save) return null;
  const now = new Date(), p = x => String(x).padStart(2, '0');
  return { name: `voyage-des-griots-partie${n}-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`,
    text: JSON.stringify({ app: APP, format: FORMAT, exported: now.toISOString(), save }, null, 1) };
}

/** Lit et vérifie un fichier. Renvoie la partie nettoyée, ou lève une erreur dont le message est destiné au joueur. */
export async function readSaveFile(file) {
  if (file.size > MAX_SIZE) throw new Error('Ce fichier est trop gros pour être une sauvegarde du jeu.');
  let j; try { j = JSON.parse(await file.text()); } catch (e) { throw new Error('Ce fichier est illisible ou abîmé.'); }
  if (!isObj(j) || j.app !== APP || !isObj(j.save)) throw new Error("Ce fichier n'est pas une sauvegarde du Voyage des Griots.");
  if (j.format > FORMAT || j.save.v > 2) throw new Error('Cette sauvegarde vient d’une version plus récente du jeu. Recharge la page, puis réessaie.');
  const d = GameState.migrate(j.save); if (!d) throw new Error("Ce fichier n'est pas une sauvegarde du Voyage des Griots.");
  return clean(d);
}
