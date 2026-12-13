/* Fish art generator: turns a species' art parameters into a cartoon SVG (512x320, facing right).
   Used by scripts/build-fish-assets.mjs to render public/assets/fish/*.png, and by the game as a fallback.
   Plain script: defines globalThis.FishArt. */
(function (g) {
  const W = 512, H = 320, CY = 160, INK = '#13212b';
  const f1 = n => Math.round(n * 10) / 10;
  function rng(seed) { let s = 0; for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); let r = n >> 16, gg = (n >> 8) & 255, b = n & 255; const f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k); return '#' + [f(r), f(gg), f(b)].map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join(''); };

  // Shared optical layers. All dimensions are in the 512 x 320 master.
  function stops(colors) {
    return colors.map(([t, color, opacity=1]) =>
      `<stop offset="${t}" stop-color="${color}" stop-opacity="${opacity}"/>`).join('');
  }

  function optics(iris) {
    return `<radialGradient id="shine"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <radialGradient id="shade"><stop stop-color="#080d23"/><stop offset="1" stop-color="#080d23" stop-opacity="0"/></radialGradient>
      <radialGradient id="iris" cx=".45" cy=".62">${stops([[0,'#140e12'],[.48,'#573626'],[.75,iris],[.88,'#fff5bb'],[1,'#412727']])}</radialGradient>
      <linearGradient id="wet" x2="0" y2="1">${stops([[0,'#ffffff',.9],[.26,'#a0e7ff',.28],[.5,'#cefaff',0],[1,'#85d9ff',.26]])}</linearGradient>`;
  }

  function eye(x,y,r) {
    return `<g transform="translate(${x} ${y}) scale(${r/10})">
      <ellipse rx="19" ry="16" cy="1" fill="url(#shade)" opacity=".86"/>
      <path d="M-14 0 Q-9 -17 7 -12 L14 -5 Q2 -12 -14 0" fill="#fff9ce" opacity=".54"/>
      <circle r="10.4" fill="url(#iris)" stroke="#1e1420" stroke-width="1.4"/>
      <circle r="7" cx="1" fill="#080919"/>
      <circle r="9.5" fill="url(#wet)"/>
      <circle cx="-2.6" cy="-3.9" r="2.7" fill="white"/>
      <circle cx="4.7" cy="2.6" r="1.1" fill="#caf4ff"/>
    </g>`;
  }

  function svg(sp) {
    const a = sp.art, id = sp.id, R = rng(id);
    if (a.ray) return ray(sp, R);
    if (a.eel) return ribbonFish(sp, R);
    if (a.serpent) return serpent(sp, R);
    const fin = a.fin || shade(a.c2, -.15), finA = a.finAlpha || .92;
    const N = a.snout === 'gar' ? 410 : a.snout === 'duck' ? 430 : 452;        // nose x
    const T = a.knife ? 70 : 150;                                    // tail base x
    const L = N - T, hh = Math.min(172, L * (a.h || .35)), half = hh / 2;
    const tailH = a.knife ? 3 : Math.max(9, half * .26);
    const noseY = CY + (a.mouth === 'up' ? -half * .2 : 0);
    const tall = a.h > .48, blunt = a.flathead || a.whisk >= 4;
    const torpedo = a.tail==='shark' || a.snout || a.knife || a.tail==='thresher';
    const pivot = a.knife ? .73 : blunt ? .67 : tall ? .55 : torpedo ? .61 : .59;
    const peak=T+L*pivot;
    const ty = x => {
      const u = Math.max(0, Math.min(1, (x - T) / L));
      return CY - (tailH + (half - tailH) * Math.pow(Math.sin(Math.PI * Math.pow(u, Math.log(.5)/Math.log(pivot))), .78));
    };
    const by = x => 2 * CY - ty(x);
    const shoulder = blunt ? .69 : tall ? .87 : torpedo ? .64 : .79;
    const jaw = a.mouth==='up' ? .39 : blunt ? .24 : .12;
    const body = `M${N},${noseY}
      C${N-L*(blunt ? .012 : torpedo ? .172 : .087)},${CY-half*shoulder} ${N-L*.23},${CY-half} ${peak},${CY-half}
      C${T+L*(tall ? .24 : .34)},${CY-half} ${T+L*.16},${CY-tailH} ${T},${CY-tailH}
      Q${T-6},${CY} ${T},${CY+tailH}
      C${T+L*.21},${CY+tailH} ${T+L*(tall ? .29 : .42)},${CY+half} ${peak},${CY+half}
      C${N-L*.19},${CY+half} ${N-L*.065},${CY+half*(blunt ? .48 : .62)} ${N-6},${CY+half*jaw}
      Q${N+6},${noseY+5} ${N},${noseY}Z`;
    let TL = Math.max(55, Math.min(115, hh * .85)), TH = Math.max(48, Math.min(135, hh * .8));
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
    tails.sword = 'M158,147 Q120,123 72,98 Q105,162 42,262 L158,168 Z';
    tails.thresher = 'M158,149 Q101,70 21,28 Q103,112 105,159 L72,218 L158,169 Z';
    const tc = a.tc || fin;
    // fins drawn behind the body
    let back = '', front = '';
    let defs=optics(a.ghost ? '#4fffea' : '#f2ab46'), finIndex=0;
    function finPath(d,c=fin,op=finA,rays='') {
      const key='fin'+finIndex++, tail=finIndex===1 && !a.knife;
      const tint=shade(c,.52), base=shade(c,-.56);
      defs+=`<linearGradient id="${key}" x2="${tail?1:.32}" y2="${tail ? .22 : 1}">${stops([
        [0,tint,.89],[.16,c],[.45,shade(c,.16)],[.72,c],[1,base]
      ])}</linearGradient><clipPath id="clip${key}"><path d="${d}"/></clipPath>`;
      const lines=tail ? Array.from({length:37},(_,i)=>{
        const dy=Math.tan((i-18)*.071)*156;
        return `M${T+7} ${CY+dy*.012} Q${T-55} ${CY+dy*.23} ${T-168} ${CY+dy}`;
      }).join('') : rays;
      return `<path d="${d}" fill="url(#${key})" opacity="${op}" stroke="${base}" stroke-width="2" stroke-linejoin="round"/>
        <g clip-path="url(#clip${key})" fill="none">
          <path d="${lines}" stroke="${base}" stroke-width="3" opacity=".46"/>
          <path d="${lines}" transform="translate(0 -2)" stroke="${tint}" stroke-width="1.6" opacity=".74"/>
          <path d="${d}" stroke="url(#wet)" stroke-width="5"/>
        </g>`;
    }
    const dor = (x1, x2, hgt, spiky) => {
      const y1 = ty(x1) + 6, y2 = ty(x2) + 6;
      if (spiky) { let d = `M${x1},${y1}`; const n = spiky; for (let i = 1; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, xm = x - (x2 - x1) / n / 2; d += ` L${xm},${ty(xm) - hgt * (1 - .45 * i / n)} L${x},${ty(x) - hgt * .35 * (1 - i / n) + 4}`; } return d + ` L${x2},${y2} Z`; }
      return `M${x1},${y1} C${x1 + (x2 - x1) * .15},${ty(x1) - hgt} ${x1 + (x2 - x1) * .45},${ty(x1) - hgt * 1.05} ${x2},${y2} Z`;
    };
    const rays = (x1,x2,hgt,n=8) => Array.from({length:n*2},(_,i)=>{
      const u=(i+.5)/(n*2), x=x1+(x2-x1)*u;
      return `M${x},${ty(x)+5} q-3 ${-hgt*.48} ${(u-.65)*hgt*.6} ${-hgt*1.3}`;
    }).join(' ');
    if (!a.knife && a.tail !== 'none') back += finPath(tails[a.tail || 'fork'], tc, finA);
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
      : `M${T + L * .12},${by(T + L * .12) - 5} C${T + L * .16},${by(T + L * .12) + half * .5} ${T + L * .24},${by(T + L * .2) + half * .55} ${T + L * .3},${by(T + L * .3) - 5} Z`;
    if (a.anal === 'sail' || a.anal === 'veil') {
      const ah = Math.min(half * (a.anal === 'veil' ? 1.35 : 1), H - CY - half - 6), x1 = T + L * .06, x2 = T + L * .5;
      const dx = a.anal === 'veil' ? -L * .12 : 0;
      back += finPath(`M${x2},${by(x2) - 6} C${x2 - L * .1},${by(x2) + ah * .9} ${x1 + L * .1 + dx},${by(x1) + ah * 1.05} ${x1 + dx},${by(x1) + ah * .8} L${x1},${by(x1) - 5} Z`, a.anal === 'veil' ? tc : fin, finA,
        Array.from({ length: 8 }, (_, i) => { const x = x1 + (x2 - x1) * (i + .5) / 8; return `M${x},${by(x) - 2} L${x - L * .04 + dx * .5},${by(x) + ah * .7}`; }).join(' '));
    } else if (anal) back += finPath(anal, fin, finA, a.knife ? Array.from({ length: 12 }, (_, i) => { const x = T + L * (.05 + i * .05); return `M${x},${by(x) - 4} L${x - 6},${by(x) + half * .6}`; }).join(' ') : '');
    back += finPath(`M${T + L * .5},${by(T + L * .5) - 6} L${T + L * .46},${by(T + L * .5) + half * .42} L${T + L * .58},${by(T + L * .58) - 4} Z`);
    if (a.threads) back += `<path d="M${T + L * .62},${by(T + L * .62) - 6} C${T + L * .5},${CY + half * 1.4} ${T + L * .2},${CY + half * 1.5} ${T},${CY + half * 1.7}" stroke="${INK}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M${T + L * .62},${by(T + L * .62) - 6} C${T + L * .5},${CY + half * 1.4} ${T + L * .2},${CY + half * 1.5} ${T},${CY + half * 1.7}" stroke="${fin}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    if (a.dorsal === 'flame' || a.tail === 'fan') back += finPath(`M${T + L * .55},${by(T + L * .55) - 6} C${T + L * .45},${CY + half * 1.6} ${T + L * .3},${CY + half * 1.5} ${T + L * .25},${by(T + L * .3)} Z`, fin, .7);

    // pattern, clipped to the body
    let pat = '';
    const pc = a.pc || shade(a.c1, -.3);
    const large=a.pattern==='bigscales', scaled=large || a.pattern==='scales';
    const smoothSkin=a.knife || a.whisk>=4 || a.tail==='shark' || a.tail==='thresher';
    const pitch = large ? 18 : scaled ? 12 : 8;
    // Staggered overlapping scales, each with a dark socket and a light rim.
    defs+=`<pattern id="scales" width="32" height="32" patternUnits="userSpaceOnUse" patternTransform="scale(${pitch/16} ${pitch/19})">
       <path d="M16 -8Q-3 0 16 8T16 24 M32 0Q13 8 32 16T32 32 M16 24Q-3 32 16 40 M0 8Q19 16 0 24" fill="none" stroke="${shade(a.c1,-.52)}" stroke-width="2.3" opacity=".62"/>
       <path d="M16 -6Q0 0 16 9 M32 2Q16 8 32 17 M16 10Q0 16 16 25 M32 18Q16 24 32 33 M16 26Q0 32 16 41" fill="none" stroke="${large?pc:'#fff6dc'}" stroke-width="1.8" opacity=".76"/>
       <ellipse cx="14" cy="3" rx="7" ry="4" fill="url(#shine)" opacity=".58"/>
       <ellipse cx="28" cy="11" rx="7" ry="4" fill="url(#shine)" opacity=".5"/>
       </pattern>`;
    // Distinct markings for the expanded collection. Body clipping trims the edges.
    if (a.pattern === 'tancho') pat += '<ellipse cx="370" cy="122" rx="37" ry="31" fill="'+pc+'"/>';
    if (a.pattern === 'ghostband') pat += '<path d="M95 80v160m33-160v160M409 90l-4 56" stroke="'+pc+'" stroke-width="17"/>';
    if (a.pattern === 'wedge') {
      const count = id === 'rasbora_harlequin' || id === 'sebarau' ? 1 : 4;
      for (let i=0;i<count;i++) {
        const x = count===1 ? 294 : 197+i*56;
        pat += `<path d="M${x-36} ${CY-half}h62l-21 ${half*1.62}Z" fill="${pc}"/>`;
      }
    }
    if (a.pattern === 'ocelli') {
      const count = id==='barbir' ? 1 : 4;
      for(let i=0;i<count;i++) pat += `<circle cx="${T+47+i*46}" cy="${CY+6}" r="13" fill="${pc}" stroke="#ffe998" stroke-width="4"/>`;
    }
    if (a.pattern === 'maze') {
      for(let i=0;i<6;i++) pat += `<path d="M${T-10} ${CY-half+i*half*.38} q28 -28 54 0t54 0t54 0t54 0t54 0t54 0" stroke="${pc}" stroke-width="7" fill="none"/>`;
    }
    if (a.pattern === 'sunset') pat += `<path d="M100 50H310Q248 160 310 260H100Z" fill="${pc}" opacity=".92"/>`;
    if (a.pattern === 'bolt') pat += `<path d="M${T} 158l82 -10 -17 16 100 -20 -16 18 112 -16" fill="none" stroke="${pc}" stroke-width="8" stroke-linejoin="round"/>`;
    if (a.pattern === 'constellation') {
      const stars = Array.from({length:9},(_,i)=>[T+L*(.1+i*.08),CY+Math.sin(i*2)*half*.5]);
      pat += `<polyline points="${stars.join(' ')}" stroke="${pc}" stroke-width="2" fill="none"/>`;
      for(const [x,y] of stars) pat += `<path transform="translate(${x} ${y})" d="M0 -14L4 -3 12 0 4 3 0 14 -4 3 -12 0 -4 -3Z" fill="${pc}"/>`;
    }
    if (a.pattern === 'blossom') {
      for(let i=0;i<7;i++) {
        const x=T+L*(.15+i*.095), y=CY+Math.sin(i*2.5)*half*.52;
        for(let j=0;j<5;j++) pat+=`<ellipse transform="translate(${x} ${y}) rotate(${72*j})" cy="-10" rx="6" ry="11" fill="${pc}" opacity=".86"/>`;
        pat+=`<circle cx="${x}" cy="${y}" r="5" fill="#fff7bb"/>`;
      }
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
    const er = Math.max(6.5, Math.min(13, half * .184)) * (a.eye || 1);
    const operculum=`M${gx+14} ${CY-half*.72} Q${gx-21} ${CY+half*.15} ${gx+5} ${CY+half*.69} Q${gx+23} ${CY+half*.64} ${N-13} ${CY+half*.28}`;
    let head = `<g clip-path="url(#c-${id})">
      <path d="${operculum} L${N+8} 30 H${gx}Z" fill="url(#cheek)" opacity=".62"/>
      <ellipse cx="${gx+19}" cy="${CY-half*.25}" rx="34" ry="${half*.63}" fill="url(#shade)" opacity=".39"/>
      <path d="${operculum}" stroke="${shade(a.c1,-.45)}" stroke-width="3" opacity=".62" fill="none"/>
      <path d="${operculum}" transform="translate(3 -1)" stroke="#fffcdd" stroke-width="2" opacity=".75" fill="none"/>
      <ellipse cx="${gx+20}" cy="${CY+half*.22}" rx="27" ry="${half*.49}" fill="url(#shine)" opacity=".55"/>
      <ellipse cx="${N-15}" cy="${noseY-5}" rx="2.5" ry="1.45" fill="#301619"/>
    </g>`;
    if (a.gillspot) head += `<circle cx="${gx - 16}" cy="${CY - half * .2}" r="${half * .12}" fill="${INK}" opacity=".8"/>`;
    if (a.snout === 'gar' || a.snout === 'duck' || a.snout === 'point') {
      const sl = a.snout === 'gar' ? 75 : a.snout === 'duck' ? 45 : 40, sw = a.snout === 'gar' ? half * .22 : a.snout === 'duck' ? half * .32 : half * .2;
      head = `<path d="M${N - 30},${CY - half * .55} Q${N + sl * .5},${CY - sw} ${N + sl},${CY - 2} L${N + sl},${CY + 4} Q${N + sl * .5},${CY + sw} ${N - 30},${CY + half * .45} Z" fill="url(#skin)" stroke="${shade(a.c1,-.45)}" stroke-width="2" stroke-linejoin="round"/><path d="M${N - 10},${CY + 2} L${N + sl - 4},${CY + 1}" stroke="${INK}" stroke-width="3"/>` + head;
      if (a.teeth) for (let i = 0; i < 7; i++) { const x = N + i * sl / 8; head += `<path d="M${x},${CY + 2} l4,6 l4,-6" fill="#fff" stroke="${INK}" stroke-width="1.2"/>`; }
    } else {
      head += `<path d="M${N - 2},${noseY + 2} q-${L * .05},${a.mouth === 'up' ? -6 : 6} -${L * .08},${a.mouth === 'up' ? -2 : 4}" stroke="${INK}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
      if (a.teeth) for (let i = 0; i < 4; i++) head += `<path d="M${N - 8 - i * 9},${noseY + 4} l3,6 l4,-6" fill="#fff" stroke="${INK}" stroke-width="1.2"/>`;
    }
    let hump = '';
    if (a.hump) {
      const hc = a.humpC || a.c2, cx0 = N - L * .14, cy0 = CY - half * .78, r0 = Math.max(16, half * .34);
      hump=`<defs><radialGradient id="wen" cx=".4" cy=".27" r=".76">${stops([[0,shade(hc,.62)],[.38,hc],[1,shade(hc,-.5)]])}</radialGradient></defs>
        <ellipse cx="${cx0}" cy="${cy0}" rx="${r0*1.63}" ry="${r0*1.14}" fill="url(#wen)"/>`;
    }
    head += eye(ex,ey,er);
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
    } else {
      const px=gx-6, py=CY+half*.19, pl=Math.max(41,half*1.08);
      const pectoral=`M${px} ${py} q${-pl*.6} ${-pl*.1} ${-pl} ${pl*.62} q${pl*.45} ${pl*.22} ${pl+.06*pl} ${-pl*.43}Z`;
      front+=`<ellipse cx="${px-pl*.49}" cy="${py+pl*.42}" rx="${pl*.7}" ry="${pl*.39}" fill="url(#shade)" opacity=".66"/>`;
      front+=finPath(pectoral,fin,.94,Array.from({length:8},(_,i)=>`M${px} ${py+4} l${-pl} ${i*pl*.139}`).join(' '));
    }
    const gleam = shade(a.c2,.66), dark=shade(a.c1,-.55);
    const gloss=a.metal ? .94 : smoothSkin ? .82 : .65;
    defs+=`<clipPath id="c-${id}"><path d="${body}"/></clipPath>
      <linearGradient id="skin" x2=".03" y2="1">${stops([
        [0,dark],[.1,a.c1],[.38,a.c2],[.56,a.c2],[.86,a.c3],[1,shade(a.c3,-.32)]
      ])}</linearGradient>
      <radialGradient id="round" cx=".57" cy=".37" r=".64">${stops([
        [0,'#fffae2',.19],[.43,'#fffae2',0],[.66,'#14092a',.1],[.9,'#0d0722',.53],[1,'#0c172e',.65]
      ])}</radialGradient>
      <linearGradient id="cheek" x1=".15" y1="0" x2=".7" y2="1">${stops([
        [0,a.c1],[.3,a.c2],[.59,gleam],[.83,a.c3],[1,dark]
      ])}</linearGradient>
      <linearGradient id="rim" x2="0" y2="1">${stops([[0,gleam],[.38,a.c2],[1,dark]])}</linearGradient>`;
    let flecks='';
    for(let i=0;i<(smoothSkin?18:52);i++) {
      const x=T+L*(.19+R()*.57), y=CY+half*(R()*.86-.8);
      flecks+=`<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(.75+R()*2.4)}" ry="${f1(.4+R()*1.3)}" fill="#fffce1" opacity="${f1(R()*.69)}"/>`;
    }
    const scales=smoothSkin ? '' : `<rect x="${T}" width="${L*.78}" height="320" fill="url(#scales)" opacity="${scaled ? .85 : .36}"/>`;
    const shineY=CY-half*.53;
    const op=a.alpha || (a.ghost ? .95 : 1);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${defs}</defs>
      <g opacity="${op}">${back}
      <path d="${body}" fill="url(#skin)" stroke="url(#rim)" stroke-width="2.4"/>
      <g clip-path="url(#c-${id})">
