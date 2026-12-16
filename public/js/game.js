/* Kolam Mancing LIVE — game engine. Needs three.js (global THREE), data.js and fish-art.js. */
(async () => {
'use strict';
const D = window.PondData, ART = window.FishArt, RAR = D.RARITY, SPECIES = D.SPECIES;
const SP = Object.fromEntries(SPECIES.map(s => [s.id, s]));
const FISHABLE = SPECIES.filter(s => !s.boss);
const tierN = RAR.map((_,tier)=>FISHABLE.filter(sp=>sp.r===tier).length);
const $ = s => document.querySelector(s);
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, smooth = k => k * k * (3 - 2 * k);
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const seeded = seed => { let s = hash(seed) || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909), (s >>>= 0) / 4294967296)); };

/* ================= config ================= */
const DEF = {
  mode: 'production', lang: 'id', seats: 32, joinKeywords: ['ikut', 'fish', 'join'], joinOnAnyComment: false,
  idleMinutes: 5, heartGoal: 3000, rareGoal: 20, goldenSeconds: 60, dayMinutes: 24, startHour: 9, biteMin: 9, biteMax: 20,
  cardMinRarity: 1, bossSeconds: 120, bossMinSeconds: 60, bossBaseHp: 1500, teamSeconds: 60, strikeSeconds: 60, giftCard: false, sound: true, renderScale: 1, ws: 'auto', bots: false, botRate: 1
};
const STAGE_DEF = { heartGoal: 600, rareGoal: 6, dayMinutes: 8, biteMin: 4, biteMax: 10, idleMinutes: 3, sound: false, bots: true, goldenSeconds: 40, bossSeconds: 120, bossBaseHp: 800 };
const qs = new URLSearchParams(location.search), hashArg = location.hash.slice(1);
let served = false, cfg = { ...DEF };
try { const r = await fetch('config.json', { cache: 'no-store' }); if (r.ok) { cfg = { ...DEF, ...(await r.json()) }; served = true; } } catch (e) { /* static preview */ }
if (!served) { cfg.mode = qs.get('mode') || (hashArg === 'production' ? 'production' : 'staging'); if (cfg.mode === 'staging') Object.assign(cfg, STAGE_DEF); }
if (qs.get('lang')) cfg.lang = qs.get('lang');
const STAGING = cfg.mode !== 'production';
document.body.classList.toggle('staging', STAGING);
$('#badge').hidden = !STAGING;

/* ================= i18n ================= */
let L, LI, LOC, nfCache = {};
function setLang(lang) {
  cfg.lang = D.T[lang] ? lang : 'id'; L = D.T[cfg.lang]; LI = D.LANG_IDX[cfg.lang]; LOC = D.LOCALE[cfg.lang]; nfCache = {};
  document.documentElement.lang = cfg.lang;
  const kw = cfg.joinKeywords.find(k => ({ id: /^ikut$/i, en: /fish|join|cast/ }[cfg.lang] || /./).test(k)) || cfg.joinKeywords[0];
  joinKw = kw;
  $('#joinA').textContent = L.joinA; $('#joinKw').textContent = kw; $('#joinB').textContent = L.joinB;
  $('#rareL').textContent = L.rare; $('#heartL').textContent = L.hearts; $('#gT').textContent = L.gifts; $('#dexL').textContent = L.dex;
  renderGuide(); updateDex(); updateSeats(); meterKey=null;
  if (boss && !boss.out) showEvent('boss',t('boss'),esc(t('bossHint')),boss.hp/boss.max*100,'');
  else if (team) renderTeam();
  else if (strikeP) renderStrike(strikeP);
  else if (golden>0) showEvent('gold',L.golden,esc(L.goldenSub),100,'');
  if (currentCard) renderCard(currentCard);
  const labels=LI ? ['Host & viewers','Comments','Controls & gifts'] : ['Host & penonton','Komentar','Tombol & gift'];
  labels.forEach((label,i)=>$('.z'+(i+1)).textContent='TikTok · '+label);
  boardDirty = true;
}
let joinKw = 'ikut';
function renderGuide() {
  const heart = '<path d="M12 21s-8-5.2-8-11.2A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8C20 15.8 12 21 12 21z" fill="#ff4f7b"/>';
  const row = (k, v, cls = '') => `<li class="${cls}"><span class="k">${k}</span><span class="v">${esc(v)}</span></li>`;
  const G = Object.fromEntries(D.GIFTS.map(g => [g.act, g.min])), coin = (n, plus) => `<i class="coin">${fmtN(n)}${plus ? '+' : ''}</i>`;
  $('#gL').innerHTML = row(`<svg class="ico" viewBox="0 0 24 24">${heart}</svg>${esc(L.gLike)}`, L.gLikeD) +
    row(coin(G.bait), L.gBait) + row(coin(G.bait2, 1), L.gBait2) + row(coin(G.rod, 1), L.gRod, 'big') + row(coin(G.rain, 1), L.gRain, 'big') + row(coin(G.boss, 1), L.gBoss, 'boss');
}
// the gift list can be switched off (giftCard: false) so the stream can show its own gift graphics there; the space stays reserved
$('#guide').classList.toggle('blank', !cfg.giftCard);
function updateDex(pop) {
  const n = Object.keys(dexCount).length, el = $('#dexP'); $('#dexN').textContent = `${n}/${SPECIES.length}`;
  if (pop) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
}
const t = (k, v = {}) => String(L[k] ?? k).replace(/\{(\w+)\}/g, (_, n) => v[n] ?? '');
const nf = d => nfCache[d] || (nfCache[d] = new Intl.NumberFormat(LOC, { minimumFractionDigits: d, maximumFractionDigits: d }));
const fmtKg = kg => nf(kg < 1 ? 2 : kg < 100 ? 1 : 0).format(kg) + ' kg';
const fmtN = n => nf(0).format(Math.round(n));
const spName = sp => sp.names[LI];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let boardDirty = true;

/* ================= renderer ================= */
const stage = $('#stage'), canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2d5a2a);
scene.fog = new THREE.Fog(0x2d5a2a, 40, 80);
const camera = new THREE.PerspectiveCamera(34, 9 / 16, .1, 200);
const camTarget = new THREE.Vector3(0, 0, -4.1);
let shake = 0; const camBase = new THREE.Vector3();
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let W = 1, H = 1;
function resize() {
  W = stage.clientWidth; H = stage.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * (cfg.renderScale || 1));
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  const hf = 2 * Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect);
  const D0 = clamp(19 / (2 * Math.tan(hf / 2)), 20, 80), pitch = 60 * Math.PI / 180;
  camera.position.set(0, Math.sin(pitch) * D0, camTarget.z + Math.cos(pitch) * D0); camBase.copy(camera.position);
  camera.lookAt(camTarget);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  placeAllTags();
}
const hemi = new THREE.HemisphereLight(0xcfefff, 0x3a5a2a, .9); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 1.1); sun.position.set(-8, 20, -6); scene.add(sun);
sun.castShadow = true;
sun.shadow.mapSize.set(1536,1536);
Object.assign(sun.shadow.camera,{left:-16,right:16,top:17,bottom:-17,near:.2,far:55});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.normalBias=.055;
sun.shadow.bias=-.00035;
const M = (() => { const c = {}; return (col, o = {}) => { const k = col + JSON.stringify(o); return c[k] || (c[k] = new THREE.MeshStandardMaterial(Object.assign({ color: col, flatShading: true, roughness: .85 }, o))); }; })();

/* ================= pond geometry ================= */
const RX = 5.0, RZ = 8.2, WALK = 1.45, DECK_Y = .34;
const ell = (x, z, ox = 0) => Math.hypot(x / (RX + ox), z / (RZ + ox));
function ePt(a, off = 0) { let nx = Math.cos(a) / RX, nz = Math.sin(a) / RZ; const l = Math.hypot(nx, nz); nx /= l; nz /= l; return { x: RX * Math.cos(a) + nx * off, z: RZ * Math.sin(a) + nz * off, nx, nz }; }
const ARC = []; { let s = 0, prev = ePt(0); for (let i = 1; i <= 1440; i++) { const a = i / 1440 * Math.PI * 2, p = ePt(a); s += Math.hypot(p.x - prev.x, p.z - prev.z); ARC.push([s, a]); prev = p; } }
const PERIM = ARC[ARC.length - 1][0];
function aAt(frac) { frac = ((frac % 1) + 1) % 1; const s = frac * PERIM; let lo = 0, hi = ARC.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (ARC[m][0] < s) lo = m + 1; else hi = m; } return ARC[lo][1]; }
const fracOfA = (() => { const bottom = ARC.findIndex(p => p[1] >= Math.PI / 2); return ARC[bottom][0] / PERIM; })(); // frac at the bottom middle
const noise = (x, z) => Math.sin(x * .45) * Math.cos(z * .38) * .5 + Math.sin(x * 1.1 + z * .8) * .25 + Math.sin(z * 2.1 - x * .6) * .1;

/* terrain */
{
  const g = new THREE.PlaneGeometry(70, 70, 210, 210); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, col = [], c = new THREE.Color();
  const sand = new THREE.Color(0xd8c08a), deep = new THREE.Color(0x124d50), mud = new THREE.Color(0x5b4a2e), g1 = new THREE.Color(0x346b4b), g2 = new THREE.Color(0x193f39), g3 = new THREE.Color(0x729551), path = new THREE.Color(0xb59a6a);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), e = ell(x, z), n = noise(x, z);
    let y;
    if (e < 1) { y = Math.max(-1.7, -.25 - (1 - e) * 3.2); c.copy(deep).lerp(sand, clamp((e - .55) / .45, 0, 1) ** 2); }
    else if (e < 1.04) { y = lerp(-.25, .1, (e - 1) / .04); c.copy(mud); }
    else {
      y = .1 + Math.max(0, n) * .25 + Math.max(0, ell(x, z, 3) - 1) * .6;
      c.copy(g1).lerp(g2, clamp(.5 + n * .8, 0, 1)).lerp(g3, clamp(Math.sin(x * 3.1) * Math.cos(z * 2.7) * .5, 0, .35));
      const eo = ell(x, z, WALK + .2); if (eo < 1.05) c.lerp(mud, .55);
      if (Math.abs(x - z * .15 - 2.5) < .9 && z > RZ + 1) c.lerp(path, .8); // dirt path toward the bottom
    }
    p.setY(i, y); col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 })));
}
const groundY = (x, z) => .1 + Math.max(0, noise(x, z)) * .25 + Math.max(0, ell(x, z, 3) - 1) * .6;

/* water */
const ripples = Array.from({ length: 20 }, () => new THREE.Vector4(0, 0, -99, 0)); let ripI = 0;
const WU = { uTime: { value: 0 }, uRip: { value: ripples }, uNight: { value: 0 }, uDusk: { value: 0 }, uGold: { value: 0 }, uBoss: { value: 0 }, uRain: { value: 0 }, uCam: { value: camera.position }, uR: { value: new THREE.Vector2(RX, RZ) } };
const water = new THREE.Mesh(new THREE.PlaneGeometry(RX * 2 + .6, RZ * 2 + .6, 100, 140).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: WU,
  vertexShader: `uniform float uTime;uniform vec4 uRip[20];varying vec3 vW;varying float vRing;
  void main(){vec3 p=position;float h=sin(p.x*1.1+uTime*1.4)*.02+sin(p.z*1.3-uTime*1.2)*.02;float ring=0.;
  for(int i=0;i<20;i++){vec4 r=uRip[i];float t=uTime-r.z;if(t>0.&&t<2.6){float d=distance(p.xz,r.xy);float w=exp(-pow((d-t*1.9)*3.2,2.))*exp(-t*1.5)*r.w;ring+=w;h+=w*.06*sin(d*10.-t*14.);}}
  p.y+=h;vRing=ring;vec4 wp=modelMatrix*vec4(p,1.);vW=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}`,
  fragmentShader: `uniform float uTime,uNight,uGold,uBoss,uRain,uDusk;uniform vec3 uCam;uniform vec2 uR;varying vec3 vW;varying float vRing;
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  void main(){float e=length(vW.xz/uR);if(e>1.01)discard;float d=clamp((1.-e)*2.2,0.,1.);
  float t=uTime*.52;
  vec2 q=vW.xz;
  float warp=sin(q.y*2.+t)+.45*sin(q.x*3.-t);
  float swell=sin(q.y*8.+warp+sin(q.x*3.+t)+t);
  vec3 col=mix(vec3(.32,.70,.57),vec3(.06,.32,.34),smoothstep(.0,1.,d));
  float net=sin(q.x*5.+warp)+sin(q.y*5.+sin(q.x*4.-t)+t);
  col+=vec3(.18,.19,.12)*(1.-smoothstep(.0,.23,abs(net)))*(1.-d);
  vec3 v=normalize(uCam-vW);
  float sky=pow(1.-v.y,1.4)*(.55+.3*swell+.15*warp);
  col+=vec3(.46,.78,.92)*sky;
  col=mix(col,col*vec3(.34,.53,.77)+vec3(.02,.02,.07),uNight);
  float band=exp(-abs(q.x+1.4+.45*warp)*1.45)*(.3+.7*smoothstep(.35,1.,swell));
  col+=vec3(.91,.41,.10)*(uDusk*band+uGold*(.2+band));
  col=mix(col,vec3(.19,.05,.29),uBoss*d*.9);
  col=col*(1.-.15*uRain)+vRing*vec3(.56,.78,.83);
  gl_FragColor=vec4(col,(.39+.095*d+.32*uBoss*d+vRing*.22)*(1.-smoothstep(.97,1.01,e)));}`
}));
water.renderOrder = 2; scene.add(water);
let elapsedTime = 0;
function ripple(x, z, s = 1) { ripples[ripI].set(x, z, elapsedTime, s); ripI = (ripI + 1) % ripples.length; }

/* boardwalk */
let deckMaterial;
const woodA = new THREE.Color(0xb17550), woodB = new THREE.Color(0x86583c), woodC = new THREE.Color(0xcc9466);
{
  const grain=document.createElement('canvas');
  grain.width=256; grain.height=48;
  const ctx=grain.getContext('2d');
  ctx.fillStyle='#fff'; ctx.fillRect(0,0,256,48);
  ctx.fillStyle='#614738'; ctx.fillRect(0,0,20,48);
  ctx.strokeStyle='#57291255';
  for(let i=0;i<24;i++){
    const y=rnd(0,48);
    ctx.beginPath();ctx.moveTo(0,y);ctx.quadraticCurveTo(130,y+rnd(-8,8),256,y);ctx.stroke();
  }
  deckMaterial=new THREE.MeshStandardMaterial({roughness:.76,map:new THREE.CanvasTexture(grain)});
  const shape=new THREE.Shape();
  shape.moveTo(-.71,-.127);shape.lineTo(.71,-.127);shape.lineTo(.71,.127);shape.lineTo(-.71,.127);
  const plank=new THREE.ExtrudeGeometry(shape,{depth:.06,bevelThickness:.015,bevelSize:.014,bevelSegments:1});
  plank.center(); plank.rotateX(-Math.PI/2);
  const {position,uv}=plank.attributes;
  for(let i=0;i<position.count;i++) uv.setXY(i,position.getX(i)/WALK+.5,position.getZ(i)/.29+.5);
  const n=163, im=new THREE.InstancedMesh(plank,deckMaterial,n);
  const o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const a = aAt(i / n), p = ePt(a, WALK / 2 - .05);
    o.position.set(p.x, DECK_Y + (Math.random() - .5) * .02, p.z); o.rotation.set(0, Math.atan2(-p.nz, p.nx), (Math.random() - .5) * .02); o.updateMatrix();
    im.setMatrixAt(i, o.matrix); c.copy([woodA, woodB, woodC][i % 3]).offsetHSL(0, 0, (Math.random() - .5) * .05); im.setColorAt(i, c);
  }
  scene.add(im);
  // edge beams, posts and railing
  const beams = [], posts = [], rails = [];
  const segN = 120;
  for (let i = 0; i < segN; i++) {
    const a1 = aAt(i / segN), a2 = aAt((i + 1) / segN);
    for (const off of [-.08, WALK - .02]) { const p1 = ePt(a1, off), p2 = ePt(a2, off); beams.push([p1, p2, DECK_Y - .08, .12]); }
    const q1 = ePt(a1, WALK - .1), q2 = ePt(a2, WALK - .1); rails.push([q1, q2, DECK_Y + .55, .06]);
    if (i % 2 === 0) posts.push([ePt(a1, WALK - .1), DECK_Y + .3, .07, .55]);
    if (i % 4 === 0) posts.push([ePt(a1, -.05), (DECK_Y - 1.6) / 2, .09, DECK_Y + 1.6]);
  }
  const box = new THREE.BoxGeometry(1, 1, 1), beamM = new THREE.InstancedMesh(box, M(0x7a4f2a), beams.length + rails.length);
  beams.concat(rails).forEach(([p1, p2, y, th], i) => { const dx = p2.x - p1.x, dz = p2.z - p1.z; o.position.set((p1.x + p2.x) / 2, y, (p1.z + p2.z) / 2); o.rotation.set(0, Math.atan2(-dz, dx), 0); o.scale.set(Math.hypot(dx, dz) + .03, th, th); o.updateMatrix(); beamM.setMatrixAt(i, o.matrix); });
  scene.add(beamM);
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 6), postM = new THREE.InstancedMesh(cyl, M(0x6a4322), posts.length);
  posts.forEach(([p, y, r, h], i) => { o.position.set(p.x, y, p.z); o.rotation.set(0, 0, 0); o.scale.set(r, h, r); o.updateMatrix(); postM.setMatrixAt(i, o.matrix); });
  scene.add(postM);
}

/* glow sprite texture */
const dotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();

