import * as THREE from 'three';
import { clone as copieSquelette } from 'three/addons/utils/SkeletonUtils.js';
import { modele } from './15-modeles.js';
import { Humanoid, JOINTS, TUNICS } from './20-core.js';

/* Héros modélisé dans Blender. Même interface que Humanoid (root, update, play, setOutfit, one, onStep, dispose).
   Repos, marche, course, parole, salut et balafon : animations du fichier. Saut, demi-tour et gestes de métier :
   calculs d'origine de Humanoid, transposés sur le squelette. */
const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), ECART = THREE.MathUtils.degToRad(38); // bras modélisés à 38° du corps
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _id = new THREE.Quaternion(), _v = new THREE.Vector3();
const rot = (x, y = 0, z = 0) => _q.setFromEuler(_e.set(x, y, z));
const PENTE = { G: new THREE.Quaternion().setFromAxisAngle(Z, -ECART), D: new THREE.Quaternion().setFromAxisAngle(Z, ECART) };
const PENTE_INV = { G: PENTE.G.clone().invert(), D: PENTE.D.clone().invert() };
const CUISSE = 0.41, TIBIA = 0.405; // longueurs du squelette (m)
const FOULEE = 0.35; // cadence ajoutée (rad/m) : la foulée du modèle est plus courte que celle de l'ancien personnage