${pat || scales ? '        ' + pat + scales : ''}
        <path d="${body}" fill="url(#round)"/>
        <path d="${body}" fill="none" stroke="${dark}" stroke-width="9" opacity=".26"/>
        <path d="${body}" fill="none" stroke="url(#wet)" stroke-width="4.5"/>
        <ellipse cx="${peak}" cy="${shineY}" rx="${L*.35}" ry="${half*.31}" fill="url(#shine)" opacity="${gloss}"/>
        <ellipse cx="${peak-10}" cy="${shineY-1}" rx="${L*.22}" ry="${half*.075}" fill="url(#shine)" opacity=".76"/>
        <ellipse cx="${peak}" cy="${CY+half*.75}" rx="${L*.34}" ry="${half*.2}" fill="url(#shine)" opacity=".36"/>
${flecks ? '        ' + flecks : ''}
      </g>${hump}${head}${wh}${front}</g></svg>`;
  }

  // Sample the spine and its normal so the stripe, markings and specular
  // highlights follow the same bends as the eel's muscle and dorsal fringe.
  function ribbonFish(sp, R) {
    const a=sp.art, count=76, amp=42+R()*23, wave=6.3+R()*1.25;
    const phase=R()*1.4-.7;
    const spine=Array.from({length:count+1},(_,i)=>{
      const t=i/count, angle=t*wave+phase;
      const dy=Math.min(1,(1-t)*9)*amp*(Math.cos(angle)*wave*(1-t*.3)-Math.sin(angle)*.3);
      const length=Math.hypot(400,dy);
      const width=2+220*a.h*Math.sin(t*1.97)**.88;
      return {x:39+t*400,y:167+amp*Math.sin(angle)*(1-t*.3),nx:-dy/length,ny:400/length,width};
    });
    const point=(i,k)=>{
      const {x,y,nx,ny,width}=spine[i];
      if(Math.abs(k)>1) k=Math.sign(k)*(1+(Math.abs(k)-1)*Math.min(1,(count-i)/12));
      return f1(x+nx*width*k)+','+f1(y+ny*width*k);
    };
    const line=(k,start=0,end=count)=>spine.slice(start,end+1).map((_,i)=>point(start+i,k)).join(' ');
    const strip=(lo,hi,c,op=1)=>`<path d="M${line(lo)} L${line(hi).split(' ').reverse().join(' ')}Z" fill="${c}" opacity="${op}"/>`;
    const end=spine[count], y=f1(end.y), r=end.width;
    let marks='';
    for(let i=5;i<count-2;i++){
      if(a.pattern==='tiger' && i%6===0) marks+=`<path d="M${point(i,-1)} L${point(i+2,1)} L${point(Math.min(i+4,count),1)} L${point(i+2,-1)}Z" fill="${a.pc}"/>`;
      if(['marble','spots','dots','constellation'].includes(a.pattern)) {
        const [x,cy]=point(i,R()*1.28-.71).split(',');
        marks+=`<ellipse cx="${x}" cy="${cy}" rx="${a.pattern==='marble'?9:2+R()*3}" ry="${spine[i].width*R()*.23+1}" fill="${a.pc}" opacity=".86"/>`;
      }
    }
    if(a.pattern==='bolt') marks+=`<polyline points="${spine.map((_,i)=>point(i,(i%12)/15-.45)).join(' ')}" stroke="${a.pc}" stroke-width="5" fill="none"/>`;
    if(a.pattern==='lateral') marks+=strip(-.13,.04,a.pc);
    const body=`M${line(-1)} C460 ${y-r} 478 ${y-r*.62} 477 ${y+4} Q475 ${y+r} ${point(count,1)} L${line(1).split(' ').reverse().join(' ')}Z`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="320" viewBox="0 0 512 320">
      <defs>${optics('#ffb640')}<clipPath id="ribbon"><path d="${body}"/></clipPath>
      <radialGradient id="body">${stops([[0,a.c2],[.85,a.c1],[1,shade(a.c1,-.42)]])}</radialGradient></defs>
      ${strip(-1.35,-.6,a.fin,.87)}${strip(.7,1.2,a.fin,.75)}
      <path d="${body}" stroke="${INK}" stroke-width="2" fill="url(#body)"/>
      <g clip-path="url(#ribbon)">
        ${strip(-1,1,a.c2)}${strip(.4,1,a.c3)}${marks}
        ${Array.from({length:18},(_,i)=>strip(-1,-1+(i+1)*.046,a.c1,.12)+strip(1,1-(i+1)*.042,'#090b1f',.083)+strip(-.48-i*.017,-.46+i*.017,'#fff',.032)).join('')}
        <polyline points="${line(-.51,12,74)}" fill="none" stroke="#fff" opacity=".46" stroke-width="2"/>
      </g>
      <ellipse clip-path="url(#ribbon)" cx="444" cy="${y-8}" rx="31" ry="15" fill="url(#shine)" opacity=".48"/>
      <path d="M476 ${y+4}q-15 6 -26 1" fill="none" stroke="${INK}" stroke-width="2.6"/>
      ${eye(450,y-6,8)}
    </svg>`;
  }

  function ray(sp, R) {
    const a = sp.art, cx = 300, cy = 160;
    const disc='M458 146 C447 109 401 96 366 65 Q301 7 237 47 C196 74 214 105 164 134 Q138 158 175 182 C211 205 203 249 248 274 Q300 304 369 248 C403 220 455 198 458 146Z';
    const tail='M211 149 C104 183 42 151 37 96 Q27 76 27 111 C35 191 138 200 208 170Z';
    let spots='', folds='';
    for (let i=0;i<49;i++) {
      const ang=R()*Math.PI*2, r=Math.sqrt(R())*119;
      const x=f1(cx+Math.cos(ang)*r*1.18), y=f1(cy+Math.sin(ang)*r*.95);
      spots+=`<circle cx="${x}" cy="${y}" r="${f1(2+R()*6)}" fill="${a.pc}" stroke="${shade(a.c1,-.55)}" stroke-width="2"/>`;
    }
    for (let i=0;i<24;i++) for (const s of [-1,1]) {
      const x=165+12*i;
      folds+=`<path d="M${x} ${cy+s*138} Q${x+17} ${cy+s*74} 327 150" stroke="#fff" opacity=".1" fill="none" stroke-width="3"/>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 320" width="512" height="320">
      <defs>${optics('#ffb750')}
        <clipPath id="disc"><path d="${disc}"/></clipPath>
        <radialGradient id="wing" cx=".58" cy=".4" r=".68">${stops([[0,a.c3],[.38,a.c2],[.74,a.c1],[.95,a.c2],[1,a.pc]])}</radialGradient>
        <linearGradient id="spine" x2="0" y2="1">${stops([[0,a.c1,0],[.4,a.c3,.7],[.58,a.c2,.65],[1,a.c1,.02]])}</linearGradient>
      </defs>
      <path d="${tail}" stroke="${INK}" stroke-width="2" fill="url(#wing)"/>
      <path d="${disc}" fill="url(#wing)" stroke="${shade(a.c1,-.5)}" stroke-width="3"/>
      <g clip-path="url(#disc)">${folds}${spots}
        <path d="${disc}" stroke="url(#wet)" stroke-width="11" fill="none"/>
        <ellipse cx="309" cy="158" rx="151" ry="58" fill="url(#spine)"/>
        <ellipse cx="293" cy="79" rx="91" ry="32" fill="url(#shine)" opacity=".34"/>
        <ellipse cx="310" cy="186" rx="135" ry="22" fill="url(#shade)" opacity=".44"/>
        <path d="M162 155 Q254 126 408 150 Q279 137 162 155" fill="#fff" opacity=".43"/>
      </g>${eye(389,124,10)}${eye(392,180,11)}</svg>`;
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
<g transform="translate(18 13) scale(.92)" filter="url(#sgl-${id})">${spikes}${segs}${head}</g></svg>`;
  }

  function dataURI(sp) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(sp)); }
  g.FishArt = { svg, dataURI, W, H };
})(typeof window !== 'undefined' ? window : globalThis);