const swaying=[], shadeGeo=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
const shadeMat=new THREE.MeshBasicMaterial({color:0x091b1a,map:dotTex,transparent:true,opacity:.74,depthWrite:false});
function contact(parent,x,y,z,w,d) {
  const m=new THREE.Mesh(shadeGeo,shadeMat);
  m.scale.set(w,1,d); m.position.set(x,y,z);parent.add(m);
}
for(let i=0;i<30;i++){
  const p=ePt(aAt(i/30),-.11);
  contact(scene,p.x,.05,p.z,.84,.86);
}
/* lanterns + bunting */
const lanterns = [], lanternLights = [];
{
  const N = 10, postG = new THREE.CylinderGeometry(.06, .08, 2.1, 6), lampG = new THREE.CylinderGeometry(.22, .18, .48, 12), capG = new THREE.ConeGeometry(.26, .17, 8);
  const lampM = new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff8a1a, emissiveIntensity: .6, flatShading: true });
  const pts = [];
  for (let i = 0; i < N; i++) {
    const a = aAt(fracOfA + (i + .5) / N), p = ePt(a, WALK + .12);
    const post = new THREE.Mesh(postG, M(0x5a3a1e)); post.position.set(p.x, DECK_Y + 1.05 - .2, p.z); scene.add(post);
    const lamp = new THREE.Mesh(lampG, lampM); lamp.position.set(p.x - p.nx * .25, DECK_Y + 1.55, p.z - p.nz * .25); scene.add(lamp);
    const cap = new THREE.Mesh(capG, M(0x3b2614)); cap.position.copy(lamp.position).y += .31; scene.add(cap); swaying.push(lamp,cap);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xffb04a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .3 }));
    glow.position.copy(lamp.position); glow.scale.setScalar(2.6); scene.add(glow);
    lanterns.push(glow); pts.push({ a, p });
    if (i % 3 === 0) { const L0 = new THREE.PointLight(0xffa040, 0, 7, 1.6); L0.position.copy(lamp.position); scene.add(L0); lanternLights.push(L0); }
  }
  // bunting strings between posts, following the outside of the walk
  const flagCols = [0xc46539, 0xefbb61, 0x508782, 0xf4db9d].map(c => new THREE.Color(c));
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-.11, 0, 0, .11, 0, 0, 0, -.26, 0], 3)); tri.computeVertexNormals();
  const flags = [], linePts = [];
  for (let i = 0; i < N; i++) {
    let a1 = pts[i].a, a2 = pts[(i + 1) % N].a; if (a2 < a1) a2 += Math.PI * 2;
    const K = 22; let prev = null;
    for (let k = 0; k <= K; k++) {
      const u = k / K, a = lerp(a1, a2, u), p = ePt(a, WALK + .12), y = DECK_Y + 1.8 - Math.sin(Math.PI * u) * .38, cur = new THREE.Vector3(p.x, y, p.z);
      if (prev) linePts.push(prev, cur); prev = cur;
      if (k && k < K && k % 2 === 0) flags.push({ p, y, tan: Math.atan2(-p.nx, -p.nz) + Math.PI / 2 });
    }
  }
  const lg = new THREE.BufferGeometry().setFromPoints(linePts);
  scene.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x3a2a1a })));
  const fm = new THREE.InstancedMesh(tri, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .8 }), flags.length), o = new THREE.Object3D();
  flags.forEach((f, i) => { o.position.set(f.p.x, f.y, f.p.z); o.rotation.set(0, f.tan, 0); o.updateMatrix(); fm.setMatrixAt(i, o.matrix); fm.setColorAt(i, flagCols[i % flagCols.length]); });
  scene.add(fm);
}

/* decor: palms, banana plants, bushes, flowers, huts, jars, rocks */
{
  const R = seeded('pond-decor');
  const outside = (x, z, m = .9) => ell(x, z, WALK + m) > 1;
  const leafG = (() => { const g = new THREE.PlaneGeometry(.56, 2.1, 2, 18); g.translate(0, 1.05, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, (i%3===1 ? .08:0)-(y*y)*.22); p.setX(i, p.getX(i) * Math.sin(Math.PI * clamp(y / 2.1, .05, 1)) * (i%17===0 ? .51:1.3)); } g.computeVertexNormals(); return g; })();
  const leafM = [M(0x3b8852, { side: THREE.DoubleSide }), M(0x21644a, { side: THREE.DoubleSide }), M(0x78a94d, { side: THREE.DoubleSide })];
  const trunkG = new THREE.CylinderGeometry(.13, .17, 1, 6), trunkM = M(0x8a6a44);
  function palm(x, z, h = rnd(3.2, 4.6)) {
    const g = new THREE.Group(); let px = 0, py = 0, bend = rnd(-.35, .35), bx = Math.sign(x) * .12;
    for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(trunkG, trunkM); s.scale.y = h / 6; s.position.set(px, py + h / 12, 0); s.rotation.z = -bx * i * .6 + bend * .1; g.add(s); px += Math.sin(-s.rotation.z) * h / 6; py += h / 6 * Math.cos(s.rotation.z); }
    for (let k = 0; k < 8; k++) { const l = new THREE.Mesh(leafG, pick(leafM)); l.position.set(px, py, 0); l.rotation.set(0, k / 8 * Math.PI * 2 + R(), 0); l.rotateX(1.1 + R() * .35); g.add(l); }
    g.position.set(x, groundY(x, z), z); g.scale.setScalar(rnd(.9, 1.2)); scene.add(g);
  }
  function banana(x, z) {
    const g = new THREE.Group(); const n = 6 + (R() * 3 | 0);
    for (let k = 0; k < n; k++) { const l = new THREE.Mesh(leafG, pick(leafM)); l.scale.set(1.6, .9, 1); l.rotation.set(0, k / n * 6.28 + R(), 0); l.rotateX(.45 + R() * .5); if (!k) swaying.push(l); g.add(l); }
    g.position.set(x, groundY(x, z), z); g.scale.setScalar(rnd(.7, 1.05)); scene.add(g);
  }
  const bushG = new THREE.IcosahedronGeometry(1, 0), bushM = [M(0x22523d), M(0x497b42), M(0x183d34)];
  function bush(x, z, s = rnd(.4, .85)) { for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(bushG, pick(bushM)); b.scale.setScalar(s * rnd(.6, 1)); b.position.set(x + rnd(-.4, .4) * s, groundY(x, z) + s * .45, z + rnd(-.4, .4) * s); b.rotation.set(R() * 3, R() * 3, 0); scene.add(b); } }
  const flowerG = new THREE.SphereGeometry(.09, 6, 4), flowerM = [M(0xff6f9a), M(0xffb030), M(0xfff1a0), M(0xff4f4f), M(0xffffff)];
  function flowers(x, z) { for (let k = 0; k < 7; k++) { const f = new THREE.Mesh(flowerG, pick(flowerM)); const fx = x + rnd(-.5, .5), fz = z + rnd(-.5, .5); f.position.set(fx, groundY(fx, fz) + rnd(.15, .45), fz); scene.add(f); } }
  function hut(x, z, ry, s = 1) {
    const g = new THREE.Group(), bam = M(0xc9a26a), dark = M(0x6a4a2a), thatch = M(0xad6632);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = new THREE.Mesh(trunkG, dark); p.scale.set(.6, .7, .6); p.position.set(sx * 1.1, .35, sz * .9); g.add(p); }
    contact(g,0,.14,0,6,5);
    for(let j=0;j<7;j++){
      const tier=new THREE.Mesh(new THREE.ConeGeometry(2.36-j*.31,.22,4,1,true,0,Math.PI*2),j%2?dark:thatch);
      tier.rotation.y=Math.PI/4;tier.position.y=1.99+j*.18;tier.scale.z=.85;g.add(tier);
    }
    for(let j=-7;j<=7;j++){
      const bamboo=new THREE.Mesh(trunkG,bam);
      bamboo.position.set(j*.145,1.36,.87);bamboo.scale.set(.46,1.14,.36);g.add(bamboo);
    }
    const floor = new THREE.Mesh(new THREE.BoxGeometry(2.6, .12, 2.2), M(0x9a6a3a)); floor.position.y = .7; g.add(floor);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 1.8), bam); wall.position.y = 1.35; g.add(wall);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(.55, .85), M(0x3a2414)); door.position.set(.4, 1.2, .91); g.add(door);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(.45, .35), M(0xffd27a, { emissive: 0xff9a2a, emissiveIntensity: .5 })); win.position.set(-.5, 1.45, .91); g.add(win); lanterns.push({ win: win.material });
    for(const s of [-1,1]){
      for(const z of [-1,1]){
        const beam=new THREE.Mesh(trunkG,dark);
        beam.position.set(.8*s,2.55,.68*z);
        beam.scale.set(.6,1.72,.6);
        beam.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(s*1.6,-1.3,z*1.36).normalize());
        g.add(beam);
      }
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.25, 1.3, 4), thatch); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, .85); roof.position.y = 2.55; g.add(roof);
    g.position.set(x, groundY(x, z), z); g.rotation.y = ry; g.scale.setScalar(s); scene.add(g);
  }
  const jarG = new THREE.LatheGeometry([[0, 0], [.22, .02], [.3, .25], [.27, .5], [.16, .6], [.18, .66], [0, .66]].map(([a, b]) => new THREE.Vector2(a, b)), 9);
  function jar(x, z) { const j = new THREE.Mesh(jarG, M(pick([0x8a4a2a, 0x6a3a24, 0x9a5a34]))); j.position.set(x, groundY(x, z), z); j.scale.setScalar(rnd(.9, 1.4)); scene.add(j); }
  const rockG = new THREE.DodecahedronGeometry(1, 0);
  function rock(x, z, s = rnd(.25, .6)) { const r = new THREE.Mesh(rockG, M(pick([0x717772,0x495c52,0x738346]))); r.scale.set(s * rnd(1, 1.5), s * .7, s); r.position.set(x, groundY(x, z) + s * .2, z); r.rotation.set(R() * 3, R() * 3, 0); scene.add(r);
    contact(scene,x,groundY(x,z)+.05,z,s*4,s*3);
    const grass=new THREE.Mesh(leafG,pick(leafM));
    grass.position.set(x+s,groundY(x,z),z);grass.scale.set(.45,.42,.4);grass.rotation.z=.6;scene.add(grass);
  }
  for(let i=0;i<64;i++){
    const x=R()*24-12,z=-14-R()*15;
    bush(x,z,1.5+R()*1.4);
    if(i%5===0) palm(x,z);
  }
  hut(-3,-21,.24,1.75); hut(6,-22,-.5,1.35);
  palm(-7,-17,4.8); palm(2,-18,5);
  for(const side of [-1,1]){
    for(let j=0;j<13;j++){
      const x=side*(5+R()*4),z=7+R()*8;
      bush(x,z,1.1);banana(x,z);rock(x,z);
    }
  }
  for(let j=0;j<15;j++){const p=ePt(j*.42,WALK+1.3); rock(p.x,p.z);banana(p.x,p.z);}
  hut(8.4, -9.8, -.5, 1.05); hut(-9.2, 12.4, .5, 1); hut(8.8, 12.6, -.3, .95); hut(-9.5, -12.5, .4, 1.1);
  for (const [x, z] of [[7.4, -4], [-8.2, -6.5], [9.4, 2.5], [-9.2, 3], [6.8, 7.4], [-7.4, 8.5], [3.4, -12.5], [-3.6, -12.8], [10.4, -13], [-11, -2]]) palm(x, z);
  for (let i = 0; i < 60; i++) { const x = rnd(-12, 12), z = rnd(-15, 15); if (!outside(x, z, 1.2)) continue; (R() < .35 ? banana : R() < .7 ? bush : flowers)(x, z); }
  for (let i = 0; i < 70; i++) { const a = R() * 6.28, p = ePt(a, WALK + rnd(.6, 1.6)); if (Math.abs(p.x) > 11.5) continue; (R() < .55 ? bush : R() < .8 ? flowers : rock)(p.x, p.z); }
  for (const [x, z] of [[7, -7.6], [7.4, -7.1], [-7.6, 10.4], [7.2, 10.2], [-7.9, -10.2]]) jar(x, z);
  // lily pads and lotus on the water
  const petal=new THREE.SphereGeometry(1,6,5);
  const padG = new THREE.CircleGeometry(.36, 12, .35, Math.PI * 2 - .35).rotateX(-Math.PI / 2), padM = M(0x478444, { side: THREE.DoubleSide }), lotus = M(0xff8fb8, { emissive: 0x3a0a1a });
  for (let i = 0; i < 29; i++) {
    const a = R() * 6.28, e = rnd(.80, .94), x = Math.cos(a) * RX * e, z = Math.sin(a) * RZ * e;
    const m = new THREE.Mesh(padG, padM); m.position.set(x, .03, z); m.rotation.y = R() * 6; m.scale.setScalar(rnd(.7, 1.3)); scene.add(m);
    if (R()<.32) for(let j=0;j<6;j++){
      const f=new THREE.Mesh(petal,lotus),angle=j*Math.PI/3;
      f.scale.set(.07,.1,.13);
      f.position.set(x+Math.sin(angle)*.11,.12,z+Math.cos(angle)*.11);
      f.rotation.y=angle;f.rotateX(-.52);scene.add(f);
    }
  }
}
// Batch static scenery while leaving wind-driven leaves and lamps independent.
{
  scene.updateMatrixWorld();
  const batches=new Map();
  scene.traverse(m=>{
    if(!m.isMesh || m.isInstancedMesh || swaying.includes(m)) return;
    const key=m.geometry.uuid+m.material.uuid;
    if(!batches.has(key)) batches.set(key,[]);
    batches.get(key).push(m);
  });
  for(const group of batches.values()){
    if(group.length<4) continue;
    const batch=new THREE.InstancedMesh(group[0].geometry,group[0].material,group.length);
    group.forEach((m,i)=>{batch.setMatrixAt(i,m.matrixWorld);m.parent.remove(m);});
    scene.add(batch);
  }
}

// Static scenery is instanced before registering it for the sun's shadow pass.
scene.traverse(m=>{
  if(!m.isMesh || m.material.transparent) return;
  m.receiveShadow=true;
  m.castShadow=m.geometry.type!=='PlaneGeometry' || m.geometry.attributes.position.count<100;
});

/* fireflies, rain, golden sparkles, splash particles */
function points(n, size, color, blending = THREE.AdditiveBlending) {
  const pos = new Float32Array(n * 3).fill(-80), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ size, map: dotTex, color, transparent: true, depthWrite: false, blending });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts); return { pos, g, m };
}
const flies = points(80, .3, 0xeaff8a), flyBase = Array.from({ length: 80 }, () => { const a = rnd(0, 6.28), p = ePt(a, WALK + rnd(.3, 4)); return [p.x, rnd(.6, 2.6), p.z, rnd(0, 6)]; });
const sparks = points(36, .27, 0xffd75a), sparkV = new Float32Array(36);
const SPN = 600, splashP = points(SPN, .26, 0xd9f6ff), spVel = new Float32Array(SPN * 3), spLife = new Float32Array(SPN); let spI = 0;
function splash(x, z, n = 16, power = 1, col) {
  for (let k = 0; k < n; k++) { const i = spI; spI = (spI + 1) % SPN; const a = rnd(0, 6.28), s = rnd(.4, 1.6) * power; splashP.pos.set([x, .05, z], i * 3); spVel.set([Math.cos(a) * s, rnd(1.8, 4) * power, Math.sin(a) * s], i * 3); spLife[i] = rnd(.5, 1); }
  if(reduced){ n=Math.ceil(n*.36); power*=.65; }
  ripple(x, z, Math.min(1.6, .5 + power * .4)); sfx.splash(power);
}
const RAIN_N = 700, rainPos = new Float32Array(RAIN_N * 6), rainG = new THREE.BufferGeometry(); rainG.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainM = new THREE.LineBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0 }); const rainL = new THREE.LineSegments(rainG, rainM); rainL.frustumCulled = false; scene.add(rainL);
for (let i = 0; i < RAIN_N; i++) { const x = rnd(-11, 11), y = rnd(0, 14), z = rnd(-16, 14); rainPos.set([x, y, z, x - .05, y - .5, z + .05], i * 6); }

/* ================= fish textures, shadows, jumps ================= */
const texCache = {};
const customFish = new Set('koi_showa mas_koki lele_dumbo redtail arwana_super_red pari_motoro sidat_marmer phoenix thuy_quai'.split(' ').concat(
  SPECIES.filter(sp => sp.r === 4).map(sp => sp.id)
));
const fishURL = sp => 'assets/fish/' + (customFish.has(sp.id) ? 'custom/' : '') + sp.id + '.png?v=2';
function loadFish(img, sp) {
  img.onerror = () => {
    if (img.src.includes('/custom/')) {
      customFish.delete(sp.id);
      img.src = fishURL(sp);
    } else {
      img.onerror = null;
      img.src = ART.dataURI(sp);
    }
  };
  img.src = fishURL(sp);
}
function fishTex(sp) {
  if (texCache[sp.id]) return texCache[sp.id];
  const img = new Image(), tex = new THREE.Texture(img);
  img.onload = () => { tex.needsUpdate = true; };
  loadFish(img, sp);
  tex.anisotropy = 4;
  return (texCache[sp.id] = tex);
}