export class HerosModele {
  constructor(tunic, perso) {
    if (perso) { this.construire(perso); return; }
    this.preparer(copieSquelette(modele('heros').scene));
    this.cadrage = [0.24, 0.0, 1.15]; // avance vers l'objectif du portrait (plus petit que l'ancien personnage)
    this.setOutfit(tunic);
  }
  /** Squelette, animations et état communs au héros, aux griots et aux habitants */
  preparer(corps) {
    this.root = new THREE.Group(); this.root.name = 'humanoid'; this.root.add(corps);
    this.o = { staff: 'none', stoop: 0 }; this.teinte = { value: new THREE.Color() }; this.mats = {};
    corps.traverse(o => {
      if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = true;
      if (o.material.name === 'tissu') o.material = this.mats.cloth = this.tissu(o.material);
      this.squelette = o.skeleton;
    });
    this.os = {};
    corps.updateMatrixWorld(true);
    corps.traverse(o => { if (o.isBone) { const p = o.parent.getWorldQuaternion(new THREE.Quaternion()); this.os[o.name] = { o, L0: o.quaternion.clone(), A: o.quaternion.clone(), P: p, Pi: p.clone().invert() }; } });
    this.hanches0 = this.os.hanches.o.position.clone(); this.hanchesA = this.hanches0.clone();
    this.mixer = new THREE.AnimationMixer(corps); this.clips = {};
    for (const a of modele('heros').animations) { const c = this.clips[a.name] = this.mixer.clipAction(a); c.play(); c.paused = true; }
    // état attendu par Humanoid.update : articulations fictives, angles courants
    this.j = {}; for (const k of ['hips', 'torso', 'head', 'shL', 'shR', 'elL', 'elR', 'hipL', 'hipR', 'knL', 'knR']) this.j[k] = new THREE.Object3D();
    this.cur = {}; this.tgt = {}; JOINTS.forEach(k => { this.cur[k] = this.tgt[k] = 0; }); this.cur.hipsY = 0.95;
    this.phase = 0; this.time = Math.random() * 10; this.one = null; this.lastStepSign = 0; this.onStep = null; this.part = this.marche = this.cours = this.parole = this.salut = this.joue = this.tSalut = 0;
  }
  /** Tissu : le fond (alpha 0,5) prend la couleur de tunique choisie, les fils décoratifs (alpha 1) gardent la leur.
      Vus de loin, fond et fils sont mélangés dans la texture : on sépare les deux parts avant de teindre. */
  tissu(src) {
    const m = src.clone(), teinte = this.teinte; m.userData = {};
    m.onBeforeCompile = sh => {
      sh.uniforms.uTeinte = teinte;
      sh.fragmentShader = 'uniform vec3 uTeinte;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float fils = clamp(sampledDiffuseColor.a * 2.0 - 1.0, 0.0, 1.0); vec3 fond = vec3((1.0 - fils) * 0.83);
      diffuseColor = vec4(diffuse * max(vec3(0.0), uTeinte * fond + mix(uTeinte, vec3(1.0), fils) * (sampledDiffuseColor.rgb - fond)), 1.0);`);
    };
    m.customProgramCacheKey = () => 'tissu-teinte'; return m;
  }
  setOutfit(cle) { this.teinte.value.set(TUNICS[String(cle).split(':').pop()] || TUNICS.orange); }
  play(name, dur) { this.one = { name, t: 0, dur }; }
  update(dt, st = {}) {
    const speed = st.speed || 0, run = st.run && speed > 4.5;
    if (!run) this.phase += dt * speed * FOULEE;
    Humanoid.prototype.update.call(this, dt, st);
    const k = 1 - Math.exp(-dt * 12), arret = speed < 0.08, salut = this.one?.name === 'wave' && arret && !st.air;
    const geste = (this.one && !salut) || st.air || st.turn || (st.act && st.act !== 'balafon' && arret && !st.talk) ? 1 : 0;
    const vers = (n, but) => { this[n] += (but - this[n]) * k; if (this[n] < 0.001) this[n] = 0; };
    vers('part', geste); vers('marche', Math.min(1, speed / 1.6)); vers('cours', run ? 1 : 0); vers('parole', st.talk ? 1 : 0); vers('salut', salut ? 1 : 0); vers('joue', st.act === 'balafon' && !st.talk ? 1 : 0);
    if (salut) this.tSalut = Math.min(0.999, this.one.t / this.one.dur);
    // 1. animations Blender. Le mixeur ne réécrit que les valeurs qui changent : on lui rend d'abord sa propre pose
    const hp = this.os.hanches.o.position; hp.copy(this.hanchesA); for (const n in this.os) this.os[n].o.quaternion.copy(this.os[n].A);
    const pas = (((this.phase / (Math.PI * 2)) % 1) + 1) % 1, fixe = 1 - this.marche;
    this.clip('marche', pas, this.marche * (1 - this.cours)); this.clip('course', pas, this.marche * this.cours);
    this.clip('saluer', this.tSalut, fixe * this.salut); let r = fixe * (1 - this.salut);
    this.clip('parler', null, r * this.parole); r *= 1 - this.parole; this.clip('balafon', null, r * this.joue); this.clip('repos', null, r * (1 - this.joue));
    this.mixer.update(0);
    this.hanchesA.copy(hp); for (const n in this.os) this.os[n].A.copy(this.os[n].o.quaternion);
    // 2. gestes calculés
    if (this.part < 0.004) return;
    const C = this.cur, w = this.part;
    // le bassin ne descend pas plus que ce que la flexion des jambes permet : les pieds restent sur le sol
    const plie = a => CUISSE * (1 - Math.cos(C['hip' + a + 'X'])) + TIBIA * (1 - Math.cos(C['hip' + a + 'X'] + C['kn' + a + 'X']));
    hp.lerp(_v.set(0, Math.max(C.hipsY - 0.95, -Math.min(plie('L'), plie('R'))), 0).applyQuaternion(this.os.hanches.Pi).add(this.hanches0), w);
    this.poser('hanches', _id, w);
    rot(C.torsoX, C.torsoY, C.torsoZ); _r.identity().slerp(_q, 0.5); this.poser('torse', _r, w); this.poser('poitrine', _r, w);
    rot(C.headX - C.torsoX * 0.5, C.headY); _r.identity().slerp(_q, 0.5); this.poser('cou', _r, w); this.poser('tete', _r, w);
    for (const [c, s, a] of [['G', 1, 'L'], ['D', -1, 'R']]) {
      this.poser('bras_' + c, _r.copy(rot(C['sh' + a + 'X'], 0, C['sh' + a + 'Z'] + s * 0.05)).multiply(PENTE[c]), w);
      this.poser('avantbras_' + c, _r.copy(PENTE_INV[c]).multiply(rot(C['el' + a + 'X'])).multiply(PENTE[c]), w);
      this.poser('main_' + c, _id, w);
      const h = C['hip' + a + 'X'], g = C['kn' + a + 'X'];
      this.poser('cuisse_' + c, _r.setFromAxisAngle(X, h), w); this.poser('tibia_' + c, _r.setFromAxisAngle(X, g), w);
      this.poser('pied_' + c, _r.setFromAxisAngle(X, THREE.MathUtils.clamp(-(h + g), -0.35, 0.35)), w);
    }
  }
  /** Avancement (0 à 1, ou null : temps réel) et poids d'une animation */
  clip(nom, avance, poids) { const a = this.clips[nom]; if (!a) return; const d = a.getClip().duration; a.time = avance === null ? this.time % d : avance * d; a.setEffectiveWeight(poids); }
  /** Tourne un os de D, exprimé dans les axes du jeu, en partant de sa position de modélisation */
  poser(nom, D, w) { const b = this.os[nom]; b.o.quaternion.slerp(_q.copy(b.Pi).multiply(D).multiply(b.P).multiply(b.L0), w); }
  dispose() { this.mixer.stopAllAction(); this.squelette?.dispose(); this.mats.cloth?.dispose(); }
}
