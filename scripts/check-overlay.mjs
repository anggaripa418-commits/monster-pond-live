// Run against an existing staging server. Keep viewer events and saves local
// to this browser context so running checks cannot change the live session.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://localhost:8787/';
const browser = await chromium.launch(process.env.CHROMIUM_PATH
  ? { executablePath: process.env.CHROMIUM_PATH } : {});
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.route('**/config.json', async route => {
    const response = await route.fetch();
    const config = await response.json();
    assert.equal(config.mode, 'staging');
    await route.fulfill({ json: { ...config, ws: 'off', bots: false, biteMin: 1, biteMax: 1, bossSeconds: 2 } });
  });
  await page.goto(url);
  await page.waitForSelector('#boardBody .featured');
  await page.click('#pGallery');
  const gallery = page.locator('#gallery');
  assert.equal(await gallery.locator('section button').count(),200);
  await gallery.locator('img').evaluateAll(images => Promise.all(images.map(img => {
    img.loading='eager';
    return img.decode();
  })));
  assert.equal(await gallery.locator('section img[src*="/custom/"]').count(), 28);
  assert.equal(await gallery.locator('section img[src^="data:"]').count(), 0);
  if (process.env.GALLERY_PREVIEW) await gallery.screenshot({ path: process.env.GALLERY_PREVIEW });
  const recent=gallery.locator('input[type=checkbox]');
  await recent.check();
  assert.equal(await gallery.locator('section button').count(),81);
  if (process.env.EXPANSION_PREVIEW) {
    await gallery.locator('img').evaluateAll(images => Promise.all(images.map(img => {
      img.loading='eager';
      return img.decode();
    })));
    await gallery.screenshot({path:process.env.EXPANSION_PREVIEW});
  }
  for(const [tier,count] of [10,13,26,21,11,0].entries()) {
    await gallery.locator('select').selectOption(String(tier));
    assert.equal(await gallery.locator('section button').count(),count);
  }
  await gallery.locator('select').selectOption('');
  await recent.uncheck();
  const search=gallery.locator('input[type=search]');
  await search.fill('arwana_batik');
  assert.equal(await gallery.locator('section button').count(),1);
  await gallery.locator('select').selectOption('0');
  assert.equal(await gallery.locator('section button').count(),0);
  await gallery.locator('select').selectOption('3');
  await gallery.locator('section button').click();
  await page.waitForSelector('#event.strike');
  await page.click('#pSay');
  await page.waitForSelector('#card.r3.on');
  assert.match(await page.locator('.card .fn').innerText(),/arwana/i);
  await page.selectOption('#pLang','en');
  assert.match(await page.locator('.card .fn').innerText(),/arowana/i);
  await page.click('#pBoss');
  await page.waitForSelector('#event.boss');
  await page.waitForSelector('#card.on',{state:'detached'});
  await page.selectOption('#pLang','id');
  assert.match(await page.innerText('#evH'),/monster danau/i);
  await page.click('#pClear');
  await page.waitForSelector('#card.r3.on',{timeout:12000});
  assert.match(await page.innerText('#card .fn'),/arwana/i);
  await page.reload();
  await page.selectOption('#pForce','raja_monsoon');
  await page.waitForSelector('#event.team');
  assert.match(await page.innerText('#evP'),/TARIK/);
  await page.fill('#pMsg','tarik');
  await page.evaluate(()=>{ for(let i=0;i<11;i++) document.querySelector('#pSay').click(); });
  await page.waitForSelector('#card.r4.on');
  assert.match(await page.innerText('#card .fn'),/musim hujan/i);
  await page.reload();
  await page.click('[data-fill="32"]');
  await page.waitForFunction(()=>document.querySelector('#seatN').textContent==='32/32');
  await page.click('#pZones');
  await page.setViewportSize({width:410,height:713});
  await page.keyboard.press('h');
  await page.waitForSelector('#panel[hidden]',{state:'attached'});
  await page.waitForTimeout(400);
  const collisions=await page.evaluate(()=>{
    const rects=selector=>Array.from(document.querySelectorAll(selector),e=>e.getBoundingClientRect());
    const zones=rects('#zones div');
    const tags=rects('.tag:not([hidden])');
    const overlap=(a,b)=>a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top;
    return tags.filter((a,i)=>[...zones,...tags.slice(i+1)].some(b=>overlap(a,b))).length;
  });
  assert.equal(collisions,0);
  assert.deepEqual(errors,[]);
  console.log('PASS: 200 images, gallery, Strike, catch, language, boss, card resume, Team Reel and 32-seat mobile safe zones');
} finally {
  await browser.close();
}