// UV seam under the belly. The same painted flank wraps around both shoulders.
const models = new Map();
const surfaceIds = ['koi_showa','arwana_super_red','redtail','mas_koki','koi_showa','koi_platinum','oranda'];
function buildFish(id) {
  const koi = id === 'koi_showa', cat = id === 'redtail', red = id === 'arwana_super_red';
  const art = SP[id].art, round = art.tail === 'veil';
  const root = new THREE.Group(), c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = koi ? '#fff4dc' : cat ? '#ffedbc' : '#f45829';
  ctx.fillRect(0, 0, 512, 256);
  if (cat) {
    ctx.fillStyle = '#262133';
    ctx.fillRect(0, 54, 512, 148);
    ctx.fillStyle = '#51495a';
    ctx.fillRect(0, 97, 512, 62);
  } else if (koi) {
    for (const [x,y,r,black] of [[55,145,47,1],[125,96,58],[200,145,53,1],[275,110,72],[335,165,45,1],[433,123,57],[392,81,23,1]]) {
      ctx.fillStyle = black ? '#181926' : '#ed3217';
      ctx.beginPath(); ctx.ellipse(x,y,r,r*.84,.5,0,Math.PI*2); ctx.fill();
    }
  } else {
    ctx.fillStyle = red ? '#f45829' : art.c2;
    ctx.fillRect(0,0,512,256);
    for (let j=0;j<13;j++) for(let i=0;i<14;i++) {
      ctx.beginPath(); ctx.arc(i*30+(j%2)*15,j*21,17,0,Math.PI*2);
      ctx.fillStyle = red ? '#bd311d' : art.c2;
      ctx.fill();
      ctx.strokeStyle = red ? '#ffa242' : art.c1;
      ctx.lineWidth = red ? 3 : 1;
      ctx.stroke();
    }
  }
  if (art.hump) {
    ctx.fillStyle=art.humpC;
    ctx.beginPath(); ctx.ellipse(409,128,88,64,0,0,Math.PI*2); ctx.fill();
  }
  const pos=[], uv=[], idx=[], sides=16;
  // Stations from tail root to upper lip, in body lengths.
  const radii = cat ? [.05,.07,.1,.13,.15,.145,.13,.1,0] :
    round ? [.046,.078,.16,.214,.24,.226,.18,.121,0] :
    red ? [.055,.086,.11,.12,.12,.11,.097,.067,0] : [.045,.074,.12,.15,.16,.15,.12,.078,0];
  radii.forEach((r,i)=>{
    const t=i/8, lift=red ? .075*t**7 : 0;
    for(let j=0;j<=sides;j++){
      const a=j*Math.PI*2/sides, n=pos.length/3;
      pos.push(-.33+.83*t,lift-r*Math.cos(a)*(cat ? .78:1),r*Math.sin(a)*(cat ? 1.34 : red ? .63 : .86));
      uv.push(t,j/sides);
      if(i && j) idx.push(n-18,n,n-1,n-18,n-17,n);
    }
  });
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const paint=new THREE.CanvasTexture(c);
  root.add(new THREE.Mesh(geo,new THREE.MeshStandardMaterial({map:paint,roughness:.39,emissiveMap:paint,emissive:0x695d54,side:THREE.DoubleSide})));
  const tail=new THREE.Group(); tail.name='tail'; tail.position.x=-.31; root.add(tail);
  function fin(parent,points,color){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));
    geometry.setIndex([0,1,2,0,2,3,0,3,4]); geometry.computeVertexNormals();
    parent.add(new THREE.Mesh(geometry,M(color,{side:THREE.DoubleSide,emissive:color,emissiveIntensity:.22})));
  }
  const accent = koi ? 0xffe2ad : cat || red ? 0xf43a18 : Number.parseInt(art.fin.slice(1),16);
  // Twin curved lobes fan out in plan view as well as in profile.
  for (const side of [-1,1]) {
    const w = side * (round ? .21 : .125), h = round ? .21 : .14;
    fin(tail,[[0,0,0],[-.12,h*.7,w*.48],[-.24,h,w],[-.18,0,w*.84],[-.22,-h,w*.46]],accent);
    fin(tail,[[0,0,0],[-.22,-h,w*.46],[-.09,-.07,w*.23],[-.04,-.04,0],[-.02,0,0]],accent);
  }
  fin(root,[[.13,.1,0],[red?-.13:0,.2,.015],[-.25,.14,.025],[-.3,.05,0],[-.12,.06,0]],cat?0x4e4352:accent);
  for (const s of [-1,1]){
    fin(root,[[.25,0,s*.06],[.14,-.045,s*.21],[.025,-.08,s*.25],[.09,-.08,s*.16],[.16,-.06,s*.05]],cat?0xbd7550:accent);
    const eye=new THREE.Mesh(new THREE.SphereGeometry(.026,10,8),M(0x140f18));
    eye.position.set(.37,.046,s*(cat ? .129 : round ? .127 : red ? .059 : .072)); root.add(eye);
    const glint=new THREE.Mesh(new THREE.SphereGeometry(.009,6,4),M(0xffffff,{emissive:0xffffff}));
    glint.position.copy(eye.position).add(new THREE.Vector3(.005,.018,s*.014));root.add(glint);
    if (cat || red) {
      const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(.45,red ? .055:0,s*.04),
        new THREE.Vector3(.59,.04,s*(cat ? .25:.07)),new THREE.Vector3(cat ? .18:.61,cat?-.08:.09,s*(cat ? .39:.1)));
      root.add(new THREE.Mesh(new THREE.TubeGeometry(curve,10,.007,4),M(cat?0xffe6b3:0xff983c)));
    }
  }
  return root;
}
function heroFish(sp){
  if (!surfaceIds.includes(sp.id)) return null;
  if (!models.has(sp.id)) {
    try { models.set(sp.id,buildFish(sp.id)); }
    catch (error) { console.warn(sp.id,error); models.set(sp.id,null); }
  }
  return models.get(sp.id)?.clone();
}
const shadowGeo = new THREE.PlaneGeometry(1, .625).rotateX(-Math.PI / 2);
function makeShadow(sp, op = .32) {
  const m = new THREE.Mesh(shadowGeo, new THREE.MeshBasicMaterial({ map: fishTex(sp), color: 0x062a2c, transparent: true, opacity: op, depthWrite: false }));
  const s = sp.size * 1.15; m.scale.set(s, 1, s); m.position.y = -.35; m.renderOrder = 1; scene.add(m); return m;
}
function faceDir(m, dx, dz) { m.rotation.y = Math.atan2(-dz, dx); }
const swimmers = [];
function randInPond(k = .8) { const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * k; return [Math.cos(a) * RX * r, Math.sin(a) * RZ * r]; }
function addSwimmer(sp) { const [x, z] = randInPond(.75), m = makeShadow(sp); m.position.x = x; m.position.z = z; swimmers.push({ m, sp, tx: x, tz: z, h: rnd(0, 6), v: rnd(.5, 1) * (.7 + sp.size * .3), ph: rnd(0, 6) }); }
function steer(o, tx, tz, speed, dt, turn = 2.2) {
  const m = o.m, dx = tx - m.position.x, dz = tz - m.position.z, d = Math.hypot(dx, dz), want = Math.atan2(dz, dx);
  o.h = o.h ?? want; o.h += clamp(Math.atan2(Math.sin(want - o.h), Math.cos(want - o.h)), -turn * dt, turn * dt);
  const v = Math.min(speed * dt, d); m.position.x += Math.cos(o.h) * v; m.position.z += Math.sin(o.h) * v; faceDir(m, Math.cos(o.h), Math.sin(o.h)); return d;
}
function disposeShadow(m) { scene.remove(m); m.material.dispose(); }
const jumpers = [];
function jumpFish(sp, from, to, onLand, o = {}) {
  const s = heroFish(sp) || new THREE.Sprite(new THREE.SpriteMaterial({map:fishTex(sp), transparent:true, depthWrite:false}));
  const sz = o.size ?? clamp(sp.size, .55, 2.6) * (sp.r >= 2 ? 1.9 : 1.4);
  if (s.isSprite) s.scale.set(sz,sz*.625,1);
  else s.scale.setScalar(sz);
  s.position.copy(from); s.renderOrder = 6; scene.add(s);
  jumpers.push({ s, from: from.clone(), to: to.clone(), t: 0, dur: o.dur ?? .75 + sp.size * .12, hold: o.hold ?? (sp.r >= 2 ? .9 : .35), arc: o.arc ?? 1.6 + sz * .5, onLand, sz, spin: Math.random() < .5 ? 1 : -1 });
}

/* ================= ambience: fairy lights, koi, dragonflies, floating lanterns, mist, fish leaps ================= */
const FAIRY_N = 68, fairy = (() => {
  const pos = new Float32Array(FAIRY_N * 3), col = new Float32Array(FAIRY_N * 3), base = [], ph = new Float32Array(FAIRY_N);
  const pal = [0xffd27a, 0xff8ab0, 0x7ee0ff, 0xb6ff8a, 0xffffff, 0xffb347].map(c => new THREE.Color(c));
  for (let i = 0; i < FAIRY_N; i++) { const p = ePt(aAt(i / FAIRY_N), WALK - .1); pos.set([p.x, DECK_Y + .66, p.z], i * 3); base.push(pal[i % pal.length]); ph[i] = Math.random() * 6.28; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.PointsMaterial({ size: .3, map: dotTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 6; scene.add(pts); return { g, m, col, base, ph };
})();
function updateFairy(now) {
  const k = .12 + nightK * 1.1 + (golden > 0 ? .4 : 0); fairy.m.size = .28 + nightK * .32;
  for (let i = 0; i < FAIRY_N; i++) { const tw = k * (.5 + .5 * Math.sin(now * 2.4 + fairy.ph[i])), c = fairy.base[i], o = i * 3; fairy.col[o] = c.r * tw; fairy.col[o + 1] = c.g * tw; fairy.col[o + 2] = c.b * tw; }
  fairy.g.attributes.color.needsUpdate = true;
}
// colourful koi and goldfish cruising just under the surface
const kois = surfaceIds.map((id,i)=>{
  const sp=SP[id], model=heroFish(sp);
  const m=model || new THREE.Mesh(shadowGeo,new THREE.MeshBasicMaterial({map:fishTex(sp),transparent:true,depthWrite:false}));
  const sc = sp.art.tail === 'veil' ? 1.38 : sp.size >= 1 ? 2.3 : 1.95;
  m.scale.setScalar(sc);
  const a = i * Math.PI * 2 / surfaceIds.length;
  m.position.set(Math.cos(a)*2.6,-.24,Math.sin(a)*4.9);
  m.renderOrder=1; scene.add(m);
  return {m,sc,tail:m.getObjectByName('tail'),tx:2.5*Math.cos(a+1.25),tz:4.9*Math.sin(a+1.25),h:a+1.57,v:id==='redtail' ? .29:rnd(.36,.54),ph:i};
});
function updateKoi(dt, now) {
  for (const k of kois) {
    const h=k.h, speed=k.v*(reduced ? .55:golden>0?1.45:1);
    let tx=k.tx, tz=k.tz;
    const pos=k.m.position;
    if (Math.hypot(tx-pos.x,tz-pos.z)<.7) [k.tx,k.tz]=randInPond(.68);
    for (const other of kois) {
      if (other===k) continue;
      const dx=pos.x-other.m.position.x, dz=pos.z-other.m.position.z;
      const push=Math.max(0,1.8-Math.hypot(dx,dz))*4;
      tx+=dx*push; tz+=dz*push;
    }
    if(ell(pos.x,pos.z)>.75) { tx=0; tz=0; }
    steer(k,tx,tz,speed,dt,k.v*2.8);
    pos.y=-.22+.055*Math.sin(now*.8+k.ph);
    if (k.tail) {
      k.tail.rotation.y=Math.sin(now*k.v*7+k.ph)*.46;
      k.m.rotation.order='YXZ';
      k.m.rotation.x=lerp(k.m.rotation.x,clamp((h-k.h)*7,-.28,.28),Math.min(1,dt*5));
    } else k.m.scale.z=k.sc*(1+Math.sin(now*4+k.ph)*.04);
  }
}
// dragonflies by day
const dflies = [];
{
  const bodyG = new THREE.SphereGeometry(1,8,5).scale(.23,.028,.028), wingG = new THREE.CircleGeometry(1,12).scale(.063,.33,1).rotateX(-Math.PI / 2), cols = [0x2fd0ff, 0xff5a3a, 0x7cff5a, 0xb07bff, 0xffd23f];
  const wm = new THREE.MeshBasicMaterial({ color: 0xdff6ff, transparent: true, opacity: .75, side: THREE.DoubleSide, depthWrite: false });
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group(), c = cols[i % cols.length]; g.add(new THREE.Mesh(bodyG, M(c, { emissive: c, emissiveIntensity: .35 })));
    const w1 = new THREE.Mesh(wingG, wm), w2 = new THREE.Mesh(wingG, wm); w1.position.x = .08; w2.position.x = -.04; g.add(w1, w2); scene.add(g);
    const [x, z] = randInPond(.95); g.position.set(x, rnd(.8, 1.8), z); dflies.push({ g, w1, w2, tx: x, tz: z, ty: 1.2, hold: rnd(0, 2), ph: rnd(0, 6) });
  }
}
function updateDragonflies(dt, now) {
  const day = nightK < .5 && rain < .5 && !boss && !reduced;
  for (const d of dflies) {
    d.g.visible = day; if (!day) continue;
    const p = d.g.position;
    if (d.hold > 0) { d.hold -= dt; p.y += Math.sin(now * 3 + d.ph) * .002; }
    else {
      const dx = d.tx - p.x, dz = d.tz - p.z, dy = d.ty - p.y, l = Math.hypot(dx, dz, dy);
      if (l < .12) { d.hold = rnd(.4, 1.8); const [x, z] = randInPond(1.05); d.tx = p.x + clamp(x - p.x, -3, 3); d.tz = p.z + clamp(z - p.z, -3, 3); d.ty = rnd(.7, 2); }
      else { const v = Math.min(l, dt * 5); p.x += dx / l * v; p.y += dy / l * v; p.z += dz / l * v; d.g.rotation.y = Math.atan2(-dz, dx); }
    }
    const f = Math.sin(now * 55 + d.ph) * .55; d.w1.rotation.x = f; d.w2.rotation.x = -f;
  }
}
// paper lanterns floating on the pond at night
const floatL = [], floatM = new THREE.MeshStandardMaterial({ color: 0xffc070, emissive: 0xff7a1a, emissiveIntensity: 1.3, flatShading: true, transparent: true });
{
  const lg = new THREE.CylinderGeometry(.13, .16, .24, 6), cols = [0xffa040, 0xff6a8a, 0xffd060];
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(lg, floatM), [x, z] = randInPond(.75); m.position.set(x, .12, z);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: cols[i % 3], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); gl.scale.setScalar(1.9); gl.renderOrder = 6; m.renderOrder = 3;
    scene.add(m, gl); floatL.push({ m, gl, vx: rnd(-.13, .13), vz: rnd(-.13, .13), ph: rnd(0, 6) });
  }
}
function updateFloatLanterns(dt, now) {
  const k = clamp((nightK - .3) / .5, 0, 1)*(1-WU.uBoss.value); floatM.opacity = k;
  for (const l of floatL) {
    const vis = k > .01; l.m.visible = l.gl.visible = vis; if (!vis) continue;
    const p = l.m.position; p.x += l.vx * dt; p.z += l.vz * dt; if (ell(p.x, p.z) > .78) { l.vx = -l.vx; l.vz = -l.vz; p.x += l.vx * dt * 3; p.z += l.vz * dt * 3; }
    p.y = .12 + Math.sin(now * 1.3 + l.ph) * .03; l.gl.position.set(p.x, p.y + .12, p.z); l.gl.material.opacity = k * (.65 + .35 * Math.sin(now * 3 + l.ph));
    if (Math.random() < dt * .15) ripple(p.x, p.z, .25);
  }
}
// morning mist
const mist = Array.from({ length: 10 }, () => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xeef6ff, transparent: true, opacity: 0, depthWrite: false })), [x, z] = randInPond(1.1);
  s.position.set(x, 1, z); s.scale.set(rnd(8, 12), rnd(4, 6), 1); s.renderOrder = 5; scene.add(s); return { s, x, ph: rnd(0, 6) };
});
function updateMist(now) {
  const h = gameMin / 60, k = clamp(1 - Math.abs(h - 6.7) / 1.9, 0, 1) * .8 + rain * .15;
  for (const m of mist) { m.s.visible = k > .01; if (!m.s.visible) continue; m.s.material.opacity = k * (.55 + .45 * Math.sin(now * .3 + m.ph)); m.s.position.x = m.x + Math.sin(now * .05 + m.ph) * 1.5; }
}
// a fish leaps out of the water now and then
let leapT = 4;
function updateLeaps(dt) {
  if ((leapT -= dt) > 0) return; leapT = rnd(5, 11) / (golden > 0 ? 3 : 1);
  const sp = FISHABLE[Math.floor(Math.random() ** 1.6 * Math.min(60, FISHABLE.length))], [x, z] = randInPond(.7), a = rnd(0, 6.28), d = rnd(.9, 1.7), x2 = x + Math.cos(a) * d, z2 = z + Math.sin(a) * d;
  if (!sp || ell(x2, z2) > .85) return;
  splash(x, z, 8, .45); jumpFish(sp, new THREE.Vector3(x, 0, z), new THREE.Vector3(x2, 0, z2), () => splash(x2, z2, 10, .5), { arc: 1, hold: .02, dur: .75, size: .95 });
}

