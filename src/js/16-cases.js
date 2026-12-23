import * as THREE from 'three';
import { niveau } from './15-modeles.js';
import { PLANS_CASES } from './16-cases-plans.js';

/* =====================================================================
   CASES VISITABLES — coque creuse, toit qui s'efface et intérieur meublé.
   Le joueur suit les vrais murs et les meubles ; pour les habitants, les
   animaux et le placement du décor, la case reste un cercle plein, comme avant.
   Sans le fichier cases.glb, l'ancienne case fermée est conservée.
   ===================================================================== */
/** Plan d'une sorte de case si tous ses modèles sont chargés, sinon null */
export function planCase(monde, sorte) {
  const p = PLANS_CASES[monde]?.[sorte];
  return p && [p.nom, p.nom + '_toit', ...p.ints.map(i => i.nom)].every(n => niveau(n, 0).length) && niveau(p.nom, 1).length ? p : null;
}

export class Case {
  constructor(plan, it, rayon) { this.plan = plan; this.it = it; this.rayon = rayon; this.int = plan.ints[0]; this.portee = (plan.forme === 'rond' ? plan.ro : Math.hypot(plan.w, plan.d)) * it.s + 1.2; }
  /** Position dans le repère de la case (porte vers +z, échelle 1) */
  local(x, z) { const { it } = this, c = Math.cos(it.ry), s = Math.sin(it.ry), dx = (x - it.x) / it.s, dz = (z - it.z) / it.s; return { x: c * dx - s * dz, z: s * dx + c * dz }; }
  monde(x, z) { const { it } = this, c = Math.cos(it.ry), s = Math.sin(it.ry); return { x: it.x + (c * x + s * z) * it.s, z: it.z + (c * z - s * x) * it.s }; }
  get seuil() { const p = this.plan; return p.forme === 'rond' ? p.ro : p.d; }
  /** Dans la pièce, ou sur le pas de la porte (avance en mètres) */
  contient(x, z, avance = 0) {
    const p = this.plan, l = this.local(x, z), px = p.px || 0;
    if (p.forme === 'rond' ? Math.hypot(l.x, l.z) < p.ro : Math.abs(l.x) < p.w && Math.abs(l.z) < p.d) return true;
    return Math.abs(l.x - px) < 0.55 && l.z > 0 && l.z < this.seuil + avance;
  }
  /** Points à suivre à pied pour entrer : tour de la case si besoin, pas de la porte, puis la pièce */
  chemin(x, z) {
    const l = this.local(x, z), px = this.plan.px || 0, R = this.portee / this.it.s + 0.15, pts = [], a = Math.atan2(l.x, l.z), s = Math.sign(a);
    for (let k = Math.abs(a) - 0.7; k > 0.35; k -= 0.7) pts.push([Math.sin(s * k) * R, Math.cos(k) * R]);
    if (l.z < this.seuil || Math.abs(l.x - px) > 1.15) pts.push(...(this.plan.fixes && this.plan.forme !== 'rond' && l.z < this.seuil + 1.2 ? [[(s || 1) * 2.7, this.seuil + 1.4], [px, this.seuil + 1.4]] : [[px, this.seuil + 0.7]])); // déjà devant : tout droit, la porte guide
    return [...pts, [px, this.seuil - 0.8]].map(q => this.monde(...q));
  }
  /** Hauteur du sol damé, du socle ou de la marche ; null hors de la case */
  sol(x, z) {
    const p = this.plan, l = this.local(x, z), px = p.px || 0;
    const dedans = p.forme === 'rond' ? Math.hypot(l.x, l.z) < p.ro * 1.04 || (Math.abs(l.x) < 0.56 && l.z > 0 && l.z < p.ro + 0.42) : Math.abs(l.x) < p.w + p.marche && Math.abs(l.z) < p.d + p.marche;
    if (dedans) return this.it.y + p.sol * this.it.sy;
    return p.forme !== 'rond' && p.marche < 0.2 && Math.abs(l.x - px) < 0.6 && l.z > 0 && l.z < p.d + 0.55 ? this.it.y + 0.14 * this.it.sy : null;
  }
  /** Repousse le joueur hors des murs, des poteaux et des meubles */
  repousser(pos, rayon) {
    const l = this.local(pos.x, pos.z), p = this.plan, r = rayon / this.it.s, x0 = l.x, z0 = l.z;
    const rond = (x, z, q) => { const dx = l.x - x, dz = l.z - z, d = Math.hypot(dx, dz) || 1e-4; if (d < q + r) { l.x = x + dx / d * (q + r); l.z = z + dz / d * (q + r); } };
    const boite = (a, b, c, e) => {
      const qx = Math.min(c, Math.max(a, l.x)), qz = Math.min(e, Math.max(b, l.z)), dx = l.x - qx, dz = l.z - qz, d = Math.hypot(dx, dz);
      if (d >= r) return;
      if (d > 0) { l.x = qx + dx / d * r; l.z = qz + dz / d * r; return; }
      const m = [l.x - a, c - l.x, l.z - b, e - l.z], k = m.indexOf(Math.min(...m)); if (k === 0) l.x = a - r; else if (k === 1) l.x = c + r; else if (k === 2) l.z = b - r; else l.z = e + r;
    };
    const obstacle = o => (o.length === 3 ? rond(...o) : boite(...o));
    // Entonnoir : qui bute sur la façade près de la porte, ou sur un montant, glisse vers l'ouverture
    const px = p.px || 0, guider = () => { const e = px - l.x, pousse = Math.hypot(l.x - x0, l.z - z0); if (l.z > 0 && pousse > 1e-4 && Math.abs(e) < 1.15 && Math.abs(l.z - this.seuil) < 0.75) l.x += Math.sign(e) * Math.min(Math.abs(e), pousse * 1.2); };
    for (let t = 0; t < 2; t++) {
      this.int.obs.forEach(obstacle); (p.fixes || []).forEach(obstacle);
      if (p.forme !== 'rond') { p.murs.forEach(m => boite(...m)); continue; }
      const mi = (p.ri + p.ro) / 2, ep = (p.ro - p.ri) / 2; for (const s of [-1, 1]) rond(s * Math.sin(p.a) * mi, Math.cos(p.a) * mi, ep);
      const d = Math.hypot(l.x, l.z) || 1e-4;
      if (Math.abs(Math.atan2(l.x, l.z)) >= p.a && d > p.ri - r && d < p.ro + r) { const k = (d < mi ? p.ri - r : p.ro + r) / d; l.x *= k; l.z *= k; }
    }
    guider();
    if (l.x !== x0 || l.z !== z0) { const w = this.monde(l.x, l.z); pos.x = w.x; pos.z = w.z; }
  }
}

