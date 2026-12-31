import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG } from './10-config-data.js';
import { CopiesModele, chargerLot, geometrieModele, objetModele } from './15-modeles.js';
import { Case, CasesModele, planCase } from './16-cases.js';
import { FX, M, MATS, _v1, _v2, angleLerp, buildObjectModel, clamp, damp, distToPolyline, fbm, hash2, hex, lerp, makeGriot, makePlayer, makeVillager, merge, mk, mulberry32, part, segment, sharedMat, smooth, vcMesh, vnoise, wavyPlane } from './20-core.js';

/* =====================================================================
   2. INITIALISATION THREE.JS · 3. SCÈNE · 4. LUMIÈRES
   ===================================================================== */
const SKY_VS = `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`;
const SKY_FS = `uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunColor; uniform float stars; varying vec3 vDir;
void main(){ vec3 d = normalize(vDir); float h = d.y; vec3 col = h > 0.0 ? mix(horizon, top, pow(clamp(h,0.0,1.0), 0.55)) : mix(horizon, bottom, pow(clamp(-h,0.0,1.0), 0.4));
 float s = max(dot(d, sunDir), 0.0); col += sunColor * (pow(s, 900.0) * 6.0 + pow(s, 14.0) * 0.35 + pow(s,3.0)*0.08);
 if (stars > 0.0 && h > 0.0) { vec3 q = floor(d * 260.0); float n = fract(sin(dot(q, vec3(12.9898, 78.233, 37.719))) * 43758.5453); col += vec3(step(0.9972, n) * stars * smoothstep(0.0, 0.3, h) * (0.6 + 0.4 * fract(n * 91.7))); }
 gl_FragColor = vec4(col, 1.0);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export const SUNSET = { skyTop: 0x2c3f7a, skyHorizon: 0xffa257, skyBottom: 0x5a3020, fog: 0xe69a62, fogDensity: 0.0125, sun: 0xffa060, sunInt: 2.6, sunElev: 0.13, sunAz: 0.25,
  hemiSky: 0xffc89a, hemiGround: 0x5a3020, hemiInt: 0.95, exposure: 1.05 };

export class Engine {
  constructor(canvas, state) {
    this.state = state; this.canvas = canvas; this.dyn = 1;
    const q = CONFIG.quality[state.settings.quality];
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: q.aa, powerPreference: 'high-performance', alpha: false });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, 1, 0.1, 900);
    const pm = new THREE.PMREMGenerator(r);
    this.envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    this.scene.environment = this.envTex; this.scene.environmentIntensity = 0.4;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true;
    const sc = this.sun.shadow.camera; sc.left = -32; sc.right = 32; sc.top = 32; sc.bottom = -32; sc.near = 1; sc.far = 180;
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun, this.sun.target);
    this.sunDir = new THREE.Vector3(0, 1, 0);
    this.skyMat = new THREE.ShaderMaterial({ vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, bottom: { value: new THREE.Color() }, sunDir: { value: this.sunDir }, sunColor: { value: new THREE.Color() }, stars: { value: 0 } } });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), this.skyMat); this.sky.frustumCulled = false; this.sky.renderOrder = -1; this.scene.add(this.sky);
    this.scene.fog = new THREE.FogExp2(0xffffff, 0.01);
    this.applyQuality();
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); window.dispatchEvent(new CustomEvent('gl-lost')); });
  }
  setEnv(env, sunset = false, dir = null, stars = 0) {
    const E = sunset ? { ...env, ...SUNSET } : env;
    this.skyMat.uniforms.stars.value = stars;
    this.skyMat.uniforms.top.value.set(E.skyTop); this.skyMat.uniforms.horizon.value.set(E.skyHorizon); this.skyMat.uniforms.bottom.value.set(E.skyBottom);
    this.skyMat.uniforms.sunColor.value.set(E.sun);
    this.scene.fog.color.set(E.fog); this.scene.fog.density = E.fogDensity;
    this.hemi.color.set(E.hemiSky); this.hemi.groundColor.set(E.hemiGround); this.hemi.intensity = E.hemiInt;
    this.sun.color.set(E.sun); this.sun.intensity = E.sunInt;
    if (dir) this.sunDir.copy(dir); else this.sunDir.set(Math.cos(E.sunElev) * Math.sin(E.sunAz), Math.sin(E.sunElev), Math.cos(E.sunElev) * Math.cos(E.sunAz)).normalize();
    this.renderer.toneMappingExposure = E.exposure || 1;
    this.scene.environmentIntensity = E.envInt ?? 0.4;
  }
  /** Finesse seule : ni ombres ni matières à refaire. À appeler juste avant un rendu, car changer de taille efface l'image. */
  applyFinesse() { this.pr = Math.min(window.devicePixelRatio || 1, CONFIG.quality[this.state.settings.quality].pr) * this.dyn; this.renderer.setPixelRatio(Math.max(0.6, this.pr)); this.resize(); }
  applyQuality() {
    const q = CONFIG.quality[this.state.settings.quality];
    this.pr = Math.min(window.devicePixelRatio || 1, q.pr) * this.dyn;
    this.renderer.setPixelRatio(Math.max(0.6, this.pr));
    this.sun.castShadow = q.shadows; this.renderer.shadowMap.enabled = q.shadows;
    if (q.shadows && this.sun.shadow.mapSize.x !== q.shadowSize) { this.sun.shadow.mapSize.set(q.shadowSize, q.shadowSize); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
    this.scene.traverse(o => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => m.needsUpdate = true); } });
    this.resize();
  }
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h;
    this.camera.fov = w < h ? 68 : CONFIG.camera.fov; this.camera.updateProjectionMatrix();
  }
  follow(p) {
    // ombres centrées sur le joueur, alignées sur les texels pour éviter le scintillement
    const step = 64 / (this.sun.shadow.mapSize.x || 1024);
    const cx = Math.round(p.x / step) * step, cz = Math.round(p.z / step) * step;
    this.sun.target.position.set(cx, 0, cz);
    this.sun.position.set(cx + this.sunDir.x * 80, this.sunDir.y * 80, cz + this.sunDir.z * 80);
    this.sky.position.copy(this.camera.position);
  }
  render() { this.renderer.render(this.scene, this.camera); }
}

/* =====================================================================
   5. CRÉATION DES ENVIRONNEMENTS — kits de végétation & architecture
   ===================================================================== */
export function gable(w, d, h, color, o = {}) {
  const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(-w / 2, 0, 0);
  return part(g, color, o, 0.1);
}
function frond(len, wid, droop, a, top, color) {
  const g = new THREE.ConeGeometry(wid, len, 4); g.rotateZ(-Math.PI / 2); g.scale(1, 0.14, 1); g.translate(len / 2, 0, 0);
  g.rotateZ(-droop); g.rotateY(a); g.translate(top.x, top.y, top.z); return part(g, color, {}, 0.12);
}
const KINDS = {
  // ---------- Végétation ----------
  baobab: (E, R) => { const p = [part(new THREE.CylinderGeometry(0.85, 1.35, 5.4, 9), 0x8d7c6a, { y: 2.7 }, 0.1)];
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + R() * 0.4, tip = new THREE.Vector3(Math.cos(a) * 2.4, 6.6 + R() * 0.8, Math.sin(a) * 2.4); p.push(segment(new THREE.Vector3(Math.cos(a) * 0.4, 4.8, Math.sin(a) * 0.4), tip, 0.38, 0.16, 0x857565));
      p.push(part(new THREE.IcosahedronGeometry(1.0 + R() * 0.4, 0), E.dark, { x: tip.x, y: tip.y + 0.4, z: tip.z, sy: 0.7 }, 0.15)); }
    return merge(p); },
  palm: (E, R) => { const p = [], pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.15, 2, 0), new THREE.Vector3(0.45, 4, 0), new THREE.Vector3(0.9, 5.8, 0)];
    for (let i = 0; i < 3; i++) p.push(segment(pts[i], pts[i + 1], 0.24 - i * 0.03, 0.21 - i * 0.03, 0x7a6248, 7));
    const top = pts[3]; for (let i = 0; i < 9; i++) p.push(frond(2.8, 0.42, 0.3 + R() * 0.4, i * 0.7 + R() * 0.3, top, i % 2 ? E.leaf : E.dark));
    for (let i = 0; i < 3; i++) p.push(part(new THREE.SphereGeometry(0.16, 6, 5), 0x6a4a22, { x: top.x + Math.cos(i * 2) * 0.25, y: top.y - 0.25, z: Math.sin(i * 2) * 0.25 }, 0.1));
    return merge(p); },
  mango: (E, R) => { const p = [part(new THREE.CylinderGeometry(0.22, 0.34, 2.4, 7), 0x5a4030, { y: 1.2 }, 0.1)];
    for (let i = 0; i < 5; i++) { const a = i * 1.3; p.push(part(new THREE.IcosahedronGeometry(1.4 + R() * 0.4, 1), i % 2 ? E.dark : E.leaf, { x: Math.cos(a) * 0.9, y: 3.2 + R() * 0.9, z: Math.sin(a) * 0.9, sy: 0.8 }, 0.12)); }
    return merge(p); },
  tropical: (E, R) => { const h = 5 + R() * 2, p = [part(new THREE.CylinderGeometry(0.28, 0.45, h, 7), 0x6a5040, { y: h / 2 }, 0.1)];
    for (let i = 0; i < 4; i++) { const a = i * 1.6 + R(); p.push(part(new THREE.IcosahedronGeometry(2.0 + R() * 0.6, 1), [E.dark, E.leaf, E.dark2][i % 3], { x: Math.cos(a) * 1.3, y: h + 0.4 + R() * 1.2, z: Math.sin(a) * 1.3, sy: 0.62 }, 0.12)); }
    return merge(p); },
  kapok: (E, R) => { const p = [part(new THREE.CylinderGeometry(0.55, 0.85, 12, 8), 0x9a8a78, { y: 6 }, 0.08)];
    for (let i = 0; i < 5; i++) { const g = new THREE.BoxGeometry(0.16, 2.4, 1.6); g.translate(0, 1.2, 1.1); g.rotateY(i * 1.25); p.push(part(g, 0x8a7a68, {}, 0.08)); }
    for (let i = 0; i < 5; i++) { const a = i * 1.25; p.push(part(new THREE.IcosahedronGeometry(3.2 + R(), 1), [E.dark, E.leaf, E.dark2][i % 3], { x: Math.cos(a) * 2.6, y: 12.5 + R() * 1.5, z: Math.sin(a) * 2.6, sy: 0.45 }, 0.12)); }
    return merge(p); },
  acacia: (E, R) => { const p = [segment(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.4, 3, 0.2), 0.2, 0.14, 0x5a4636), segment(new THREE.Vector3(0.4, 3, 0.2), new THREE.Vector3(1.4, 4.1, 0.4), 0.13, 0.09, 0x5a4636), segment(new THREE.Vector3(0.4, 3, 0.2), new THREE.Vector3(-0.8, 4.0, -0.3), 0.12, 0.08, 0x5a4636)];
    p.push(part(new THREE.CylinderGeometry(2.6, 2.1, 0.55, 9), E.leaf, { y: 4.3, x: 0.3 }, 0.14), part(new THREE.CylinderGeometry(1.7, 1.4, 0.4, 8), E.dark, { y: 4.7, x: 0.1 }, 0.14));
    return merge(p); },
  karite: (E, R) => { const p = [part(new THREE.CylinderGeometry(0.22, 0.3, 2.0, 7), 0x4a3a2c, { y: 1.0 }, 0.12)];
    p.push(part(new THREE.IcosahedronGeometry(1.7, 1), E.dark, { y: 3.1, sy: 0.85 }, 0.12), part(new THREE.IcosahedronGeometry(1.0, 1), E.leaf, { y: 3.4, x: 1.0, sy: 0.8 }, 0.12), part(new THREE.IcosahedronGeometry(1.0, 1), E.leaf, { y: 3.2, x: -0.9, z: 0.5, sy: 0.8 }, 0.12));
    return merge(p); },
  bush: (E, R) => merge([0, 1, 2].map(i => part(new THREE.IcosahedronGeometry(0.6 + R() * 0.35, 0), i % 2 ? E.dark : E.leaf, { x: Math.cos(i * 2.1) * 0.5, y: 0.45, z: Math.sin(i * 2.1) * 0.5 }, 0.15))),
  banana: (E, R) => { const p = [part(new THREE.CylinderGeometry(0.11, 0.16, 1.8, 6), 0x6a7a3a, { y: 0.9 }, 0.1)];
    for (let i = 0; i < 7; i++) { const g = new THREE.BoxGeometry(1.7, 0.03, 0.42); g.translate(0.85, 0, 0); g.rotateZ(0.45 - R() * 0.7); g.rotateY(i * 0.9); g.translate(0, 1.75, 0); p.push(part(g, i % 2 ? 0x7ab83a : 0x5a9a2a, {}, 0.12)); }
    return merge(p); },
  fern: (E, R) => merge(Array.from({ length: 7 }, (_, i) => { const g = new THREE.ConeGeometry(0.16, 1.3, 3); g.rotateZ(-Math.PI / 2); g.scale(1, 0.15, 1); g.translate(0.65, 0, 0); g.rotateZ(0.7); g.rotateY(i * 0.9); return part(g, i % 2 ? E.leaf : E.dark2, {}, 0.15); })),
  rock: (E, R) => merge([part(new THREE.DodecahedronGeometry(0.8, 0), 0x8a8178, { y: 0.25, sy: 0.65 }, 0.12), part(new THREE.DodecahedronGeometry(0.45, 0), 0x7a7168, { x: 0.6, y: 0.15, z: 0.2, sy: 0.6 }, 0.12)]),
  grass: (E, R) => merge([0, 1, 2, 3].map(i => part(new THREE.ConeGeometry(0.05, 0.5 + R() * 0.3, 3), 0xffffff, { x: Math.cos(i * 1.7) * 0.12, y: 0.25, z: Math.sin(i * 1.7) * 0.12, rx: Math.cos(i) * 0.3, rz: Math.sin(i) * 0.3 }, 0.1))),
  reed: (E, R) => merge(Array.from({ length: 6 }, (_, i) => part(new THREE.CylinderGeometry(0.02, 0.03, 1.4 + R() * 0.5, 3), 0x8a9a4a, { x: Math.cos(i * 1.1) * 0.25, y: 0.7, z: Math.sin(i * 1.1) * 0.25, rz: (R() - 0.5) * 0.3 }, 0.1))),
  termite: (E, R) => merge([part(new THREE.ConeGeometry(0.9, 2.4, 7), 0xa8582a, { y: 1.2 }, 0.12), part(new THREE.ConeGeometry(0.4, 1.4, 6), 0xa8582a, { x: 0.5, y: 0.7, z: 0.2 }, 0.12)]),
  // ---------- Architecture ----------
  hutRound: (E, R) => hutGeo(E, false),
  hutPainted: (E, R) => hutGeo(E, true),
  houseRect: (E, R) => houseGeo(E.wall, E.roof, false),
  houseKrou: (E, R) => houseGeo(0x8a5a34, 0x5e5226, true),
  granary: (E, R) => { const p = [];
    for (let i = 0; i < 4; i++) p.push(part(new THREE.BoxGeometry(0.35, 0.4, 0.35), 0x7a7066, { x: Math.cos(i * 1.57 + 0.78) * 0.55, y: 0.2, z: Math.sin(i * 1.57 + 0.78) * 0.55 }, 0.1));
    p.push(part(new THREE.CylinderGeometry(0.8, 0.72, 1.7, 11), E.wall, { y: 1.25 }, 0.06), part(new THREE.TorusGeometry(0.8, 0.05, 5, 11), 0x7a3a1a, { y: 1.75, rx: Math.PI / 2 }, 0.05));
    p.push(part(new THREE.ConeGeometry(1.15, 1.1, 11), E.roof, { y: 2.6 }, 0.12), part(new THREE.ConeGeometry(0.9, 0.7, 11), E.roof2, { y: 2.95 }, 0.12));
    p.push(part(new THREE.BoxGeometry(0.4, 0.4, 0.1), 0x3a2414, { y: 1.55, z: 0.75 }, 0));
    return merge(p); },
  stall: (E, R) => { const p = [];
    for (const [x, z] of [[-0.9, -0.7], [0.9, -0.7], [-0.9, 0.7], [0.9, 0.7]]) p.push(part(new THREE.CylinderGeometry(0.06, 0.07, 2.0, 5), 0x5a3a1c, { x, z, y: 1.0 }, 0.1));
    p.push(part(new THREE.ConeGeometry(1.7, 0.9, 4), E.roof, { y: 2.4, ry: Math.PI / 4 }, 0.12), part(new THREE.BoxGeometry(1.7, 0.08, 1.1), 0x6a4a2a, { y: 0.8 }, 0.08));
    for (let i = 0; i < 6; i++) p.push(part(new THREE.SphereGeometry(0.16, 8, 6), [0xd04020, 0xe8b030, 0x4a9a2a, 0xe07a1f][i % 4], { x: -0.6 + i * 0.24, y: 0.97, z: (i % 2) * 0.3 - 0.15 }, 0.1));
    p.push(part(new THREE.CylinderGeometry(0.3, 0.22, 0.25, 9), 0xb8975e, { x: 0.5, y: 1.0, z: 0.25 }, 0.1));
    return merge(p); },
  jar: (E, R) => merge([part(new THREE.SphereGeometry(0.38, 10, 8), 0xa8502a, { y: 0.36, sy: 0.9 }, 0.08), part(new THREE.CylinderGeometry(0.18, 0.22, 0.14, 10), 0x9a4626, { y: 0.72 }, 0.08)]),
  mortar: (E, R) => merge([part(new THREE.CylinderGeometry(0.32, 0.22, 0.7, 9), 0x6a4426, { y: 0.35 }, 0.08), part(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 5), 0x8a6a42, { y: 1.2, x: 0.05, rz: 0.12 }, 0.05)]),
  log: (E, R) => merge([part(new THREE.CylinderGeometry(0.22, 0.24, 2.4, 7), 0x6a4a2e, { y: 0.24, rz: Math.PI / 2 }, 0.1)]),
  djembe: (E, R) => merge([part(new THREE.CylinderGeometry(0.3, 0.15, 0.4, 10), 0x7a4a24, { y: 0.55 }, 0.08), part(new THREE.CylinderGeometry(0.13, 0.22, 0.38, 10), 0x7a4a24, { y: 0.19 }, 0.08), part(new THREE.CylinderGeometry(0.31, 0.31, 0.03, 12), 0xe9dcc0, { y: 0.76 }, 0)]),
  stake: (E, R) => merge(Array.from({ length: 8 }, (_, i) => part(new THREE.CylinderGeometry(0.05, 0.06, 1.3 + R() * 0.3, 4), 0x6a5a3a, { x: -1.4 + i * 0.4, y: 0.65, rz: (R() - 0.5) * 0.1 }, 0.1)).concat([part(new THREE.BoxGeometry(3.2, 0.06, 0.06), 0x5a4a2a, { y: 0.9 }), part(new THREE.BoxGeometry(3.2, 0.06, 0.06), 0x5a4a2a, { y: 0.4 })])),
};
function hutGeo(E, painted) {
  const p = [], r = 1.6;
  p.push(part(new THREE.CylinderGeometry(r, r * 1.04, 1.95, 13), E.wall, { y: 0.975 }, 0.06));
  p.push(part(new THREE.CylinderGeometry(r * 1.07, r * 1.1, 0.3, 13), E.wallDark, { y: 0.15 }, 0.06));
  p.push(part(new THREE.BoxGeometry(0.72, 1.3, 0.12), 0x2a1a0e, { y: 0.75, z: r - 0.02 }, 0));
  p.push(part(new THREE.BoxGeometry(0.88, 0.1, 0.16), 0x6a4422, { y: 1.42, z: r }, 0.05));
  if (painted) for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + 0.3; if (Math.abs(Math.sin(a / 2)) < 0.12) continue; p.push(part(new THREE.OctahedronGeometry(0.13), i % 2 ? 0x2a1a10 : 0xe9dcc0, { x: Math.sin(a) * r * 1.01, y: 1.35, z: Math.cos(a) * r * 1.01, sz: 0.3, ry: a }, 0)); }
  p.push(part(new THREE.ConeGeometry(r * 1.42, 1.5, 13), E.roof, { y: 2.65 }, 0.12));
  p.push(part(new THREE.ConeGeometry(r * 1.1, 1.2, 13), E.roof2, { y: 3.0, ry: 0.2 }, 0.12));
  p.push(part(new THREE.ConeGeometry(r * 0.55, 0.8, 9), E.roof, { y: 3.55 }, 0.12));
  p.push(part(new THREE.SphereGeometry(0.16, 8, 6), 0x9a4626, { y: 3.98 }, 0.05));
  return merge(p);
}
function houseGeo(wall, roof, krou) {
  const p = [], W = 4.2, D = 3.2, H = 2.3;
  p.push(part(new THREE.BoxGeometry(W, H, D), wall, { y: H / 2 }, 0.05), part(new THREE.BoxGeometry(W + 0.2, 0.3, D + 0.2), 0x7a3e1c, { y: 0.15 }, 0.05));
  p.push(part(new THREE.BoxGeometry(0.8, 1.55, 0.1), 0x2a1a0e, { y: 0.78, z: D / 2 + 0.01 }, 0));
  for (const x of [-1.3, 1.3]) p.push(part(new THREE.BoxGeometry(0.6, 0.55, 0.1), 0x1e140c, { x, y: 1.45, z: D / 2 + 0.01 }, 0));
  if (!krou) for (let i = 0; i < 9; i++) p.push(part(new THREE.BoxGeometry(0.22, 0.22, 0.06), i % 2 ? 0xe9dcc0 : 0x8a3a1a, { x: -1.9 + i * 0.475, y: 2.05, z: D / 2 + 0.02, rz: Math.PI / 4 }, 0));
  p.push(gable(W + 1.2, D + 1.6, krou ? 2.0 : 1.7, roof, { y: H }));
  p.push(part(new THREE.BoxGeometry(W + 1.25, 0.14, 0.2), krou ? 0x4a3e1a : 0x7a5a2a, { y: H + (krou ? 2.0 : 1.7) }, 0.05));
  for (const x of [-1.9, 1.9]) p.push(part(new THREE.CylinderGeometry(0.07, 0.08, H, 5), 0x5a3a1c, { x, y: H / 2, z: D / 2 + 0.7 }, 0.08));
  return merge(p);
}

/* ---------- Collisions : grille spatiale de cercles et de boîtes ---------- */
export class Colliders {
  constructor(cell = 8) { this.cell = cell; this.map = new Map(); this.stamp = 0; }
  _cells(minx, minz, maxx, maxz, fn) { const c = this.cell; for (let ix = Math.floor(minx / c); ix <= Math.floor(maxx / c); ix++) for (let iz = Math.floor(minz / c); iz <= Math.floor(maxz / c); iz++) fn(ix * 73856093 ^ iz * 19349663); }
  _add(o, minx, minz, maxx, maxz) { this._cells(minx, minz, maxx, maxz, k => { let l = this.map.get(k); if (!l) this.map.set(k, l = []); l.push(o); }); }
  circle(x, z, r) { const o = { t: 0, x, z, r, s: 0 }; this._add(o, x - r, z - r, x + r, z + r); return o; }
  box(minx, minz, maxx, maxz) { const o = { t: 1, minx, minz, maxx, maxz, s: 0 }; this._add(o, minx, minz, maxx, maxz); return o; }
  /** Case où le joueur peut entrer ; plein cercle de rayon r pour tous les autres */
  hutte(c) { const { x, z } = c.it, r = c.rayon, R = Math.max(r, c.portee), o = { t: 0, x, z, r, s: 0, c }; this._add(o, x - R, z - R, x + R, z + R); return o; }
  resolve(p, rad, joueur = false) {
    for (let it = 0; it < 2; it++) {
      const st = ++this.stamp;
      this._cells(p.x - rad, p.z - rad, p.x + rad, p.z + rad, k => {
        const l = this.map.get(k); if (!l) return;
        for (const o of l) {
          if (o.s === st) continue; o.s = st;
          if (joueur && o.c) o.c.repousser(p, rad);
          else if (o.t === 0) { const dx = p.x - o.x, dz = p.z - o.z, d2 = dx * dx + dz * dz, m = o.r + rad; if (d2 < m * m) { const d = Math.sqrt(d2) || 0.0001; p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; } }
          else {
            const qx = clamp(p.x, o.minx, o.maxx), qz = clamp(p.z, o.minz, o.maxz), dx = p.x - qx, dz = p.z - qz, d2 = dx * dx + dz * dz;
            if (d2 > 0 && d2 < rad * rad) { const d = Math.sqrt(d2); p.x = qx + dx / d * rad; p.z = qz + dz / d * rad; }
            else if (d2 === 0) { const l1 = p.x - o.minx, l2 = o.maxx - p.x, l3 = p.z - o.minz, l4 = o.maxz - p.z, mn = Math.min(l1, l2, l3, l4);
              if (mn === l1) p.x = o.minx - rad; else if (mn === l2) p.x = o.maxx + rad; else if (mn === l3) p.z = o.minz - rad; else p.z = o.maxz + rad; }
          }
        }
      });
    }
  }
}
export const tick = () => new Promise(r => setTimeout(r, 0));

/* ---------- Monde : construction, relief, eau, objets, PNJ ---------- */
export class World {
  constructor(def, engine, state) {
    this.def = def; this.engine = engine; this.state = state; this.q = CONFIG.quality[state.settings.quality];
    const E = this.E = { ...def.env };
    const gc = E.grass; E.leaf = gc[0]; E.dark = new THREE.Color(gc[2]).multiplyScalar(0.8).getHex(); E.dark2 = new THREE.Color(gc[1]).multiplyScalar(0.7).getHex();
    Object.assign(E, { akan: { wall: 0xd09a5e, wallDark: 0x8a4a22, roof: 0x9a7a3e, roof2: 0x86672e }, gour: { wall: 0xbf7440, wallDark: 0x7a3a1a, roof: 0xb39a5a, roof2: 0x9a8448 },
      mande: { wall: 0xa86e42, wallDark: 0x6a3a1c, roof: 0x9e8a4e, roof2: 0x887640 }, krou: { wall: 0x8a5a34, wallDark: 0x5a341a, roof: 0x6e6230, roof2: 0x5a5026 } }[def.id]);
    this.group = new THREE.Group(); this.group.name = 'world:' + def.id;
    this.rnd = mulberry32(1000 + def.index * 7919); this.seed = 31 + def.index * 101;
    this.col = new Colliders(); this.inst = {}; this.keep = []; this.mapItems = []; this.treeDots = [];
    this.griots = []; this.objects = []; this.interactables = []; this.villagers = []; this.camBlockers = []; this.proxies = []; this.updaters = []; this.cases = []; this.lotsCases = [];
    this.paths = def.paths; this.rivers = def.rivers || []; this.bridges = []; this.time = 0;
    this.limit = CONFIG.worldRadius;
  }
  // ---------- Relief ----------
  h(x, z) {
    const r = Math.hypot(x, z), E = this.E;
    let h = fbm(x * 0.035, z * 0.035, this.seed, 3) * E.terrainAmp * 1.5 + vnoise(x * 0.13, z * 0.13, this.seed + 5) * 0.1;
    let f = 0; for (const [fx, fz, fr] of this.def.flat) f = Math.max(f, smooth(fr, fr * 0.45, Math.hypot(x - fx, z - fz)));
    h *= 1 - f * 0.85;
    if (r > 46) h += Math.pow(r - 46, 1.45) * 0.3 * (0.7 + 0.3 * vnoise(x * 0.05, z * 0.05, this.seed + 9));
    if (this.def.mountains && r > 58) h += (r - 58) * 0.9 * (0.55 + 0.45 * fbm(x * 0.025, z * 0.025, this.seed + 3, 2));
    for (const rv of this.rivers) { const d = distToPolyline(x, z, rv.pts); if (d < rv.w + 3.2) h = lerp(h, -1.5, smooth(rv.w + 3.2, rv.w - 0.4, d)); }
    return h;
  }
  heightAt(x, z) { let y = this.h(x, z); for (const b of this.bridges) if (Math.abs(x - b.x) < b.w / 2 + 0.1 && Math.abs(z - b.z) < b.len / 2) y = Math.max(y, b.y); for (const c of this.cases) if (Math.abs(x - c.it.x) < c.portee && Math.abs(z - c.it.z) < c.portee) { const s = c.sol(x, z); if (s !== null) return Math.max(y, s); } return y; }
  onBridge(x, z) { return this.bridges.some(b => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.len / 2 + 0.2); }
  inWater(x, z, pad = 0.25) { for (const rv of this.rivers) if (distToPolyline(x, z, rv.pts) < rv.w + pad) return true; return false; }
  walkable(x, z) { if (this.inWater(x, z) && !this.onBridge(x, z)) return false; return true; }
  pathDist(x, z) { let m = 1e9; for (const p of this.paths) m = Math.min(m, distToPolyline(x, z, p)); return m; }
  // ---------- Placement ----------
  isFree(x, z, r, opt = {}) {
    if (opt.paths !== false && this.pathDist(x, z) < r + (opt.pathPad ?? 1.8)) return false;
    for (const c of this.keep) { const d = Math.hypot(x - c.x, z - c.z); if (d < c.r + r) return false; }
    for (const rv of this.rivers) if (distToPolyline(x, z, rv.pts) < rv.w + 1.2 + r) return false;
    return true;
  }
  place(kind, x, z, o = {}) {
    const s = o.s ?? 1, y = o.y ?? this.h(x, z) - (o.sink ?? 0.05);
    const it = { x, y, z, s, sy: o.sy ?? s, ry: o.ry ?? this.rnd() * Math.PI * 2, c: o.color ?? (0.9 + this.rnd() * 0.2) }; (this.inst[kind] ||= []).push(it);
    const plan = !o.sacree && o.col && planCase(this.def.id, kind);
    if (plan) { const c = it.case = new Case(plan, it, o.col * s); this.cases.push(c); this.col.hutte(c); }
    else if (o.col) { this.col.circle(x, z, o.col * s); }
    if (o.keep !== false && (o.col || o.keepR)) this.keep.push({ x, z, r: (o.keepR ?? o.col * s) + 0.4 });
    if (o.map) this.mapItems.push({ t: o.map, x, z, r: (o.col || 1) * s });
    if (o.tree) this.treeDots.push(x, z);
    if (o.block) this.blockKinds.add(kind);
    return true;
  }
  tryPlace(kind, x, z, r, o = {}) { if (!this.isFree(x, z, r, o)) return false; return this.place(kind, x, z, o); }
  scatter(kind, n, o = {}) {
    const R = this.rnd, rMin = o.rMin ?? 0, rMax = o.rMax ?? 48; let placed = 0, tries = 0;
    while (placed < n && tries++ < n * 8) {
      const a = R() * Math.PI * 2, rr = Math.sqrt(lerp(rMin * rMin, rMax * rMax, R())); let x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      if (o.center) { x += o.center[0]; z += o.center[1]; }
      if (o.inside && !o.inside(x, z)) continue;
      const s = lerp(o.s?.[0] ?? 0.8, o.s?.[1] ?? 1.2, R());
      if (!this.isFree(x, z, (o.r ?? 1) * s, { paths: o.avoidPaths !== false, pathPad: o.pathPad })) continue;
      this.place(kind, x, z, { s, col: o.col, keep: o.keepAfter ?? !!o.col, tree: o.tree, color: o.color ? o.color(R) : undefined, map: o.map, sink: o.sink });
      placed++;
    }
    return placed;
  }
  addMesh(mesh, { shadow = true, receive = true, block = false } = {}) { mesh.castShadow = shadow; mesh.receiveShadow = receive; this.group.add(mesh); if (block) this.camBlockers.push(mesh); return mesh; }
  // ---------- Construction ----------
  async build(progress = () => {}) {
    this.blockKinds = new Set();
    const d = this.def;
    const suivi = mo => progress(0.1, `Chargement des modèles… ${mo} Mo reçus`);
    await Promise.all([chargerLot('decor', suivi), chargerLot(d.id, suivi)]);
    // zones réservées : apparition, Griots, objets
    this.keep.push({ x: d.spawn[0], z: d.spawn[1], r: 3 });
    d.griots.forEach(g => this.keep.push({ x: g.pos[0], z: g.pos[1], r: 2.6 }));
    d.objects.forEach(o => this.keep.push({ x: o.pos[0], z: o.pos[1], r: 2.2 }));
    (d.bridges || []).forEach(b => { const y0 = this.h(b.x, b.z - b.len / 2), y1 = this.h(b.x, b.z + b.len / 2); this.bridges.push({ ...b, y: Math.max(y0, y1, -0.2) + 0.18 }); });
    progress(0.15, 'Façonnage du relief…'); this.buildTerrain(); await tick();
    this.buildWater();
    progress(0.35, 'Construction des villages…'); this.buildInteriors(); BUILDERS[d.id](this); this.buildStations(); await tick();
    this.buildGriots(); this.buildObjects();
    progress(0.55, 'Plantation de la végétation…'); VEGETATION[d.id](this); this.buildGrass(); await tick();
    this.flushInstances();
    progress(0.75, 'Les habitants s’éveillent…'); this.buildVillagers(); this.buildNPCs(); this.buildAnimals(); this.buildItems(); this.buildZones(); this.buildSkyLife(); this.buildParticles(); await tick();
    progress(0.9, 'Dessin de la carte…'); this.buildMapLayer();
    this.refreshObjects();
  }
  buildTerrain() {
    const size = 280, seg = this.q === CONFIG.quality.low ? 100 : 140;
    const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3);
    const E = this.E, cG = new THREE.Color(E.ground), cG2 = new THREE.Color(E.ground2), cP = new THREE.Color(E.path), cMud = new THREE.Color(0x5a4630), cRock = new THREE.Color(0x8a8478), cGrass = new THREE.Color(E.grass[2]), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const x = p.getX(i), z = p.getZ(i), y = this.h(x, z); p.setY(i, y);
      const r = Math.hypot(x, z);
      c.copy(cG).lerp(cG2, clamp(0.5 + fbm(x * 0.06, z * 0.06, this.seed + 11, 2) * 0.9, 0, 1));
      if (r > 50) c.lerp(cGrass, clamp((r - 50) / 25, 0, 0.7));
      if (r < 60) { const pd = this.pathDist(x, z); if (pd < 2.6) c.lerp(cP, smooth(2.6, 1.1, pd)); }
      for (const rv of this.rivers) { const dd = distToPolyline(x, z, rv.pts); if (dd < rv.w + 4) c.lerp(cMud, smooth(rv.w + 4, rv.w, dd) * 0.8); }
      if (y > 6) c.lerp(cRock, clamp((y - 6) / 14, 0, 0.85));
      const k = 0.94 + hash2(i, 7, this.seed) * 0.12; col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0 }));
    m.receiveShadow = true; m.name = 'terrain'; this.terrain = m; this.group.add(m);
    if (this.def.mountains) this.buildMountains();
  }
  buildMountains() {
    const parts = [], R = this.rnd; let neuves = false;
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI * 0.95 + i * (Math.PI * 1.25 / 8) + (R() - 0.5) * 0.2, d = 78 + R() * 25, hgt = 28 + R() * 26, rad = 22 + R() * 12;
      const relief = objetModele('communs:montagne_' + 'abc'[i % 3], 1, 400);
      if (relief) { relief.scale.set(rad * 1.12, hgt, rad * 1.12); relief.position.set(Math.cos(a) * d, -4, Math.sin(a) * d); relief.rotation.y = i * 2.1; relief.traverse(o => { o.castShadow = false; }); this.group.add(relief); neuves = true; }
      const geo = new THREE.ConeGeometry(rad, hgt, 9, 4), pp = geo.attributes.position;
      for (let k = 0; k < pp.count; k++) { const y = pp.getY(k); if (y < hgt / 2 - 0.1) { pp.setX(k, pp.getX(k) * (1 + (hash2(k, i, 3) - 0.5) * 0.35)); pp.setZ(k, pp.getZ(k) * (1 + (hash2(k, i, 5) - 0.5) * 0.35)); pp.setY(k, y + (hash2(k, i, 9) - 0.5) * 3); } }
      geo.translate(Math.cos(a) * d, hgt / 2 - 4, Math.sin(a) * d);
      const g2 = geo.toNonIndexed(); geo.dispose(); const q = g2.attributes.position, cc = new Float32Array(q.count * 3), c = new THREE.Color();
      for (let k = 0; k < q.count; k += 3) { const yy = (q.getY(k) + q.getY(k + 1) + q.getY(k + 2)) / 3; c.set(yy > hgt * 0.62 ? 0x8a8a7a : yy > hgt * 0.3 ? 0x4e7a34 : 0x3c6a2a).multiplyScalar(0.9 + R() * 0.2); for (let j = 0; j < 3; j++) { cc[(k + j) * 3] = c.r; cc[(k + j) * 3 + 1] = c.g; cc[(k + j) * 3 + 2] = c.b; } }
      g2.setAttribute('color', new THREE.BufferAttribute(cc, 3)); g2.deleteAttribute('uv'); parts.push(g2);
    }
    const m = new THREE.Mesh(mergeGeometries(parts), M.vc()); parts.forEach(p => p.dispose()); this.addMesh(m, { shadow: false }); m.visible = !neuves;
  }
  buildWater() {
    const wm = sharedMat('water', () => { const t = FX.water(); return new THREE.MeshStandardMaterial({ color: 0x3f8c96, map: t, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.86 }); });
    for (const rv of this.rivers) {
      const pts = []; for (let i = 0; i < rv.pts.length - 1; i++) { const [ax, az] = rv.pts[i], [bx, bz] = rv.pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 2); for (let k = 0; k < n; k++) pts.push([lerp(ax, bx, k / n), lerp(az, bz, k / n)]); }
      pts.push(rv.pts[rv.pts.length - 1]);
      const pos = [], uv = [], idx = []; let acc = 0; const W = rv.w + 2.4;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
        if (i > 0) acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        pos.push(pts[i][0] - tz * W, CONFIG.waterY, pts[i][1] + tx * W, pts[i][0] + tz * W, CONFIG.waterY, pts[i][1] - tx * W);
        uv.push(0, acc / 10, 1, acc / 10);
        if (i > 0) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, wm); m.receiveShadow = true; this.group.add(m);
      this.scatterAlong(rv, 'reed', 26);
    }
    for (const b of this.bridges) {
      const p = [], n = Math.floor(b.len / 0.42);
      for (let i = 0; i <= n; i++) p.push(part(new THREE.BoxGeometry(b.w, 0.1, 0.36), i % 2 ? 0x7a5432 : 0x6a4628, { x: b.x, y: b.y - 0.05, z: b.z - b.len / 2 + i * 0.42 }, 0.1));
      for (const s of [-1, 1]) { p.push(part(new THREE.BoxGeometry(0.08, 0.08, b.len), 0x5a3a1c, { x: b.x + s * b.w / 2, y: b.y + 0.75, z: b.z })); for (let i = 0; i <= 5; i++) p.push(part(new THREE.CylinderGeometry(0.06, 0.07, 1.6, 5), 0x5a3a1c, { x: b.x + s * b.w / 2, y: b.y, z: b.z - b.len / 2 + i * b.len / 5 })); }
      const pont = this.addMesh(new THREE.Mesh(merge(p), M.vc()));
      if (b.len === 10.5 && b.w === 2.6) remplacer(this, pont, 'communs:pont', b.x, b.y, b.z);
      this.mapItems.push({ t: 'bridge', x: b.x, z: b.z, r: b.len / 2, w: b.w });
    }
  }
  scatterAlong(rv, kind, n) { const R = this.rnd; for (let i = 0; i < n; i++) { const k = Math.floor(R() * (rv.pts.length - 1)), t = R(); const [ax, az] = rv.pts[k], [bx, bz] = rv.pts[k + 1]; let tx = bx - ax, tz = bz - az; const l = Math.hypot(tx, tz); tx /= l; tz /= l; const side = R() < 0.5 ? -1 : 1, off = rv.w + 0.6 + R() * 1.2; const x = lerp(ax, bx, t) - tz * off * side, z = lerp(az, bz, t) + tx * off * side; if (Math.hypot(x, z) > 70 || this.onBridge(x, z)) continue; this.place(kind, x, z, { s: 0.8 + R() * 0.5, keep: false }); } }
  buildGrass() {
    const n = this.q.grass, R = this.rnd, cols = this.E.grass.map(c => new THREE.Color(c));
    let placed = 0, tries = 0;
    while (placed < n && tries++ < n * 4) {
      const a = R() * Math.PI * 2, rr = Math.sqrt(R()) * 52, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      if (this.pathDist(x, z) < 1.6 || this.inWater(x, z, 0.8)) continue;
      let bad = false; for (const c of this.keep) if (c.r > 1.5 && Math.hypot(x - c.x, z - c.z) < c.r - 0.8) { bad = true; break; } if (bad) continue;
      const c = cols[Math.floor(R() * cols.length)].clone().multiplyScalar(0.85 + R() * 0.3);
      (this.inst.grass ||= []).push({ x, y: this.h(x, z), z, s: 0.7 + R() * 0.7, sy: 0.6 + R() * 0.8, ry: R() * 6.28, c });
      placed++;
    }
  }
  /** Oriente chaque case pour que sa porte reste dégagée et la pose au-dessus du terrain ; intérieurs attribués à tour de rôle */
  preparerCases() {
    const rang = {}, R = CONFIG.playerRadius;
    const libre = c => {
      for (let d = 0.45; d <= 1.5; d += 0.15) {
        const p = c.monde(c.plan.px || 0, c.seuil + d / c.it.s), q = { x: p.x, z: p.z }; this.col.resolve(q, R, true);
        if (Math.hypot(q.x - p.x, q.z - p.z) > 0.03 || !this.walkable(p.x, p.z)) return false;
      }
      return true;
    };
    for (const c of this.cases) {
      const v = c.plan.ints; rang[v[0].nom] = (rang[v[0].nom] ?? -1) + 1; c.int = v[rang[v[0].nom] % v.length];
      const ry = c.it.ry; for (let k = 0; k < 24; k++) { c.it.ry = ry + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.262; if (libre(c)) break; if (k === 23) c.it.ry = ry; }
      let haut = -1e9; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const p = c.monde(i * 0.68, j * 0.55); haut = Math.max(haut, this.h(p.x, p.z)); }
      c.it.y = Math.max(c.it.y, haut + 0.05 - c.plan.sol * c.it.sy);
    }
  }
  flushInstances() {
    this.preparerCases();
    for (const k of ['grass', 'fern', 'bush', 'reed']) if (this.inst[k] && this.cases.length) this.inst[k] = this.inst[k].filter(p => !this.cases.some(c => Math.abs(p.x - c.it.x) < 5 && Math.abs(p.z - c.it.z) < 5 && c.contient(p.x, p.z, k === 'bush' ? 1.8 : 0.8))); // rien ne pousse dans une case ni devant sa porte
    const NOSHADOW = new Set(['grass', 'reed', 'fern']);
    for (const [kind, list] of Object.entries(this.inst)) {
      if (!list.length) continue;
      const geo = KINDS[kind](this.E, mulberry32(kind.length * 977 + this.def.index));
      const im = new THREE.InstancedMesh(geo, WIND_KINDS.has(kind) ? windMat(kind === 'grass' || kind === 'reed' || kind === 'fern' ? 'grass' : 'tree') : M.vc(), list.length);
      const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
      list.forEach((it, i) => {
        q.setFromAxisAngle(_v1.set(0, 1, 0), it.ry); mtx.compose(_v2.set(it.x, it.y, it.z), q, new THREE.Vector3(it.s, it.sy, it.s)); im.setMatrixAt(i, mtx);
        if (it.c instanceof THREE.Color) c.copy(it.c); else c.setScalar(it.c); im.setColorAt(i, c);
      });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere(); im.castShadow = !NOSHADOW.has(kind); im.receiveShadow = true; im.name = 'inst:' + kind;
      const glb = MODELES_MONDE[this.def.id]?.[kind] || MODELES_DECOR[kind];
      const noms = glb && [glb.noms, [glb.nom]].find(l => l?.every(n => n && CopiesModele.possible(n))); // plusieurs noms : variantes attribuées à tour de rôle
      const ouvertes = list.some(it => it.case);
      if (noms || ouvertes) {
        const de = l => l.map((it, i) => [it, i]).filter(([it]) => !it.case).map(([, i]) => i), rang = de(list), tous = list.map((_, i) => i).filter(i => list[i].case);
        const matrice = i => new THREE.Matrix4().fromArray(im.instanceMatrix.array, i * 16), couleur = i => new THREE.Color().fromArray(im.instanceColor.array, i * 3), mul = this.state.settings.quality === 'high' ? 1.8 : 1;
        if (ouvertes) {
          const lot = new CasesModele(list[tous[0]].case.plan, tous.map(i => list[i].case), tous.map(matrice), tous.map(couleur), 24 * mul, 16);
          lot.maillages.forEach(m => this.group.add(m)); this.group.add(lot.obstacle); this.camBlockers.push(lot.obstacle); lot.trier(1, this.engine.camera.position); this.lotsCases.push(lot); this.updaters.push(dt => lot.trier(dt, this.engine.camera.position));
        }
        const mats = rang.map(matrice), cols = rang.map(couleur);
        (noms || []).forEach((nom, v) => {
          const lot = l => l.filter((_, i) => i % noms.length === v); if (!lot(mats).length) return;
          const copies = new CopiesModele(nom, lot(mats), lot(cols), glb.distance * mul, glb.vent ? windMat(glb.vent, true) : null);
          copies.maillages.forEach(m => { m.castShadow = !NOSHADOW.has(kind); this.group.add(m); }); copies.trier(1, this.engine.camera.position);
          this.updaters.push(dt => copies.trier(dt, this.engine.camera.position));
        });
        im.visible = false; // l'ancien volume, invisible, sert encore d'obstacle à la caméra
      }
      this.group.add(im);
      if (this.blockKinds.has(kind)) this.camBlockers.push(im);
    }
  }
  // ---------- 11. Gestion des Griots ----------
  buildGriots() {
    for (const gd of this.def.griots) {
      const hm = makeGriot(gd), [x, z] = gd.pos;
      hm.root.position.set(x, this.h(x, z), z); hm.root.rotation.y = gd.face; this.group.add(hm.root);
      const marker = new THREE.Sprite(new THREE.SpriteMaterial({ map: FX.mark(), depthWrite: false })); marker.scale.setScalar(0.75); marker.position.set(x, hm.root.position.y + 2.35, z); this.group.add(marker);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.25, 32), sharedMat('griotRing', () => new THREE.MeshBasicMaterial({ map: FX.ring(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
      ring.rotation.x = -Math.PI / 2; ring.position.set(x, hm.root.position.y + 0.06, z); this.group.add(ring);
      const proxy = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 2.2, 8), sharedMat('proxy', () => new THREE.MeshBasicMaterial({ visible: false })));
      proxy.position.set(x, hm.root.position.y + 1.1, z); this.group.add(proxy);
      this.col.circle(x, z, 0.5);
      const rec = { kind: 'griot', id: gd.id, def: gd, h: hm, marker, ring, pos: new THREE.Vector3(x, hm.root.position.y, z), talking: false, baseFace: gd.face };
      proxy.userData.rec = rec; this.proxies.push(proxy); this.griots.push(rec); this.interactables.push(rec);
    }
  }
  // ---------- 12. Gestion des objets ----------
  buildObjects() {
    const haloMat = sharedMat('beam', () => new THREE.MeshBasicMaterial({ map: FX.beam(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    const ringMat = sharedMat('ringA', () => new THREE.MeshBasicMaterial({ map: FX.ring(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    for (const od of this.def.objects) {
      const [x, z] = od.pos, y = this.h(x, z);
      const root = new THREE.Group(); root.position.set(x, y, z); this.group.add(root);
      const ped = vcMesh([part(new THREE.CylinderGeometry(0.62, 0.72, 0.36, 10), 0x8a7e70, { y: 0.15 }, 0.08), part(new THREE.CylinderGeometry(0.66, 0.66, 0.06, 10), 0x6e655a, { y: 0.36 }, 0.05), part(new THREE.TorusGeometry(0.64, 0.025, 6, 20), 0xD49A2A, { y: 0.34, rx: Math.PI / 2 }, 0)], M.vc());
      const socle = objetModele('communs:socle', 1, 14); root.add(socle || ped);
      const holder = new THREE.Group(); holder.position.y = 0.4; root.add(holder);
      const model = buildObjectModel(od.id); holder.add(model);
      model.traverse(o => { if (o.isMesh) { o.userData.orig = o.material; o.castShadow = true; } });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 9, 16, 1, true), haloMat); beam.position.y = 4.6; root.add(beam);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.6, 40), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; root.add(ring);
      const lock = new THREE.Sprite(new THREE.SpriteMaterial({ map: FX.lock(), depthWrite: false })); lock.scale.setScalar(0.55); lock.position.y = 2.4; root.add(lock);
      const spk = this.makeSparkles(24); spk.position.y = 0.5; root.add(spk);
      const proxy = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 2.2, 8), MATS.proxy || sharedMat('proxy', () => new THREE.MeshBasicMaterial({ visible: false }))); proxy.position.set(x, y + 1.1, z); this.group.add(proxy);
      this.col.circle(x, z, 0.75);
      const rec = { kind: 'object', id: od.id, def: od, root, holder, model, beam, ring, lock, spk, pos: new THREE.Vector3(x, y, z), status: null, phase: this.rnd() * 6 };
      proxy.userData.rec = rec; this.proxies.push(proxy); this.objects.push(rec); this.interactables.push(rec);
    }
  }
  makeSparkles(n) {
    const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), sp = new Float32Array(n);
    for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 1.6; p[i * 3 + 1] = Math.random() * 3; p[i * 3 + 2] = (Math.random() - 0.5) * 1.6; sp[i] = 0.4 + Math.random() * 0.8; }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.userData.sp = sp;
    const pts = new THREE.Points(g, sharedMat('spark', () => new THREE.PointsMaterial({ map: FX.glow(), size: 0.22, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0xffd27a })));
    pts.frustumCulled = false; return pts;
  }
  refreshObjects() {
    for (const r of this.objects) {
      const st = this.state.collected.has(r.id) ? 'collected' : this.state.isObjectUnlocked(r.id) ? 'unlocked' : 'locked';
      if (st === r.status) continue; r.status = st;
      r.holder.visible = st !== 'collected';
      r.beam.visible = st === 'unlocked'; r.spk.visible = st === 'unlocked'; r.ring.visible = st !== 'locked'; r.lock.visible = st === 'locked';
      r.ring.material = st === 'collected' ? sharedMat('ringDim', () => new THREE.MeshBasicMaterial({ map: FX.ring(), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })) : MATS.ringA;
      r.model.traverse(o => { if (o.isMesh) o.material = st === 'locked' ? M.locked() : o.userData.orig; });
    }
    for (const g of this.griots) { const heard = this.state.heard.has(g.id); g.marker.material.map = heard ? FX.talk() : FX.mark(); g.marker.scale.setScalar(heard ? 0.5 : 0.75); g.ring.visible = !heard; }
  }
  // ---------- Habitants ----------
  buildVillagers() {
    const n = Math.max(0, this.q.villagers - 4), R = this.rnd;
    this.waypoints = this.paths.flat().filter(([x, z]) => Math.hypot(x, z) < 46);
    for (let i = 0; i < n && this.waypoints.length; i++) {
      const v = makeVillager(R, this.def.id), wp = this.waypoints[Math.floor(R() * this.waypoints.length)];
      v.root.position.set(wp[0] + R() * 2, this.h(wp[0], wp[1]), wp[1] + R() * 2); this.group.add(v.root);
      this.villagers.push({ h: v, pos: v.root.position, target: null, wait: R() * 3, face: 0, stuck: 0, last: new THREE.Vector3() });
    }
  }
  buildSkyLife() {
    this.birds = [];
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Group(); const wingG = new THREE.BufferGeometry(); wingG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.15, 0, 0, 0.2, 0.9, 0, 0], 3)); wingG.computeVertexNormals();
      const mat = sharedMat('bird', () => new THREE.MeshBasicMaterial({ color: 0x1e1610, side: THREE.DoubleSide }));
      const aile = geometrieModele('communs:oiseau_aile'), corps = geometrieModele('communs:oiseau_corps'), neuf = aile && corps && M.vcSmooth();
      const l = new THREE.Mesh(neuf ? aile : wingG, neuf || mat), r = new THREE.Mesh(neuf ? aile : wingG, neuf || mat); r.scale.x = -1; b.add(l, r); b.add(new THREE.Mesh(neuf ? corps : new THREE.ConeGeometry(0.08, 0.5, 4).rotateX(Math.PI / 2), neuf || mat));
      b.userData = { l, r, rad: 14 + Math.random() * 22, h: 16 + Math.random() * 10, sp: 0.15 + Math.random() * 0.15, ph: Math.random() * 6, cx: (Math.random() - 0.5) * 30, cz: (Math.random() - 0.5) * 30 };
      b.scale.setScalar(1.4); this.group.add(b); this.birds.push(b);
    }
    this.clouds = [];
    const cm = sharedMat('cloud', () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true, emissive: 0x777777, fog: false }));
    for (let i = 0; i < 9; i++) {
      const parts = []; const R = this.rnd; for (let k = 0; k < 5; k++) parts.push(part(new THREE.IcosahedronGeometry(4 + R() * 4, 0), 0xffffff, { x: k * 5 - 10, y: R() * 2, z: (R() - 0.5) * 6, sy: 0.55 }, 0.04));
      const m = new THREE.Mesh(geometrieModele('communs:nuage_' + 'ab'[i % 2]) || merge(parts), cm); const a = R() * 6.28, d = 90 + R() * 120; m.position.set(Math.cos(a) * d, 70 + R() * 30, Math.sin(a) * d); m.userData.sp = 0.6 + R(); this.group.add(m); this.clouds.push(m);
    }
  }
  buildParticles() {
    const kind = { krou: 'firefly', mande: 'firefly', gour: 'dust', akan: 'dust' }[this.def.id], n = kind === 'firefly' ? 70 : 90;
    const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 40; p[i * 3 + 1] = Math.random() * 5; p[i * 3 + 2] = (Math.random() - 0.5) * 40; }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const mat = new THREE.PointsMaterial({ map: FX.glow(), size: kind === 'firefly' ? 0.28 : 0.16, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.motes = new THREE.Points(g, mat); this.motes.frustumCulled = false; this.motes.userData.kind = kind; this.group.add(this.motes);
    // feu de village
    if (this.fireSpot) {
      const [fx, fz] = this.fireSpot, fy = this.h(fx, fz);
      const stones = []; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; stones.push(part(new THREE.DodecahedronGeometry(0.2, 0), 0x6a645c, { x: Math.cos(a) * 0.6, y: 0.1, z: Math.sin(a) * 0.6 }, 0.15)); }
      for (let i = 0; i < 3; i++) stones.push(part(new THREE.CylinderGeometry(0.07, 0.07, 1.0, 5), 0x4a2e18, { y: 0.15, rz: Math.PI / 2, ry: i * 1.05 }));
      const st = new THREE.Mesh(merge(stones), M.vc()); st.position.set(fx, fy, fz); this.addMesh(st); remplacer(this, st, 'communs:feu', fx, fy, fz, 0, 20);
      const fm = sharedMat('flame', () => new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
      this.flames = []; for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.22 - i * 0.04, 0.8, 6), fm); f.position.set(fx + (i - 1) * 0.12, fy + 0.45, fz + (i % 2) * 0.1); this.group.add(f); this.flames.push(f); }
      this.fireLight = new THREE.PointLight(0xff9a40, 8, 12, 2); this.fireLight.position.set(fx, fy + 1.2, fz); this.group.add(this.fireLight);
      this.col.circle(fx, fz, 0.8);
      const sm = new THREE.SpriteMaterial({ map: FX.glow(), color: 0x9a9a9a, transparent: true, opacity: 0.25, depthWrite: false });
      this.smoke = []; for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(sm); s.userData.t = i / 6; s.userData.base = new THREE.Vector3(fx, fy + 1, fz); this.group.add(s); this.smoke.push(s); }
    }
    this.foyerCase = new THREE.PointLight(0xff9a48, 0, 7, 2); this.group.add(this.foyerCase); // feu de la case où l'on se trouve
    this.halo = new THREE.PointLight(0xffc870, 0, 9, 2); this.group.add(this.halo);
  }
  buildMapLayer() {
    const S = 600, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), sc = S / 120, X = x => (x + 60) * sc, Z = z => (z + 60) * sc;
    g.fillStyle = hex(new THREE.Color(this.E.ground).multiplyScalar(1).getHex()); g.fillRect(0, 0, S, S);
    const grd = g.createRadialGradient(S / 2, S / 2, S * 0.35, S / 2, S / 2, S * 0.5); grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(40,60,20,.55)'); g.fillStyle = grd; g.fillRect(0, 0, S, S);
    g.fillStyle = 'rgba(30,70,25,.55)'; for (let i = 0; i < this.treeDots.length; i += 2) { g.beginPath(); g.arc(X(this.treeDots[i]), Z(this.treeDots[i + 1]), 1.6 * sc, 0, 7); g.fill(); }
    g.strokeStyle = hex(this.E.path); g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 2.6 * sc;
    for (const p of this.paths) { g.beginPath(); p.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.stroke(); }
    g.strokeStyle = '#3f8ec4'; for (const rv of this.rivers) { g.lineWidth = rv.w * 2 * sc; g.beginPath(); rv.pts.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.stroke(); }
    for (const it of this.mapItems) {
      if (it.t === 'hut') { g.fillStyle = '#6a3a1a'; g.beginPath(); g.arc(X(it.x), Z(it.z), it.r * sc, 0, 7); g.fill(); g.fillStyle = '#c9a05a'; g.beginPath(); g.arc(X(it.x), Z(it.z), it.r * sc * 0.55, 0, 7); g.fill(); }
      else if (it.t === 'house') { g.fillStyle = '#7a4a22'; g.fillRect(X(it.x) - 2.2 * sc, Z(it.z) - 2.2 * sc, 4.4 * sc, 4.4 * sc); }
      else if (it.t === 'rect') { g.fillStyle = it.c || '#8a3a1a'; g.fillRect(X(it.x0), Z(it.z0), (it.x1 - it.x0) * sc, (it.z1 - it.z0) * sc); }
      else if (it.t === 'grove') { g.fillStyle = 'rgba(20,60,20,.85)'; g.beginPath(); g.arc(X(it.x), Z(it.z), it.r * sc, 0, 7); g.fill(); g.strokeStyle = '#d4a02a'; g.setLineDash([6, 6]); g.lineWidth = 3; g.stroke(); g.setLineDash([]); }
      else if (it.t === 'place') { g.fillStyle = 'rgba(200,120,60,.6)'; g.beginPath(); g.arc(X(it.x), Z(it.z), it.r * sc, 0, 7); g.fill(); }
      else if (it.t === 'bridge') { g.fillStyle = '#7a5432'; g.fillRect(X(it.x) - it.w / 2 * sc, Z(it.z) - it.r * sc, it.w * sc, it.r * 2 * sc); }
      else if (it.t === 'small') { g.fillStyle = '#5a3a1a'; g.beginPath(); g.arc(X(it.x), Z(it.z), Math.max(2, it.r * sc), 0, 7); g.fill(); }
    }
    g.strokeStyle = 'rgba(30,22,16,.5)'; g.lineWidth = 3; g.setLineDash([10, 8]); g.beginPath(); g.arc(S / 2, S / 2, this.limit * sc, 0, 7); g.stroke(); g.setLineDash([]);
    this.mapCanvas = c; this.mapScale = sc;
  }
  // ---------- Mise à jour par image ----------
  update(dt, player, cam) {
    const t = (this.time += dt);
    const wm = MATS.water; if (wm) wm.map.offset.y -= dt * 0.05;
    for (const g of this.griots) {
      const d = g.pos.distanceTo(player.pos); let face = g.baseFace;
      if (d < 8 || g.talking) face = Math.atan2(player.pos.x - g.pos.x, player.pos.z - g.pos.z);
      g.h.root.rotation.y = angleLerp(g.h.root.rotation.y, face, 1 - Math.exp(-dt * 3));
      g.h.update(dt, { talk: g.talking });
      g.marker.position.y = g.pos.y + 2.35 + Math.sin(t * 2.5) * 0.08; g.marker.visible = !g.talking && d < 40 && !this.hideChars;
      g.ring.material.opacity = 0.6 + 0.4 * Math.sin(t * 3);
    }
    let best = null, bd = 18;
    for (const o of this.objects) {
      if (o.status === 'unlocked') {
        o.holder.position.y = 0.45 + Math.sin(t * 1.6 + o.phase) * 0.08; o.holder.rotation.y += dt * 0.45;
        o.ring.scale.setScalar(1 + Math.sin(t * 2.4 + o.phase) * 0.08); o.beam.material.opacity = 0.8;
        const sp = o.spk.geometry.attributes.position, s = o.spk.geometry.userData.sp; for (let i = 0; i < sp.count; i++) { let y = sp.getY(i) + dt * s[i]; if (y > 3) y = 0; sp.setY(i, y); } sp.needsUpdate = true;
        const d = o.pos.distanceTo(player.pos); if (d < bd) { bd = d; best = o; }
      } else if (o.status === 'locked') o.lock.position.y = 2.4 + Math.sin(t * 2 + o.phase) * 0.06;
    }
    if (this.halo) { if (best) { this.halo.position.set(best.pos.x, best.pos.y + 1.6, best.pos.z); this.halo.intensity = 7 + Math.sin(t * 3) * 1.5; } else this.halo.intensity = 0; }
    // habitants
    for (const v of this.villagers) {
      let speed = 0;
      if (v.wait > 0) v.wait -= dt;
      else {
        if (!v.target) { const cands = this.waypoints.filter(([x, z]) => Math.hypot(x - v.pos.x, z - v.pos.z) < 26); const w = cands[Math.floor(Math.random() * cands.length)] || this.waypoints[0]; v.target = new THREE.Vector3(w[0] + (Math.random() - 0.5) * 3, 0, w[1] + (Math.random() - 0.5) * 3); v.stuck = 0; }
        const dx = v.target.x - v.pos.x, dz = v.target.z - v.pos.z, d = Math.hypot(dx, dz);
        if (d < 0.6 || v.stuck > 3) { v.target = null; v.wait = 2 + Math.random() * 5; }
        else { speed = 1.35; v.pos.x += dx / d * speed * dt; v.pos.z += dz / d * speed * dt; v.face = Math.atan2(dx, dz);
          this.col.resolve(v.pos, 0.35); if (!this.walkable(v.pos.x, v.pos.z)) { v.pos.x -= dx / d * speed * dt; v.pos.z -= dz / d * speed * dt; }
          if (v.pos.distanceToSquared(player.pos) < 0.8) { v.pos.x += (v.pos.x - player.pos.x) * 0.2; v.pos.z += (v.pos.z - player.pos.z) * 0.2; }
          const moved = Math.hypot(v.pos.x - v.last.x, v.pos.z - v.last.z); v.stuck = moved < speed * dt * 0.3 ? v.stuck + dt : Math.max(0, v.stuck - dt); v.last.copy(v.pos); }
      }
      v.pos.y = this.heightAt(v.pos.x, v.pos.z);
      v.h.root.rotation.y = angleLerp(v.h.root.rotation.y, v.face, 1 - Math.exp(-dt * 6));
      const d2 = v.pos.distanceToSquared(player.pos); v.h.root.visible = d2 < 2500;
      if (d2 < 900) v.h.update(dt, { speed }); else if (v.h.root.visible) { v.skip = (v.skip || 0) + dt; if (v.skip > 0.1) { v.h.update(v.skip, { speed }); v.skip = 0; } }
    }
    for (const b of this.birds) { const u = b.userData, a = t * u.sp + u.ph; b.position.set(u.cx + Math.cos(a) * u.rad, u.h + Math.sin(a * 2) * 1.5, u.cz + Math.sin(a) * u.rad); b.rotation.y = -a; const f = Math.sin(t * 9 + u.ph) * 0.6; u.l.rotation.z = f; u.r.rotation.z = -f; }
    for (const c of this.clouds) { c.position.x += c.userData.sp * dt; if (c.position.x > 220) c.position.x = -220; }
    // particules d'ambiance autour du joueur
    if (this.motes) {
      const p = this.motes.geometry.attributes.position, col = this.motes.geometry.attributes.color, ff = this.motes.userData.kind === 'firefly';
      for (let i = 0; i < p.count; i++) {
        let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        x += Math.sin(t * 0.7 + i) * dt * 0.4; z += Math.cos(t * 0.6 + i * 1.3) * dt * 0.4; y += (ff ? Math.sin(t + i) * 0.3 : 0.15) * dt;
        if (Math.abs(x - player.pos.x) > 20) x = player.pos.x + (Math.random() - 0.5) * 38; if (Math.abs(z - player.pos.z) > 20) z = player.pos.z + (Math.random() - 0.5) * 38;
        const gy = this.h(x, z); if (y > gy + 5 || y < gy) y = gy + 0.3 + Math.random() * 1.5;
        p.setXYZ(i, x, y, z);
        const b = ff ? Math.max(0, Math.sin(t * 2.2 + i * 2.7)) * 0.9 : 0.35 + 0.2 * Math.sin(t + i);
        col.setXYZ(i, b * (ff ? 0.8 : 1), b * (ff ? 1 : 0.85), b * (ff ? 0.4 : 0.6));
      }
      p.needsUpdate = true; col.needsUpdate = true;
    }
    if (this.flames) { this.flames.forEach((f, i) => { f.scale.set(1 + Math.sin(t * 13 + i) * 0.12, 0.8 + Math.abs(Math.sin(t * 9 + i * 2)) * 0.5, 1); }); this.fireLight.intensity = 7 + Math.sin(t * 17) * 1.5 + Math.sin(t * 7.3) * 1.2;
      this.smoke.forEach(s => { s.userData.t = (s.userData.t + dt * 0.18) % 1; const k = s.userData.t; s.position.set(s.userData.base.x + Math.sin(k * 6 + t * 0.3) * 0.4, s.userData.base.y + k * 4.5, s.userData.base.z); s.scale.setScalar(0.6 + k * 2.2); s.material.opacity = 0.28 * (1 - k); }); }
    this.updateLiving(dt, t, player);
    for (const fn of this.updaters) fn(dt, t);
  }
  dispose() {
    this.group.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => { if (!m.userData.keep) m.dispose(); }); }
    });
    [...this.griots.map(g => g.h), ...this.villagers.map(v => v.h), ...(this.npcs || []).map(n => n.h)].forEach(h => h.dispose());
    if (this.motes) this.motes.material.dispose();
    this.group.removeFromParent();
  }
}

/* ---------- Bâtiments uniques ---------- */
export function texturedPlane(w, h, key, o = {}) { return mk(wavyPlane(w, h, o.amp ?? 0.03, o.freq ?? 10), M.cloth(key), o); }
function buildLoom(B, x, z, ry, warpColor = 0xe8b030) {
  const p = [], y = B.h(x, z);
  for (const [px, pz] of [[-0.6, -0.5], [0.6, -0.5], [-0.6, 0.5], [0.6, 0.5]]) p.push(part(new THREE.CylinderGeometry(0.05, 0.06, 2.0, 5), 0x5a3a1c, { x: px, y: 1.0, z: pz }));
  p.push(part(new THREE.BoxGeometry(1.35, 0.08, 0.08), 0x5a3a1c, { y: 1.95, z: -0.5 }), part(new THREE.BoxGeometry(1.35, 0.08, 0.08), 0x5a3a1c, { y: 1.95, z: 0.5 }), part(new THREE.BoxGeometry(0.5, 0.35, 0.05), 0x7a5a32, { y: 1.1 }));
  for (let i = 0; i < 9; i++) p.push(part(new THREE.BoxGeometry(0.012, 0.012, 7), i % 3 ? warpColor : 0x2e7d32, { x: -0.15 + i * 0.037, y: 0.95, z: 3.9 }, 0));
  p.push(part(new THREE.BoxGeometry(0.4, 0.3, 0.4), 0x7a7066, { y: 0.15, z: 7.4 }, 0.1), part(new THREE.BoxGeometry(0.5, 0.35, 0.4), 0x6a4426, { y: 0.18, z: -1.1 }, 0.1));
  const m = new THREE.Mesh(merge(p), M.vc()); m.position.set(x, y, z); m.rotation.y = ry; B.addMesh(m);
  const cloth = texturedPlane(0.34, 0.9, 'kita', { amp: 0.005, y: 0.95 }); cloth.rotation.set(-Math.PI / 2, 0, 0); cloth.position.set(0, 0.96, 0.9); m.add(cloth);
  if (B.def.id === 'mande') remplacer(B, m, 'mande:metier', x, y, z, ry, 24);
  if (B.def.id === 'akan') remplacer(B, m, warpColor === 0xc0392b ? 'batiments:metier_rouge' : 'batiments:metier_or', x, y, z, ry, 24);
  B.col.circle(x, z, 0.9); B.keep.push({ x, z, r: 1.6 }); B.mapItems.push({ t: 'small', x, z, r: 0.9 });
}
function buildShed(B, x, z, w, d, ry = 0, roof = 0x9e8a4e) {
  const p = [], y = B.h(x, z);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(part(new THREE.CylinderGeometry(0.08, 0.1, 2.4, 5), 0x5a3a1c, { x: sx * w / 2, y: 1.2, z: sz * d / 2 }));
  p.push(part(new THREE.BoxGeometry(w + 1.2, 0.3, d + 1.2), roof, { y: 2.5 }, 0.15), part(new THREE.BoxGeometry(w + 0.6, 0.3, d + 0.6), roof, { y: 2.75 }, 0.15));
  const m = new THREE.Mesh(merge(p), M.vc()); m.position.set(x, y, z); m.rotation.y = ry; B.addMesh(m, { block: true }); if (B.def.id === 'akan') remplacer(B, m, 'batiments:abri_fil', x, y, z, ry, 30); if (B.def.id === 'gour') remplacer(B, m, 'gour:abri_sculpteur', x, y, z, ry, 30);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const c = Math.cos(ry), s = Math.sin(ry), lx = sx * w / 2, lz = sz * d / 2; B.col.circle(x + lx * c + lz * s, z - lx * s + lz * c, 0.2); }
  B.keep.push({ x, z, r: Math.max(w, d) / 2 + 0.5 }); B.mapItems.push({ t: 'small', x, z, r: Math.max(w, d) / 2 });
  return m;
}
function buildFrame(B, x, z, ry, key) {
  const p = [part(new THREE.CylinderGeometry(0.04, 0.05, 2.0, 5), 0x5a3a1c, { x: -0.7, y: 1.0 }), part(new THREE.CylinderGeometry(0.04, 0.05, 2.0, 5), 0x5a3a1c, { x: 0.7, y: 1.0 }), part(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 5), 0x5a3a1c, { y: 1.95, rz: Math.PI / 2 })];
  const m = new THREE.Mesh(merge(p), M.vc()); m.position.set(x, B.h(x, z), z); m.rotation.y = ry; B.addMesh(m);
  const toile = new THREE.Group(); toile.position.copy(m.position); toile.rotation.y = ry; toile.add(texturedPlane(1.3, 1.45, key, { y: 1.2, amp: 0.04 })); B.group.add(toile); // le tissu reste celui du jeu
  remplacer(B, m, B.def.id + ':cadre', x, m.position.y, z, ry, 20);
  B.col.circle(x, z, 0.6); B.keep.push({ x, z, r: 1.1 });
}
function buildParasol(B, x, z) {
  const y = B.h(x, z), p = [];
  p.push(part(new THREE.CylinderGeometry(0.06, 0.07, 3.6, 6), 0x5a3a1c, { y: 1.8 }));
  p.push(part(new THREE.ConeGeometry(2.4, 1.0, 16, 1, true), 0xb8322a, { y: 3.7 }, 0.05), part(new THREE.CylinderGeometry(2.42, 2.42, 0.45, 16, 1, true), 0xD49A2A, { y: 3.0 }, 0.05));
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28; p.push(part(new THREE.BoxGeometry(0.3, 0.3, 0.04), i % 2 ? 0x234E36 : 0xe8b030, { x: Math.sin(a) * 2.44, y: 2.72, z: Math.cos(a) * 2.44, ry: a }, 0)); }
  p.push(part(new THREE.SphereGeometry(0.2, 10, 8), 0xf0b938, { y: 4.35 }), part(new THREE.ConeGeometry(0.1, 0.4, 6), 0xf0b938, { y: 4.65 }));
  const m = new THREE.Mesh(merge(p), M.vcSmooth()); m.position.set(x, y, z); B.addMesh(m); remplacer(B, m, 'batiments:parasol', x, y, z);
  const rug = texturedPlane(3.2, 3.2, 'kita', { amp: 0.0 }); rug.rotation.x = -Math.PI / 2; rug.position.set(x, y + 0.04, z); rug.material = M.cloth('kita'); rug.receiveShadow = true; rug.castShadow = false; B.group.add(rug);
}

/** Remplace un volume généré par un modèle Blender ; l'ancien reste, invisible, comme obstacle de la caméra. Sans modèle, rien ne change. */
function remplacer(B, ancien, nom, x, y, z, ry = 0, distance = 40) {
  const m = objetModele(nom, 1, distance); if (!m) return;
  m.position.set(x, y, z); m.rotation.y = ry; B.group.add(m); ancien.visible = false;
}

/* ---------- Architectes des quatre mondes ---------- */
const BUILDERS = {
  akan(B) {
    const E = B.E;
    // Palais royal
    const px = 0, pz = -35, py = B.h(px, pz), p = [];
    p.push(part(new THREE.BoxGeometry(28, 1.2, 12), 0x9a4a24, { y: 0.4 }, 0.04));
    for (let i = 0; i < 4; i++) p.push(part(new THREE.BoxGeometry(7 - i * 0.6, 0.3, 0.8), 0xb8622e, { y: 0.15 + i * 0.3, z: 6.4 + (3 - i) * 0.8 - 0.4 }, 0.03));
    p.push(part(new THREE.BoxGeometry(24, 5, 8), 0xd8a468, { y: 3.5 }, 0.03), part(new THREE.BoxGeometry(24.4, 0.6, 8.4), 0x8a3a1a, { y: 1.3 }, 0.03), part(new THREE.BoxGeometry(24.4, 0.5, 8.4), 0x8a3a1a, { y: 6.0 }, 0.03));
    for (let i = 0; i < 10; i++) p.push(part(new THREE.CylinderGeometry(0.38, 0.42, 4.6, 10), 0xf2e2c2, { x: -10.8 + i * 2.4, y: 3.5, z: 4.4 }, 0.03), part(new THREE.BoxGeometry(0.9, 0.3, 0.9), 0xD49A2A, { x: -10.8 + i * 2.4, y: 5.9, z: 4.4 }, 0.02));
    for (let i = 0; i < 22; i++) p.push(part(new THREE.BoxGeometry(0.4, 0.4, 0.06), i % 2 ? 0xD49A2A : 0x1E1610, { x: -10.5 + i * 1.0, y: 2.0, z: 4.02, rz: Math.PI / 4 }, 0));
    p.push(gable(26, 11.5, 3.2, 0x6e3e1e, { y: 6.2 }), part(new THREE.BoxGeometry(26.3, 0.25, 0.4), 0xD49A2A, { y: 9.4 }, 0));
    p.push(part(new THREE.BoxGeometry(7, 3.2, 9.4), 0xc8884e, { y: 7.6 }, 0.03), part(new THREE.ConeGeometry(5.6, 3.6, 4), 0x6e3e1e, { y: 11.0, ry: Math.PI / 4 }, 0.05), part(new THREE.SphereGeometry(0.5, 10, 8), 0xf0b938, { y: 13.0 }, 0), part(new THREE.ConeGeometry(0.3, 1.1, 6), 0xf0b938, { y: 13.8 }, 0));
    for (const sx of [-12, 12]) p.push(part(new THREE.ConeGeometry(0.35, 1.2, 6), 0xf0b938, { x: sx, y: 9.9 }, 0));
    p.push(part(new THREE.BoxGeometry(3.2, 3.6, 0.2), 0x3a1d0c, { y: 3.0, z: 4.05 }, 0), part(new THREE.BoxGeometry(3.6, 0.4, 0.3), 0xD49A2A, { y: 4.9, z: 4.1 }, 0));
    const palace = new THREE.Mesh(merge(p), M.vc()); palace.position.set(px, py, pz); B.addMesh(palace, { block: true }); remplacer(B, palace, 'batiments:palais', px, py, pz, 0, 60);
    B.col.box(-14, pz - 6, 14, pz + 5.2); B.mapItems.push({ t: 'rect', x0: -14, z0: pz - 6, x1: 14, z1: pz + 6, c: '#9a3a1a' }); B.keep.push({ x: 0, z: pz, r: 15 });
    // bannières kita
    for (const sx of [-5, 5]) { const pole = mk(new THREE.CylinderGeometry(0.07, 0.08, 6, 6), M.wood(), { x: sx, y: py + 3, z: pz + 9.6 }); B.addMesh(pole); const ban = texturedPlane(1.2, 3.4, 'kita', { x: sx + 0.65, y: py + 4.1, z: pz + 9.6, amp: 0.06, freq: 4 }); ban.rotation.y = Math.PI / 2 * 0; B.addMesh(ban); B.col.circle(sx, pz + 9.6, 0.2); }
    // cour : murets
    const wallP = [], wy = 0.75, wc = 0xb8622e;
    const wall = (x0, z0, x1, z1) => { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, l = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0); wallP.push(part(new THREE.BoxGeometry(0.6, 1.5, l), wc, { x: cx, y: B.h(cx, cz) + wy - 0.05, z: cz, ry }, 0.05), part(new THREE.BoxGeometry(0.75, 0.15, l), 0xD49A2A, { x: cx, y: B.h(cx, cz) + 1.5, z: cz, ry }, 0)); B.col.box(Math.min(x0, x1) - 0.3, Math.min(z0, z1) - 0.3, Math.max(x0, x1) + 0.3, Math.max(z0, z1) + 0.3); B.mapItems.push({ t: 'rect', x0: Math.min(x0, x1) - 0.3, z0: Math.min(z0, z1) - 0.3, x1: Math.max(x0, x1) + 0.3, z1: Math.max(z0, z1) + 0.3, c: '#7a3a1a' }); };
    wall(-16, -29, -16, -12); wall(16, -29, 16, -12); wall(-16, -12, -3.6, -12); wall(3.6, -12, 16, -12);
    const murets = B.addMesh(new THREE.Mesh(merge(wallP), M.vc()), { block: true });
    for (const s of [-1, 1]) { remplacer(B, murets, 'batiments:muret17', s * 16, B.h(s * 16, -20.5), -20.5, Math.PI / 2); remplacer(B, murets, 'batiments:muret12', s * 9.8, B.h(s * 9.8, -12), -12); }
    for (const sx of [-3.6, 3.6]) { const tp = vcMesh([part(new THREE.BoxGeometry(1.0, 2.6, 1.0), 0x9a4a24, { y: 1.3 }), part(new THREE.ConeGeometry(0.4, 0.8, 4), 0xf0b938, { y: 3.0, ry: Math.PI / 4 })], M.vc()); tp.position.set(sx, B.h(sx, -12), -12); B.addMesh(tp); remplacer(B, tp, 'batiments:entree', sx, B.h(sx, -12), -12); }
    B.mapItems.push({ t: 'place', x: 0, z: -20, r: 7 });
    buildParasol(B, 0, -21);
    // maison du trésor (dja)
    // atelier de tissage (Kita)
    buildLoom(B, -18, 0, 0.3); buildLoom(B, -23, 7.5, -0.2, 0xc0392b);
    buildShed(B, -28, 4, 3.4, 3.0, 0.2, E.roof);
    // place cérémonielle et arbre à palabres
    B.place('baobab', 27, -3, { s: 1.15, col: 1.5, tree: true, ry: 1 }); B.mapItems.push({ t: 'place', x: 22, z: 1, r: 7 });
    B.place('log', 21, -5, { ry: 0.2, col: 0.4, keep: false }); B.place('log', 25, 8, { ry: 1.4, col: 0.4, keep: false });
    for (let i = 0; i < 5; i++) B.place('djembe', 16 + i * 0.9, 6.5 - (i % 2) * 0.6, { ry: i, keep: false });
    // marché
    [[10, 22, 0.2], [14, 18, 1.2], [12, 27, 2.0], [-8, 20, 0.4]].forEach(([x, z, ry]) => B.tryPlace('stall', x, z, 1.3, { ry, col: 1.2, map: 'small' }));
    // étalages bas sur nattes (Blender seulement) : simple décor, sans collision ni effet sur le placement du reste
    [['vivres', 11.7, 21.9, 0.5], ['poterie', 8.1, 20.4, -0.5], ['poterie', 14.1, 22.2, 0.6], ['vivres', 8.4, 22.8, -0.2]].forEach(([n, x, z, ry]) => { const m = objetModele('batiments:sol_' + n, 1, 30); if (m) { m.position.set(x, B.h(x, z) + 0.02, z); m.rotation.y = ry; B.group.add(m); } });
    // maisons du village
    const houses = [[-9, 14], [9, 13], [-10, 25], [10, 32], [-15, 32], [16, 36], [-20, 18], [21, 11], [-6, 41], [-30, 14], [-34, 24], [29, 22], [33, 9], [-24, 30], [24, 30], [-38, 4], [37, -10], [-36, -8], [30, -24], [-18, -24], [6, 44], [-14, 44]];
    houses.forEach(([x, z]) => B.tryPlace('houseRect', x, z, 2.4, { ry: Math.atan2(-x, -z) + (B.rnd() - 0.5) * 0.3, col: 2.3, map: 'house', block: true }));
    for (let i = 0; i < 14; i++) { const a = B.rnd() * 6.28, r = 36 + B.rnd() * 9; B.tryPlace('houseRect', Math.cos(a) * r, Math.sin(a) * r, 2.4, { ry: B.rnd() * 6.28, col: 2.3, map: 'house', block: true }); }
    // décor
    B.scatter('jar', 14, { rMax: 40, r: 0.5, col: 0.35, s: [0.8, 1.2] }); B.scatter('mortar', 8, { rMax: 38, r: 0.5, col: 0.3 });
    B.fireSpot = [-4, 18]; B.keep.push({ x: -4, z: 18, r: 1.5 });
  },
  gour(B) {
    const E = B.E, [gx, gz, gr] = B.def.sacredGrove;
    // bois sacré : limite matérialisée et infranchissable
    B.col.circle(gx, gz, gr); B.keep.push({ x: gx, z: gz, r: gr + 0.5 }); B.mapItems.push({ t: 'grove', x: gx, z: gz, r: gr });
    for (let i = 0; i < 22; i++) { const a = i / 22 * 6.28, x = gx + Math.cos(a) * (gr + 0.3), z = gz + Math.sin(a) * (gr + 0.3); B.place('stake', x, z, { ry: -a, keep: false, s: 1 }); }
    for (let i = 0; i < 70; i++) { const a = B.rnd() * 6.28, r = Math.sqrt(B.rnd()) * (gr - 1); B.place(['karite', 'tropical', 'mango', 'kapok'][i % 4], gx + Math.cos(a) * r, gz + Math.sin(a) * r, { s: 0.9 + B.rnd() * 0.4, keep: false, tree: true }); }
    // atelier du peintre et toiles
    buildFrame(B, 30.5, 8.6, -0.9, 'korhogo');
    // atelier du sculpteur
    buildShed(B, 20, -21, 3.4, 3.4, -0.3, E.roof);
    B.place('log', 17, -22, { ry: 0.4, col: 0.4, keep: false }); B.place('log', 22.5, -24, { ry: 1.7, col: 0.4, keep: false });
    // greniers
    [[-21, 26], [-24.5, 22.5], [-19.5, 30], [-25, 28], [-15.5, 27.5]].forEach(([x, z]) => B.tryPlace('granary', x, z, 1.0, { col: 1.0, map: 'hut', block: true, s: 1 + B.rnd() * 0.15 }));
    // concessions de cases rondes
    const comp = [[8, 22], [-10, 6], [10, -4], [-6, 34], [16, 30], [-24, 8], [30, -6], [-36, 12], [36, 22], [4, -26], [-12, -32], [8, 40]];
    comp.forEach(([cx, cz]) => { for (let k = 0; k < 4; k++) { const a = k * 1.57 + B.rnd(), r = 3.6 + B.rnd() * 1.5; B.tryPlace(B.rnd() < 0.6 ? 'hutPainted' : 'hutRound', cx + Math.cos(a) * r, cz + Math.sin(a) * r, 1.8, { col: 1.7, map: 'hut', block: true, s: 0.9 + B.rnd() * 0.2, ry: Math.atan2(cx - (cx + Math.cos(a) * r), cz - (cz + Math.sin(a) * r)) }); } });
    B.place('baobab', -6, 13, { s: 1.2, col: 1.6, tree: true }); B.mapItems.push({ t: 'place', x: 0, z: 9, r: 6 });
    B.scatter('termite', 14, { rMin: 15, rMax: 48, r: 1, col: 0.8, s: [0.7, 1.3] });
    B.scatter('jar', 12, { rMax: 40, r: 0.5, col: 0.35 }); B.scatter('mortar', 10, { rMax: 40, r: 0.5, col: 0.3 });
    B.fireSpot = [3, 13]; B.keep.push({ x: 3, z: 13, r: 1.5 });
  },
  mande(B) {
    const E = B.E;
    B.place('mango', -8, 4, { s: 1.3, col: 1.0, tree: true }); B.mapItems.push({ t: 'place', x: 0, z: 1, r: 7 });
    for (let i = 0; i < 3; i++) B.place('log', -6 + i * 2.6, 7.5, { ry: 0.1 * i, col: 0.35, keep: false });
    // case des masques au pied de la montagne
    B.place('hutRound', -28, -27, { sacree: true, s: 1.1, col: 1.8, map: 'hut', block: true, ry: 0.7 });
    for (let i = 0; i < 9; i++) { const a = 0.3 + i * 0.5; B.place('stake', -28 + Math.cos(a) * 4.2, -27 + Math.sin(a) * 4.2, { ry: -a, keep: false, s: 0.8 }); }
    // place de danse du Zaouli
    B.mapItems.push({ t: 'place', x: 25, z: -7, r: 6 });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(5.5, 32), new THREE.MeshStandardMaterial({ color: 0xa8582a, roughness: 1 })); disc.rotation.x = -Math.PI / 2; disc.position.set(25, B.h(25, -7) + 0.06, -7); disc.receiveShadow = true; B.group.add(disc); remplacer(B, disc, 'mande:place_danse', 25, B.h(25, -7), -7);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + 0.4; B.place('djembe', 25 + Math.cos(a) * 6.3, -7 + Math.sin(a) * 6.3, { col: 0.35, keep: false }); }
    B.place('log', 31.5, -3, { ry: 0.9, col: 0.4, keep: false }); B.place('log', 19, -12, { ry: 2.2, col: 0.4, keep: false });
    // tisserands de l'autre rive
    B.tryPlace('hutRound', -13, 45, 1.8, { col: 1.7, map: 'hut', block: true, ry: 2.6 });
    buildLoom(B, -2, 42, 1.3, 0x2a4a9a);
    [[-11, 39.5], [-10, 40.6], [-12, 41]].forEach(([x, z]) => B.place('jar', x, z, { s: 1.1, col: 0.4, keep: false, color: 0.45 }));
    // rizières
    for (const [x, z, w, d] of [[22, 22, 9, 4], [-28, 16, 10, 4], [32, 25, 6, 3]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d, 1, 1), new THREE.MeshStandardMaterial({ color: 0x8fc04a, roughness: 0.6 })); m.rotation.x = -Math.PI / 2; m.position.set(x, B.h(x, z) + 0.08, z); m.receiveShadow = true; B.group.add(m); remplacer(B, m, `mande:riz_${w}x${d}`, x, B.h(x, z) + 0.05, z, 0, 26); }
    // villages
    const comp = [[12, 10], [-14, 12], [12, -14], [-6, -14], [-20, -4], [20, 8], [-32, 4], [34, -20], [-36, -14], [6, 22], [-18, 24]];
    comp.forEach(([cx, cz]) => { for (let k = 0; k < 3; k++) { const a = k * 2.1 + B.rnd(), r = 3.4 + B.rnd() * 1.4, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; B.tryPlace('hutRound', x, z, 1.8, { col: 1.7, map: 'hut', block: true, s: 0.9 + B.rnd() * 0.2, ry: Math.atan2(cx - x, cz - z) }); } });
    B.scatter('rock', 26, { rMin: 20, rMax: 48, r: 1, col: 0.8, s: [0.8, 2.0] });
    B.scatter('jar', 10, { rMax: 36, r: 0.5, col: 0.35 });
    B.fireSpot = [6, 7]; B.keep.push({ x: 6, z: 7, r: 1.5 });
  },
  krou(B) {
    const E = B.E;
    // village de la clairière
    for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28 + 0.2, r = 12 + (i % 2) * 2.5, x = Math.cos(a) * r, z = 2 + Math.sin(a) * r; B.tryPlace('houseKrou', x, z, 2.4, { ry: Math.atan2(-x, 2 - z), col: 2.3, map: 'house', block: true }); }
    B.mapItems.push({ t: 'place', x: 0, z: 1, r: 8 });
    B.tryPlace('houseKrou', -20.5, 14, 2.4, { ry: 2.6, col: 2.3, map: 'house', block: true });
    buildFrame(B, -23.5, 10.5, 1.0, 'raphia'); buildFrame(B, -17, 6, -0.2, 'raphia');
    // clairière des masques wè
    B.tryPlace('hutRound', 30.5, -13.5, 1.8, { sacree: true, col: 1.7, map: 'hut', block: true, ry: -2.4 });
    for (let i = 0; i < 7; i++) { const a = -2.4 + i * 0.5; B.place('stake', 27 + Math.cos(a) * 7, -17 + Math.sin(a) * 7, { ry: -a, keep: false, s: 0.8 }); }
    // fromager géant près de la rivière + pirogue
    B.place('kapok', -34, -23, { s: 1.2, col: 1.2, tree: true });
    const pir = objetModele('krou:pirogue', 1, 30) || vcMesh([part(new THREE.CylinderGeometry(0.5, 0.5, 5, 10, 1, true, 0, Math.PI), 0x5a3a1c, { rz: Math.PI / 2, rx: Math.PI, sz: 0.7 }, 0.08), part(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 4), 0x8a6a40, { y: 0.3, rz: 1.2, z: 0.3 })], M.vc());
    pir.position.set(-41.2, CONFIG.waterY + 0.35, -30); pir.rotation.y = 0.3; B.group.add(pir);
    B.updaters.push((dt, t) => { pir.position.y = CONFIG.waterY + 0.3 + Math.sin(t * 1.3) * 0.04; pir.rotation.z = Math.sin(t * 0.9) * 0.03; });
    B.scatter('jar', 10, { rMax: 16, r: 0.5, col: 0.35, center: [0, 2] }); B.scatter('mortar', 6, { rMax: 15, r: 0.5, col: 0.3, center: [0, 2] });
    B.fireSpot = [-1, 6]; B.keep.push({ x: -1, z: 6, r: 1.5 });
  },
};
const VEGETATION = {
  akan(B) {
    const m = B.q.treeMul;
    B.scatter('mango', 26 * m, { rMin: 8, rMax: 46, col: 0.4, r: 2.2, tree: true, s: [0.85, 1.2] });
    B.scatter('palm', 30 * m, { rMin: 8, rMax: 48, col: 0.3, r: 1.2, tree: true, s: [0.9, 1.25] });
    B.scatter('baobab', 5 * m, { rMin: 20, rMax: 46, col: 1.4, r: 3, tree: true });
    B.scatter('tropical', 40 * m, { rMin: 47, rMax: 85, r: 2.5, tree: true, s: [0.9, 1.3], avoidPaths: false });
    B.scatter('palm', 30 * m, { rMin: 47, rMax: 85, r: 1.5, tree: true, avoidPaths: false });
    B.scatter('bush', 50 * m, { rMin: 6, rMax: 50, r: 1, s: [0.7, 1.3] });
  },
  gour(B) {
    const m = B.q.treeMul;
    B.scatter('karite', 34 * m, { rMin: 8, rMax: 47, col: 0.35, r: 2, tree: true, s: [0.8, 1.2] });
    B.scatter('acacia', 18 * m, { rMin: 12, rMax: 48, col: 0.3, r: 2.4, tree: true });
    B.scatter('baobab', 6 * m, { rMin: 18, rMax: 46, col: 1.4, r: 3, tree: true });
    B.scatter('karite', 40 * m, { rMin: 47, rMax: 90, r: 2, tree: true, avoidPaths: false });
    B.scatter('acacia', 30 * m, { rMin: 47, rMax: 90, r: 2, tree: true, avoidPaths: false });
    B.scatter('bush', 60 * m, { rMin: 6, rMax: 50, r: 1, s: [0.6, 1.1] });
  },
  mande(B) {
    const m = B.q.treeMul;
    B.scatter('tropical', 40 * m, { rMin: 12, rMax: 47, col: 0.45, r: 2.4, tree: true, s: [0.8, 1.15] });
    B.scatter('palm', 34 * m, { rMin: 8, rMax: 48, col: 0.3, r: 1.2, tree: true });
    B.scatter('mango', 16 * m, { rMin: 10, rMax: 46, col: 0.4, r: 2.2, tree: true });
    B.scatter('banana', 20 * m, { rMin: 8, rMax: 40, col: 0.25, r: 1, s: [0.8, 1.2] });
    B.scatter('tropical', 70 * m, { rMin: 47, rMax: 85, r: 2.4, tree: true, avoidPaths: false });
    B.scatter('bush', 70 * m, { rMin: 6, rMax: 50, r: 1 });
    B.scatter('fern', 50 * m, { rMin: 6, rMax: 50, r: 0.8 });
  },
  krou(B) {
    const m = B.q.treeMul, outside = (x, z) => !B.def.clearings.some(([cx, cz, cr]) => Math.hypot(x - cx, z - cz) < cr);
    B.scatter('kapok', 18 * m, { rMin: 10, rMax: 47, col: 0.75, r: 3.5, tree: true, inside: outside, s: [0.8, 1.1] });
    B.scatter('tropical', 140 * m, { rMin: 8, rMax: 47, col: 0.42, r: 1.9, tree: true, inside: outside, s: [0.8, 1.2], pathPad: 1.2 });
    B.scatter('palm', 40 * m, { rMin: 8, rMax: 48, col: 0.3, r: 1, tree: true, inside: outside });
    B.scatter('banana', 50 * m, { rMin: 4, rMax: 47, col: 0.25, r: 0.9, s: [0.8, 1.3], pathPad: 1.0 });
    B.scatter('tropical', 120 * m, { rMin: 47, rMax: 82, r: 2, tree: true, avoidPaths: false });
    B.scatter('kapok', 18 * m, { rMin: 50, rMax: 85, r: 3, tree: true, avoidPaths: false });
    B.scatter('fern', 160 * m, { rMin: 4, rMax: 50, r: 0.7, inside: outside, pathPad: 0.8 });
    B.scatter('bush', 90 * m, { rMin: 4, rMax: 50, r: 0.9, inside: outside, pathPad: 1.0 });
  },
};

/* =====================================================================
   9. DÉPLACEMENTS — contrôleur du joueur (clavier, joystick, clic au sol)
   ===================================================================== */
export class Player {
  constructor(tunic) {
    this.h = makePlayer(tunic); this.pos = this.h.root.position; this.vel = new THREE.Vector2(); this.facing = 0; this.vy = 0; this.grounded = true;
    this.target = null; this.onArrive = null; this.stuck = 0; this.frozen = false; this.speed = 0; this.turnRate = 0;
  }
  spawn(world, x, z, facing) { this.pos.set(x, world.heightAt(x, z), z); this.facing = facing; this.h.root.rotation.y = facing; this.vel.set(0, 0); this.target = null; this.onArrive = null; }
  moveTo(x, z, onArrive, radius = 0.4) { this.target = new THREE.Vector2(x, z); this.onArrive = onArrive || null; this.arriveR = radius; this.stuck = 0; }
  update(dt, input, yaw, world) {
    let ix = 0, iz = 0;
    if (!this.frozen) {
      const k = input.keys;
      if (k.has('KeyW') || k.has('ArrowUp')) iz += 1; if (k.has('KeyS') || k.has('ArrowDown')) iz -= 1;
      if (k.has('KeyA') || k.has('ArrowLeft')) ix -= 1; if (k.has('KeyD') || k.has('ArrowRight')) ix += 1;
      ix += input.joy.x; iz += input.joy.y;
    }
    let mag = Math.min(1, Math.hypot(ix, iz)), mx = 0, mz = 0;
    if (mag > 0.08) { this.target = null; this.onArrive = null; const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw); mx = fx * iz + rx * ix; mz = fz * iz + rz * ix; const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l; }
    else mag = 0;
    let running = (input.run || input.keys.has('ShiftLeft') || input.keys.has('ShiftRight')) && !this.frozen;
    if (this.target && !this.frozen) {
      const dx = this.target.x - this.pos.x, dz = this.target.y - this.pos.z, d = Math.hypot(dx, dz);
      if (d < (this.arriveR || 0.4)) { const cb = this.onArrive; this.target = null; this.onArrive = null; if (cb) cb(); }
      else { mx = dx / d; mz = dz / d; mag = 1; if (d > 9) running = true; }
    }
    const sp = mag * (running ? CONFIG.runSpeed : CONFIG.walkSpeed);
    this.vel.x = damp(this.vel.x, mx * sp, 12, dt); this.vel.y = damp(this.vel.y, mz * sp, 12, dt);
    if (this.frozen) this.vel.multiplyScalar(Math.exp(-dt * 10));
    const ox = this.pos.x, oz = this.pos.z;
    let nx = ox + this.vel.x * dt, nz = oz + this.vel.y * dt;
    if (!world.walkable(nx, nz)) { if (world.walkable(nx, oz)) nz = oz; else if (world.walkable(ox, nz)) nx = ox; else { nx = ox; nz = oz; } }
    this.pos.x = nx; this.pos.z = nz;
    world.col.resolve(this.pos, CONFIG.playerRadius, true);
    if (!world.walkable(this.pos.x, this.pos.z)) { this.pos.x = ox; this.pos.z = oz; }
    const r = Math.hypot(this.pos.x, this.pos.z); if (r > world.limit) { this.pos.x *= world.limit / r; this.pos.z *= world.limit / r; }
    const moved = Math.hypot(this.pos.x - ox, this.pos.z - oz); this.speed = moved / Math.max(dt, 1e-4);
    if (this.target) { this.stuck = moved < sp * dt * 0.25 ? this.stuck + dt : 0; if (this.stuck > 0.6) { this.target = null; this.onArrive = null; } }
    // orientation
    const prevF = this.facing;
    if (Math.hypot(this.vel.x, this.vel.y) > 0.3) this.facing = angleLerp(this.facing, Math.atan2(this.vel.x, this.vel.y), 1 - Math.exp(-dt * 12));
    this.turnRate = Math.abs(((this.facing - prevF + Math.PI * 3) % (Math.PI * 2)) - Math.PI) / Math.max(dt, 1e-4);
    // saut et gravité
    const ground = world.heightAt(this.pos.x, this.pos.z);
    if (input.jump && this.grounded && !this.frozen) { this.vy = CONFIG.jumpSpeed; this.grounded = false; input.jump = false; this.onJump && this.onJump(); }
    input.jump = false;
    if (!this.grounded || this.vy > 0) { this.vy -= CONFIG.gravity * dt; this.pos.y += this.vy * dt; if (this.pos.y <= ground) { this.pos.y = ground; this.vy = 0; this.grounded = true; } }
    else { if (this.pos.y - ground > 0.45) this.grounded = false; else this.pos.y = damp(this.pos.y, ground, 25, dt); }
    this.h.root.rotation.y = this.facing;
    this.h.update(dt, { speed: this.speed > 0.2 ? this.speed : 0, run: running && this.speed > 4.5, air: !this.grounded, turn: this.turnRate > 2.5 && this.speed < 0.6 && !this.danse, act: this.danse && this.speed < 0.3 ? 'danse' : null });
  }
}

/* =====================================================================
   8. GESTION DE LA CAMÉRA — orbite trois-quarts plongeante, lissée,
      anti-traversée d'obstacles
   ===================================================================== */
export class CameraRig {
  constructor(camera) {
    this.cam = camera; const C = CONFIG.camera; this.yaw = 0; this.pitch = C.pitch; this.dist = C.dist; this.cur = C.dist; this.targetYaw = null;
    this.pos = new THREE.Vector3(); this.look = new THREE.Vector3(); this.ray = new THREE.Raycaster(); this.blockers = []; this.head = new THREE.Vector3(); this.dir = new THREE.Vector3();
  }
  rotate(dx, dy, sens = 1) { this.yaw -= dx * 0.0055 * sens; this.pitch = clamp(this.pitch + dy * 0.004 * sens, CONFIG.camera.minPitch, CONFIG.camera.maxPitch); this.targetYaw = null; }
  zoom(f) { this.dist = clamp(this.dist * f, CONFIG.camera.minDist, CONFIG.camera.maxDist); }
  recenter(facing) { this.targetYaw = facing + Math.PI; this.pitch = CONFIG.camera.pitch; }
  snap(player, world) { this.update(1, player, world, true); }
  update(dt, player, world, instant = false) {
    if (this.targetYaw !== null) { this.yaw = angleLerp(this.yaw, this.targetYaw, 1 - Math.exp(-dt * 6)); if (Math.abs(Math.sin((this.yaw - this.targetYaw) / 2)) < 0.004) this.targetYaw = null; }
    this.head.set(player.pos.x, player.pos.y + 1.45, player.pos.z);
    // intérieur (bâtiment, musée) : caméra plus haute et plus proche, toit masqué
    this.ik = instant ? (this.interior ? 1 : 0) : damp(this.ik || 0, this.interior ? 1 : 0, 4, dt);
    const pitch = lerp(this.pitch, Math.max(this.pitch, this.plongee || 0.9), this.ik);
    this.dir.set(Math.sin(this.yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(this.yaw) * Math.cos(pitch));
    let d = lerp(this.dist, Math.min(this.dist, this.plongee > 1 ? 5.4 : 7), this.ik);
    if (this.blockers.length && this.ik < 0.5) { this.ray.set(this.head, this.dir); this.ray.far = d; const hit = this.ray.intersectObjects(this.blockers, false).find(t => !world.caseOuverte || t.object.userData.cases?.[t.instanceId] !== world.caseOuverte); if (hit) d = Math.max(1.2, hit.distance - 0.35); }
    this.cur = instant ? d : (d < this.cur ? damp(this.cur, d, 18, dt) : damp(this.cur, d, 3, dt));
    const des = _v1.copy(this.head).addScaledVector(this.dir, this.cur);
    const gy = world.heightAt(des.x, des.z) + 0.6; if (des.y < gy) des.y = gy;
    if (instant) { this.pos.copy(des); this.look.copy(this.head); }
    else { this.pos.lerp(des, 1 - Math.exp(-dt * 10)); this.look.lerp(this.head, 1 - Math.exp(-dt * 12)); }
    this.cam.position.copy(this.pos); this.cam.lookAt(this.look);
  }
}

/* ---------- Effets de particules (découverte) ---------- */
export class Bursts {
  constructor(scene) { this.scene = scene; this.list = []; }
  spawn(pos, n = 140, color = 0xffd36a) {
    const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), v = [];
    for (let i = 0; i < n; i++) { p[i * 3] = pos.x; p[i * 3 + 1] = pos.y; p[i * 3 + 2] = pos.z; const a = Math.random() * 6.28, e = Math.random() * 1.2 + 0.2, s = 2 + Math.random() * 4; v.push(Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s + 2, Math.sin(a) * Math.cos(e) * s); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.PointsMaterial({ map: FX.glow(), size: 0.32, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; this.scene.add(pts); this.list.push({ pts, v, t: 0 });
  }
  update(dt) {
    for (let k = this.list.length - 1; k >= 0; k--) {
      const b = this.list[k]; b.t += dt; const p = b.pts.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) { b.v[i * 3 + 1] -= 4 * dt; p.setXYZ(i, p.getX(i) + b.v[i * 3] * dt, p.getY(i) + b.v[i * 3 + 1] * dt, p.getZ(i) + b.v[i * 3 + 2] * dt); }
      p.needsUpdate = true; b.pts.material.opacity = Math.max(0, 1 - b.t / 1.8);
      if (b.t > 1.8) { b.pts.geometry.dispose(); b.pts.material.dispose(); b.pts.removeFromParent(); this.list.splice(k, 1); }
    }
  }
  clear() { this.list.forEach(b => { b.pts.geometry.dispose(); b.pts.material.dispose(); b.pts.removeFromParent(); }); this.list = []; }
}

/* ---------- Vent : déformation des sommets dans le shader ---------- */
export const WIND = { time: { value: 0 } };
// Modèles Blender qui remplacent un décor généré, monde par monde (distance : passage à la version allégée)
const MODELES_MONDE = { akan: { houseRect: { nom: 'case', distance: 26 }, stall: { noms: ['batiments:etal_vivres', 'batiments:etal_tissus', 'batiments:etal_poterie'], nom: 'decor:stall', distance: 18 } },
  gour: { hutRound: { nom: 'gour:case', distance: 24 }, hutPainted: { nom: 'gour:case_peinte', distance: 24 }, granary: { nom: 'gour:grenier', distance: 22 }, baobab: { nom: 'decor:baobab_sec', distance: 32, vent: 'tree' }, bush: { nom: 'decor:bush_sec', distance: 14, vent: 'tree' } },
  mande: { hutRound: { nom: 'mande:case', distance: 24 } }, krou: { houseKrou: { nom: 'krou:maison', distance: 26 }, hutRound: { nom: 'krou:case', distance: 24 } } }; // feuillages secs de la savane du Nord
// Décor partagé par les quatre mondes : distance (m) de passage à la version allégée
const MODELES_DECOR = { mango: { nom: 'manguier', distance: 24, vent: 'tree' } };
for (const [k, distance] of Object.entries({ baobab: 32, palm: 24, tropical: 28, kapok: 38, acacia: 26, karite: 24, bush: 14, banana: 18 })) MODELES_DECOR[k] = { nom: 'decor:' + k, distance, vent: 'tree' };
for (const [k, distance] of Object.entries({ fern: 12, grass: 9, reed: 14 })) MODELES_DECOR[k] = { nom: 'decor:' + k, distance, vent: 'grass' };
for (const [k, distance] of Object.entries({ rock: 18, termite: 20, jar: 12, mortar: 12, log: 14, djembe: 11, stake: 16, stall: 18 })) MODELES_DECOR[k] = { nom: 'decor:' + k, distance };
const WIND_KINDS = new Set(['baobab', 'palm', 'mango', 'tropical', 'kapok', 'acacia', 'karite', 'banana', 'bush', 'fern', 'grass', 'reed']);
function windMat(type, modele = false) {
  return sharedMat('wind-' + type + (modele ? '-glb' : ''), () => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: !modele, side: modele ? THREE.DoubleSide : THREE.FrontSide, roughness: 0.9 });
    const a1 = (type === 'grass' ? 0.14 : 0.004).toFixed(4), a2 = (type === 'grass' ? 0 : 0.0042).toFixed(4);
    m.onBeforeCompile = sh => {
      sh.uniforms.uTime = WIND.time;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float wh = max(position.y, 0.0);
        #ifdef USE_INSTANCING
          vec2 wp = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
        #else
          vec2 wp = vec2(0.0);
        #endif
        float ws = sin(uTime * 1.4 + wp.x * 0.31 + wp.y * 0.23) + 0.4 * sin(uTime * 2.3 + wp.x * 0.7);
        float wa = ${a1} * wh + ${a2} * wh * wh;
        transformed.x += ws * wa; transformed.z += ws * 0.5 * wa;`);
    };
    m.customProgramCacheKey = () => 'wind-' + type;
    return m;
  });
}