/* ================= anglers ================= */
const SEATS = clamp(cfg.seats | 0, 8, 60);
const seats = new Array(SEATS).fill(null);
const SEAT_GAP = .25; // share of the ring at the far (top) end kept free: the leaderboard and guide cover it
const seatPos = Array.from({ length: SEATS }, (_, i) => { const a = aAt(fracOfA + .5 + SEAT_GAP / 2 + (i + .5) / SEATS * (1 - SEAT_GAP)), p = ePt(a, .42); return { a, x: p.x, z: p.z, nx: p.nx, nz: p.nz }; });
const SKINS = [0xf2c9a0, 0xe0ac7e, 0xc68a5a, 0x9a6440, 0xf5d5b8], SHIRTS = [0xba5840,0x5785a1,0x488872,0xe6a447,0xe7d4ae,0x416368], PANTS = [0x2d3550, 0x4a3a2a, 0x1f2a24, 0x5a5f6a];
const G = { leg: new THREE.CylinderGeometry(.055, .05, .32, 6), body: new THREE.CylinderGeometry(.14, .19, .42, 8), head: new THREE.SphereGeometry(.16, 12, 9), hat: new THREE.ConeGeometry(.26, .17, 14), cap: new THREE.SphereGeometry(.17, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), brim: new THREE.BoxGeometry(.2, .02, .14), arm: new THREE.CylinderGeometry(.045, .04, .3, 6), rod: new THREE.CylinderGeometry(.01, .022, 1.5, 5).rotateX(Math.PI / 2).translate(0, 0, .75), crownB: new THREE.CylinderGeometry(.14, .12, .1, 10, 1, true), crownP: new THREE.ConeGeometry(.04, .12, 5), gem: new THREE.SphereGeometry(.035, 8, 6), bob1: new THREE.SphereGeometry(.07, 10, 6, 0, 6.29, 0, Math.PI / 2), bob2: new THREE.SphereGeometry(.07, 10, 6, 0, 6.29, Math.PI / 2, Math.PI / 2) };
const ANGLER_SCALE = 2.2;
const crownM = new THREE.MeshStandardMaterial({ color: 0xffc93c, emissive: 0xa86a00, emissiveIntensity: .7, metalness: .5, roughness: .35, flatShading: true, side: THREE.DoubleSide });
function makeCrown() {
  const c = new THREE.Group(); c.add(new THREE.Mesh(G.crownB, crownM));
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, s = new THREE.Mesh(G.crownP, crownM); s.position.set(Math.cos(a) * .125, .1, Math.sin(a) * .125); c.add(s); }
  const gem = new THREE.Mesh(G.gem, M(0xfe2c55, { emissive: 0x800018 })); gem.position.set(0, 0, .135); c.add(gem);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xffd23f, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.setScalar(.8); c.add(glow);
  c.scale.setScalar(1.7); c.visible = false; return c;
}
function makeAngler(p) {
  const R = seeded(p.uid), g = new THREE.Group(), skin = M(SKINS[R() * SKINS.length | 0]), shirt = M(SHIRTS[R() * SHIRTS.length | 0]), pants = M(PANTS[R() * PANTS.length | 0]);
  contact(g,0,.039,0,.8,.65);
  const body = new THREE.Group(); g.add(body);
  for (const s of [-1, 1]) { const l = new THREE.Mesh(G.leg, pants); l.position.set(s * .07, .16, 0); body.add(l); }
  const torso = new THREE.Mesh(G.body, shirt); torso.scale.x=1.24; torso.position.y = .52; body.add(torso);
  const head = new THREE.Mesh(G.head, skin); head.position.y = .86; body.add(head);
  for(const side of [-1,1]){
    const eye=new THREE.Mesh(G.gem,M(0x281d1c));
    eye.position.set(side*.061,.85,.143);eye.scale.setScalar(.55);body.add(eye);
  }
  const style = R();
  if (style < .4) { const h = new THREE.Mesh(G.hat, M([0xcba266, 0xc58442, 0xe5c893][R() * 3 | 0])); h.position.y = .99; body.add(h); }
  else if (style < .78) { const c = new THREE.Mesh(G.cap, M(SHIRTS[R() * SHIRTS.length | 0])); c.position.y = .88; body.add(c); const b = new THREE.Mesh(G.brim, c.material); b.position.set(0, .9, .14); body.add(b); }
  else { const hr = new THREE.Mesh(G.cap, M(0x2a1a10)); hr.position.y = .87; hr.scale.setScalar(1.02); body.add(hr); }
  const arms = new THREE.Group(); arms.position.set(0, .66, .08); body.add(arms);
  for (const s of [-1, 1]) { const a = new THREE.Mesh(G.arm, skin); a.position.set(s * .1, -.05, .1); a.rotation.x = 1.1; arms.add(a); }
  const rodPivot = new THREE.Group(); rodPivot.position.set(0, .62, .25); body.add(rodPivot);
  const rod = new THREE.Mesh(G.rod, M(p.rodT > 0 ? 0xffc93c : 0x5a3a20, p.rodT > 0 ? { emissive: 0x6a4000, metalness: .6 } : {})); rodPivot.add(rod);
  const tip = new THREE.Object3D(); tip.position.z = 1.5; rodPivot.add(tip);
  const crown = makeCrown(); crown.position.y = 1.2; body.add(crown);
  const bob = new THREE.Group(); bob.add(new THREE.Mesh(G.bob1, M(0xfe2c55, { emissive: 0x400010 })), new THREE.Mesh(G.bob2, M(0xffffff))); bob.scale.setScalar(1.55); scene.add(bob);
  const lineG = new THREE.BufferGeometry(); lineG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12 * 3), 3));
  const line = new THREE.Line(lineG, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .75 })); line.frustumCulled = false; scene.add(line);
  body.traverse(m=>{ if (m.isMesh) m.castShadow = true; });
  g.scale.setScalar(ANGLER_SCALE); scene.add(g);
  return { g, body, rodPivot, rod, tip, bob, line, lineG, crown };
}
function disposeAngler(a) { scene.remove(a.g); scene.remove(a.bob); scene.remove(a.line); a.lineG.dispose(); a.line.material.dispose(); }
const tipW = new THREE.Vector3();
function updateLine(a, slack) {
  a.tip.getWorldPosition(tipW); const b = a.bob.position, arr = a.lineG.attributes.position.array;
  for (let i = 0; i < 12; i++) { const u = i / 11; arr[i * 3] = lerp(tipW.x, b.x, u); arr[i * 3 + 2] = lerp(tipW.z, b.z, u); arr[i * 3 + 1] = lerp(tipW.y, b.y + .05, u) - Math.sin(Math.PI * u) * slack; }
  a.lineG.attributes.position.needsUpdate = true;
}

/* avatars: real TikTok picture, or a generated face */
const avCache = {};
function avatarURI(seed) {
  if (avCache[seed]) return avCache[seed];
  const R = seeded(seed + 'av'), bg = ['#ffd166', '#06d6a0', '#118ab2', '#ef476f', '#8338ec', '#ff9f1c', '#2ec4b6', '#e76f51'][R() * 8 | 0], skin = ['#f2c9a0', '#e0ac7e', '#c68a5a', '#9a6440'][R() * 4 | 0], hair = ['#2a1a10', '#5a3a1a', '#111', '#a0522d', '#e8c070'][R() * 5 | 0], st = R() * 3 | 0;
  const hairD = st === 0 ? 'M14 30c0-14 9-20 18-20s18 6 18 20c-4-6-10-9-18-9s-14 3-18 9z' : st === 1 ? 'M12 34c-2-16 8-24 20-24s22 8 20 24c-2-4-3-10-4-12-6 4-18 5-32 0-1 3-3 8-4 12z' : 'M16 26c2-10 8-14 16-14s14 4 16 14c-10-6-22-6-32 0z';
  const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${bg}"/>${st === 1 ? `<path d="M10 36c0 14 6 22 22 22s22-8 22-22z" fill="${hair}"/>` : ''}<circle cx="32" cy="34" r="16" fill="${skin}"/><path d="${hairD}" fill="${hair}"/><circle cx="26" cy="35" r="2.2" fill="#222"/><circle cx="38" cy="35" r="2.2" fill="#222"/><circle cx="23" cy="40" r="2.5" fill="#ff8a8a" opacity=".5"/><circle cx="41" cy="40" r="2.5" fill="#ff8a8a" opacity=".5"/><path d="M27 42q5 4 10 0" stroke="#7a3a2a" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M8 64c2-10 12-14 24-14s22 4 24 14z" fill="${['#e8443a', '#3fa9ff', '#3fbf5f', '#ffc93c'][R() * 4 | 0]}"/></svg>`;
  return (avCache[seed] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s));
}
function avImg(p, cls = 'av') { const i = document.createElement('img'); i.className = cls; i.alt = ''; i.referrerPolicy = 'no-referrer'; i.decoding = 'async'; i.src = p.avatar || avatarURI(p.uid); i.onerror = () => { i.onerror = null; i.src = avatarURI(p.uid); }; return i; }
const avHTML = (p, cls = 'av') => `<img class="${cls}" alt="" referrerpolicy="no-referrer" src="${esc(p.avatar || avatarURI(p.uid))}" onerror="this.onerror=null;this.src='${avatarURI(p.uid)}'">`;

/* ================= screen helpers ================= */
const V = new THREE.Vector3();
function toScreen(x, y, z) { V.set(x, y, z).project(camera); return [(V.x * .5 + .5) * W, (-V.y * .5 + .5) * H]; }
function floatAt(x, y, z, text, cls = '') { const [sx, sy] = toScreen(x, y, z), d = document.createElement('div'); d.className = 'float ' + cls; d.textContent = text; d.style.left = clamp(sx,W*.2,W*.8) + 'px'; d.style.top = Math.min(sy,W*1.02) + 'px'; $('#fx').appendChild(d); setTimeout(() => d.remove(), 1600); }
// Keep the chat area clear. Page through overflow in projected seat order.
let tagPage=0, tagTimer=5;
function placeAllTags() {
  const banks=[[],[]];
  for (const p of seats) if (p?.tag) {
    const s=seatPos[p.seat], [x,y]=toScreen(s.x,DECK_Y,s.z);
    banks[+(x>=W/2)].push({p,y:y/W*100-4});
  }
  // each column starts just under the panel above it (board on the left, guide or event on the right)
  const under=el=>(el.offsetTop+el.offsetHeight)/W*100+1.6;
  const tops=[under($('#board')), under($('#event').classList.contains('on') ? $('#event') : $('#guide'))];
  banks.forEach((bank,right)=>{
    const bottom=right ? 157 : 103, spacing=4.35, top=tops[right];
    const capacity=Math.floor((bottom-top)/spacing)+1;
    const pinned=({p})=>p===lastKing || p===strikeP || p===team?.p;
    bank.sort((a,b)=>a.y-b.y);
    const rotating=bank.filter(row=>!pinned(row));
    const count=capacity-(bank.length-rotating.length);
    const start=bank.length>capacity ? (tagPage*count)%rotating.length : 0;
    const visible=bank.filter(row=>{
      const i=rotating.indexOf(row);
      return i<0 || (i-start+rotating.length)%rotating.length<count;
    });
    for (const row of bank) row.p.tag.hidden=!visible.includes(row);
    let last=top-spacing;
    visible.forEach(({p,y},j)=>{
      const tag=p.tag;
      tag.style.left=right ? 'auto' : '1%';
      tag.style.right=right ? '1%' : 'auto';
      last=clamp(y,last+spacing,bottom-(visible.length-j-1)*spacing);
      tag.style.top=last+'cqw';
    });
  });
}
function headPos(p) { const s = seatPos[p.seat]; return [s.x, DECK_Y + 2.05, s.z]; }

/* ================= sound ================= */
const sfx = (() => {
  let ac = null, on = !!cfg.sound, last = 0;
  const ctx = () => { if (!ac) try { ac = new AudioContext(); } catch (e) { } return ac; };
  const tone = (f, d, type = 'sine', v = .05, slide = 1, at = 0) => { const a = ctx(); if (!a || !on || a.state !== 'running') return; const t0 = a.currentTime + at, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0); if (slide !== 1) o.frequency.exponentialRampToValueAtTime(f * slide, t0 + d); g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + d); o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + d + .02); };
  addEventListener('pointerdown', () => ctx()?.resume?.(), { once: true });
  if (on) ctx()?.resume?.();
  return {
    get on() { return on; }, set(v) { on = v; if (v) ctx()?.resume?.(); },
    splash(p) { const n = performance.now(); if (n - last < 90) return; last = n; tone(rnd(320, 520), .15 * p + .05, 'triangle', .025 * p, .35); },
    plop() { tone(700, .1, 'sine', .035, 2); },
    catch(r) { [0, 4, 7, 12, 16].slice(0, 2 + Math.min(3, r)).forEach((s, i) => tone(523 * 2 ** (s / 12), .18, 'square', .02, 1, i * .07)); },
    strike() { tone(880, .12, 'square', .03, 1); tone(1175, .12, 'square', .03, 1, .12); },
    fail() { tone(300, .35, 'sawtooth', .03, .5); },
    roar() { tone(70, 1.3, 'sawtooth', .06, .5); tone(95, 1.1, 'sawtooth', .04, .6, .1); },
    hit() { tone(rnd(200, 280), .07, 'square', .015, .5); },
    win() { [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => tone(392 * 2 ** (s / 12), .28, 'triangle', .045, 1, i * .09)); },
    gold() { [0, 7, 12, 19, 24].forEach((s, i) => tone(660 * 2 ** (s / 12), .25, 'sine', .04, 1, i * .06)); }
  };
})();

/* ================= world clock / weather ================= */
let gameMin = (cfg.startHour || 9) * 60, timeScale = 1, rain = 0, rainTarget = 0, rainLeft = 0, nightK = 0, lastHour = -1;
const KEYS = [ // hour, sun color, sun int, hemi sky, hemi ground, hemi int, bg, night
  [0, 0x8aa0ff, .4, 0x5a6ab0, 0x1c3026, .8, 0x0e2226, 1], [5, 0x8aa0ff, .4, 0x5a6ab0, 0x1c3026, .8, 0x0e2226, 1],
  [6.3, 0xffb27a, .7, 0xffd2b0, 0x3a4a2a, .7, 0x3a4a30, .35], [8, 0xfff1d6, 1.1, 0xcfefff, 0x3a5a2a, .9, 0x2d5a2a, 0],
  [16.5, 0xfff1d6, 1.1, 0xcfefff, 0x3a5a2a, .9, 0x2d5a2a, 0], [18, 0xffa060, .85, 0xffc79a, 0x4a3a2a, .75, 0x3a3a24, .25],
  [19.3, 0x8a90e0, .4, 0x5a6ab0, 0x1c3026, .8, 0x10262a, .9], [24, 0x8aa0ff, .4, 0x5a6ab0, 0x1c3026, .8, 0x0e2226, 1]];
const cA = new THREE.Color(), cB = new THREE.Color();
const isNight = () => { const h = gameMin / 60 % 24; return h < 5.6 || h >= 19; };
function updateSky(dt) {
  gameMin = (gameMin + dt * timeScale * 1440 / (cfg.dayMinutes * 60)) % 1440;
  const h = gameMin / 60; let i = 0; while (KEYS[i + 1][0] < h) i++;
  const a = KEYS[i], b = KEYS[i + 1], k = smooth((h - a[0]) / (b[0] - a[0]));
  const mix = (ia) => cA.setHex(a[ia]).lerp(cB.setHex(b[ia]), k);
  sun.color.copy(mix(1)); sun.intensity = lerp(a[2], b[2], k) * (.78 - rain * .24);
  hemi.color.copy(mix(3)); hemi.groundColor.copy(mix(4)); hemi.intensity = lerp(a[5], b[5], k) * (1 - rain * .2);
  scene.background.copy(mix(6)); scene.fog.color.copy(scene.background);
  nightK = lerp(a[7], b[7], k); WU.uNight.value = nightK;
  WU.uDusk.value=Math.max(0,1-Math.abs(h-18)/1.55);
  deckMaterial.roughness=.76-.6*rain;
  sun.position.set(-9,21-15*WU.uDusk.value,-6);
  sun.color.lerp(cB.setHex(0xffbc64),WU.uGold.value*.72);
  if(!reduced) swaying.forEach((m,i)=>m.rotation.z=.09*Math.sin(elapsedTime*1.4+Math.floor(i/2)));
  for (const l of lanterns) { if (l.win) l.win.emissiveIntensity = .3 + nightK * 1.6; else l.material.opacity = .25 + nightK * .75; }
  for (const L0 of lanternLights) L0.intensity = nightK * 3.85;
  flies.m.opacity = nightK;
  const hr = Math.floor(h);
  if (hr !== lastHour) {
    if (lastHour >= 0) {
      if (hr === 19) feed(t('night'), 'moon'); if (hr === 6) feed(t('dawn'), 'sun');
      if (!rainTarget && Math.random() < .07) startRain(rnd(60, 180));
    }
    lastHour = hr;
  }
  if (rainTarget) { rainLeft -= dt * timeScale * 1440 / (cfg.dayMinutes * 60); if (rainLeft <= 0) rainTarget = 0; }
  rain = lerp(rain, rainTarget, dt * .6); WU.uRain.value = rain; rainM.opacity = rain * .55;
  $('#clock').textContent = `${String(hr).padStart(2, '0')}:${String(Math.floor(gameMin % 60)).padStart(2, '0')}`;
  const icon = rain > .4 ? 'rain' : nightK > .5 ? 'moon' : 'sun';
  if ($('#wx').dataset.i !== icon) { $('#wx').dataset.i = icon; $('#wx').innerHTML = ICONS[icon]; }
}
function startRain(gameMinutes) { rainTarget = 1; rainLeft = gameMinutes; feed(t('rain'), 'rain'); }
const ICONS = {
  sun: '<circle cx="12" cy="12" r="5" fill="#ffd23f"/><g stroke="#ffd23f" stroke-width="2" stroke-linecap="round"><path d="M12 1v3M12 20v3M1 12h3M20 12h3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></g>',
  moon: '<path d="M20 15A8 8 0 0 1 9 4a8 8 0 1 0 11 11z" fill="#ffe9a0"/>',
  rain: '<path d="M6 14a4 4 0 0 1 .5-8A5.5 5.5 0 0 1 17 7a3.5 3.5 0 0 1 1 7z" fill="#cfe3ff"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3" stroke="#7ec3ff" stroke-width="2" stroke-linecap="round"/>',
  book: '<path d="M4 4h7a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-5a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h5z" fill="#9fdcff"/>',
  gift: '<path d="M3 9h18v4H3zM5 13h14v8H5z" fill="#ff7fb0"/><path d="M12 9v12M12 9c-2-5-7-5-6-2s6 2 6 2zm0 0c2-5 7-5 6-2s-6 2-6 2z" stroke="#fff" stroke-width="1.6" fill="none"/>',
  join: '<circle cx="12" cy="8" r="4" fill="#7ee0ff"/><path d="M4 21c0-5 4-7 8-7s8 2 8 7z" fill="#7ee0ff"/>',
  crown: '<path d="M3 19 L2 7 L8 12 L12 4 L16 12 L22 7 L21 19 Z" fill="#ffc93c"/><circle cx="12" cy="15" r="2" fill="#fe2c55"/>',
  fish: '<path d="M3 12c3-5 9-6 13-3l5-3-1 6 1 6-5-3c-4 3-10 2-13-3z" fill="#ffc93c"/><circle cx="7" cy="11" r="1.2" fill="#13212b"/>'
};

