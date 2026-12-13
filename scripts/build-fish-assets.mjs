// Renders every species in public/js/data.js through public/js/fish-art.js into
// public/assets/fish/<id>.png (512x320, transparent) and <id>.svg, plus _sheet.png (a preview of all fish).
// Usage: npm run assets   (needs the dev dependency "playwright" and a Chromium: npx playwright install chromium)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'public/assets/fish');
fs.mkdirSync(out, { recursive: true });
const dataJs = fs.readFileSync(path.join(root, 'public/js/data.js'), 'utf8');
const artJs = fs.readFileSync(path.join(root, 'public/js/fish-art.js'), 'utf8');

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const page = await browser.newPage();
await page.setContent('<html><body style="margin:0"></body></html>');
await page.addScriptTag({ content: dataJs });
await page.addScriptTag({ content: artJs });

const results = await page.evaluate(async () => {
  const out = [];
  for (const sp of PondData.SPECIES) {
    const src = FishArt.svg(sp);
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
    await img.decode();
    const c = document.createElement('canvas'); c.width = FishArt.W; c.height = FishArt.H;
    c.getContext('2d').drawImage(img, 0, 0);
    out.push({ id: sp.id, svg: src, png: c.toDataURL('image/png').split(',')[1] });
  }
  return out;
});
for (const r of results) {
  fs.writeFileSync(path.join(out, r.id + '.png'), Buffer.from(r.png, 'base64'));
  fs.writeFileSync(path.join(out, r.id + '.svg'), r.svg);
}

// preview sheet
await page.setViewportSize({ width: 1280, height: 800 });
const custom = {};
for (const { id } of results) {
  const file = path.join(out, 'custom', id + '.png');
  if (fs.existsSync(file)) custom[id] = 'data:image/png;base64,' + fs.readFileSync(file, 'base64');
}
await page.evaluate(async custom => {
  const R = PondData.RARITY;
  document.body.innerHTML = `<div id="sheet" style="display:grid;grid-template-columns:repeat(7,1fr);gap:8px;padding:12px;background:#0f3a40;font:700 12px system-ui;color:#fff;width:1960px;box-sizing:border-box">${PondData.SPECIES.map((s, i) => `<div style="background:#174b52;border-radius:12px;padding:8px;box-shadow:inset 0 0 0 3px ${R[s.r].color}"><img src="${custom[s.id] || 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(FishArt.svg(s))}" style="width:100%;display:block"><div>${i + 1}. ${s.names[0]} · ${s.names[1]}</div><div style="color:${R[s.r].color};font-size:12px">${R[s.r].en} · ${s.kg[0]}–${s.kg[1]} kg</div></div>`).join('')}</div>`;
  await Promise.all(Array.from(document.images, img => img.decode()));
}, custom);
await page.locator('#sheet').screenshot({ path: path.join(out, '_sheet.png') });
await browser.close();
console.log(`Wrote ${results.length} fish to ${path.relative(root, out)}`);
