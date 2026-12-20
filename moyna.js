/* Moyna (ময়না), the myna mascot for the light home page.
   She adds herself without changing the layout: she perches on ledges the page already has
   (the demo window, each section's label pill, the closing card), checks that the spot covers
   no text or control, and hops from spot to spot as the visitor scrolls.
   Three.js loads from the CDN only after the page has loaded. */

const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

/* ---------- Everything tunable lives here ---------- */
const CONFIG = {
  colors: {
    furRoot: '#051B19', fur: '#103B36', furTip: '#4A8F84',      // deep teal-black
    belly: '#5DB3A4', bellyTip: '#D3F0E8', rim: '#CFEBE4',       // lighter teal belly
    beak: '#FFA62B', patch: '#FFA62B', feet: '#F39A22', felt: '#FFFFFF', // marigold felt
    eye: '#081110', lid: '#123F3A', tuft: '#123F3A',
    ring: '#0D7C72', ringTrack: '#CFEBE4', shadow: '#17302E',
    bubble: '#FFFDF8', bubbleLine: '#BFE3DA', bubbleInk: '#0D7C72',
    bigBubble: '#FFA62B', bigBubbleLine: '#E88E12', bigBubbleInk: '#17302E',
  },
  size: { desktop: [0.056, 70, 84], mobile: [0.14, 50, 62] },  // px per unit: [share of width, min, max]
  fur: {
    layersDesktop: 28, layersMobile: 14, minLayers: 8,
    length: 0.09, wingLength: 0.05, tailLength: 0.045,
    densityPerPx: 0.58, densityMin: 30, densityMax: 52, thickness: 0.52, clump: 0.022,
    gravity: 0.45, lag: 0.045, maxBend: 0.11, faceShort: 0.3,
  },
  springs: {               // k = stiffness, c = damping
    head: { k: 190, c: 20 }, body: { k: 34, c: 10 }, squash: { k: 340, c: 11 },
    wing: { k: 210, c: 15 }, tail: { k: 240, c: 8 }, beak: { k: 560, c: 34 },
    lean: { k: 110, c: 17 }, tuft: { k: 150, c: 5 }, appear: { k: 210, c: 21 }, ring: { k: 120, c: 22 },
  },
  motion: {
    gravity: 18, hopVelocity: 3.6, bigHopVelocity: 4.2, dropHeight: 0.9,
    breathRate: 0.32, breathAmount: 0.016, blinkMin: 2.2, blinkMax: 5.5,
    holdDelay: 0.26, holdFill: 1.3, waveEvery: 6, lookCycle: 2.2, lookDepth: 520, copyEvery: 12, crouch: 0.12,
  },
  // letters in the page's language: Bangla on lipikar.io, English on skribeflow.io; the big bubble says "words"
  bubbles: {
    letters: { bn: ['ক', 'খ', 'গ', 'অ', 'আ', 'ই', 'ঘ', 'ম'], en: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] },
    word: { bn: 'কথা', en: 'Words' },
    min: 3, max: 5, size: 0.5, life: 1.7,
  },
  perf: { maxDprDesktop: 2, maxDprMobile: 1.5, lowFps: 48, sampleSeconds: 1.5 },
  view: { fov: 22, boxW: 3.2, boxH: 3.6 },
};

/* Where she may stand, in order of preference. 'on' = on the top edge of the ledge at a share
   of its width; 'after' / 'before' = beside the ledge's text, feet on its baseline. */
const PERCHES = [
  // on the demo window's top edge, left of the orb (never the right: the demo's word chips land there later)
  { name: 'hero', section: '.hero', ledge: '.demo .window', spots: [['on', 0.14], ['on', 0.11], ['on', 0.08]], look: '.orb' },
  { name: 'problems', section: '#problems', ledge: '.eyebrow', spots: [['after'], ['before']], look: 'h2' },
  { name: 'meetings', section: '#meetings', ledge: '.eyebrow', spots: [['after'], ['before']], look: 'h2' },
  { name: 'privacy', section: '#privacy', ledge: '.eyebrow', spots: [['after'], ['before']], look: 'h2' },
  { name: 'compare', section: '#compare', ledge: '.eyebrow', spots: [['after'], ['before']], look: 'h2' },
  { name: 'journey', section: '#journey', ledge: '.eyebrow', spots: [['after'], ['before']], look: 'h2' },
  { name: 'pricing', section: '#pricing', ledge: 'h2', spots: [['after'], ['before']], look: 'h2' },
  { name: 'faq', section: '#faq', ledge: 'h2', spots: [['after'], ['before']], look: 'summary' },
  { name: 'cta', section: '.cta', ledge: '.cta-box', spots: [['on', 0.86], ['on', 0.14]], look: '.cta-box .btn', wave: true },
];
// Things she must never stand on top of, besides text.
const OBSTACLES = 'button,input,select,textarea,img,video,canvas,svg:not([width="0"]),.orb,.window,.words span,.spin-hint,[class*="card"],.cta-box,.eyebrow,details,table';

class Spring {
  constructor(v, { k, c }) { this.v = v; this.t = v; this.vel = 0; this.k = k; this.c = c; }
  step(h) { this.vel += (this.k * (this.t - this.v) - this.c * this.vel) * h; this.v += this.vel * h; }
  snap(v) { this.v = this.t = v; this.vel = 0; }
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (a, b) => a + Math.random() * (b - a);
const nowS = () => performance.now() / 1000;
const script = document.currentScript || document.querySelector('script[src*="moyna.js"]');

function webglOK() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}
function start() {
  if (!webglOK()) return;
  import(THREE_URL).then((THREE) => { try { main(THREE); } catch (err) { /* she stays away; the page is unchanged */ } }).catch(() => {});
}
if (document.readyState === 'complete') setTimeout(start, 200);
else addEventListener('load', () => setTimeout(start, 200), { once: true });