/* ================= game state ================= */
const players = new Map();   // uid -> player
const queue = [];            // uids waiting for a seat
const dexCount = {};         // species id -> times caught this session
let hearts = 0, rareCount = 0, golden = 0, team = null, boss = null, record = null, bossKills = 0;
let strikeP = null;          // player currently asked to strike (shown in the event box)

function getPlayer(e) {
  const uid = String(e.user || e.uid || 'guest').slice(0, 40);
  let p = players.get(uid);
  if (!p) { p = { uid, name: 'guest', avatar: '', total: 0, best: null, catches: 0, seat: -1, state: 'off', t: 0, bait: 0, baitN: 0, rodT: 0, dmg: 0, lastSeen: 0, again: false }; players.set(uid, p); }
  const nm = String(e.nick || e.name || e.user || '').replace(/[\u0000-\u001f​-‏‪-‮]/g, '').trim();
  if (nm) p.name = [...nm].slice(0, 16).join('');
  if (e.avatar && /^https:\/\//.test(e.avatar)) p.avatar = e.avatar;
  p.lastSeen = elapsedTime;
  return p;
}
const seatedCount = () => seats.filter(Boolean).length;
function seatPlayer(p) {
  if (p.seat >= 0) return true;
  let idx = -1;
  // spread players around: pick the free seat farthest from the others
  let best = -1;
  // (the ring is open at the top, so distance runs along it; the two ends count as half-taken; ties are broken at random)
  let ties = 0;
  for (let i = 0; i < SEATS; i++) if (!seats[i]) {
    let dmin = Math.min(i + 1, SEATS - i) * 1.5; for (let j = 0; j < SEATS; j++) if (seats[j]) dmin = Math.min(dmin, Math.abs(i - j));
    if (dmin > best) { best = dmin; idx = i; ties = 1; } else if (dmin === best && Math.random() * ++ties < 1) idx = i;
  }
  if (idx < 0) { if (!queue.includes(p.uid)) queue.push(p.uid); updateSeats(); return false; }
  seats[idx] = p; p.seat = idx; p.state = 'enter'; p.t = 0;
  p.a = makeAngler(p); const s = seatPos[idx];
  p.a.g.position.set(s.x, DECK_Y, s.z); p.a.g.lookAt(s.x - s.nx * 5, DECK_Y, s.z - s.nz * 5);
  p.a.bob.position.set(s.x, -5, s.z);
  const tag = document.createElement('div'); tag.className = 'tag'; tag.append(avImg(p)); const nm = document.createElement('b'); nm.textContent = p.name; tag.append(nm);
  $('#tags').append(tag); p.tag = tag; placeAllTags();
  feed(t('joined', { u: `<b>${esc(p.name)}</b>` }), 'join', true);
  updateSeats(); boardDirty = true;
  return true;
}
function unseat(p, msg = true) {
  if (p.seat < 0) return;
  if (team && team.p === p) endTeam(false);
  if (strikeP === p) clearStrike();
  if (p.shadow) { disposeShadow(p.shadow); p.shadow = null; }
  disposeAngler(p.a); p.a = null; p.tag.remove(); p.tag = null; placeAllTags();
  seats[p.seat] = null; p.seat = -1; p.state = 'off';
  if (msg) feed(t('left', { u: `<b>${esc(p.name)}</b>` }), 'join', true);
  while (queue.length) { const q = players.get(queue.shift()); if (q && q.seat < 0 && elapsedTime - q.lastSeen < cfg.idleMinutes * 60) { seatPlayer(q); break; } }
  updateSeats();
}
function updateSeats() { $('#seatN').textContent = `${seatedCount()}/${SEATS}`; $('#queueN').textContent = queue.length ? '+' + queue.length + ' ' + t('waiting') : ''; }

/* species roll */
function luckOf(p) { return (p.baitN > 0 ? p.bait : 0) + (p.rodT > 0 ? 3 : 0) + (golden > 0 ? 1.5 : 0) + rain * .5; }
function rollSpecies(p) {
  if (p.force) { const f = SP[p.force]; p.force = null; if (f) return f; }
  const luck = luckOf(p), night = isNight(), list = [], ws = [];
  for (const s of FISHABLE) {
    if (s.time === 'night' && !night || s.time === 'day' && night || s.luck && luck < s.luck) continue;
    let w = RAR[s.r].w / tierN[s.r] * Math.exp(luck * .45 * s.r);
    if (night && s.boost?.night) w *= s.boost.night; if (rain > .5 && s.boost?.rain) w *= s.boost.rain;
    list.push(s); ws.push(w);
  }
  let r = Math.random() * ws.reduce((a, b) => a + b, 0); for (let i = 0; i < list.length; i++) if ((r -= ws[i]) < 0) return list[i]; return list[0];
}
function rollKg(p, sp) { const q = Math.random(); let kg = sp.kg[0] + (sp.kg[1] - sp.kg[0]) * q ** 2.2; if (p.rodT > 0) kg *= 1.25; return { kg, trophy: q > .92 }; }

/* ================= fishing state machine ================= */
const tmpV = new THREE.Vector3();
function startCast(p) {
  const s = seatPos[p.seat], d = rnd(1.4, 2.6), side = rnd(-.6, .6);
  p.spot = [s.x - s.nx * d - s.nz * side, s.z - s.nz * d + s.nx * side];
  if (ell(p.spot[0], p.spot[1]) > .9) p.spot = [s.x - s.nx * 1.6, s.z - s.nz * 1.6];
  p.sp = rollSpecies(p); p.fish = rollKg(p, p.sp);
  let w = rnd(cfg.biteMin, cfg.biteMax) * (golden > 0 ? .4 : 1) * (1 - rain * .25);
  if (p.baitN > 0 && p.instant) { w = 1.5; p.instant = false; }
  p.wait = w; p.state = 'cast'; p.t = 0;
}
function finishCatch(p) {
  const sp = p.sp, kg = p.fish.kg;
  p.total += kg; p.catches++;
  const first = !dexCount[sp.id]; dexCount[sp.id] = (dexCount[sp.id] || 0) + 1;
  const isBest = !p.best || kg > p.best.kg; if (isBest) p.best = { kg, sid: sp.id };
  const isRecord = !record || kg > record.kg; if (isRecord) record = { kg, sid: sp.id, uid: p.uid };
  if (first) updateDex(true);
  if (first) feed(t('newSpecies', { f: `<b>${esc(spName(sp))}</b>`, n: Object.keys(dexCount).length, t: SPECIES.length }), 'book');
  if (sp.r >= 2 && !boss && rareCount < cfg.rareGoal) { rareCount++; if (rareCount >= cfg.rareGoal) setTimeout(() => startBoss(null), 1800); }
  if (sp.r >= cfg.cardMinRarity || p.fish.trophy || (isRecord && p.catches > 1)) showCard(p, sp, kg, isRecord && Object.values(dexCount).reduce((a, b) => a + b) > 2, p.fish.trophy);
  if (p.baitN > 0) p.baitN--;
  boardDirty = true; scheduleSave();
  sfx.catch(sp.r);
  return kg;
}
function updatePlayer(p, dt, now) {
  const a = p.a; if (!a) return;
  p.t += dt; if (p.rodT > 0) { p.rodT -= dt; if (p.rodT <= 0) { a.rod.material = M(0x5a3a20); p.tag.classList.remove('gold'); } }
  const s = seatPos[p.seat], bob = a.bob.position, rp = a.rodPivot.rotation;
  const sway = Math.sin(now * 1.3 + p.seat) * .04;
  a.body.position.y = 0;
  switch (p.state) {
    case 'enter': { a.body.position.y = Math.max(0, Math.sin(Math.min(1, p.t / .5) * Math.PI) * .25); rp.x = -.4; if (p.t > .6) startCast(p); break; }
    case 'cast': {
      const k = p.t / .9;
      if (k < .35) { rp.x = lerp(-.5, -1.7, smooth(k / .35)); bob.set(s.x, -5, s.z); }
      else { rp.x = lerp(-1.7, -.35, smooth(Math.min(1, (k - .35) / .25))); const u = clamp((k - .45) / .55, 0, 1); a.tip.getWorldPosition(tmpV); bob.set(lerp(tmpV.x, p.spot[0], u), lerp(tmpV.y, .02, u) + Math.sin(u * Math.PI) * 1.3, lerp(tmpV.z, p.spot[1], u)); }
      if (k >= 1) { p.state = 'wait'; p.t = 0; ripple(p.spot[0], p.spot[1], .6); sfx.plop(); }
      updateLine(a, .05); break;
    }
    case 'wait': {
      rp.x = -.42 + sway; bob.set(p.spot[0], Math.sin(now * 2 + p.seat) * .025, p.spot[1]);
      if (!p.shadow && p.wait - p.t < 2.6) { p.shadow = makeShadow(p.sp, .38); const an = rnd(0, 6.28), d = 2.4 + p.sp.size; p.shadow.position.set(p.spot[0] + Math.cos(an) * d, -.35, p.spot[1] + Math.sin(an) * d); p.sh = { m: p.shadow }; }
      if (p.shadow) steer(p.sh, p.spot[0], p.spot[1], 1.2 + p.sp.size * .4, dt, 3.5);
      if (p.t >= p.wait) { p.state = 'nibble'; p.t = 0; }
      updateLine(a, .18); break;
    }
    case 'nibble': {
      rp.x = -.4 + (Math.sin(p.t * 30) > .5 ? .05 : 0); bob.set(p.spot[0], Math.sin(p.t * 26) > .4 ? -.07 : 0, p.spot[1]);
      if (Math.random() < dt * 5) ripple(p.spot[0], p.spot[1], .25);
      if (p.t > .8) {
        splash(p.spot[0], p.spot[1], 6 + p.sp.size * 6, .5 + p.sp.size * .25);
        if (p.sp.r >= 4 && !team && !boss) { startTeam(p); break; }
        if (p.sp.r >= 3 && !strikeP) { startStrike(p); break; }
        p.state = 'reel'; p.t = 0; p.reelT = .9 + p.sp.size * .7;
      }
      updateLine(a, .02); break;
    }
    case 'strike': {
      rp.x = -.3 + Math.sin(p.t * 30) * .06; bob.set(p.spot[0] + Math.sin(p.t * 7) * .3, -.08 + Math.sin(p.t * 22) * .05, p.spot[1] + Math.cos(p.t * 5) * .3);
      if (p.shadow) { p.shadow.position.set(bob.x, -.35, bob.z); faceDir(p.shadow, Math.cos(p.t * 7), -Math.sin(p.t * 5)); }
      if (Math.random() < dt * 6) splash(bob.x, bob.z, 4, .7);
      const left = cfg.strikeSeconds - p.t;
      if (strikeP === p && !boss && !team) $('#evT').textContent=Math.ceil(left)+'s';
      if (strikeP === p && !team && !boss) { $('#evB').style.width = clamp(left / cfg.strikeSeconds * 100, 0, 100) + '%'; }
      if (left <= 0) { clearStrike(); if (Math.random() < .45) { p.state = 'reel'; p.t = 0; p.reelT = 1.6; } else escape(p); }
      updateLine(a, 0); break;
    }
    case 'reel': {
      const k = Math.min(1, p.t / p.reelT), zig = Math.sin(p.t * 9) * .35 * (1 - k);
      rp.x = -1 + Math.sin(p.t * 24) * .05;
      const x = lerp(p.spot[0], s.x - s.nx * .4, k * .75) + zig * s.nz, z = lerp(p.spot[1], s.z - s.nz * .4, k * .75) - zig * s.nx;
      bob.set(x, -.08, z); if (p.shadow) { p.shadow.position.set(x - s.nx * .25, -.3, z - s.nz * .25); faceDir(p.shadow, -s.nx, -s.nz); }
      if (Math.random() < dt * 7) splash(x, z, 3, .4);
      if (k >= 1) {
        if (p.shadow) { disposeShadow(p.shadow); p.shadow = null; }
        const kg = finishCatch(p); const [hx, hy, hz] = headPos(p);
        jumpFish(p.sp, new THREE.Vector3(x, .1, z), new THREE.Vector3(hx, hy + .4, hz), () => floatAt(hx, hy + .6, hz, '+' + fmtKg(kg), p.sp.r >= 2 ? 'big' : ''));
        splash(x, z, 10 + p.sp.size * 8, .6 + p.sp.size * .3);
        p.state = 'cheer'; p.t = 0; bob.set(s.x, -5, s.z);
      }
      updateLine(a, 0); break;
    }
    case 'cheer': { a.body.position.y = Math.abs(Math.sin(p.t * 9)) * .18 * (p.t < 1 ? 1 : 0); rp.x = -1.2; a.line.visible = false; if (p.t > 1.6 + (p.sp.r >= 2 ? .8 : 0)) { a.line.visible = true; startCast(p); } break; }
    case 'team': { const T = team; if (!T || T.p !== p) { startCast(p); break; }
      rp.x = -.9 + Math.sin(now * 25) * .08; const r = 1 + (1 - T.prog / 100) * 1.2;
      bob.set(p.spot[0] + Math.cos(T.a * 1.6) * r * .5, -.1, p.spot[1] + Math.sin(T.a * 2.1) * r * .5);
      if (p.shadow) { p.shadow.position.set(bob.x + Math.cos(T.a * 1.6 + .4) * .9, -.45, bob.z + Math.sin(T.a * 2.1 + .4) * .9); faceDir(p.shadow, -Math.sin(T.a * 1.6), Math.cos(T.a * 2.1)); }
      if (Math.random() < dt * 8) splash(bob.x, bob.z, 6, 1);
      updateLine(a, 0); break; }
    case 'escape': { rp.x = -.4; bob.set(p.spot[0], 0, p.spot[1]); if (p.t > 1.2) startCast(p); updateLine(a, .2); break; }
    case 'leave': { a.body.position.y = Math.max(0, Math.sin(Math.min(1, p.t / .5) * Math.PI) * .2); a.line.visible = false; bob.set(s.x, -5, s.z); if (p.t > .7) unseat(p); break; }
  }
}
function escape(p) {
  if (p.shadow) { const m = p.shadow; p.shadow = null; swimmers.push({ m, sp: p.sp, tx: p.spot[0] * .2, tz: p.spot[1] * .2, h: 0, v: 3, leave: 1.6 }); }
  splash(p.spot[0], p.spot[1], 12, .8); sfx.fail();
  const [hx, hy, hz] = headPos(p); floatAt(hx, hy + .4, hz, t('escapedShort'), 'dmg');
  if (p.sp.r >= 3) feed(t('escaped', { f: `<b>${esc(spName(p.sp))}</b>`, u: esc(p.name) }), 'fish');
  p.state = 'escape'; p.t = 0;
}

/* epic fish: the owner must comment to strike */
function startStrike(p) {
  p.state = 'strike'; p.t = 0; strikeP = p; sfx.strike();
  renderStrike(p);
}
function renderStrike(p) {
  placeAllTags();
  if (!team && !boss) showEvent('strike', t('strikeTitle', { r: RAR[p.sp.r][cfg.lang].toLowerCase(), u: p.name }), `<span class="cmd">${esc(L.teamCmd.toUpperCase())}</span> ${esc(t('strikeSub'))}`, 100, '');
}
function clearStrike() { strikeP = null; if (!team && !boss && !golden) hideEvent(); }
function strikeHit(p) { clearStrike(); p.fish.kg *= 1.15; p.state = 'reel'; p.t = 0; p.reelT = 1.8; sfx.strike(); }

/* legendary fish: the whole chat reels */
function startTeam(p) {
  if (strikeP === p) clearStrike();
  team = { p, prog: 50, t: cfg.teamSeconds, helpers: new Map(), a: 0 };
  p.state = 'team'; shake = .5; sfx.roar();
  renderTeam();
}
function renderTeam() {
  placeAllTags();
  const cmd='<span class="cmd">'+esc(L.teamCmd.toUpperCase())+'</span>';
  const hint=esc(t('teamHint',{cmd:'{cmd}'})).replace('{cmd}',cmd);
  showEvent('team',t('teamTitle',{u:team.p.name}),hint,team.prog,'');
}
function teamPull(p, amt) {
  if (!team) return; team.prog = Math.min(100, team.prog + amt); team.helpers.set(p, (team.helpers.get(p) || 0) + amt);
  if (team.prog >= 100) endTeam(true);
}
function updateTeam(dt) {
  const T = team; T.t -= dt; T.a += dt; T.prog -= dt * (50 / cfg.teamSeconds) * (1 + Math.min(1.5, seatedCount() * .05)); // empty chat: the bar lasts the whole window
  $('#evB').style.width = clamp(T.prog, 0, 100) + '%'; $('#evT').textContent = `${Math.ceil(T.t)}s · ${t('teamHelp', { n: T.helpers.size })}`;
  if (T.prog <= 0 || T.t <= 0) endTeam(false);
}
function endTeam(win) {
  const T = team; team = null; const p = T.p; hideEvent();
  if (!p.a) return;
  if (win) {
    const sp = p.sp, kg = p.fish.kg, bonus = kg * .3; let tot = 0; T.helpers.forEach((v, h) => { if (h !== p) tot += v; });
    T.helpers.forEach((v, h) => { if (h !== p && tot) h.total += bonus * v / tot; });
    banner(t('teamWin'), spName(sp), `${fmtKg(kg)} · ${t('teamShare', { kg: fmtKg(bonus) })}`, 3.6);
    p.state = 'reel'; p.t = 0; p.reelT = 1.2; shake = 1; sfx.win();
  } else { banner(t('teamLose'), spName(p.sp), '', 2.6); escape(p); }
}

/* ================= golden hour ================= */
function startGolden(secs = cfg.goldenSeconds, by) {
  golden = Math.max(golden, secs); hearts = 0; sfx.gold();
  if (!team && !boss && !strikeP && by) banner('', t('goldenBy', { u: by.name }), '', 2.2);
  for (const p of seats) if (p && p.state === 'wait') p.wait = Math.min(p.wait, p.t + rnd(1, 4));
  for (let i = 0; i < 10 && swimmers.length < 24; i++) addSwimmer(FISHABLE[Math.random() * 18 | 0]);
}

/* ================= boss: Thủy quái ================= */
let monsterModel;
function makeMonster() {
  if (monsterModel) {
    scene.add(monsterModel.g);
    return monsterModel;
  }
  const skin = new THREE.MeshStandardMaterial({ color: 0x176455, roughness: .5, metalness: .2, flatShading: true, emissive: 0x05221a }), belly = M(0xc9e6b0), spike = M(0xb62771, { emissive: 0x680632 }), eye = new THREE.MeshBasicMaterial({ color: 0xffab21 });
  const g = new THREE.Group(), head = new THREE.Group(), segs = [];
  const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), skin); skull.scale.set(1.06,.78,1.32); head.add(skull);
  const sphere=new THREE.SphereGeometry(1,14,10);
  function feature(parent,material,x,y,z,w,h,d) {
    const m=new THREE.Mesh(sphere,material);
    m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;
  }
  const ridge=M(0x206959,{roughness:.42}), ink=M(0x151528);
  feature(head,skin,0,.05,1.03,.92,.42,.72);
  feature(head,M(0x531e36),0,-.27,1.04,.88,.16,.72);
  for(const side of [-1,1]){
    feature(head,ink,side*.36,.4,1.39,.09,.06,.14);
    feature(head,ink,side*.69,.46,.62,.29,.19,.3);
    feature(head,eye,side*.69,.54,.69,.22,.16,.22);
    feature(head,ink,side*.69,.67,.75,.055,.05,.14);
    feature(head,ridge,side*.71,.62,.34,.55,.14,.22).rotation.y=side*.6;
    feature(head,ridge,side*1.03,.02,-.38,.38,.16,.94).rotation.y=-side*.69;
    feature(head,spike,side*1.22,.04,-.36,.098,.12,.93).rotation.y=-side*.69;
  }
  const jaw = new THREE.Group(); jaw.position.set(0, -.3, .2); const jm = new THREE.Mesh(new THREE.SphereGeometry(.85, 10, 6, 0, 6.29, Math.PI / 2, Math.PI / 2), belly); jm.scale.set(1.13, .7, 1.86); jaw.add(jm); head.add(jaw);
  for (let i = 0; i < 8; i++) { const tt = new THREE.Mesh(new THREE.ConeGeometry(.07, .26, 4), M(0xffffff)); const an = -1.2 + i * .34; tt.position.set(Math.sin(an) * .65, -.25, .99 + Math.cos(an) * .71); tt.rotation.x = Math.PI; head.add(tt); }
  for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(.24, 1.76, 8), M(0xe8dcc2)); h.position.set(s * .67, .95, -.59); h.rotation.set(-.9, 0, s * -.4); head.add(h); }
  const eg = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xff3d6e, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); eg.material.opacity=.13; eg.scale.setScalar(2); eg.position.set(0, .3, .6); head.add(eg);
  const light = new THREE.PointLight(0xffb464, 1.3, 8, 1.5); light.position.set(0, 1.2, 1); head.add(light);
  g.add(head);
  const sg = new THREE.SphereGeometry(1, 10, 8), spg = new THREE.ConeGeometry(.13, .86, 5);
  for (let i = 0; i < 20; i++) { const m = new THREE.Mesh(sg, skin); m.scale.setScalar(.91 * (1 - i / 30)); const sp = new THREE.Mesh(spg, spike); sp.position.y = 1.06; sp.rotation.x=-.65;
    feature(m,ridge,0,.58,0,.79,.44,.84);
    feature(m,belly,0,-.55,0,.88,.53,.87); m.add(sp); g.add(m); segs.push(m); }
  g.scale.setScalar(1.3); scene.add(g); monsterModel = { g, head, jaw, segs, skin }; return monsterModel;
}
const harpoons = [], HARP = new THREE.SphereGeometry(.1, 8, 6), harpM = new THREE.MeshBasicMaterial({ color: 0xfff3a0 });
function startBoss(by) {
  if (boss) return;
  if (team) endTeam(false); if (strikeP) clearStrike();
  rareCount = 0;
  const n = Math.max(3, seatedCount());
  boss = { L: makeMonster(), hp: 0, max: 0, t: cfg.bossSeconds, bt: 0, rise: 0, out: false, roarT: 4, flash: 0 };
  boss.max = boss.hp = cfg.bossBaseHp + n * 120;
  for (const p of players.values()) p.dmg = 0;
  showEvent('boss', t('boss'), `${esc(t('bossHint'))}`, 100, '');
  banner(by ? t('bossBy', { u: by.name }) : '', spName(SP.thuy_quai), '', 2.5);
  shake = 1.2; sfx.roar();
}
function hitBoss(p, dmg, fromSeat) {
  if (!boss || boss.out) return;
  dmg = Math.min(dmg, boss.max * .2); // one big gift can't end the fight alone
  p.dmg += dmg; boss.hp -= dmg;
  const early = cfg.bossSeconds - boss.t < cfg.bossMinSeconds; // keep it alive for the first minute so everyone gets to play
  if (early) boss.hp = Math.max(boss.hp, boss.max * .05);
  if (fromSeat && harpoons.length < 50) {
    const h = new THREE.Mesh(HARP, harpM); let from;
    if (p.a) { p.a.tip.getWorldPosition(tmpV); from = tmpV.clone(); } else { const s = seatPos[Math.random() * SEATS | 0]; from = new THREE.Vector3(s.x, 1.2, s.z); }
    h.position.copy(from); scene.add(h); harpoons.push({ h, from, t: 0, p, dmg });
  }
  if (boss.hp <= 0) endBoss(true);
}
function endBoss(win) {
  if (!boss || boss.out) return; boss.out = true; hideEvent(); rareCount = 0;
  const list = [...players.values()].filter(p => p.dmg > 0).sort((a, b) => b.dmg - a.dmg), tot = list.reduce((a, p) => a + p.dmg, 0) || 1;
  if (win) {
    const kg = rnd(...SP.thuy_quai.kg); bossKills++;
    list.forEach(p => { p.total += kg * p.dmg / tot; }); dexCount.thuy_quai = (dexCount.thuy_quai || 0) + 1;
    const mvp = list[0];
    banner(t('bossWin'), mvp ? `${L.mvp} ${mvp.name}` : spName(SP.thuy_quai), t('bossReward', { n: list.length, kg: fmtKg(kg) }), 4.5);
    updateDex(true);
    if (mvp) showCard(mvp,SP.thuy_quai,kg,false,false);
    if (mvp) feed(`<b>${esc(mvp.name)}</b> · ${L.mvp} · ${esc(spName(SP.thuy_quai))} ${fmtKg(kg)}`, 'fish');
    sfx.win(); shake = 1.4;
    for (let i = 0; i < 12; i++) setTimeout(() => { const [x, z] = randInPond(.6); splash(x, z, 24, 1.8); }, i * 140);
    boardDirty = true; scheduleSave();
  } else { banner(t('bossLose'), spName(SP.thuy_quai), '', 3.2); sfx.roar(); }
}
function updateBoss(dt, now) {
  const b = boss, L0 = b.L; b.bt += dt;
  if (!b.out) { b.t -= dt; b.rise = Math.min(1, b.rise + dt / 3); if (b.t <= 0) endBoss(false); }
  else { b.rise -= dt / 2.5; if (b.rise <= 0) { scene.remove(L0.g); harpoons.forEach(h => scene.remove(h.h)); harpoons.length = 0; boss = null; WU.uBoss.value = 0; return; } }
  const e = smooth(clamp(b.rise, 0, 1)), bt = b.bt;
  const at = i => { const u = bt * (reduced ? .25 : .42) - i * (.33-.005*i); return [Math.cos(u) * RX * .42, (Math.sin(i * .55 - bt * 1.7) * .50 + .28) * e - (1 - e) * 4 - i * .01, Math.sin(u) * RZ * .4]; };
  L0.segs.forEach((s, i) => { const [x, y, z] = at(i + 1); s.position.set(x, y, z);
    const [px,py,pz]=at(i);
    s.lookAt(tmpV.set(px,py,pz).multiplyScalar(L0.g.scale.x));
    s.scale.z=s.scale.x*1.4;
    if (Math.abs(y) < .25 && Math.random() < .03) ripple(x, z, .4); });
  const [hx, hy, hz] = at(0), [nx, , nz] = at(-.6);
  L0.head.position.set(hx, hy + 1.1 * e, hz); L0.head.lookAt(tmpV.set(nx, hy+1.1*e+.35,nz).multiplyScalar(L0.g.scale.x));
  L0.g.updateMatrixWorld(); const hw = L0.head.getWorldPosition(new THREE.Vector3());
  if(!b.emerged && !b.out && hw.y>=0){
    b.emerged=true;
    ripple(hw.x,hw.z,reduced ? 1 : 3);
  }
  b.roarT -= dt; if (b.roarT <= 0 && !b.out) { b.roarT = rnd(6, 9); b.roaring = 1.2; sfx.roar(); shake = .6; splash(hw.x, hw.z, 30, 1.6); }
  if (b.roaring > 0) b.roaring -= dt;
  L0.jaw.rotation.x = b.roaring > 0 ? Math.sin(Math.min(1, b.roaring) * Math.PI) * .7 : .08 + Math.sin(now * 3) * .05;
  b.flash = Math.max(0, b.flash - dt * 4); const f = b.flash * .3 + nightK * .12; L0.skin.emissive.setRGB(.02 + f, .075 + f, .065 + f);
  WU.uBoss.value = e;
  for (let i = harpoons.length - 1; i >= 0; i--) {
    const h = harpoons[i]; h.t += dt * 1.8; const k = Math.min(1, h.t);
    h.h.position.lerpVectors(h.from, hw, k); h.h.position.y += Math.sin(k * Math.PI) * 2;
    if (k >= 1) { scene.remove(h.h); harpoons.splice(i, 1); b.flash = 1; sfx.hit(); floatAt(hw.x, hw.y + 1, hw.z, `−${Math.round(h.dmg)} ${h.p.name}`, 'dmg'); }
  }
  if (!b.out) {
    const top = [...players.values()].filter(p => p.dmg > 0).sort((a, z) => z.dmg - a.dmg).slice(0, 3).map(p => p.name).join(' · ');
    $('#evB').style.width = clamp(b.hp / b.max * 100, 0, 100) + '%';
    $('#evT').textContent = `${fmtN(Math.max(0, b.hp))} HP · ${Math.ceil(b.t)}s${top ? ' · ' + top : ''}`;
  }
}