/** Affichage de toutes les cases d'une sorte : coque et toit de près, volume simple au loin, intérieur à quelques mètres */
export class CasesModele {
  constructor(plan, cases, matrices, couleurs, distance, distanceInt) {
    Object.assign(this, { plan, cases, matrices, couleurs, d2: distance * distance, i2: distanceInt * distanceInt, minuteur: 0, ouverte: null });
    this.proches = cases.map(() => null); this.meubles = cases.map(() => null);
    const lot = (nom, n) => niveau(nom, n).map(src => {
      const im = new THREE.InstancedMesh(src.geometry, src.material, matrices.length);
      matrices.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, couleurs[i]); }); im.computeBoundingSphere();
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.castShadow = im.receiveShadow = true; im.name = `glb:${nom}:${n}`; return im;
    });
    this.obstacle = lot(plan.nom, 1)[0]; this.obstacle.visible = false; this.obstacle.userData.cases = cases; // volume fermé, invisible : arrête la caméra
    this.lots = [
      { ims: lot(plan.nom, 0), garde: i => this.proches[i] }, { ims: lot(plan.nom, 1), garde: i => !this.proches[i] },
      { ims: lot(plan.nom + '_toit', 0), garde: i => this.proches[i] && this.cases[i] !== this.ouverte },
      ...plan.ints.map(v => ({ ims: lot(v.nom, 0), garde: i => this.meubles[i] && this.cases[i].int === v })),
    ];
  }
  get maillages() { return this.lots.flatMap(l => l.ims); }
  /** Efface le toit de la case où se trouve le joueur (null : aucune) */
  ouvrir(c) { c = this.cases.includes(c) ? c : null; if (c !== this.ouverte) { this.ouverte = c; this.ranger(); } }
  trier(dt, cam) {
    if ((this.minuteur -= dt) > 0) return; this.minuteur = 0.25; let change = false;
    this.cases.forEach(({ it }, i) => {
      const d2 = (it.x - cam.x) ** 2 + (it.y - cam.y) ** 2 + (it.z - cam.z) ** 2;
      const p = d2 < this.d2 * (this.proches[i] ? 1.21 : 1), m = d2 < this.i2 * (this.meubles[i] ? 1.21 : 1);
      if (p !== this.proches[i] || m !== this.meubles[i]) { this.proches[i] = p; this.meubles[i] = m; change = true; }
    });
    if (change) this.ranger();
  }
  ranger() {
    for (const { ims, garde } of this.lots) for (const im of ims) {
      let k = 0; this.matrices.forEach((m, i) => { if (garde(i)) { im.setMatrixAt(k, m); im.setColorAt(k++, this.couleurs[i]); } });
      im.count = k; im.visible = k > 0; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
    }
  }
}
