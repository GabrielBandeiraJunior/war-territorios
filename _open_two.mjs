import { chromium } from 'playwright-core';

const exe = 'C:\\Users\\gbrl1\\AppData\\Local\\ms-playwright\\chromium-1254\\chrome-win64\\chrome.exe';
const url = 'http://localhost:8800';

const browser1 = await chromium.launch({
  executablePath: exe,
  headless: false,
  args: ['--window-size=960,1040', '--window-position=0,0']
});
const ctx1 = await browser1.newContext({ viewport: { width: 944, height: 980 } });
const page1 = await ctx1.newPage();

const browser2 = await chromium.launch({
  executablePath: exe,
  headless: false,
  args: ['--window-size=960,1040', '--window-position=960,0']
});
const ctx2 = await browser2.newContext({ viewport: { width: 944, height: 980 } });
const page2 = await ctx2.newPage();

async function setupLobby(page, nick) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  const nickInput = page.locator('#nick');
  if (await nickInput.count()) await nickInput.fill(nick).catch(()=>{});
  const normal = page.locator('#modeSeg button[data-m="0"]');
  if (await normal.count()) await normal.click().catch(()=>{});
  const botsOn = page.locator('#botSeg button[data-b="1"]');
  if (await botsOn.count()) await botsOn.click().catch(()=>{});
}

await setupLobby(page1, 'Jogador 1');
await page1.locator('#create').click();
await page1.waitForTimeout(2000);

let roomLink = '';
try { roomLink = (await page1.locator('#link').textContent({ timeout: 5000 })) || ''; } catch {}
if (!roomLink) roomLink = page1.url();
console.log('ROOM_LINK=' + roomLink);
const m = roomLink.match(/[?&]r=([^&\s]+)/);
const roomId = m ? m[1] : '';
console.log('ROOM_ID=' + roomId);

await page2.goto(roomId ? `${url}/?r=${roomId}` : url, { waitUntil: 'domcontentloaded' });
await page2.waitForTimeout(1200);
const nick2 = page2.locator('#nick');
if (await nick2.count()) await nick2.fill('Jogador 2').catch(()=>{});

const codeInput = page2.locator('#code');
const joinBtn = page2.locator('#joincode');
if (roomId && await codeInput.count() && await codeInput.isVisible().catch(()=>false)) {
  await codeInput.fill(roomId).catch(()=>{});
  if (await joinBtn.isVisible().catch(()=>false)) await joinBtn.click().catch(()=>{});
}
await page2.waitForTimeout(1000);
if (roomId) {
  const btn = page2.locator('button:has-text("Entrar")').first();
  if (await btn.count() && await btn.isVisible().catch(()=>false)) await btn.click().catch(()=>{});
}

console.log('READY');
console.log('Duas janelas abertas. Sala: ' + (roomId || '(veja a janela 1)'));
setInterval(()=>{}, 60000);