/* ================= HUD ================= */
function showEvent(kind, title, html, pct, sub) { const e = $('#event'); e.className = 'hud panel event on ' + kind; $('#guide').classList.add('off'); $('#evH').textContent = title; $('#evP').innerHTML = html; $('#evB').style.width = pct + '%'; $('#evT').textContent = sub; layoutFeed(); }
function layoutFeed() { // the activity line sits under the taller of the two side panels
  const r = $('#event').classList.contains('on') ? $('#event') : $('#guide'), h = Math.max($('#board').offsetHeight, r.offsetHeight);
  stage.style.setProperty('--bh', h / stage.clientWidth * 100 + 'cqw');
}
function hideEvent() { $('#event').className = 'hud panel event'; $('#guide').classList.remove('off'); layoutFeed(); }
let bannerT = 0;
function banner(k, f, w, secs = 3) { suspendCard(); $('#bnK').textContent = k; $('#bnF').textContent = f; $('#bnW').textContent = w; $('#banner').classList.add('on'); bannerT = secs; }
let feedJoinT = 0;
function feed(html, icon = 'book', isJoin = false) {
  if (isJoin) { const n = performance.now(); if (n - feedJoinT < 1500) return; feedJoinT = n; }
  const f = $('#feed'), d = document.createElement('div'); d.innerHTML = `<svg class="ico" viewBox="0 0 24 24">${ICONS[icon] || ICONS.book}</svg><span>${html}</span>`;
  f.prepend(d); while (f.children.length > 2) f.lastChild.remove(); setTimeout(() => d.remove(), 8000);
}
const cardQ = []; let cardT = 0, currentCard=null;
function suspendCard() {
  if(currentCard && cardT>0) {
    currentCard.remaining=Math.max(cardT,1.6);
    cardQ.unshift(currentCard);
  }
  cardT=0; currentCard=null;
  $('#card').classList.remove('on');
}
function showCard(p, sp, kg, rec, trophy) {
  const readyAt=elapsedTime+(sp.r>=2 ? (.75+sp.size*.12)*.66/timeScale : 0);
  cardQ.push({ p, sp, kg, rec, trophy, readyAt });
  if (cardQ.length > 5) { cardQ.sort((a, b) => b.sp.r - a.sp.r); cardQ.length = 5; }
}
function nextCard(dt) {
  if (boss || team || strikeP || bannerT>0) {
    if(currentCard) suspendCard();
    return;
  }
  if (cardT>0) {
    cardT-=dt;
    if(cardT<=0) { currentCard=null; $('#card').classList.remove('on'); }
    return;
  }
  if(!cardQ.length || cardQ[0].readyAt>elapsedTime) return;
  currentCard=cardQ.shift();
  const tier=currentCard.sp.r;
  cardT=currentCard.remaining ?? (tier>=4 ? 5.5 : tier>=2 ? 4 : 3);
  renderCard(currentCard);
}
function renderCard(c) {
  const r=RAR[c.sp.r], el=$('#card');
  el.className = 'hud card r' + c.sp.r; el.style.setProperty('--rc', r.color);
  el.innerHTML = `${c.rec ? `<div class="rec">${esc(t('record'))}</div>` : ''}<div class="pic"><img alt="${esc(spName(c.sp))}"></div>
    <div class="tx"><div class="ra">${'★'.repeat(Math.max(1, c.sp.r))} ${esc(r[cfg.lang])}${c.trophy ? ' · ' + esc(t('trophy')) : ''}</div><div class="fn">${esc(spName(c.sp))}</div><div class="kg">${fmtKg(c.kg)}</div>
    <div class="who">${avHTML(c.p)}<b>${esc(c.p.name)}</b></div></div>`;
  loadFish(el.querySelector('.pic img'), c.sp);
  void el.offsetWidth; // Start the reveal even when requestAnimationFrame is suspended.
  el.classList.add('on');
}
let boardMode = 0, boardFlip = 12, lastKing = null;
const featured=[...customFish].map(id=>SP[id]).concat(SPECIES.filter(sp=>!customFish.has(sp.id)));
let featureIndex=0, featureTime=8;
function showFeatured() {
  const sp=featured[featureIndex], r=RAR[sp.r];
  $('#boardT').textContent=LI ? 'Fish guide' : 'Kenali ikan';
  $('#boardT2').textContent='';
  $('#boardBody').innerHTML='<li class="featured"><img alt=""><div><small></small><b></b><span></span></div></li>';
  const row=$('#boardBody .featured');
  row.querySelector('small').textContent=r[cfg.lang];
  row.querySelector('small').style.color=r.color;
  row.querySelector('b').textContent=spName(sp);
  row.querySelector('span').textContent=sp.kg.map(n=>n.toLocaleString(LOC)).join(' – ')+' kg';
  loadFish(row.querySelector('img'),sp);
}
function renderBoard() {
  const all = [...players.values()];
  const list = boardMode === 0 ? all.filter(p => p.best).sort((a, b) => b.best.kg - a.best.kg) : all.filter(p => p.total > 0).sort((a, b) => b.total - a.total);
  $('#boardT').textContent = boardMode === 0 ? L.tabBig : L.tabTotal; $('#boardT2').textContent = boardMode === 0 ? L.tabTotal : L.tabBig;
  const top = list.slice(0, 4), val = p => boardMode === 0 ? p.best.kg : p.total;
  $('#boardBody').innerHTML = !top.length ? `<li class="empty">${esc(L.noCatch)}</li>` :
    top.map((p, i) => `<li><i class="rk">${i + 1}</i>${avHTML(p)}<span class="nm">${esc(p.name)}</span>${boardMode === 0 ? `<img class="sp" data-id="${p.best.sid}" alt="">` : ''}<b class="val">${fmtKg(val(p))}</b></li>`).join('');
  if(!top.length) showFeatured();
  $('#boardBody').querySelectorAll('.sp').forEach(img=>loadFish(img,SP[img.dataset.id]));
  layoutFeed();
  // medals on name tags
  const medal = ['#ffc93c', '#d8dde3', '#d08a4a'], ranked = new Map(list.slice(0, 3).map((p, i) => [p, i]));
  const king = all.filter(p => p.best).sort((a, b) => b.best.kg - a.best.kg)[0] || null;
  if (king && king !== lastKing && king.best.kg >= 1) feed(`${esc(L.king)}: <b>${esc(king.name)}</b> · ${fmtKg(king.best.kg)}`, 'crown');
  if (lastKing!==king) { lastKing=king; placeAllTags(); }
  for (const p of seats) if (p) { p.a?.crown && (p.a.crown.visible = p === king); p.tag.classList.toggle('king', p === king); }
  for (const p of seats) if (p) { let m = p.tag.querySelector('.md'); const r = ranked.get(p); if (r === undefined) { m?.remove(); continue; } if (!m) { m = document.createElement('i'); m.className = 'md'; p.tag.insertBefore(m, p.tag.children[1]); } m.style.background = medal[r]; m.textContent = r + 1; }
}
let meterKey=null;
function updateMeters() {
  if (strikeP && !team && !boss && !$('#event').classList.contains('strike')) renderStrike(strikeP);
  if (!boss && !team && !strikeP) {
    if (golden>0) {
      if (!$('#event').classList.contains('gold')) showEvent('gold',L.golden,esc(L.goldenSub),100,'');
      $('#evB').style.width=Math.min(100,golden/cfg.goldenSeconds*100)+'%';
      $('#evT').textContent=Math.ceil(golden)+'s';
    } else if ($('#event').classList.contains('on')) hideEvent();
  }
  const key=[rareCount,hearts,Math.ceil(golden),!!boss].join('/');
  if (meterKey===key) return;
  meterKey=key;
  $('#rareN').textContent = `${rareCount}/${cfg.rareGoal}`; $('#rareB').style.width = Math.min(100, rareCount / cfg.rareGoal * 100) + '%';
  if (golden > 0) { $('#heartN').textContent = `${Math.ceil(golden)}s`; $('#heartL').textContent = L.golden; $('#heartB').style.width = golden / cfg.goldenSeconds * 100 + '%'; }
  else { $('#heartN').textContent = `${fmtN(hearts)}/${fmtN(cfg.heartGoal)}`; $('#heartL').textContent = L.hearts; $('#heartB').style.width = Math.min(100, hearts / cfg.heartGoal * 100) + '%'; }
  $('#heartM').classList.toggle('hot', golden > 0); $('#rareM').classList.toggle('hot', !!boss);
}

