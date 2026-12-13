/* Fish art generator: turns a species' art parameters into a cartoon SVG (512x320, facing right).
   Used by scripts/build-fish-assets.mjs to render public/assets/fish/*.png, and by the game as a fallback.
   Plain script: defines globalThis.FishArt. */
(function (g) {
  const W = 512, H = 320, CY = 160, INK = '#13212b';
  const f1 = n => Math.round(n * 10) / 10;
  function rng(seed) { let s = 0; for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); let r = n >> 16, gg = (n >> 8) & 255, b = n & 255; const f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k); return '#' + [f(r), f(gg), f(b)].map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join(''); };

  function svg(sp) {
    const a = sp.art, id = sp.id, R = rng(id);
    if (a.ray) return ray(sp, R);
    if (a.serpent) return serpent(sp, R);
    const fin = a.fin || shade(a.c2, -.15), finA = a.finAlpha || .92;
    const eel = !!a.eel;
    const N = a.snout === 'gar' ? 410 : a.snout === 'duck' ? 430 : 452;        // nose x
    const T = eel ? 40 : a.knife ? 70 : 150;                                    // tail base x
    const L = N - T, hh = Math.min(200, L * (a.h || .35) * (eel ? 1.6 : 1)), half = hh / 2;
    const tailH = eel ? 4 : a.knife ? 3 : Math.max(9, half * .26);
    const peak = T + L * (eel ? .7 : .6), noseY = CY + (a.mouth === 'up' ? -half * .2 : 0);
    const belly = a.c3 && a.c3 === '#e6553f' ? 1.04 : 1;
    const ty = x => { const u = Math.max(0, Math.min(1, (x - T) / L)); return CY - (tailH + (half - tailH) * Math.pow(Math.sin(Math.PI * Math.pow(u, .85)), .9)); };
    const by = x => 2 * CY - ty(x);
    const body = `M${N},${noseY} C${N - L * .03},${CY - half * .45} ${N - L * .2},${CY - half} ${peak},${CY - half} C${T + L * .28},${CY - half} ${T + L * .1},${CY - tailH} ${T},${CY - tailH} L${T},${CY + tailH} C${T + L * .1},${CY + tailH} ${T + L * .28},${CY + half * belly} ${peak},${CY + half * belly} C${N - L * .2},${CY + half * belly} ${N - L * .03},${CY + half * .5} ${N},${noseY + 2} Z`;
    let TL = eel ? 0 : Math.max(55, Math.min(115, hh * .85)), TH = Math.max(48, Math.min(135, hh * .8));
    if (a.tail === 'fan' || a.tail === 'veil') TL = Math.min(TL * (a.tail === 'veil' ? 1.15 : 1), (T - 8) / 1.6);  // keep long tails inside the canvas
    if (a.tail === 'veil') TH = Math.min(TH * 1.1, 112);
    const tails = {
      fork: `M${T + 8},${CY - tailH} L${T - TL},${CY - TH} Q${T - TL * .42},${CY} ${T - TL},${CY + TH} L${T + 8},${CY + tailH} Z`,
      round: `M${T + 8},${CY - tailH} C${T - TL * .55},${CY - TH * .95} ${T - TL * 1.1},${CY - TH * .55} ${T - TL * 1.05},${CY} C${T - TL * 1.1},${CY + TH * .55} ${T - TL * .55},${CY + TH * .95} ${T + 8},${CY + tailH} Z`,
      square: `M${T + 8},${CY - tailH} L${T - TL * .85},${CY - TH * .8} Q${T - TL * .95},${CY} ${T - TL * .85},${CY + TH * .8} L${T + 8},${CY + tailH} Z`,
      fan: `M${T + 8},${CY - tailH} C${T - TL * .45},${CY - TH * 1.15} ${T - TL * 1.55},${CY - TH * 1.05} ${T - TL * 1.35},${CY - TH * .2} Q${T - TL * .85},${CY} ${T - TL * 1.35},${CY + TH * .2} C${T - TL * 1.55},${CY + TH * 1.05} ${T - TL * .45},${CY + TH * 1.15} ${T + 8},${CY + tailH} Z`,
      shark: `M${T + 8},${CY - tailH} L${T - TL * 1.25},${CY - TH * 1.05} Q${T - TL * .45},${CY - TH * .1} ${T - TL * .7},${CY + TH * .6} L${T + 8},${CY + tailH} Z`,
      veil: `M${T + 8},${CY - tailH} C${T - TL * .5},${CY - TH * 1.25} ${T - TL * 1.45},${CY - TH * 1.05} ${T - TL * 1.6},${CY - TH * .25} C${T - TL * 1.3},${CY + TH * .1} ${T - TL * 1.6},${CY + TH * .7} ${T - TL * 1.35},${CY + TH * 1.3} C${T - TL * .9},${CY + TH * 1.35} ${T - TL * .3},${CY + TH * .8} ${T + 8},${CY + tailH} Z`
    };
    const tc = a.tc || fin;
    const tailRays = (k) => Array.from({ length: k }, (_, i) => { const yy = CY + (i - (k - 1) / 2) * (TH * 1.5 / k); return `M${T},${CY + (yy - CY) * .15} L${T - TL * (a.tail === 'veil' ? 1.3 : .85)},${yy + (a.tail === 'veil' ? TH * .15 : 0)}`; }).join(' ');

    // fins drawn behind the body
    let back = '', front = '';
    const finPath = (d, c = fin, op = finA, rays = '') => `<path d="${d}" fill="${c}" fill-opacity="${op}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` + (rays ? `<path d="${rays}" stroke="${shade(c, -.35)}" stroke-width="2" opacity=".45" fill="none"/>` : '');
    const dor = (x1, x2, hgt, spiky) => {
      const y1 = ty(x1) + 6, y2 = ty(x2) + 6;
      if (spiky) { let d = `M${x1},${y1}`; const n = spiky; for (let i = 1; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, xm = x - (x2 - x1) / n / 2; d += ` L${xm},${ty(xm) - hgt * (1 - .45 * i / n)} L${x},${ty(x) - hgt * .35 * (1 - i / n) + 4}`; } return d + ` L${x2},${y2} Z`; }
      return `M${x1},${y1} C${x1 + (x2 - x1) * .15},${ty(x1) - hgt} ${x1 + (x2 - x1) * .45},${ty(x1) - hgt * 1.05} ${x2},${y2} Z`;
    };
    const rays = (x1, x2, hgt, n = 5) => Array.from({ length: n }, (_, i) => { const x = x1 + (x2 - x1) * (i + .5) / n; return `M${x},${ty(x) + 4} L${x + (x2 - x1) * .12},${ty(x) - hgt * .75}`; }).join(' ');
    if (eel) {
      back += finPath(`M${T + L * .6},${ty(T + L * .6) + 5} C${T + L * .35},${ty(T + L * .35) - half * .4} ${T + L * .08},${CY - half * .45} ${T - 16},${CY} C${T + L * .08},${CY + half * .45} ${T + L * .35},${by(T + L * .35) + half * .4} ${T + L * .55},${by(T + L * .55) - 5} Z`, fin, finA, Array.from({ length: 14 }, (_, i) => { const x = T + L * (.02 + i * .04); return `M${x},${ty(x) + 3} L${x - 4},${ty(x) - half * .3} M${x},${by(x) - 3} L${x - 4},${by(x) + half * .3}`; }).join(' '));
    } else if (!a.knife && a.tail !== 'none') back += finPath(tails[a.tail || 'fork'], tc, finA, tailRays(a.tail === 'veil' ? 9 : 5));
    const d = a.dorsal || 'low';
    if (d === 'low') back += finPath(dor(T + L * .38, T + L * .62, half * .55), fin, finA, rays(T + L * .38, T + L * .62, half * .5));
    if (d === 'tall') back += finPath(dor(T + L * .4, T + L * .6, half * 1.05), fin, finA, rays(T + L * .4, T + L * .6, half));
    if (d === 'shark') back += finPath(`M${T + L * .45},${ty(T + L * .45) + 6} L${T + L * .5},${ty(T + L * .5) - half * .95} L${T + L * .62},${ty(T + L * .62) + 6} Z`);
    if (d === 'long') back += finPath(dor(T + L * .2, T + L * .63, half * .55), fin, finA, rays(T + L * .2, T + L * .63, half * .5, 8));
    if (d === 'longlow') back += finPath(`M${T + 4},${ty(T + 4) + 4} C${T + L * .2},${ty(T + L * .2) - half * .45} ${T + L * .55},${ty(T + L * .55) - half * .4} ${T + L * .66},${ty(T + L * .66) + 6} Z`, fin, finA, rays(T + L * .1, T + L * .6, half * .3, 9));
    if (d === 'spiny') back += finPath(dor(T + L * .18, T + L * .64, half * .7, 9), fin, finA);
    if (d === 'double') { back += finPath(dor(T + L * .25, T + L * .42, half * .6)); back += finPath(dor(T + L * .47, T + L * .62, half * .55)); }
    if (d === 'small') back += finPath(dor(T + L * .45, T + L * .55, half * .4));
    if (d === 'rear') back += finPath(dor(T + L * .06, T + L * .28, half * .75), fin, finA, rays(T + L * .06, T + L * .28, half * .7));
    if (d === 'flame') { back += finPath(dor(T + L * .18, T + L * .66, half * 1.1, 6), fin, .95); back += finPath(dor(T + L * .24, T + L * .6, half * .7, 5), '#ffd54a', .9); }
    if (d === 'lion') {
      let r = ''; for (let i = 0; i < 12; i++) { const x = T + L * (.22 + i * .04), top = ty(x); r += `M${x},${top + 6} L${x + 8 - i},${top - half * (1.25 - i * .05)}`; }
      back += `<path d="${r}" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="${r}" stroke="#fff3ea" stroke-width="3.5" stroke-linecap="round"/>`;
      back += finPath(dor(T + L * .2, T + L * .7, half * .45), fin, .55);
    }
    if (d === 'sail') { const h2 = Math.min(half * 1.25, CY - half - 6); back += finPath(dor(T + L * .14, T + L * .66, h2), fin, finA, rays(T + L * .14, T + L * .66, h2, 9)); }
    if (a.adipose) back += finPath(dor(T + L * .12, T + L * .22, half * .35));
    // belly fins
    const anal = a.knife ? `M${T + 6},${CY} C${T + L * .15},${CY + half * 1.3} ${T + L * .5},${CY + half * 1.35} ${T + L * .66},${by(T + L * .66) - 6} Z`
      : eel ? '' : `M${T + L * .12},${by(T + L * .12) - 5} C${T + L * .16},${by(T + L * .12) + half * .5} ${T + L * .24},${by(T + L * .2) + half * .55} ${T + L * .3},${by(T + L * .3) - 5} Z`;
    if (a.anal === 'sail' || a.anal === 'veil') {
      const ah = Math.min(half * (a.anal === 'veil' ? 1.35 : 1), H - CY - half - 6), x1 = T + L * .06, x2 = T + L * .5;
      const dx = a.anal === 'veil' ? -L * .12 : 0;
      back += finPath(`M${x2},${by(x2) - 6} C${x2 - L * .1},${by(x2) + ah * .9} ${x1 + L * .1 + dx},${by(x1) + ah * 1.05} ${x1 + dx},${by(x1) + ah * .8} L${x1},${by(x1) - 5} Z`, a.anal === 'veil' ? tc : fin, finA,
        Array.from({ length: 8 }, (_, i) => { const x = x1 + (x2 - x1) * (i + .5) / 8; return `M${x},${by(x) - 2} L${x - L * .04 + dx * .5},${by(x) + ah * .7}`; }).join(' '));
    } else if (anal) back += finPath(anal, fin, finA, a.knife ? Array.from({ length: 12 }, (_, i) => { const x = T + L * (.05 + i * .05); return `M${x},${by(x) - 4} L${x - 6},${by(x) + half * .6}`; }).join(' ') : '');
    if (!eel) back += finPath(`M${T + L * .5},${by(T + L * .5) - 6} L${T + L * .46},${by(T + L * .5) + half * .42} L${T + L * .58},${by(T + L * .58) - 4} Z`);
    if (a.threads) back += `<path d="M${T + L * .62},${by(T + L * .62) - 6} C${T + L * .5},${CY + half * 1.4} ${T + L * .2},${CY + half * 1.5} ${T},${CY + half * 1.7}" stroke="${INK}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M${T + L * .62},${by(T + L * .62) - 6} C${T + L * .5},${CY + half * 1.4} ${T + L * .2},${CY + half * 1.5} ${T},${CY + half * 1.7}" stroke="${fin}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    if (a.dorsal === 'flame' || a.tail === 'fan') back += finPath(`M${T + L * .55},${by(T + L * .55) - 6} C${T + L * .45},${CY + half * 1.6} ${T + L * .3},${CY + half * 1.5} ${T + L * .25},${by(T + L * .3)} Z`, fin, .7);

    // pattern, clipped to the body
    let pat = '', defs = '';
    const pc = a.pc || shade(a.c1, -.3);
    const sc = a.pattern === 'bigscales' ? 34 : 19;
    if (a.pattern === 'scales' || a.pattern === 'bigscales') {
      defs += `<pattern id="sc-${id}" width="${sc}" height="${sc * .8}" patternUnits="userSpaceOnUse" patternTransform="translate(${N},${CY})"><path d="M0,${sc * .4} A${sc / 2},${sc / 2} 0 0 0 ${sc},${sc * .4} M${-sc / 2},${sc * .8 + sc * .4 - sc * .8} " fill="none" stroke="${pc}" stroke-width="${a.pattern === 'bigscales' ? 3 : 2}" opacity=".55"/><path d="M${-sc / 2},0 A${sc / 2},${sc / 2} 0 0 0 ${sc / 2},0 M${sc / 2},0 A${sc / 2},${sc / 2} 0 0 0 ${sc * 1.5},0" fill="none" stroke="${pc}" stroke-width="${a.pattern === 'bigscales' ? 3 : 2}" opacity=".55"/></pattern>`;
      pat += `<rect x="${T}" y="0" width="${L - L * .2}" height="${H}" fill="url(#sc-${id})"/>`;
      if (a.metal || a.pattern === 'bigscales') for (let i = 0; i < 18; i++) { const x = T + L * (.15 + R() * .55), y = CY + (R() - .5) * hh * .7; pat += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${sc * .35}" ry="${sc * .22}" fill="#fff" opacity="${f1(R() * .35 + .1)}"/>`; }
    }
    if (a.pattern === 'lateral') pat += `<path d="M${T},${CY - 2} L${N - L * .25},${CY - half * .15}" stroke="${pc}" stroke-width="${Math.max(4, half * .14)}" opacity=".75" stroke-linecap="round"/><path d="M${T},${CY + half * .08} L${N - L * .25},${CY}" stroke="#ffd2a0" stroke-width="3" opacity=".5"/>`;
    if (a.pattern === 'stripes') for (let i = 0; i < 9; i++) { const x = T + L * (.08 + i * .1); pat += `<path d="M${x},${CY - half * 1.2} Q${x + 14},${CY} ${x},${CY + half * 1.2}" stroke="${pc}" stroke-width="${L * .045}" opacity=".9" fill="none"/>`; }
    if (a.pattern === 'bands') for (let i = 0; i < 7; i++) { const x = T + L * (.15 + i * .09); pat += `<path d="M${x},${CY - half * 1.1} L${x - 10},${CY + half * 1.1}" stroke="${pc}" stroke-width="${L * .04}" opacity=".28"/>`; }
    if (a.pattern === 'tiger') for (let i = 0; i < 5; i++) { const x = T + L * (.12 + i * .15); pat += `<path d="M${x + 12},${CY - half * 1.2} L${x - 12},${CY + half * 1.2}" stroke="${pc}" stroke-width="${L * .07}" opacity=".92"/>`; }
    if (a.pattern === 'spots') for (let i = 0; i < 16; i++) pat += `<ellipse cx="${f1(T + L * (.1 + R() * .7))}" cy="${f1(CY + (R() - .5) * hh * .85)}" rx="${f1(5 + R() * 9)}" ry="${f1(4 + R() * 6)}" fill="${pc}" opacity=".7"/>`;
    if (a.pattern === 'dots' || a.pattern === 'rainbow') for (let i = 0; i < 40; i++) pat += `<circle cx="${f1(T + L * (.05 + R() * .78))}" cy="${f1(CY + (R() - .55) * hh * .9)}" r="${f1(2.5 + R() * 2.5)}" fill="${pc}" opacity=".8"/>`;
    if (a.pattern === 'rainbow') pat = `<path d="M${T},${CY + 4} C${T + L * .3},${CY - 6} ${N - L * .35},${CY - 4} ${N - L * .1},${CY + 4}" stroke="#ff7fa8" stroke-width="${half * .45}" opacity=".7" fill="none" stroke-linecap="round"/>` + pat;
    if (a.pattern === 'koi') {
      for (let i = 0; i < 5; i++) pat += `<path d="M${f1(T + L * (.12 + i * .15))},${f1(CY - half * (.6 + R() * .5))} c${f1(20 + R() * 30)},${f1(-10 + R() * 10)} ${f1(40 + R() * 30)},${f1(20 + R() * 30)} ${f1(10 + R() * 20)},${f1(40 + R() * 30)} c${f1(-20 - R() * 20)},${f1(10)} ${f1(-40)},${f1(-30 - R() * 20)} ${f1(-30)},${f1(-60)} Z" fill="${pc}" opacity=".95"/>`;
      pat += `<ellipse cx="${N - L * .12}" cy="${CY - half * .45}" rx="${L * .09}" ry="${half * .35}" fill="${pc}"/>`;
      for (let i = 0; i < (a.koiK ?? 3); i++) pat += `<ellipse cx="${f1(T + L * (.2 + R() * .55))}" cy="${f1(CY - half * (.2 + R() * .5))}" rx="${f1(8 + R() * 8)}" ry="${f1(5 + R() * 4)}" fill="#1b1b1b" opacity=".85"/>`;
    }
    if (a.pattern === 'neon') {
      pat += `<path d="M${T},${CY - half * .1} L${N - L * .22},${CY - half * .22}" stroke="${pc}" stroke-width="${Math.max(6, half * .22)}" stroke-linecap="round"/><path d="M${T},${CY - half * .1} L${N - L * .22},${CY - half * .22}" stroke="#fff" stroke-width="${Math.max(2, half * .06)}" opacity=".7" stroke-linecap="round"/>`;
      if (a.pc2) pat += `<path d="M${T - 10},${CY + half * .45} L${T + L * .55},${CY + half * .45}" stroke="${a.pc2}" stroke-width="${half * .5}"/>`;
    }
    if (a.pattern === 'hstripes') for (let i = 0; i < 4; i++) { const y = CY - half * .6 + i * half * .42; pat += `<path d="M${T},${y} C${T + L * .3},${y - 8} ${T + L * .55},${y + 8} ${N - L * .2},${y - 4}" stroke="${pc}" stroke-width="${Math.max(4, half * .12)}" fill="none" opacity=".85" stroke-linecap="round"/>`; }
    if (a.pattern === 'chevrons') for (let i = 0; i < 7; i++) { const x = T + L * (.1 + i * .1); pat += `<path d="M${x},${CY - half} L${x + 16},${CY - half * .1} L${x},${CY + half * .7}" stroke="${pc}" stroke-width="${L * .035}" fill="none" opacity=".7" stroke-linejoin="round"/>`; }
    if (a.pattern === 'marble') for (let i = 0; i < 22; i++) pat += `<path d="M${f1(T + L * R())},${f1(CY + (R() - .5) * hh)} q${f1(10 + R() * 20)},${f1(-8 - R() * 8)} ${f1(30 + R() * 20)},0 q${f1(-10)},${f1(10)} ${f1(-30)},${f1(6)} Z" fill="${pc}" opacity=".45"/>`;
    if (a.pattern === 'scutes') for (let i = 0; i < 11; i++) { const x = T + L * (.08 + i * .07); pat += `<path d="M${x},${ty(x) + 10} l7,-7 l7,7 l-7,7 Z" fill="${pc}" stroke="${INK}" stroke-width="1.5"/><path d="M${x},${CY + 2} l6,-6 l6,6 l-6,6 Z" fill="${pc}" opacity=".85"/>`; }

    if (a.tailspot) { const r0 = Math.max(9, half * .22); pat += `<circle cx="${T + L * .07}" cy="${CY - half * .05}" r="${r0}" fill="#ff8a1a" opacity=".95"/><circle cx="${T + L * .07}" cy="${CY - half * .05}" r="${r0 * .62}" fill="#141414"/>`; }
    // head
    const gx = N - L * (a.flathead ? .24 : .21), ex = N - L * (a.snout ? .2 : .1), ey = CY - half * (a.eyeLow ? -.02 : .14) + (a.mouth === 'up' ? -half * .12 : 0);
    const er = Math.max(7, Math.min(17, half * .17)) * (a.eye || 1);
    let head = `<path d="M${gx},${CY - half * .62} Q${gx - L * .05},${CY} ${gx},${CY + half * .62}" stroke="${INK}" stroke-width="3.5" opacity=".45" fill="none"/>`;
    if (a.gillspot) head += `<circle cx="${gx - 16}" cy="${CY - half * .2}" r="${half * .12}" fill="${INK}" opacity=".8"/>`;
    if (a.snout === 'gar' || a.snout === 'duck' || a.snout === 'point') {
      const sl = a.snout === 'gar' ? 75 : a.snout === 'duck' ? 45 : 40, sw = a.snout === 'gar' ? half * .22 : a.snout === 'duck' ? half * .32 : half * .2;
      head = `<path d="M${N - 30},${CY - half * .55} Q${N + sl * .5},${CY - sw} ${N + sl},${CY - 2} L${N + sl},${CY + 4} Q${N + sl * .5},${CY + sw} ${N - 30},${CY + half * .45} Z" fill="${a.c2}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M${N - 10},${CY + 2} L${N + sl - 4},${CY + 1}" stroke="${INK}" stroke-width="3"/>` + head;
      if (a.teeth) for (let i = 0; i < 7; i++) { const x = N + i * sl / 8; head += `<path d="M${x},${CY + 2} l4,6 l4,-6" fill="#fff" stroke="${INK}" stroke-width="1.2"/>`; }
    } else {
      head += `<path d="M${N - 2},${noseY + 2} q-${L * .05},${a.mouth === 'up' ? -6 : 6} -${L * .08},${a.mouth === 'up' ? -2 : 4}" stroke="${INK}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
      if (a.teeth) for (let i = 0; i < 4; i++) head += `<path d="M${N - 8 - i * 9},${noseY + 4} l3,6 l4,-6" fill="#fff" stroke="${INK}" stroke-width="1.2"/>`;
    }
    let hump = '';
    if (a.hump) {
      const hc = a.humpC || a.c2, cx0 = N - L * .14, cy0 = CY - half * .78, r0 = Math.max(16, half * .34);
      const bl = [[0, 0, 1], [-.75, .25, .8], [.7, .35, .7], [-.2, .5, .75], [.35, -.15, .7]].map(([dx, dy, k]) => [cx0 + dx * r0, cy0 + dy * r0, r0 * k]);
      hump = bl.map(([x, y, r]) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${hc}" stroke="${INK}" stroke-width="4"/>`).join('') + bl.map(([x, y, r]) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r - 2.6)}" fill="${hc}"/>`).join('') + `<ellipse cx="${f1(cx0 - r0 * .2)}" cy="${f1(cy0 - r0 * .35)}" rx="${f1(r0 * .5)}" ry="${f1(r0 * .22)}" fill="#fff" opacity=".35"/>`;
    }
    const glowEye = a.glow && a.ghost;
    head += `<circle cx="${ex}" cy="${ey}" r="${er}" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="${ex + er * .2}" cy="${ey}" r="${er * .6}" fill="${glowEye ? '#00d4ff' : '#111'}"/><circle cx="${ex + er * .4}" cy="${ey - er * .3}" r="${er * .22}" fill="#fff"/>`;
    // whiskers
    let wh = '';
    const nw = a.whisk || 0, wl = a.longWhisk ? 1.9 : 1;
    for (let i = 0; i < nw; i++) {
      const sy = noseY + 4 + (i % 2) * 4, up = i < 2 ? 1 : -1;
      const dpath = a.chin ? `M${N - 14},${noseY + 8} q${-6 + i * 6},${22} ${8 + i * 8},${36}` : `M${N - 4},${sy} c${-10},${up * 18 * wl} ${-40 * wl},${up * 28 * wl} ${-70 * wl},${(up > 0 ? 40 : -20) * wl + i * 8}`;
      wh += `<path d="${dpath}" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="${dpath}" stroke="${a.longWhisk ? '#ffe27a' : shade(a.c2, -.2)}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
    }
    // pectoral fin (front)
    if (a.pect === 'fan') {
      let r = ''; for (let i = 0; i < 9; i++) { const ang = .5 + i * .2; r += `M${gx - 10},${CY + half * .2} l${-Math.cos(ang) * half * 1.4},${Math.sin(ang) * half * 1.4}`; }
      front += `<path d="M${gx - 10},${CY + half * .2} L${gx - 10 - half * 1.2},${CY + half * .9} Q${gx - half * .6},${CY + half * 1.8} ${gx + 10},${CY + half * 1.3} Z" fill="${fin}" fill-opacity=".55" stroke="${INK}" stroke-width="3"/><path d="${r}" stroke="#fff1e6" stroke-width="3" stroke-linecap="round"/>`;
    } else if (!eel) {
      const px = gx - 10, py = CY + half * .22, pl = Math.max(30, half * .75);
      front += `<path d="M${px},${py} C${px - pl * .4},${py + pl * .15} ${px - pl},${py + pl * .5} ${px - pl * .95},${py + pl * .75} C${px - pl * .55},${py + pl * .7} ${px - pl * .15},${py + pl * .45} ${px + 6},${py + 8} Z" fill="${fin}" fill-opacity="${Math.min(.9, finA)}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
    }
    const gid = `g-${id}`, sid = `s-${id}`, cid = `c-${id}`;
    defs += `<linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a.c1}"/><stop offset=".55" stop-color="${a.c2}"/><stop offset="1" stop-color="${a.c3}"/></linearGradient>
      <linearGradient id="${sid}" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient>
      <clipPath id="${cid}"><path d="${body}"/></clipPath>`;
    let glow = '';
    if (a.glow) {
      defs += `<filter id="gl-${id}" x="-30%" y="-40%" width="160%" height="180%"><feGaussianBlur stdDeviation="10" result="b"/><feFlood flood-color="${a.glow}" flood-opacity=".85"/><feComposite in2="b" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
      for (let i = 0; i < 9; i++) { const x = 40 + R() * 430, y = 30 + R() * 260, s = 5 + R() * 9; glow += `<path d="M${f1(x)},${f1(y - s)} L${f1(x + s * .3)},${f1(y - s * .3)} L${f1(x + s)},${f1(y)} L${f1(x + s * .3)},${f1(y + s * .3)} L${f1(x)},${f1(y + s)} L${f1(x - s * .3)},${f1(y + s * .3)} L${f1(x - s)},${f1(y)} L${f1(x - s * .3)},${f1(y - s * .3)} Z" fill="#fff" opacity=".9"/>`; }
    }
    const op = a.alpha ? ` opacity="${a.alpha}"` : a.ghost ? ' opacity=".93"' : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${defs}</defs>
<g${a.glow ? ` filter="url(#gl-${id})"` : ''}${op}>${back}${wh}
<path d="${body}" fill="url(#${gid})"/>
<g clip-path="url(#${cid})">${pat}<ellipse cx="${peak}" cy="${CY - half * .55}" rx="${L * .38}" ry="${half * .22}" fill="#fff" opacity=".22"/><rect x="0" y="0" width="${W}" height="${H}" fill="url(#${sid})"/></g>
<path d="${body}" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>${hump}${head}${front}</g>${glow}</svg>`;
  }

  function ray(sp, R) {
    const a = sp.art, id = sp.id, cx = 300, cy = 160;
    const disc = `M${cx + 150},${cy} C${cx + 150},${cy - 95} ${cx + 60},${cy - 135} ${cx - 20},${cy - 128} C${cx - 110},${cy - 120} ${cx - 150},${cy - 60} ${cx - 150},${cy} C${cx - 150},${cy + 60} ${cx - 110},${cy + 120} ${cx - 20},${cy + 128} C${cx + 60},${cy + 135} ${cx + 150},${cy + 95} ${cx + 150},${cy} Z`;
    let spots = ''; for (let i = 0; i < 26; i++) { const ang = R() * 6.28, r = Math.sqrt(R()) * 115; spots += `<circle cx="${(cx + Math.cos(ang) * r * 1.05).toFixed(1)}" cy="${(cy + Math.sin(ang) * r * .95).toFixed(1)}" r="${(3 + R() * 6).toFixed(1)}" fill="${a.pc}" opacity=".75"/>`; }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs><radialGradient id="r-${id}" cx=".55" cy=".45" r=".6"><stop offset="0" stop-color="${a.c3}"/><stop offset=".6" stop-color="${a.c2}"/><stop offset="1" stop-color="${a.c1}"/></radialGradient><clipPath id="rc-${id}"><path d="${disc}"/></clipPath></defs>
<path d="M${cx - 140},${cy} C${cx - 220},${cy - 6} ${cx - 270},${cy + 2} ${cx - 290},${cy + 4}" stroke="${INK}" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M${cx - 140},${cy} C${cx - 220},${cy - 6} ${cx - 270},${cy + 2} ${cx - 290},${cy + 4}" stroke="${a.c1}" stroke-width="6" fill="none" stroke-linecap="round"/>
<path d="M${cx - 190},${cy - 3} l-24,-12 l6,12 Z" fill="#e8dcc2" stroke="${INK}" stroke-width="2"/>
<path d="${disc}" fill="url(#r-${id})" stroke="${INK}" stroke-width="5"/>
<g clip-path="url(#rc-${id})">${spots}<ellipse cx="${cx + 20}" cy="${cy - 60}" rx="90" ry="30" fill="#fff" opacity=".15"/></g>
<path d="M${cx + 60},${cy - 60} Q${cx + 20},${cy} ${cx + 60},${cy + 60}" stroke="${INK}" stroke-width="3" opacity=".25" fill="none"/>
<circle cx="${cx + 95}" cy="${cy - 26}" r="10" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="${cx + 98}" cy="${cy - 26}" r="5.5" fill="#111"/>
<circle cx="${cx + 95}" cy="${cy + 26}" r="10" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="${cx + 98}" cy="${cy + 26}" r="5.5" fill="#111"/></svg>`;
  }

  function serpent(sp, R) {
    const a = sp.art, id = sp.id;
    const pts = []; for (let i = 0; i <= 16; i++) { const u = i / 16; pts.push([360 - u * 330, 175 + Math.sin(u * Math.PI * 2.2 + .4) * 60 * (1 - u * .3), 44 * (1 - u * .78)]); }
    let segs = '', spikes = '';
    for (let i = pts.length - 1; i >= 0; i--) {
      const [x, y, r] = pts[i];
      spikes += `<path d="M${(x - r * .5).toFixed(1)},${(y - r * .7).toFixed(1)} L${(x + r * .1).toFixed(1)},${(y - r * 1.55).toFixed(1)} L${(x + r * .6).toFixed(1)},${(y - r * .6).toFixed(1)} Z" fill="${a.fin}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
      segs += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="url(#sg-${id})" stroke="${INK}" stroke-width="4"/><path d="M${(x - r * .6).toFixed(1)},${(y + r * .45).toFixed(1)} Q${x.toFixed(1)},${(y + r * .9).toFixed(1)} ${(x + r * .6).toFixed(1)},${(y + r * .45).toFixed(1)}" stroke="${a.c3}" stroke-width="${(r * .25).toFixed(1)}" fill="none" opacity=".8"/>`;
    }
    const hx = 400, hy = 150;
    const head = `<path d="M${hx - 70},${hy + 10} C${hx - 60},${hy - 60} ${hx + 40},${hy - 70} ${hx + 95},${hy - 20} L${hx + 70},${hy + 2} Z" fill="url(#sg-${id})" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
<path d="M${hx - 60},${hy + 20} C${hx - 30},${hy + 70} ${hx + 40},${hy + 70} ${hx + 85},${hy + 40} L${hx + 60},${hy + 18} Z" fill="${a.c3}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
<path d="M${hx - 40},${hy + 8} L${hx + 75},${hy + 6} L${hx + 62},${hy + 26} L${hx - 30},${hy + 26} Z" fill="#5a0d1f" stroke="${INK}" stroke-width="3"/>
${Array.from({ length: 7 }, (_, i) => `<path d="M${hx - 20 + i * 13},${hy + 6} l5,13 l6,-13" fill="#fff" stroke="${INK}" stroke-width="1.5"/><path d="M${hx - 14 + i * 13},${hy + 26} l5,-11 l6,11" fill="#fff" stroke="${INK}" stroke-width="1.5"/>`).join('')}
<path d="M${hx - 40},${hy - 40} C${hx - 70},${hy - 90} ${hx - 110},${hy - 100} ${hx - 130},${hy - 95} C${hx - 90},${hy - 80} ${hx - 70},${hy - 60} ${hx - 60},${hy - 30} Z" fill="#e8dcc2" stroke="${INK}" stroke-width="4"/>
<path d="M${hx - 10},${hy - 48} C${hx - 30},${hy - 100} ${hx - 60},${hy - 120} ${hx - 80},${hy - 122} C${hx - 50},${hy - 100} ${hx - 35},${hy - 70} ${hx - 30},${hy - 42} Z" fill="#e8dcc2" stroke="${INK}" stroke-width="4"/>
<ellipse cx="${hx + 22}" cy="${hy - 28}" rx="15" ry="11" fill="#fff36a" stroke="${INK}" stroke-width="3"/><ellipse cx="${hx + 25}" cy="${hy - 28}" rx="4" ry="9" fill="#111"/>
<path d="M${hx + 90},${hy + 30} c30,10 50,40 40,80" stroke="${INK}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M${hx + 90},${hy + 30} c30,10 50,40 40,80" stroke="${a.fin}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs><linearGradient id="sg-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a.c1}"/><stop offset=".6" stop-color="${a.c2}"/><stop offset="1" stop-color="${a.c3}"/></linearGradient>
<filter id="sgl-${id}" x="-20%" y="-30%" width="140%" height="160%"><feGaussianBlur stdDeviation="8" result="b"/><feFlood flood-color="${a.glow}" flood-opacity=".55"/><feComposite in2="b" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
<g filter="url(#sgl-${id})">${spikes}${segs}${head}</g></svg>`;
  }

  function dataURI(sp) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(sp)); }
  g.FishArt = { svg, dataURI, W, H };
})(typeof window !== 'undefined' ? window : globalThis);