function main(THREE) {
  const doc = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const header = document.querySelector('header');
  const C = CONFIG.colors, F = CONFIG.fur, M = CONFIG.motion;
  const col = (hex) => new THREE.Color(hex);

  /* ---------- DOM: a fixed stage that follows her, and a button over her body ---------- */
  const style = document.createElement('style');
  style.textContent = `
#moyna-stage{position:fixed;left:0;top:0;z-index:15;pointer-events:none;will-change:transform;visibility:hidden}
#moyna-stage.on{visibility:visible}
#moyna-stage canvas{display:block;width:100%;height:100%}
#moyna-hit{position:fixed;left:0;top:0;z-index:16;margin:0;padding:0;border:0;border-radius:45%;background:transparent;cursor:pointer;touch-action:pan-y;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;visibility:hidden}
#moyna-hit:focus-visible{outline:3px solid var(--berry,#ae3759);outline-offset:3px}`;
  document.head.append(style);
  const stageEl = document.createElement('div');
  stageEl.id = 'moyna-stage'; stageEl.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas'); stageEl.append(canvas);
  document.body.append(stageEl);
  const hit = document.createElement('button');
  hit.type = 'button'; hit.id = 'moyna-hit';
  hit.setAttribute('aria-label', (script && script.dataset.label) || 'Moyna the myna. Press to make her chirp, hold to make her listen.');
  const demo = document.querySelector('.demo');
  (demo || document.querySelector('main') || document.body).after(hit);   // tab order: right after the hero demo

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CONFIG.view.fov, 1, 0.1, 60);
  const camDist = (CONFIG.view.boxH / 2) / Math.tan(THREE.MathUtils.degToRad(CONFIG.view.fov / 2));
  camera.position.set(0, 1.75, camDist);
  camera.lookAt(0, 1.2, 0);
  scene.add(new THREE.HemisphereLight(0xFFF8EC, 0xCFEBE4, 1.3));
  const key = new THREE.DirectionalLight(0xFFF1DC, 2.4); key.position.set(-2.4, 4, 3.6); scene.add(key);
  const rimL = new THREE.DirectionalLight(0xCFEBE4, 2.0); rimL.position.set(2.8, 1.6, -3.2); scene.add(rimL);
  const felt = (hex, rough = 0.86) => new THREE.MeshPhysicalMaterial({ color: hex, roughness: rough, sheen: 1, sheenRoughness: 0.42, sheenColor: col(C.felt) });

  /* ---------- fur: instanced shells ---------- */
  const small = coarse || innerWidth < 760;
  let layers = small ? F.layersMobile : F.layersDesktop;
  const MAX_LAYERS = layers;
  const shared = {
    uDisp: { value: new THREE.Vector3() }, uLayers: { value: layers },
    uLight: { value: key.position.clone().normalize() }, uRim: { value: col(C.rim) },
    uThick: { value: F.thickness }, uClump: { value: F.clump },
  };
  const FUR_VS = `
    uniform float uLen, uLayers, uFaceShort, uClump;
    uniform vec3 uDisp, uFaceDir;
    varying vec3 vBase; varying vec3 vWN; varying vec3 vView; varying float vLayer;
    void main() {
      float layer = float(gl_InstanceID) / max(uLayers - 1.0, 1.0);
      vec3 n = normalize(normal);
      float face = smoothstep(0.80, 0.97, dot(normalize(position), uFaceDir));
      float lm = mix(1.0, uFaceShort, face);
      vec3 p = position + n * (uLen * lm * layer);
      vec4 wp = modelMatrix * vec4(p, 1.0);
      wp.xyz += uDisp * (layer * layer * lm);
      vec3 wave = vec3(sin(position.y * 23.0 + position.z * 11.0), sin(position.z * 19.0 + position.x * 13.0), sin(position.x * 17.0 + position.y * 9.0));
      wp.xyz += wave * (uClump * layer * layer * lm);
      vWN = normalize(mat3(modelMatrix) * n);
      vView = cameraPosition - wp.xyz;
      vBase = position; vLayer = layer;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`;
  const FUR_FS = `
    uniform float uDensity, uThick, uBelly;
    uniform vec3 uLight, uRim, cRoot, cBase, cTip, cBelly, cBellyTip;
    varying vec3 vBase; varying vec3 vWN; varying vec3 vView; varying float vLayer;
    vec3 hash33(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
    float strand(vec3 q, out vec3 h) {
      h = hash33(floor(q));
      vec3 local = fract(q) - 0.5 - (h - 0.5) * 0.3;
      float t = vLayer / (0.6 + 0.4 * h.x);                       // each strand has its own length
      return (t <= 1.0 && length(local) <= uThick * (1.0 - t * t)) ? 1.0 : 0.0;  // thinner toward the tip
    }
    void main() {
      // two lattices, the second rotated, so cell edges never line up into stripes
      const mat3 R = mat3(0.6486, 0.6821, -0.3376, -0.5740, 0.7297, 0.3715, 0.4998, -0.0472, 0.8649);
      vec3 h, h2;
      float a = strand(vBase * uDensity, h);
      float b = strand(R * vBase * uDensity * 1.07 + 0.37, h2);
      if (vLayer > 0.0 && a + b < 0.5) discard;
      if (a < 0.5) h = h2;
      float belly = uBelly * smoothstep(0.38, 0.78, dot(normalize(vBase), normalize(vec3(0.0, -0.75, 0.66))));
      vec3 c = mix(cRoot, mix(cBase, cBelly, belly), smoothstep(0.0, 0.5, vLayer));
      c = mix(c, mix(cTip, cBellyTip, belly), smoothstep(0.45, 1.0, vLayer) * (0.55 + 0.45 * h.y));
      c *= 0.9 + 0.2 * h.z;
      vec3 N = normalize(vWN);
      float wrap = clamp((dot(N, uLight) + 0.5) / 1.5, 0.0, 1.0);
      float ao = mix(0.62, 1.0, smoothstep(0.0, 0.8, vLayer));
      float rim = pow(1.0 - clamp(dot(N, normalize(vView)), 0.0, 1.0), 3.0);
      gl_FragColor = vec4(c * (0.5 + 0.85 * wrap) * ao + uRim * rim * (0.12 + 0.38 * vLayer), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const furMeshes = [];
  function furry(geo, { len, belly = 0, faceShort = 1, densityScale = 1 }) {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        ...shared,
        uLen: { value: len }, uDensity: { value: 40 * densityScale }, uBelly: { value: belly },
        uFaceShort: { value: faceShort }, uFaceDir: { value: new THREE.Vector3(0, 0, 1) },
        cRoot: { value: col(C.furRoot) }, cBase: { value: col(C.fur) }, cTip: { value: col(C.furTip) },
        cBelly: { value: col(C.belly) }, cBellyTip: { value: col(C.bellyTip) },
      },
      vertexShader: FUR_VS, fragmentShader: FUR_FS,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, MAX_LAYERS);
    mesh.count = layers; mesh.frustumCulled = false; mesh.userData.densityScale = densityScale;
    furMeshes.push(mesh);
    return mesh;
  }
  function setLayers(n) { layers = n; shared.uLayers.value = n; for (const m of furMeshes) m.count = n; }
  // a sphere stretched into an egg; normals from the shape itself so there is no seam
  function blob(sx, sy, sz, seg, taper = 0) {
    const g = new THREE.SphereGeometry(0.5, seg, Math.round(seg * 0.75));
    const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), t = 1 - taper * (y / 0.5);
      const x = p.getX(i) * sx * 2 * t, yy = y * sy * 2, z = p.getZ(i) * sz * 2 * t;
      p.setXYZ(i, x, yy, z);
      v.set(x / (sx * sx), yy / (sy * sy), z / (sz * sz)).normalize();
      n.setXYZ(i, v.x, v.y, v.z);
    }
    g.deleteAttribute('uv');
    return g;
  }

  /* ---------- Moyna (feet at y = 0) ---------- */
  const BODY_Y = 0.7;
  const stage = new THREE.Group(); scene.add(stage);
  const ringMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uP: { value: 0 }, uA: { value: 0 }, cFill: { value: col(C.ring) }, cTrack: { value: col(C.ringTrack) } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uP, uA; uniform vec3 cFill, cTrack; varying vec2 vP;
      void main(){ float f = fract(atan(vP.x, -vP.y) / 6.2831853 + 1.0); bool on = f < uP;
        gl_FragColor = vec4(on ? cFill : cTrack, uA * (on ? 1.0 : 0.85));
        #include <colorspace_fragment>
      }`,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.68, 96), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.01; ring.visible = false; stage.add(ring);
  const shadowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.8),
    new THREE.MeshBasicMaterial({ map: shadowTex, color: col(C.shadow), transparent: true, opacity: 0.32, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.004; stage.add(shadow);

  const bird = new THREE.Group(); stage.add(bird);
  const squashG = new THREE.Group(); bird.add(squashG);
  const body = furry(blob(0.5, 0.6, 0.5, 72, 0.09), { len: F.length, belly: 1, faceShort: F.faceShort });
  body.position.y = BODY_Y; squashG.add(body);
  const eggPoint = (dir, out) => {
    const d = dir.clone().normalize(), t = 1 - 0.09 * d.y;
    const p = new THREE.Vector3(0.5 * d.x * t, 0.6 * d.y, 0.5 * d.z * t);
    const n = new THREE.Vector3(p.x / 0.25, p.y / 0.36, p.z / 0.25).normalize();
    return { p: p.addScaledVector(n, out), n };
  };
  const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);
  const head = new THREE.Group(); head.rotation.order = 'YXZ'; head.position.y = BODY_Y; squashG.add(head);
  const eyeMat = new THREE.MeshPhysicalMaterial({ color: C.eye, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lidMat = felt(C.lid), patchMat = felt(C.patch);
  const lids = [];
  for (const s of [-1, 1]) {
    const { p, n } = eggPoint(new THREE.Vector3(0.34 * s, 0.22, 0.92), F.length * 0.42);
    const eye = new THREE.Group(); eye.position.copy(p); eye.quaternion.setFromUnitVectors(Z, n); head.add(eye);
    eye.add(new THREE.Mesh(new THREE.SphereGeometry(0.085, 32, 24), eyeMat));
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 12), shineMat);
    shine.position.set(-0.03, 0.032, 0.074); eye.add(shine);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.093, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), lidMat);
    eye.add(lid); lids.push(lid);
    const patch = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 16), patchMat);
    const pp = eggPoint(new THREE.Vector3(0.63 * s, 0.1, 0.62), F.length * 0.55);
    patch.position.copy(pp.p); patch.quaternion.setFromUnitVectors(Z, pp.n); patch.scale.set(0.15, 0.1, 0.04);
    head.add(patch);
  }
  const beakMat = felt(C.beak);
  const beak = new THREE.Group();
  { const { p, n } = eggPoint(new THREE.Vector3(0, 0.02, 1), F.length * 0.3); beak.position.copy(p); beak.quaternion.setFromUnitVectors(Z, n); }
  head.add(beak);
  const cone = (r, h, flat) => { const g = new THREE.ConeGeometry(r, h, 28); g.translate(0, h / 2, 0); g.rotateX(Math.PI / 2); g.scale(1, flat, 1); return g; };
  const upper = new THREE.Group(); upper.position.y = 0.02; beak.add(upper);
  upper.add(new THREE.Mesh(cone(0.09, 0.2, 0.62), beakMat));
  const lower = new THREE.Group(); lower.position.y = -0.026; beak.add(lower);
  lower.add(new THREE.Mesh(cone(0.068, 0.14, 0.55), beakMat));
  const tuftMat = felt(C.tuft);
  const tuftRoot = new THREE.Group();
  { const { p, n } = eggPoint(new THREE.Vector3(0, 1, 0.14), F.length * 0.4); tuftRoot.position.copy(p); tuftRoot.quaternion.setFromUnitVectors(Y, n); }
  head.add(tuftRoot);
  const strands = [];
  for (let i = 0; i < 3; i++) {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.1, 0.01), new THREE.Vector3(0, 0.19, 0.06), new THREE.Vector3(0, 0.24, 0.14)]);
    const tubular = 24, radial = 8;
    const g = new THREE.TubeGeometry(curve, tubular, 0.022, radial, false);
    const pos = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
    for (let k = 0; k < pos.count; k++) {
      const ti = Math.floor(k / (radial + 1)) / tubular;
      curve.getPointAt(ti, c); v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(1 - 0.72 * ti).add(c);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    const piv = new THREE.Group(); piv.rotation.z = (i - 1) * 0.42; piv.scale.setScalar(i === 1 ? 1.15 : 0.9);
    piv.add(new THREE.Mesh(g, tuftMat)); tuftRoot.add(piv); strands.push(piv);
  }
  const wingGeo = blob(0.13, 0.32, 0.25, 32);
  const wings = [];
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(0.4 * s, BODY_Y + 0.18, -0.02); squashG.add(piv);
    const w = furry(wingGeo, { len: F.wingLength, densityScale: 1.2 });
    w.position.set(0.05 * s, -0.2, 0); w.rotation.z = -0.1 * s; piv.add(w);
    wings.push(piv);
  }
  const tailPiv = new THREE.Group(); tailPiv.position.set(0, 0.34, -0.36); squashG.add(tailPiv);
  const tail = furry(blob(0.2, 0.05, 0.24, 32), { len: F.tailLength, densityScale: 1.2 });
  tail.position.z = -0.14; tailPiv.add(tail);
  const feetMat = felt(C.feet);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.14, 12), feetMat);
    leg.position.set(0.13 * s, 0.07, 0.1); bird.add(leg);
    for (const a of [-0.45, 0, 0.45, Math.PI]) {
      const toe = new THREE.Mesh(new THREE.CapsuleGeometry(0.019, a === Math.PI ? 0.05 : 0.085, 4, 10), feetMat);
      toe.rotation.set(Math.PI / 2, 0, 0);
      const holder = new THREE.Group(); holder.position.set(0.13 * s, 0.018, 0.1); holder.rotation.y = a;
      toe.position.z = a === Math.PI ? 0.04 : 0.06; holder.add(toe); bird.add(holder);
    }
  }

  /* ---------- bubbles: letters in the page's language, drawn once its font has loaded ---------- */
  const tex = { ready: false, letters: [], big: null };
  const lang = (doc.lang || 'en').toLowerCase().startsWith('bn') ? 'bn' : 'en';
  const letters = CONFIG.bubbles.letters[lang], word = CONFIG.bubbles.word[lang];
  const fontFamily = getComputedStyle(document.body).getPropertyValue('--sans').trim() || 'sans-serif';   // the page's own type
  function bubbleTexture(text, w, h, fill, line, ink, fontPx) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    const path = (dy) => {
      g.beginPath();
      const r = Math.min(w, h) * 0.36, x = 10, y = 10 + dy, bw = w - 20, bh = h * 0.8 - 10;
      g.roundRect(x, y, bw, bh, r);
      g.moveTo(w * 0.28, y + bh - 2); g.lineTo(w * 0.2, h - 12 + dy); g.lineTo(w * 0.44, y + bh - 2);
    };
    g.fillStyle = 'rgba(23,48,46,.14)'; path(6); g.fill();
    g.fillStyle = fill; path(0); g.fill();
    g.lineWidth = 6; g.strokeStyle = line; g.lineJoin = 'round'; g.stroke();
    g.fillStyle = fill; g.fillRect(w * 0.27, h * 0.8 - 12, w * 0.19, 8);
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${fontPx}px ${fontFamily}`;
    g.fillText(text, w / 2, h * 0.43);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  const allText = letters.join('') + word;
  document.fonts.load(`700 120px ${fontFamily}`, allText).catch(() => {}).then(() => {
    tex.letters = letters.map((l) => bubbleTexture(l, 256, 256, C.bubble, C.bubbleLine, C.bubbleInk, 116));
    tex.big = bubbleTexture(word, 512, 320, C.bigBubble, C.bigBubbleLine, C.bigBubbleInk, 132); // one string, so Bangla shapes
    tex.ready = true;
  });
  const bubbles = [];
  function spawnBubble(big) {
    if (!tex.ready) return null;
    const map = big ? tex.big : tex.letters[Math.floor(Math.random() * tex.letters.length)];
    const mat = new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false });
    const sp = new THREE.Sprite(mat); sp.renderOrder = 10;
    beak.getWorldPosition(sp.position);
    const s = CONFIG.bubbles.size * rand(0.85, 1.15);
    if (big) { sp.position.x += 0.55; sp.position.y += 0.95; }
    else { const side = Math.random() < 0.5 ? -1 : 1; sp.position.x += side * rand(0.3, 0.55); sp.position.y += rand(0.45, 0.65); sp.position.z += 0.3; }
    sp.scale.set(0.0001, 0.0001, 1);
    scene.add(sp);
    const b = { sp, mat, t: 0, ph: Math.random() * 6, life: big ? 2.6 : CONFIG.bubbles.life * rand(0.85, 1.15),
      vx: big ? 0.04 : rand(-0.3, 0.3), vy: big ? 0.2 : rand(0.4, 0.6), w: big ? 1.3 : s, h: big ? 0.82 : s };
    bubbles.push(b);
    return b;
  }
  const backOut = (x) => 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2);
  function updateBubbles(dt) {
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i]; b.t += dt;
      const p = b.t / b.life, pop = backOut(Math.min(1, b.t / 0.28));
      b.sp.scale.set(b.w * pop, b.h * pop, 1);
      b.sp.position.x += (b.vx * (1 - p) + Math.sin(b.t * 3 + b.ph) * 0.12) * dt;
      b.sp.position.y += b.vy * (1 - 0.5 * p) * dt;
      b.mat.opacity = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
      if (p >= 1) { scene.remove(b.sp); b.mat.dispose(); bubbles.splice(i, 1); }
    }
  }

  /* ---------- state ---------- */
  const SP = CONFIG.springs;
  const S = {
    squash: new Spring(1, SP.squash),
    headYaw: new Spring(0, SP.head), headPitch: new Spring(0, SP.head), headRoll: new Spring(0, SP.head),
    bodyYaw: new Spring(0, SP.body), lean: new Spring(0, SP.lean),
    wingL: new Spring(0.05, SP.wing), wingR: new Spring(0.05, SP.wing), tail: new Spring(0, SP.tail),
    beak: new Spring(0, SP.beak), tuft: new Spring(0, SP.tuft), appear: new Spring(0, SP.appear), ring: new Spring(0, SP.ring),
    hop: 0, hopV: 0, grounded: true, onLand: null,
    perch: null, swapTo: null, jump: null, ax: 0, ay: 0, lastAx: null, lastAy: null,
    vel: new THREE.Vector3(),
    blinkAt: -9, nextBlink: 0, nextTilt: 0, nextFlick: 0, idleRoll: 0,
    shakeUntil: 0, beakUntil: 0, happyUntil: 0, waveUntil: 0, nextWave: 0, lastCopy: -99,
    listening: false, orbListening: false, holdP: 0, focusEl: null, focusT: -9,
  };
  const springs = [S.squash, S.headYaw, S.headPitch, S.headRoll, S.bodyYaw, S.lean, S.wingL, S.wingR, S.tail, S.beak, S.tuft, S.appear, S.ring];
  const timers = [];
  const after = (sec, fn) => timers.push({ at: nowS() + sec, fn });

  /* ---------- perches: find a free spot beside existing content ---------- */
  const perches = [];
  for (const def of PERCHES) {
    const section = document.querySelector(def.section);
    const ledge = section && section.querySelector(def.ledge);
    if (!ledge) continue;
    const p = { ...def, sectionEl: section, ledgeEl: ledge, spot: null, version: -1, targets: [...section.querySelectorAll(def.look)].slice(0, 6) };
    for (const t of p.targets) {
      const mark = () => { S.focusEl = t; S.focusT = nowS(); };
      t.addEventListener('pointerenter', mark); t.addEventListener('focusin', mark);
    }
    perches.push(p);
  }
  let vw = 0, vh = 0, navH = 0, mobile = false, U = 60, W = 0, H = 0, dprScale = 1, layoutVersion = 0;
  const anchorPx = { x: 0, y: 0 };
  let left = 0, top = 0;
  const range = document.createRange();

  // the element a spot stands on: its own selector, or the perch's ledge
  function spotLedge(p, spot) {
    if (!spot[2]) return p.ledgeEl;
    p.cache = p.cache || {};
    return p.cache[spot[2]] || (p.cache[spot[2]] = p.sectionEl.querySelector(spot[2]) || p.ledgeEl);
  }
  // where the feet go for one spot of a perch, in viewport pixels
  function spotPoint(p, spot) {
    const [kind, fx] = spot, ledge = spotLedge(p, spot);
    if (kind === 'on') { const r = ledge.getBoundingClientRect(); return { x: r.left + r.width * fx, y: r.top }; }
    if (kind === 'crown') { const r = ledge.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * fx }; }
    range.selectNodeContents(ledge);
    const lines = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    const box = ledge.matches('.eyebrow') || !lines.length ? ledge.getBoundingClientRect() : null;
    const first = box || lines[0], last = box || lines[lines.length - 1];
    const gap = U * 0.28, half = U * 0.66;
    return kind === 'after' ? { x: last.right + gap + half, y: last.bottom } : { x: first.left - gap - half, y: first.bottom };
  }
  const birdBox = (pt) => ({ left: pt.x - U * 0.66, right: pt.x + U * 0.66, top: pt.y - U * 1.74, bottom: pt.y - 1 });
  const hits = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top && b.width !== 0 && b.height !== 0;
  function spotIsFree(p, spot) {
    const pt = spotPoint(p, spot), ledge = spotLedge(p, spot), box = birdBox(pt);
    if (box.left < 6 || box.right > vw - 6) return false;
    const roots = [p.sectionEl, p.sectionEl.previousElementSibling].filter(Boolean);
    for (const root of roots) {
      for (const el of root.querySelectorAll(OBSTACLES)) {
        if (el === ledge || el.contains(ledge) || ledge.contains(el) || el.closest('header')) continue;
        if (hits(box, el.getBoundingClientRect())) return false;
      }
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (!n.data.trim()) continue;
        const parent = n.parentElement;
        if (!parent || parent.closest('script,style,template,header')) continue;
        if (!hits(box, parent.getBoundingClientRect())) continue;
        range.selectNodeContents(n);
        for (const r of range.getClientRects()) if (hits(box, r)) return false;
      }
    }
    return true;
  }
  function resolve(p) {
    if (p.version === layoutVersion) return p.spot;
    p.version = layoutVersion; p.spot = null;
    for (const spot of (mobile && p.mobile) || p.spots) {
      if (spotIsFree(p, spot)) { p.spot = spot; break; }
    }
    return p.spot;
  }
  const fullyVisible = (pt) => { const b = birdBox(pt); return b.top > navH + 4 && b.bottom < vh - 4; };
  function pickPerch() {
    if (reduce) { const hero = perches.find((q) => q.name === 'hero'); return hero && resolve(hero) ? hero : null; }
    // the visible spot nearest a line just below the middle of the screen; she moves on as soon as
    // the next section's spot is clearly closer to it than her own, so scrolling makes her jump
    let best = null, bestD = Infinity, curD = Infinity;
    const focus = navH + (vh - navH) * 0.58;
    for (const p of perches) {
      const r = p.sectionEl.getBoundingClientRect();
      if (r.bottom < navH || r.top > vh) continue;
      if (!resolve(p)) continue;
      const pt = spotPoint(p, p.spot);
      if (!fullyVisible(pt)) continue;
      const d = Math.abs(pt.y - focus);
      if (p === S.perch) curD = d;
      if (d < bestD) { bestD = d; best = p; }
    }
    if (S.perch && curD < Infinity && (best === S.perch || bestD + 70 > curD)) return S.perch;
    return best;
  }

  function layout() {
    vw = innerWidth; vh = innerHeight; navH = header ? header.getBoundingClientRect().height : 0;
    mobile = vw < 760;
    const [share, lo, hi] = mobile ? CONFIG.size.mobile : CONFIG.size.desktop;
    U = clamp(vw * share, lo, hi);
    W = Math.round(CONFIG.view.boxW * U); H = Math.round(CONFIG.view.boxH * U);
    stageEl.style.width = W + 'px'; stageEl.style.height = H + 'px';
    const cap = (coarse || mobile) ? CONFIG.perf.maxDprMobile : CONFIG.perf.maxDprDesktop;
    renderer.setPixelRatio(Math.max(1, Math.min(devicePixelRatio || 1, cap) * dprScale));
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    const v = new THREE.Vector3(0, 0, 0).project(camera);
    anchorPx.x = (v.x + 1) / 2 * W; anchorPx.y = (1 - v.y) / 2 * H;
    hit.style.width = Math.round(U * 1.3) + 'px'; hit.style.height = Math.round(U * 1.75) + 'px';
    const density = clamp(U * F.densityPerPx, F.densityMin, F.densityMax);   // strands stay a few pixels wide
    for (const m of furMeshes) m.material.uniforms.uDensity.value = density * m.userData.densityScale;
    layoutVersion++;
  }

  function enter(dropFrom) {
    S.appear.v = 0; S.appear.t = 1;
    S.hop = dropFrom; S.hopV = 0; S.grounded = false;
    S.onLand = () => {
      after(0.12, () => { S.shakeUntil = nowS() + 0.65; S.tuft.vel += 9; });
      after(0.85, blink); after(1.15, blink);
    };
    if (S.perch && S.perch.wave) S.nextWave = nowS() + 0.9;
  }
  function updatePerch() {
    const best = pickPerch();
    if (!S.perch) {
      if (!best) return;
      S.perch = best; enter(M.dropHeight);
    } else if (best && best !== S.perch && !S.swapTo && !S.jump) {
      if (!offscreen() && S.grounded && S.appear.v > 0.9) {        // she can be seen: jump across in an arc
        const to = spotPoint(best, best.spot), dist = Math.hypot(to.x - S.ax, to.y - S.ay);
        S.jump = { fromX: S.ax, fromY: S.ay, t: -M.crouch, dur: clamp(0.5 + dist / 1600, 0.55, 0.95), arc: 50 + Math.min(dist * 0.18, 140), dir: Math.sign(to.x - S.ax) };
        S.perch = best; S.squash.vel -= 3.5;                         // crouch before take-off
      } else {                                                      // out of sight: drop in at the new spot
        S.swapTo = best; S.appear.t = 0; S.appear.snap(0);
      }
    }
    if (S.swapTo && S.appear.v < 0.05) {
      S.perch = S.swapTo; S.swapTo = null;
      S.lastAx = null; enter(M.dropHeight * 0.7);
    }
    if (!S.perch || !S.perch.spot) return;
    const pt = spotPoint(S.perch, S.perch.spot);
    if (S.jump) {
      const j = S.jump, e = clamp(j.t / j.dur, 0, 1);
      S.ax = j.fromX + (pt.x - j.fromX) * e;
      S.ay = j.fromY + (pt.y - j.fromY) * e - j.arc * 4 * e * (1 - e);
    } else { S.ax = pt.x; S.ay = pt.y; }
  }
  function stepJump(dt) {
    const j = S.jump; if (!j) return;
    j.t += dt;
    if (j.t >= j.dur) {                                            // land: squash, ruffle, blink
      S.jump = null; S.squash.vel -= 4.5; S.tuft.vel += 7; S.wingL.vel += 4; S.wingR.vel += 4;
      after(0.5, blink);
      if (S.perch && S.perch.wave) S.nextWave = nowS() + 0.8;
    }
  }

  /* ---------- input ---------- */
  const pointer = { x: 0, y: 0, t: -99 };
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') { pointer.x = e.clientX; pointer.y = e.clientY; pointer.t = nowS(); wake(); } }, { passive: true });
  addEventListener('pointerdown', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.t = nowS(); wake(); }, { passive: true });
  function blink() { S.blinkAt = nowS(); }
  function chirp() {
    const now = nowS();
    S.beakUntil = now + 0.32; S.happyUntil = now + 0.7;
    if (S.grounded) { S.hopV = M.hopVelocity; S.grounded = false; S.squash.vel += 2.2; }
    S.wingL.vel += 7; S.wingR.vel += 7; S.tail.vel += 5; S.tuft.vel += 6;
    const n = CONFIG.bubbles.min + Math.floor(Math.random() * (CONFIG.bubbles.max - CONFIG.bubbles.min + 1));
    for (let i = 0; i < n; i++) after(0.05 + i * 0.09, () => spawnBubble(false));
    wake();
  }
  function bigChirp() {
    const now = nowS();
    S.beakUntil = now + 0.6; S.happyUntil = now + 1.2;
    if (S.grounded) { S.hopV = M.bigHopVelocity; S.grounded = false; S.squash.vel += 3; }
    S.wingL.vel += 10; S.wingR.vel += 10; S.tuft.vel += 9;
    after(0.08, () => spawnBubble(true));
    wake();
  }
  let press = null;
  function pressStart() {
    if (press || reduce) return;
    press = { held: false, timer: setTimeout(() => { if (press) { press.held = true; S.listening = true; S.holdP = 0; wake(); } }, M.holdDelay * 1000) };
    wake();
  }
  function pressEnd(cancel) {
    if (!press) return;
    clearTimeout(press.timer);
    const held = press.held; press = null;
    if (held) { S.listening = false; if (!cancel && S.holdP > 0.12) bigChirp(); }
    else if (!cancel) chirp();
  }
  hit.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; try { hit.setPointerCapture(e.pointerId); } catch {} pressStart(); });
  hit.addEventListener('pointerup', () => pressEnd(false));
  hit.addEventListener('pointercancel', () => pressEnd(true));
  hit.addEventListener('contextmenu', (e) => e.preventDefault());
  hit.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) pressStart(); } });
  hit.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); pressEnd(false); } });
  hit.addEventListener('blur', () => pressEnd(true));

  // The hero demo: while the orb listens she listens too; when the text is cleaned up she copies it.
  const statusEl = document.getElementById('status');
  if (demo) new MutationObserver(() => { S.orbListening = demo.classList.contains('listening'); wake(); }).observe(demo, { attributes: true, attributeFilter: ['class'] });
  if (statusEl) new MutationObserver(() => {
    const now = nowS();
    if (statusEl.classList.contains('clean') && S.perch && S.perch.name === 'hero' && S.grounded && !S.swapTo && !S.jump && now - S.lastCopy > M.copyEvery && !offscreen()) {
      S.lastCopy = now; after(0.2, chirp);
    }
  }).observe(statusEl, { attributes: true, attributeFilter: ['class'] });

  /* ---------- behaviour ---------- */
  const v3 = new THREE.Vector3();
  function toScreen(obj, out) { v3.setFromMatrixPosition(obj.matrixWorld).project(camera); out.x = left + (v3.x + 1) / 2 * W; out.y = top + (1 - v3.y) / 2 * H; return out; }
  const headPx = { x: 0, y: 0 }, bodyPx = { x: 0, y: 0 };
  const centerOf = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };

  function behave(now, dt) {
    for (let i = timers.length - 1; i >= 0; i--) if (timers[i].at <= now) { const f = timers[i].fn; timers.splice(i, 1); f(); }
    if (now > S.nextBlink) { blink(); if (Math.random() < 0.2) after(0.24, blink); S.nextBlink = now + rand(M.blinkMin, M.blinkMax); }
    if (now > S.nextTilt) { S.idleRoll = Math.random() < 0.35 ? 0 : rand(-0.2, 0.2); S.nextTilt = now + rand(2.5, 6); }
    if (now > S.nextFlick) { S.tail.vel += rand(5, 8); S.nextFlick = now + rand(4, 9); }
    if (S.perch && S.perch.wave && S.grounded && !S.swapTo && S.nextWave > 0 && now > S.nextWave) { S.waveUntil = now + 1.8; S.nextWave = now + M.waveEvery; }

    const heroListen = S.orbListening && S.perch && S.perch.name === 'hero';
    let tgt = null;
    const recent = now - pointer.t < (coarse ? 6 : 2.5);
    if (S.listening) tgt = null;
    else if (S.focusEl && now - S.focusT < 2.5) tgt = centerOf(S.focusEl);
    else if (recent) tgt = pointer;
    else if (S.perch && S.perch.targets.length) tgt = centerOf(S.perch.targets[Math.floor(now / M.lookCycle) % S.perch.targets.length]);
    let yaw, pitch;
    if (tgt) { toScreen(head, headPx); yaw = Math.atan2(tgt.x - headPx.x, M.lookDepth); pitch = Math.atan2(tgt.y - headPx.y, M.lookDepth); }
    else if (S.listening) { yaw = 0; pitch = 0.08; }
    else { yaw = 0.18 * Math.sin(now * 0.37); pitch = 0.06 * Math.sin(now * 0.29 + 1); }
    yaw = clamp(yaw, -1.05, 1.05); pitch = clamp(pitch, -0.35, 0.42);
    if (S.jump) yaw = S.jump.dir * 0.9;                          // turn toward where she is jumping
    S.bodyYaw.t = yaw * 0.5;                                    // body follows later
    S.headYaw.t = clamp(yaw - S.bodyYaw.v, -0.75, 0.75);         // head leads
    S.headPitch.t = pitch;
    S.headRoll.t = S.listening ? 0.36 : heroListen ? 0.26 * Math.sign(yaw || 1) : S.idleRoll + yaw * 0.12;
    S.lean.t = S.listening ? 0.22 : heroListen ? 0.1 : 0;

    if (!S.grounded) {
      S.hopV -= M.gravity * dt; S.hop += S.hopV * dt;
      if (S.hop <= 0) {
        const impact = -S.hopV;
        S.hop = 0; S.hopV = 0; S.grounded = true;
        S.squash.vel -= impact * 0.95; S.tuft.vel += impact * 1.4; S.wingL.vel += impact; S.wingR.vel += impact;
        if (S.onLand) { const f = S.onLand; S.onLand = null; f(); }
      }
    }
    S.squash.t = S.jump && S.jump.t > 0 ? 1.1 : S.grounded ? 1 + Math.sin(now * Math.PI * 2 * M.breathRate) * M.breathAmount : 1 + clamp(Math.abs(S.hopV) * 0.03, 0, 0.12);
    let wl = 0.05, wr = 0.05;
    if (S.swapTo || (S.jump && S.jump.t > 0) || (!S.grounded && S.hopV > 0)) { const f = 0.55 + 0.5 * Math.sin(now * 24); wl = wr = f; }
    if (now < S.waveUntil) wl = 2.3 + 0.35 * Math.sin(now * 13);
    if (S.listening) wl = wr = 0.16;
    S.wingL.t = wl; S.wingR.t = wr;
    S.beak.t = now < S.beakUntil ? 1 : 0;
    S.tuft.t = -S.headRoll.v * 0.35;
    if (S.listening) { S.holdP = Math.min(1, S.holdP + dt / M.holdFill); S.ring.t = 1; }
    else { S.ring.t = 0; if (S.ring.v < 0.02) S.holdP = 0; }
  }
  function stepSprings(dt) {
    const n = Math.ceil(dt / (1 / 120)), h = dt / n;
    for (let i = 0; i < n; i++) for (const s of springs) s.step(h);
  }

  const faceDir = new THREE.Vector3(), disp = new THREE.Vector3();
  function pose(now, dt) {
    const sq = clamp(S.squash.v, 0.65, 1.35);
    squashG.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));        // volume stays the same
    bird.position.y = S.hop;
    let shakeYaw = 0, shakeX = 0;
    if (now < S.shakeUntil) { const k = (S.shakeUntil - now) / 0.65; shakeYaw = Math.sin(now * 44) * 0.28 * k; shakeX = Math.sin(now * 44 + 0.8) * 0.07 * k; }
    bird.rotation.set(S.lean.v, S.bodyYaw.v + shakeYaw, 0);
    head.rotation.set(S.headPitch.v, S.headYaw.v, S.headRoll.v);
    wings[0].rotation.z = -S.wingL.v; wings[1].rotation.z = S.wingR.v;
    tailPiv.rotation.x = -0.35 + S.tail.v;
    strands.forEach((s, i) => { s.rotation.z = (i - 1) * 0.42 + S.tuft.v * (0.8 + 0.25 * i); s.rotation.x = S.tuft.v * 0.3; });
    upper.rotation.x = 0.1 - S.beak.v * 0.45; lower.rotation.x = 0.02 + S.beak.v * 0.75;
    const d = now - S.blinkAt;
    const b = d < 0.07 ? d / 0.07 : d < 0.19 ? 1 - (d - 0.07) / 0.12 : 0;
    const base = S.listening || S.orbListening && S.perch && S.perch.name === 'hero' ? 0.3 : now < S.happyUntil ? 0.42 : 0;
    for (const l of lids) l.rotation.x = -1.6 + Math.max(b, base) * 3.15;
    stage.scale.setScalar(Math.max(0.0001, S.appear.v));
    shadow.material.opacity = 0.32 * clamp(1 - S.hop / 1.1, 0, 1);
    shadow.scale.setScalar(1 - clamp(S.hop, 0, 1) * 0.3);
    ring.visible = S.ring.v > 0.01;
    ringMat.uniforms.uA.value = clamp(S.ring.v, 0, 1); ringMat.uniforms.uP.value = S.holdP;

    // fur: tips hang with gravity and trail behind movement (scrolling included)
    faceDir.set(0, 0, 1).applyEuler(head.rotation);
    body.material.uniforms.uFaceDir.value.copy(faceDir);
    if (S.lastAx === null) { S.lastAx = S.ax; S.lastAy = S.ay; }
    const vx = dt > 0 ? (S.ax - S.lastAx) / dt / U : 0, vy = dt > 0 ? -(S.ay - S.lastAy) / dt / U : 0;
    S.lastAx = S.ax; S.lastAy = S.ay;
    const k = 1 - Math.exp(-dt * 9);
    S.vel.x += (clamp(vx, -12, 12) - S.vel.x) * k; S.vel.y += (clamp(vy + S.hopV, -12, 12) - S.vel.y) * k;
    disp.set(-S.vel.x * F.lag + shakeX, -F.gravity * F.length - S.vel.y * F.lag, 0);
    disp.x += Math.sin(now * 1.3) * 0.004; disp.z = Math.cos(now * 1.1) * 0.004;
    if (disp.length() > F.maxBend) disp.setLength(F.maxBend);
    shared.uDisp.value.copy(disp).multiplyScalar(Math.max(0.0001, S.appear.v));
  }
  function place() {
    left = S.ax - anchorPx.x; top = S.ay - anchorPx.y;
    stageEl.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
    stageEl.classList.add('on');
    stage.updateMatrixWorld(true);
    toScreen(body, bodyPx);
    hit.style.transform = `translate3d(${(bodyPx.x - U * 0.65).toFixed(1)}px, ${(bodyPx.y - U * 0.95).toFixed(1)}px, 0)`;
    hit.style.visibility = S.appear.v > 0.6 && !S.swapTo && !S.jump && !reduce && bodyPx.y > navH && bodyPx.y < vh ? 'visible' : 'hidden';
  }
  const offscreen = () => top > vh || top + H < navH || left > vw || left + W < 0;

  /* ---------- adaptive quality ---------- */
  let sampleT = 0, sampleN = 0, lowRuns = 0, skipSample = true;
  function perf(dt) {
    sampleT += dt; sampleN++;
    if (sampleT < CONFIG.perf.sampleSeconds) return;
    const fps = sampleN / sampleT; sampleT = 0; sampleN = 0;
    if (skipSample || document.visibilityState !== 'visible') { skipSample = false; return; }
    lowRuns = fps < CONFIG.perf.lowFps ? lowRuns + 1 : 0;
    if (lowRuns < 2) return;
    lowRuns = 0;
    if (layers > F.minLayers) setLayers(Math.max(F.minLayers, layers - 4));
    else if (dprScale > 0.67) { dprScale -= 0.15; layout(); }
  }

  /* ---------- loop: runs only while she can be seen ---------- */
  let running = false, last = 0;
  function frame(ms) {
    try { tick(ms); } catch (err) { console.error('[moyna]', err); sleep(); }   // never leave a dead loop marked as running
  }
  function tick(ms) {
    const dt = Math.min(0.05, Math.max(0.0005, (ms - last) / 1000)); last = ms;
    const now = ms / 1000;
    updatePerch();
    if (!S.perch) { sleep(); return; }
    behave(now, dt); stepJump(dt); stepSprings(dt); pose(now, dt); updateBubbles(dt); place();
    if (offscreen() && !bubbles.length && !S.swapTo && !S.jump) { sleep(); return; }
    perf(dt);
    renderer.render(scene, camera);
  }
  function wake() {
    if (running || reduce || document.hidden) return;
    running = true; last = performance.now(); skipSample = true; sampleT = 0; sampleN = 0;
    renderer.setAnimationLoop(frame);
  }
  function sleep() { if (!running) return; running = false; renderer.setAnimationLoop(null); }

  /* ---------- reduced motion: a still pose on the demo window, no travel ---------- */
  function stillPose() {
    const hero = pickPerch(); if (!hero) { stageEl.classList.remove('on'); return; }
    S.perch = hero; const pt = spotPoint(hero, hero.spot); S.ax = pt.x; S.ay = pt.y;
    S.appear.snap(1); S.headRoll.snap(0.14); S.headYaw.snap(-0.3); S.bodyYaw.snap(-0.15);
    S.lastAx = S.ax; S.lastAy = S.ay;
    pose(0, 0); place(); hit.style.visibility = 'hidden';
    renderer.render(scene, camera);
  }

  /* ---------- start ---------- */
  layout();
  let relayout = 0;
  const onLayoutChange = () => { clearTimeout(relayout); relayout = setTimeout(() => { layout(); reduce ? stillPose() : wake(); }, 150); };
  let lastW = innerWidth;
  addEventListener('resize', () => {
    if (mobile && innerWidth === lastW) { vh = innerHeight; layoutVersion++; wake(); return; }   // phone toolbar moved
    lastW = innerWidth; onLayoutChange();
  });
  let roTimer = 0;   // page content changed size (a FAQ opened, the demo grew): re-check spots, at most every 300 ms
  new ResizeObserver(() => { clearTimeout(roTimer); roTimer = setTimeout(() => { layoutVersion++; wake(); }, 300); }).observe(document.querySelector('main') || document.body);
  document.fonts.ready.then(onLayoutChange);
  if (reduce) {
    stillPose();
    addEventListener('scroll', () => { if (S.perch) { const pt = spotPoint(S.perch, S.perch.spot); S.ax = pt.x; S.ay = pt.y; place(); hit.style.visibility = 'hidden'; } }, { passive: true });
    return;
  }
  S.nextBlink = nowS() + 2; S.nextTilt = nowS() + 3; S.nextFlick = nowS() + 4;
  addEventListener('scroll', wake, { passive: true });
  document.addEventListener('visibilitychange', () => (document.hidden ? sleep() : wake()));
  wake();
}