/* ================= incoming events ================= */
const inbox = []; let evCount = 0, evRate = 0;
const lc = s => String(s || '').toLowerCase().normalize('NFC');
const isJoin = txt => { const s = lc(txt); return cfg.joinOnAnyComment || cfg.joinKeywords.some(k => s.includes(lc(k))); };
const isTeamWord = txt => { const s = lc(txt); return [L.teamCmd, ...D.TEAM_WORDS].some(k => s.includes(lc(k))); };
function handle(e) { if (e && typeof e === 'object' && e.type) { if (window.HoCauCa?.tap?.(e) === false) return; inbox.push(e); if (inbox.length > 1500) inbox.splice(0, inbox.length - 1500); } }
function process(e) {
  evCount++;
  if (STAGING && e.type !== 'like') log(`${e.type} ${e.nick || e.user || ''}${e.text ? ': ' + e.text : ''}${e.diamonds ? ' · ' + e.diamonds : ''}`);
  if (e.type === 'restore') return restore(e.state);
  if (e.type === 'cmd') return command(e);
  const p = getPlayer(e);
  try {
    switch (e.type) {
      case 'comment': case 'chat': {
        const txt = e.text ?? e.comment ?? '';
        if (boss && !boss.out) { hitBoss(p, 8, true); if (p.seat < 0 && isJoin(txt)) seatPlayer(p); break; }
        if (team && (isTeamWord(txt) || team.p === p)) { teamPull(p, team.p === p ? 8 : 5); if (p.seat >= 0) { const [hx, hy, hz] = headPos(p); floatAt(hx, hy + .2, hz, '+' + L.teamCmd, 'dmg'); } break; }
        if (strikeP === p) { strikeHit(p); break; }
        if (p.seat < 0 && isJoin(txt)) seatPlayer(p);
        break;
      }
      case 'like': {
        const n = Math.max(1, Math.min(500, +e.count || 1));
        if (boss && !boss.out) { hitBoss(p, n * .6, false); break; }
        if (team) teamPull(p, n * .15);
        if (p.seat >= 0 && p.state === 'wait') p.wait -= n * .25;
        if (golden <= 0) { hearts += n; if (hearts >= cfg.heartGoal) startGolden(); }
        break;
      }
      case 'gift': gift(p, Math.max(1, +e.diamonds || 1), e.giftName || 'gift'); break;
      case 'follow': p.bait = Math.max(p.bait, 1); p.baitN = Math.max(p.baitN, 3); p.instant = true; feed(t('follow', { u: `<b>${esc(p.name)}</b>` }), 'gift'); seatPlayer(p); break;
      case 'share': if (golden <= 0) { hearts += 100; if (hearts >= cfg.heartGoal) startGolden(); } feed(t('share', { u: `<b>${esc(p.name)}</b>`, n: 100 }), 'gift'); break;
      case 'join': case 'member': break;
    }
  } catch (err) { console.error('event failed', e, err); }
}
function gift(p, coins, name) {
  const tier = D.GIFTS.find(g => coins >= g.min)?.act || 'bait';
  if (boss && !boss.out) { const d = Math.round(Math.min(coins * 10 + 20, boss.max * .2)); hitBoss(p, d, true); feed(`<b>${esc(p.name)}</b> · ${esc(name)} · −${fmtN(d)} HP`, 'gift'); return; }
  if (team) teamPull(p, coins * 2 + 10);
  seatPlayer(p);
  if (tier === 'boss') { startBoss(p); return; }
  if (tier === 'rain') { startGolden(cfg.goldenSeconds, p); }
  if (tier === 'rod' || tier === 'rain') { p.rodT = 180; p.bait = 3; p.baitN = 5; p.instant = true; if (p.a) { p.a.rod.material = M(0xffc93c, { emissive: 0x6a4000, metalness: .6 }); p.tag.classList.add('gold'); } feed(t('rod', { u: `<b>${esc(p.name)}</b>` }), 'gift'); }
  else { const lv = tier === 'bait2' ? 2 : 1; p.bait = Math.max(p.bait, lv); p.baitN = 5; p.instant = true; feed(t('bait', { u: `<b>${esc(p.name)}</b>`, n: lv }), 'gift'); }
  if (p.state === 'wait' && p.instant) { p.wait = Math.min(p.wait, p.t + 1.5); p.instant = false; }
}
window.HoCauCa = { event: handle, players, get state() { return snapshot(); } };
addEventListener('message', m => { if (m.data && m.data.pondEvent) handle(m.data.pondEvent); });

/* ================= persistence ================= */
const SAVE_KEY = `kolam-mancing-${cfg.mode}`;
function snapshot() {
  const ps = [...players.values()].filter(p => p.total > 0 || p.seat >= 0).sort((a, b) => b.total - a.total).slice(0, 400)
    .map(p => ({ uid: p.uid, name: p.name, avatar: p.avatar, total: +p.total.toFixed(3), best: p.best, catches: p.catches, seated: p.seat >= 0 }));
  return { v: 2, at: Date.now(), players: ps, dex: dexCount, rareCount, hearts, record, bossKills, gameMin };
}
let saveT = 0; const scheduleSave = () => { saveT = Math.min(saveT || 4, 4); };
function save() {
  const s = snapshot();
  if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'save', state: s }));
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { }
}
function restore(s) {
  if (!s || s.v !== 2) return;
  for (const q of s.players || []) { const p = getPlayer({ user: q.uid, nick: q.name, avatar: q.avatar }); p.total = q.total || 0; p.best = q.best && SP[q.best.sid] ? q.best : null; p.catches = q.catches || 0; p.lastSeen = elapsedTime; if (q.seated && seatedCount() < SEATS) seatPlayer(p); }
  Object.assign(dexCount, s.dex || {}); updateDex(); rareCount = Math.min(s.rareCount || 0, cfg.rareGoal - 1); hearts = s.hearts || 0; record = s.record || null; bossKills = s.bossKills || 0;
  if (typeof s.gameMin === 'number') gameMin = s.gameMin;
  boardDirty = true;
}
function resetAll() {
  $('#feed').replaceChildren();
  feedJoinT = 0;
  queue.length=0;
  cardQ.length = 0; currentCard=null;
  cardT = bannerT = 0;
  $('#card').classList.remove('on');
  $('#banner').classList.remove('on');
  for (const p of [...players.values()]) if (p.seat >= 0) unseat(p, false);
  players.clear(); queue.length = 0; for (const k in dexCount) delete dexCount[k]; updateDex(); lastKing = null; hearts = 0; rareCount = 0; record = null; golden = 0; bossKills = 0;
  if (boss) endBoss(false); boardDirty = true; updateSeats(); save();
}
if (!served) { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (s) setTimeout(() => restore(s), 0); } catch (e) { } }
addEventListener('beforeunload', save);

/* ================= bridge websocket ================= */
let ws = null, wsDelay = 1000, wsWanted = served && cfg.ws !== 'off';
function connect() {
  const url = cfg.ws && cfg.ws !== 'auto' ? cfg.ws : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
  try { ws = new WebSocket(url); } catch (e) { return; }
  ws.onopen = () => { wsDelay = 1000; $('#conn').hidden = true; ws.send(JSON.stringify({ type: 'hello', mode: cfg.mode })); };
  ws.onmessage = m => { try { const e = JSON.parse(m.data); if (Array.isArray(e)) e.forEach(handle); else handle(e); } catch (err) { } };
  ws.onclose = () => { if (!wsWanted) return; $('#conn').hidden = false; $('#conn').textContent = t('disconnected'); setTimeout(connect, wsDelay); wsDelay = Math.min(wsDelay * 1.7, 10000); };
}
function command(c) { // commands from the server console / staging tools
  if (c.cmd === 'reset') resetAll(); if (c.cmd === 'golden') startGolden(); if (c.cmd === 'boss') startBoss(null); if (c.cmd === 'rain') startRain(120);
  if (c.cmd === 'lang') { setLang(c.lang); buildPanel?.(); }
  if (c.cmd === 'hour') gameMin = (+c.h || 0) * 60;
  if (c.cmd === 'force') { const p = players.get(c.uid); if (p && SP[c.sid]) { p.force = c.sid; if (p.state === 'wait') { p.sp = rollSpecies(p); p.fish = rollKg(p, p.sp); p.wait = Math.min(p.wait, p.t + 1.5); if (p.shadow) { disposeShadow(p.shadow); p.shadow = null; } } } }
  if (c.cmd === 'bots' && !served) { bots = !!c.on; const b = $('#pBots'); if (b) b.setAttribute('aria-pressed', bots); }
  if (c.cmd === 'mockState') { mockOn = !!c.on; const b = $('#pBots'); if (b) b.setAttribute('aria-pressed', mockOn); }
  if (c.cmd === 'endBoss' && boss && !boss.out) endBoss(false);
  if (c.cmd === 'rainStop') rainTarget = 0;
  if (c.cmd === 'sound') { sfx.set(!!c.on); const b = $('#pSnd'); if (b) b.setAttribute('aria-pressed', sfx.on); }
  if (c.cmd === 'kick') { const p = players.get(String(c.uid)); if (p) { const qi = queue.indexOf(p.uid); if (qi >= 0) queue.splice(qi, 1); if (p.seat >= 0) unseat(p); updateSeats(); } }
}
// what the host controller shows: sent to the server once a second
function status() {
  const seated = seats.filter(Boolean).map(p => ({ uid: p.uid, name: p.name, total: +p.total.toFixed(2), best: p.best ? +p.best.kg.toFixed(2) : 0, catches: p.catches }));
  return { type: 'status', seated, seats: SEATS, queue: queue.length, players: players.size, dex: Object.keys(dexCount).length, species: SPECIES.length,
    hearts, heartGoal: cfg.heartGoal, rare: rareCount, rareGoal: cfg.rareGoal, golden: Math.ceil(golden), rain: rainTarget > 0, hour: +(gameMin / 60).toFixed(1),
    boss: boss && !boss.out ? { hp: Math.max(0, Math.round(boss.hp)), max: boss.max, t: Math.ceil(boss.t) } : null, team: !!team, strike: !!strikeP,
    fps, sound: sfx.on, lang: cfg.lang, bots, record: record ? { kg: +record.kg.toFixed(2), name: players.get(record.uid)?.name || '' } : null };
}
setInterval(() => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(status())); }, 1000);
Object.assign(window.HoCauCa, { command, status }); // lets a host page drive the game without the server

/* ================= staging: demo crowd + panel ================= */
const BOT_NAMES = ['Rizky', 'Dewi', 'Putri', 'Bagas', 'Sari', 'Andi', 'Wulan', 'Agus', 'Fajar', 'Nanda', 'Budi', 'Lucky', 'Ikan_cupang', 'Siti', 'Dimas', 'Ayu', 'Rina', 'Joko', 'Bayu', 'Indah', 'Yoga', 'Tari', 'Eko', 'Fitri', 'Hendra', 'Mega', 'Reza', 'Nadia', 'Galih', 'Citra', 'Arif', 'Lestari', 'Ucok', 'Tegar', 'Kevin', 'Salsa', 'Raka', 'Intan', 'Dodi', 'Maya', 'Asep', 'Nisa', 'Gilang', 'Vina', 'Pak Bambang', 'kopi.pagi', 'mancing_mania', 'Raja Kolam', 'Bang Jago', 'Mas Bro'];
let mockOn = false, bots = STAGING && cfg.bots && !served, botRate = cfg.botRate || 1, botT = 0, botLikeT = 0, botGiftT = 6;
function botTick(dt) {
  if (!bots) return;
  botT -= dt * botRate; botLikeT -= dt * botRate; botGiftT -= dt * botRate;
  const u = () => { const n = pick(BOT_NAMES); return { user: 'bot_' + n, nick: n }; };
  if (botT <= 0) {
    botT = team ? rnd(.1, .35) : boss ? rnd(.06, .3) : rnd(.4, 1.6);
    const who = u();
    const txt = team ? pick(['tarik', 'tarik!!', 'trik', 'tarik tarik', 'gas']) : boss ? pick(['serang', 'tombak!', 'hajar', 'serang!!']) : seatedCount() < SEATS * .7 && Math.random() < .6 ? pick(['ikut', 'ikut!', 'aku ikut', 'ikut dong']) : pick(['mantap', 'wkwk', 'gg', 'ikannya gede!', 'hoki banget', 'semangat', 'keren']);
    handle({ type: 'comment', ...who, text: txt });
    if (strikeP && Math.random() < .25) handle({ type: 'comment', user: strikeP.uid, nick: strikeP.name, text: 'sentak' });
  }
  if (botLikeT <= 0) { botLikeT = rnd(.3, 1); handle({ type: 'like', ...u(), count: Math.floor(rnd(3, 25)) }); }
  if (botGiftT <= 0) { botGiftT = rnd(7, 15); const r = Math.random(); handle({ type: 'gift', ...u(), diamonds: r < .6 ? 1 : r < .85 ? 5 : r < .97 ? 30 : 299, giftName: r < .6 ? 'Rose' : r < .85 ? 'Finger Heart' : r < .97 ? 'Doughnut' : 'Hat and Mustache' }); }
}
let buildPanel = null;
const logLines = [];
function log(s) { if (!STAGING) return; logLines.unshift(`${$('#clock').textContent} ${s}`); logLines.length = Math.min(logLines.length, 60); const l = $('#log'); if (l) l.textContent = logLines.join('\n'); }
if (STAGING) {
  const panel = $('#panel'); panel.hidden = false;
  // Keep the catalogue outside the captured stage and build it only on demand.
  const gallery=document.createElement('dialog');
  gallery.id='gallery';
  gallery.setAttribute('aria-labelledby','galleryTitle');
  document.body.append(gallery);
  function catchHints(sp) {
    if(sp.boss) return LI ? 'Boss event' : 'Event Boss';
    const hints=[];
    if(sp.time==='day') hints.push(LI ? 'Day only' : 'Hanya siang');
    if(sp.time==='night') hints.push(LI ? 'Night only' : 'Hanya malam');
    if(sp.luck) hints.push((LI ? 'Luck ≥ ' : 'Hoki ≥ ')+sp.luck);
    if(sp.boost?.night) hints.push((LI ? 'Night ×' : 'Malam ×')+sp.boost.night);
    if(sp.boost?.rain) hints.push((LI ? 'Rain ×' : 'Hujan ×')+sp.boost.rain);
    return hints.join(' · ');
  }
  function browseFish() {
    gallery.innerHTML=`<header><h2 id="galleryTitle">${LI?'Fish gallery':'Galeri ikan'}</h2>
      <output></output><button type="button" aria-label="${LI?'Close':'Tutup'}">×</button></header>
      <div class="filters"><input type="search" placeholder="${LI?'Search name or ID':'Cari nama atau ID'}" aria-label="${LI?'Search':'Cari'}">
      <select aria-label="Rarity"><option value="">${LI?'All tiers':'Semua tingkat'}</option>${RAR.map((r,i)=>'<option value="'+i+'">'+esc(r[cfg.lang])+'</option>').join('')}</select>
      <label><input type="checkbox"> ${LI?'New fish':'Ikan baru'}</label></div>
      <p>${LI?'Select a fish to force your next catch. Selecting the monster starts a boss event.':'Pilih ikan untuk pancingan berikutnya. Pilih Monster Danau untuk memulai event Boss.'}</p>
      <section></section>`;
    const search=gallery.querySelector('input'), tier=gallery.querySelector('select');
    const grid=gallery.querySelector('section'), recent=gallery.querySelector('[type=checkbox]');
    function filter() {
      const query=lc(search.value.trim());
      const pool=recent.checked ? SPECIES.filter(sp=>sp.expansion).reverse() : featured;
      const list=pool.filter(sp=>(!tier.value || sp.r===Number(tier.value)) &&
        lc([sp.id,...sp.names].join(' ')).includes(query));
      gallery.querySelector('output').textContent=list.length+' / '+SPECIES.length;
      grid.replaceChildren(...list.map(sp=>{
        const button=document.createElement('button'), r=RAR[sp.r];
        button.style.setProperty('--tier',r.color);
        button.innerHTML='<img alt="" loading="lazy"><strong>'+esc(spName(sp))+'</strong><small>'+esc(r[cfg.lang])+' · '+sp.kg.map(n=>n.toLocaleString(LOC)).join('–')+' kg</small>';
        const hints=catchHints(sp);
        if(hints) {
          const info=document.createElement('span');
          info.textContent=hints;
          button.append(info);
        }
        loadFish(button.querySelector('img'),sp);
        button.onclick=()=>{
          gallery.close();
          if(sp.boss) $('#pBoss').click();
          else {
            const force=$('#pForce');
            force.value=sp.id;
            force.dispatchEvent(new Event('change'));
          }
        };
        return button;
      }));
      if (!list.length) grid.textContent=LI?'No matching fish':'Ikan tidak ditemukan';
      grid.scrollTop=0;
    }
    gallery.querySelector('header button').onclick=()=>gallery.close();
    search.oninput=tier.onchange=recent.onchange=filter;
    filter(); gallery.showModal(); search.focus();
  }
  buildPanel = () => {
    panel.innerHTML = `<h2>Staging</h2><p>Test tools. Production hides this panel and the demo crowd. Press H to hide.</p>
    <h3>Quick test</h3>
    <div class="g3 big"><button data-fill="10">+10 viewers</button><button data-fill="${SEATS}">Fill pond</button><button id="pClear">Empty pond</button>
    <button id="pGold" class="gold">Golden hour</button><button id="pBoss" class="vio">Boss</button><button id="pRain">Rain</button></div>
    <div class="g2" style="margin-top:6px"><button id="pBots" aria-pressed="${served ? mockOn : bots}">Demo crowd</button><button id="pSnd" aria-pressed="${sfx.on}">Sound</button></div>
    <button id="pZones" style="width:100%;margin-top:6px" aria-pressed="${!$('#zones').hidden}">Show TikTok UI zones</button>
    <h3>Act as a viewer</h3>
    <div class="row"><input type="text" id="pWho" value="Tester" aria-label="Viewer name" style="flex:.8"><input type="text" id="pMsg" value="${esc(joinKw)}" aria-label="Comment"><button id="pSay">Send</button></div>
    <div class="g3" style="margin-top:6px"><button id="pLike" class="hot">+50 likes</button><button id="pFollow">Follow</button><button id="pShare">Share</button></div>
    <div class="g3" style="margin-top:6px">${[[1, 'Rose'], [5, 'Finger Heart'], [30, 'Doughnut'], [299, 'Hat'], [1000, 'Universe']].map(([d, n]) => `<button class="${d >= 1000 ? 'vio' : d >= 30 ? 'gold' : ''}" data-gift="${d}" data-n="${n}">${n} · ${d}</button>`).join('')}</div>
    <label for="pForce">Force my next fish (${FISHABLE.length})</label><select id="pForce"><option value="">Random</option>${RAR.slice(0, 5).map((r, ri) => `<optgroup label="${esc(r.en)}">${FISHABLE.filter(s => s.r === ri).map(s => `<option value="${s.id}">${esc(s.names[LI])}</option>`).join('')}</optgroup>`).join('')}</select>
    <button id="pGallery">${LI?'Open gallery':'Buka galeri'} · ${SPECIES.length}</button>
    <details open><summary>World</summary>
    <label for="pHour">Time of day</label><input type="range" id="pHour" min="0" max="23.9" step=".1" value="${(gameMin / 60).toFixed(1)}">
    <label for="pRate">Demo crowd activity</label><input type="range" id="pRate" min=".2" max="4" step=".1" value="${botRate}">
    <div class="g2" style="margin-top:6px"><select id="pSpeed" aria-label="Game speed">${[1, 2, 4, 8].map(s => `<option value="${s}" ${s === timeScale ? 'selected' : ''}>Speed ×${s}</option>`).join('')}</select><select id="pLang" aria-label="Language">${[['id', 'Bahasa Indonesia'], ['en', 'English']].map(([k, n]) => `<option value="${k}" ${k === cfg.lang ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="g2" style="margin-top:6px"><button id="pReset">Reset session</button><button id="pHide">Hide panel (H)</button></div></details>
    <details open><summary>Stats</summary><div id="stats"></div></details>
    <details><summary>Event log</summary><div id="log"></div></details>`;
    const me = () => { const n = $('#pWho').value.trim() || 'Tester'; return { user: 'tester_' + n, nick: n }; };
    const on = (sel, f) => panel.querySelectorAll(sel).forEach(b => b.addEventListener('click', f));
    on('#pGallery',browseFish);
    on('#pBots', e => { if (served && ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'mock', on: !mockOn, rate: botRate })); else { bots = !bots; e.currentTarget.setAttribute('aria-pressed', bots); } });
    on('#pZones', e => { const z = $('#zones'); z.hidden = !z.hidden; e.currentTarget.setAttribute('aria-pressed', !z.hidden); });
    on('#pSnd', e => { sfx.set(!sfx.on); e.currentTarget.setAttribute('aria-pressed', sfx.on); });
    $('#pRate').addEventListener('input', e => { botRate = +e.target.value; if (served && ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'mock', on: mockOn, rate: botRate })); });
    on('[data-fill]', e => {
      const requested=Number(e.currentTarget.dataset.fill);
      const count=requested===SEATS ? SEATS-seatedCount() : requested;
      const used=new Set([...players.values()].filter(p=>p.seat>=0).map(p=>p.uid));
      for(let i=0;i<count;i++) {
        const base=pick(BOT_NAMES);
        let suffix=Math.floor(Math.random()*99);
        while(used.has('bot_'+base+suffix)) suffix++;
        const nick=base+suffix, user='bot_'+nick;
        used.add(user);
        handle({type:'comment',user,nick,text:joinKw});
      }
    });
    on('#pClear', () => { queue.length=0; for (const p of [...seats]) if (p) unseat(p, false); updateSeats(); });
    const say = () => { const m = $('#pMsg').value.trim(); if (m) handle({ type: 'comment', ...me(), text: m }); };
    on('#pSay', say); $('#pMsg').addEventListener('keydown', e => { if (e.key === 'Enter') say(); });
    on('#pLike', () => handle({ type: 'like', ...me(), count: 50 })); on('#pFollow', () => handle({ type: 'follow', ...me() })); on('#pShare', () => handle({ type: 'share', ...me() }));
    on('[data-gift]', e => handle({ type: 'gift', ...me(), diamonds: +e.currentTarget.dataset.gift, giftName: e.currentTarget.dataset.n }));
    $('#pForce').addEventListener('change', e => { const p = getPlayer(me()); p.force = e.target.value || null; if (p.seat < 0) seatPlayer(p); else if (p.state === 'wait') { p.sp = rollSpecies(p); p.fish = rollKg(p, p.sp); p.wait = Math.min(p.wait, p.t + 2); if (p.shadow) { disposeShadow(p.shadow); p.shadow = null; } } e.target.value = ''; });
    on('#pGold', () => startGolden()); on('#pBoss', () => startBoss(null)); on('#pRain', () => rainTarget ? (rainTarget = 0) : startRain(120));
    $('#pHour').addEventListener('input', e => { gameMin = +e.target.value * 60; });
    $('#pSpeed').addEventListener('change', e => { timeScale = +e.target.value; });
    $('#pLang').addEventListener('change', e => { setLang(e.target.value); buildPanel(); });
    on('#pReset', () => resetAll()); on('#pHide', () => { panel.hidden = true; });
    log('panel ready · ' + (served ? 'bridge mode' : 'standalone preview'));
  };
  addEventListener('keydown', e => { if (!gallery.open && !e.repeat && e.key.toLowerCase()==='h' &&
        !document.activeElement.matches('input[type="text"], input[type="search"]')) panel.hidden=!panel.hidden; });
}

/* ================= main loop ================= */
setLang(cfg.lang);
buildPanel?.();
resize();
new ResizeObserver(resize).observe(stage);
for (let i = 0; i < 14; i++) addSwimmer(FISHABLE[Math.floor(Math.random() ** 1.8 * 60)]);
if (wsWanted) connect();
updateSeats();
let fpsN = 0, fpsT = 0, fps = 0, statT = 0, lastFrame = performance.now();
const minFrame = 1000 / (cfg.maxFps || 60) - 1;
function updateGame(raw) {
  elapsedTime += raw;
  const dt = raw * timeScale, now = elapsedTime;
  WU.uTime.value = now;
  for (const k of kois) k.m.visible=!boss || boss.rise<.45;
  // events
  let n = 0; while (inbox.length && n++ < 60) process(inbox.shift());
  botTick(raw);
  updateSky(raw);
  if (golden > 0) { golden -= dt; if (golden <= 0) golden = 0; }
  WU.uGold.value = lerp(WU.uGold.value, golden > 0 ? 1 : 0, raw * 2);
  // players
  for (const p of seats) if (p) {
    updatePlayer(p, dt, now);
    if (p.state === 'wait' && now - p.lastSeen > cfg.idleMinutes * 60 / Math.max(1, timeScale) && p !== strikeP) { p.state = 'leave'; p.t = 0; p.tag.classList.add('leave'); if (p.shadow) { disposeShadow(p.shadow); p.shadow = null; } }
  }
  if (team) updateTeam(dt);
  if (boss) updateBoss(dt, now);
  // ambient fish
  for (let i = swimmers.length - 1; i >= 0; i--) {
    const s = swimmers[i];
    if (s.leave) { steer(s, s.tx, s.tz, s.v, dt); s.leave -= dt; s.m.material.opacity = Math.max(0, s.leave / 1.6 * .38); if (s.leave <= 0) { disposeShadow(s.m); swimmers.splice(i, 1); } continue; }
    if (steer(s, s.tx, s.tz, s.v * (golden > 0 ? 2 : 1), dt) < .4) [s.tx, s.tz] = randInPond(.78);
    s.m.scale.z = s.sp.size * 1.15 * (1 + Math.sin(now * 6 + s.ph) * .06);
  }
  while (swimmers.length > 24) { const s = swimmers.shift(); disposeShadow(s.m); }
  // jumping fish
  for (let i = jumpers.length - 1; i >= 0; i--) {
    const j = jumpers[i]; j.t += dt; const k = Math.min(1, j.t / j.dur), s = j.s;
    const h = Math.max(0,(j.t-j.dur)/j.hold);
    const phase = j.sz>1.6 ? .5+4*(k-.5)**3 : k;
    const tilt = reduced ? 0 : k<1 ? j.spin*Math.sin(phase*Math.PI*2)*.48 : Math.sin(j.t*9)*.12;
    s.position.lerpVectors(j.from,j.to,smooth(phase));
    s.position.y += k<1 ? Math.sin(phase*Math.PI)*j.arc*(reduced ? .5:1) : Math.sin(h*Math.PI)*.15;
    if (k===1 && !j.landed) { j.landed=true; j.onLand?.(); }
    const fade=clamp((1-h)/.3,0,1);
    if (s.isSprite) { s.material.rotation=tilt; s.material.opacity=fade; }
    else {
      s.rotation.set(-1.05,0,tilt);
      s.getObjectByName('tail').rotation.y=.35*Math.sin(j.t*8);
      s.scale.setScalar(j.sz*fade);
    }
    if (h>=1) {
      scene.remove(s);
      if(s.isSprite) s.material.dispose();
      jumpers.splice(i,1);
    }
  }
  // ambience
  updateFairy(now); updateKoi(dt, now); updateDragonflies(raw, now); updateFloatLanterns(dt, now); updateMist(now); updateLeaps(dt);
  if (lastKing?.a?.crown) lastKing.a.crown.rotation.y = now * 1.2;
  // particles
  const sp = splashP.pos; for (let i = 0; i < SPN; i++) if (spLife[i] > 0) { spLife[i] -= raw; const o = i * 3; spVel[o + 1] -= 11 * raw; sp[o] += spVel[o] * raw; sp[o + 1] += spVel[o + 1] * raw; sp[o + 2] += spVel[o + 2] * raw; if (spLife[i] <= 0 || sp[o + 1] < -.1) { spLife[i] = 0; sp[o + 1] = -80; } }
  splashP.g.attributes.position.needsUpdate = true;
  if (nightK > .05) { flyBase.forEach((f, i) => { flies.pos[i * 3] = f[0] + Math.sin(now * .7 + f[3]) * .5; flies.pos[i * 3 + 1] = f[1] + Math.sin(now * 1.3 + f[3] * 2) * .3; flies.pos[i * 3 + 2] = f[2] + Math.cos(now * .6 + f[3]) * .5; }); flies.g.attributes.position.needsUpdate = true; }
  if (golden > 0 || sparks.m.opacity > .01) { sparks.m.opacity = lerp(sparks.m.opacity, golden > 0 ? 1 : 0, raw * 2); for (let i = 0; i < sparkV.length; i++) { const o = i * 3; if (sparks.pos[o + 1] < -10 || sparks.pos[o + 1] > 6) { const [x, z] = randInPond(.95); sparks.pos.set([x, 0, z], o); sparkV[i] = rnd(.4, 1.4); } sparks.pos[o + 1] += sparkV[i] * raw; } sparks.g.attributes.position.needsUpdate = true; }
  if (rain > .02) { for (let i = 0; i < RAIN_N; i++) { const o = i * 6; rainPos[o + 1] -= 16 * raw; rainPos[o + 4] -= 16 * raw; if (rainPos[o + 4] < 0) { const x = rnd(-11, 11), z = rnd(-16, 14), y = rnd(10, 14); rainPos.set([x, y, z, x - .05, y - .5, z + .05], o); if (ell(x, z) < 1 && Math.random() < .15) ripple(x, z, .25); } } rainG.attributes.position.needsUpdate = true; }
  // hud
  if (bannerT > 0 && (bannerT -= raw) <= 0) $('#banner').classList.remove('on');
  nextCard(raw);
  if ((tagTimer-=raw)<=0) { tagTimer=5; tagPage++; placeAllTags(); }
  if ((featureTime-=raw)<=0) {
    featureTime=8;
    if ($('#boardBody .featured')) {
      featureIndex=(featureIndex+1)%featured.length;
      showFeatured();
      layoutFeed();
    }
  }
  if ((boardFlip -= raw) <= 0) { boardFlip = 12; boardMode = 1 - boardMode; boardDirty = true; }
  if (boardDirty) { boardDirty = false; renderBoard(); }
  updateMeters();
  if (saveT > 0 && (saveT -= raw) <= 0) save();
  if ((statT -= raw) <= 0) { statT = 1; evRate = evCount; evCount = 0; if (STAGING && $('#stats')) $('#stats').textContent = `fps ${fps}   events/s ${evRate}\nseated ${seatedCount()}/${SEATS}   queue ${queue.length}\nplayers ${players.size}   species ${Object.keys(dexCount).length}/${SPECIES.length}\nhearts ${hearts}   rare ${rareCount}/${cfg.rareGoal}\ngolden ${golden.toFixed(0)}s   rain ${rain.toFixed(2)}   night ${nightK.toFixed(2)}\nboss ${boss ? Math.round(boss.hp) + ' hp' : '-'}   team ${team ? Math.round(team.prog) + '%' : '-'}\ndraw calls ${renderer.info.render.calls}   ws ${ws ? ['connecting', 'open', 'closing', 'closed'][ws.readyState] : 'off'}`; }
  // camera
  shake = Math.max(0, shake - raw * 1.5); const sh = reduced ? 0 : shake * shake * .25;
  if (!reduced) camera.position.set(camBase.x + Math.sin(now * .11) * .3, camBase.y + Math.sin(now * .07) * .18, camBase.z + Math.sin(now * .09 + 1) * .22);
  camera.lookAt(camTarget.x + rnd(-sh, sh), camTarget.y + rnd(-sh, sh), camTarget.z);
  camera.updateMatrixWorld(); placeAllTags();
}

function advanceFrame(now) {
  const elapsed = (now - lastFrame) / 1000;
  if (elapsed <= 0 || elapsed * 1000 < minFrame) return;
  lastFrame = now;
  // Preserve short background gaps while bounding the work after a browser freeze.
  const duration = Math.min(elapsed, 2);
  const steps = Math.ceil(duration / .05);
  for (let i = 0; i < steps; i++) updateGame(duration / steps);
  renderer.render(scene, camera);
  fpsN++; fpsT += elapsed; if (fpsT >= 1) { fps = Math.round(fpsN / fpsT); fpsN = 0; fpsT = 0; }
}

function frame() {
  requestAnimationFrame(frame);
  advanceFrame(performance.now());
}

const backgroundInterval = 100;
function backgroundFrame() {
  const now = performance.now();
  if (now - lastFrame >= backgroundInterval) advanceFrame(now);
}
function startBackgroundTicker() {
  // A worker can wake the overlay when Chromium stops sending animation frames.
  try {
    const ticker = new Worker('js/background-ticker.js');
    ticker.onmessage = backgroundFrame;
    ticker.addEventListener('error', () => {
      ticker.terminate();
      setInterval(backgroundFrame, backgroundInterval);
    }, { once: true });
    ticker.postMessage(backgroundInterval);
  } catch {
    setInterval(backgroundFrame, backgroundInterval);
  }
}

setInterval(save, 15000);
requestAnimationFrame(frame);
startBackgroundTicker();
})();
