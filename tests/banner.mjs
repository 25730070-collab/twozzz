/* banner.mjs — 홈 슬라이드 배너 점검. 실행: node tests/banner.mjs  (키·네트워크 불필요 — 카카오와 Leaflet 은 가짜)
   ① 슬라이드 6장·점 6개·접근성 속성 ② 아이폰 폭(360·375·390·430)에서 문구가 정해 둔 줄 수대로 보이고 그림·버튼과 겹치지 않으며 가로로 넘치지 않는다
   ③ 숫자(곳 수·구별 최다)가 불러온 실제 데이터와 같다 ④ 자동 넘김·일시정지·이전/다음·키보드·밀기 ⑤ 움직임 줄이기 설정이면 자동 넘김이 꺼진다
   ⑥ 눌렀을 때 이동·시트 열기·입력칸 이동 ⑦ 데이터를 못 불러와도 배너는 숫자 없는 문구로 보인다 ⑧ 넓은 화면·가로 화면에서도 앱 칸 안에 머문다 */
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FX = path.join(ROOT, 'tests', 'fixtures');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const B = `http://127.0.0.1:${server.address().port}/`;

let pass = 0, fail = 0;
const check = (name, ok, extra = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : '  · ' + extra}`); };
const browser = await chromium.launch();
const errs = [];
const newCtx = async (opt = {}) => {
  const ctx = await browser.newContext({ viewport: { width: opt.w || 390, height: opt.h || 844 }, isMobile: opt.mobile !== false, hasTouch: opt.mobile !== false, locale: 'ko-KR', reducedMotion: opt.reduced ? 'reduce' : 'no-preference' });
  await ctx.route('**/js/config.local.js', r => r.fulfill({ contentType: 'text/javascript', body: "CONFIG.KAKAO_REST_KEY = 'TEST_KEY_NOT_REAL';" }));
  await ctx.route('**unpkg.com/**', r => r.request().url().endsWith('.js') ? r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(FX, 'stub-leaflet.js'), 'utf8') }) : r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route('**tile.openstreetmap.org/**', r => r.abort());
  if (opt.noData) await ctx.route('**/data/segments_*.json', r => r.abort());
  return ctx;
};
async function home(ctx, { clock = false } = {}) {
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message));
  if (clock) await p.clock.install();
  await p.goto(B + 'index.html');
  await p.waitForSelector('#banner .bn-slide'); await p.waitForTimeout(clock ? 100 : 900);
  return p;
}
const cur = p => p.evaluate(() => [...document.querySelectorAll('.bn-dot')].findIndex(d => d.hasAttribute('aria-current')));
const settle = p => p.waitForTimeout(650);
const goDot = async (p, i) => { await p.evaluate(i => document.querySelectorAll('.bn-dot')[i].click(), i); await settle(p); };

/* 한 장의 구조: 제목·부제 줄 수가 <br> 로 정한 줄 수와 같다 / 글이 그림·버튼·가장자리와 겹치지 않는다 */
const SLIDE = () => {
  const sl = document.querySelector('.bn-slide[aria-hidden="false"]'), r = sl.getBoundingClientRect();
  const lines = el => { const rg = document.createRange(); rg.selectNodeContents(el); const tops = new Set([...rg.getClientRects()].filter(x => x.width > 1).map(x => Math.round(x.top / 4))); return tops.size; };
  const maxRight = el => { const rg = document.createRange(); rg.selectNodeContents(el); return Math.max(...[...rg.getClientRects()].filter(x => x.width > 1).map(x => x.right)); };
  const t = sl.querySelector('.bn-title'), s = sl.querySelector('.bn-sub'), c = sl.querySelector('.bn-cta'), a = sl.querySelector('.bn-art').getBoundingClientRect();
  const brs = el => el.querySelectorAll('br').length + 1;
  return { id: sl.dataset.id, h: Math.round(r.height), tl: lines(t), tWant: brs(t), sl: lines(s), sWant: brs(s), textRight: Math.max(maxRight(t), maxRight(s)), artLeft: a.left, ctaBottom: r.bottom - c.getBoundingClientRect().bottom, ctaRight: c.getBoundingClientRect().right, artTop: a.top, ctaTop: c.getBoundingClientRect().top, hs: document.documentElement.scrollWidth - document.documentElement.clientWidth, slideRight: r.right };
};

try {
  /* ── 구조·접근성 ── */
  {
    const ctx = await newCtx(); const p = await home(ctx);
    const s = await p.evaluate(() => ({
      n: document.querySelectorAll('.bn-slide').length, dots: document.querySelectorAll('.bn-dot').length,
      region: document.getElementById('banner').getAttribute('role') === 'region' && document.getElementById('banner').getAttribute('aria-roledescription') === 'carousel' && !!document.getElementById('banner').getAttribute('aria-label'),
      labels: [...document.querySelectorAll('.bn-slide')].map(e => e.getAttribute('aria-label')).join(','),
      visible: document.querySelectorAll('.bn-slide[aria-hidden="false"]').length, inertOthers: [...document.querySelectorAll('.bn-slide')].filter(e => e.getAttribute('aria-hidden') === 'true').every(e => e.inert),
      btn: ['bnPrev', 'bnPlay', 'bnNext'].map(id => { const r = document.getElementById(id).getBoundingClientRect(); return !!document.getElementById(id).getAttribute('aria-label') && r.width >= 40 && r.height >= 40; }).every(Boolean),
      dotsLabel: [...document.querySelectorAll('.bn-dot')].every(d => /번째 배너로 이동/.test(d.getAttribute('aria-label'))),
      aria: document.querySelector('.bn-art svg').getAttribute('aria-hidden') === 'true', after: !!document.querySelector('#route + #banner, #route ~ #banner') && document.getElementById('banner').compareDocumentPosition(document.getElementById('riskSec')) & Node.DOCUMENT_POSITION_FOLLOWING
    }));
    check('배너: 슬라이드 6장 · 점 6개', s.n === 6 && s.dots === 6, JSON.stringify(s));
    check('배너: region · carousel · 이름표, 슬라이드마다 "n / N"', s.region && s.labels === '1 / 6,2 / 6,3 / 6,4 / 6,5 / 6,6 / 6', s.labels);
    check('배너: 지금 보이는 한 장만 열려 있고 나머지는 inert(키보드·스크린리더 제외)', s.visible === 1 && s.inertOthers);
    check('배너: 이전·멈춤·다음 버튼은 이름이 있고 40px 이상, 점에도 이름이 있다, 그림은 스크린리더에서 숨김', s.btn && s.dotsLabel && s.aria, JSON.stringify(s));
    check('배너: 경로 입력 상자 아래, 사고 다발 구간 위에 놓인다', !!s.after);
    await ctx.close();
  }

  /* ── 폭별 문구·배치 ── */
  for (const w of [360, 375, 390, 430]) {
    const ctx = await newCtx({ w }); const p = await home(ctx);
    await p.click('#bnPlay');                                   // 점검 중에는 자동으로 넘어가지 않게
    const rows = [];
    for (let i = 0; i < 6; i++) { await goDot(p, i); rows.push(await p.evaluate(SLIDE)); }
    check(`${w}px 배너: 제목·부제가 정해 둔 줄 수(<br> 기준) 그대로 보인다`, rows.every(r => r.tl === r.tWant && r.sl === r.sWant), JSON.stringify(rows.map(r => [r.id, r.tl, r.tWant, r.sl, r.sWant])));
    check(`${w}px 배너: 글이 오른쪽 그림과 겹치지 않는다`, rows.every(r => r.textRight <= r.artLeft + 2), JSON.stringify(rows.map(r => [r.id, Math.round(r.textRight), Math.round(r.artLeft)])));
    check(`${w}px 배너: 버튼이 안쪽 여백을 두고 들어오고 6장 높이가 같다`, rows.every(r => r.ctaBottom >= 12 && r.ctaRight <= r.slideRight - 12) && new Set(rows.map(r => r.h)).size === 1, JSON.stringify(rows.map(r => [r.id, r.h, Math.round(r.ctaBottom)])));
    check(`${w}px 배너: 화면이 가로로 넘치지 않는다`, rows.every(r => r.hs <= 0), JSON.stringify(rows.map(r => r.hs)));
    await ctx.close();
  }

  /* ── 숫자는 실제 데이터와 같다 ── */
  {
    const ctx = await newCtx(); const p = await home(ctx);
    const r = await p.evaluate(async () => {
      const rows = (await loadHazards()).filter(s => s.source !== 'user' && s.accidentCount != null && s.accidentCount !== '');
      const by = {}; rows.forEach(s => { const g = guOf(s); by[g] = (by[g] || 0) + Number(s.accidentCount); });
      const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
      return { sites: rows.length, g: top[0], n: top[1], t3: document.querySelector('.bn-slide[data-id="map"] .bn-title').textContent, s3: document.querySelector('.bn-slide[data-id="map"] .bn-sub').textContent,
        s4: document.querySelector('.bn-slide[data-id="region"] .bn-sub').textContent, yr: `${DATA_STATUS.yearFrom}–${DATA_STATUS.year}` };
    });
    check('배너: "서울 N곳"의 N 이 불러온 구간 수와 같다', r.sites > 0 && r.t3.replace(/\s+/g, '').includes(`서울${r.sites.toLocaleString('ko-KR')}곳`), `${r.t3} / ${r.sites}`);
    check('배너: 기간 문구가 데이터의 실제 연도 범위다', r.s3.includes(r.yr) && r.s4.includes(r.yr), `${r.s3} / ${r.s4} / ${r.yr}`);
    check('배너: "가장 많은 구"와 건수가 데이터에서 계산한 값과 같다', r.s4.includes(r.g) && r.s4.includes(r.n.toLocaleString('ko-KR') + '건'), `${r.s4} / ${r.g} ${r.n}`);
    await ctx.close();
  }

  /* ── 자동 넘김 · 일시정지 · 이전/다음 · 키보드 · 밀기 ── */
  {
    const ctx = await newCtx(); const p = await home(ctx, { clock: true });
    check('배너: 처음에는 첫 장이고 자동 넘김이 켜져 있다', (await cur(p)) === 0 && (await p.getAttribute('#bnPlay', 'aria-pressed')) === 'false');
    await p.clock.runFor(6300); await p.waitForTimeout(500);
    check('배너: 약 6초 뒤 다음 장으로 넘어간다', (await cur(p)) === 1, String(await cur(p)));
    await p.click('#bnPlay');
    check('배너: 멈춤 버튼 → 눌림 상태·이름이 바뀐다', (await p.getAttribute('#bnPlay', 'aria-pressed')) === 'true' && /시작/.test(await p.getAttribute('#bnPlay', 'aria-label')));
    await p.clock.runFor(20000); await p.waitForTimeout(300);
    check('배너: 멈추면 시간이 지나도 넘어가지 않는다', (await cur(p)) === 1, String(await cur(p)));
    await p.click('#bnPlay');
    check('배너: 다시 시작하면 자동 넘김이 돌아온다', (await p.getAttribute('#bnPlay', 'aria-pressed')) === 'false');
    await p.click('#bnNext'); await settle(p);
    check('배너: 다음 버튼', (await cur(p)) === 2);
    await p.click('#bnPrev'); await settle(p); await p.click('#bnPrev'); await settle(p);
    check('배너: 이전 버튼', (await cur(p)) === 0, String(await cur(p)));
    await p.click('#bnPrev'); await settle(p);
    check('배너: 첫 장에서 이전을 누르면 마지막 장으로 돈다', (await cur(p)) === 5, String(await cur(p)));
    await p.click('#bnNext'); await p.waitForTimeout(500);
    check('배너: 마지막 장에서 다음을 누르면 첫 장으로 돈다', (await cur(p)) === 0, String(await cur(p)));
    await p.focus('.bn-dot >> nth=0'); await p.keyboard.press('ArrowRight'); await settle(p);
    check('배너: 키보드 → 로 다음 장', (await cur(p)) === 1);
    await p.keyboard.press('ArrowLeft'); await settle(p);
    check('배너: 키보드 ← 로 이전 장', (await cur(p)) === 0);
    await p.evaluate(() => { const t = document.querySelector('.bn-track'); t.scrollTo({ left: 3 * (t.children[1].offsetLeft - t.children[0].offsetLeft), behavior: 'auto' }); });
    await p.waitForTimeout(500);
    check('배너: 손으로 밀어 멈춘 자리에 맞춰 현재 장·점·열린 슬라이드가 바뀐다', (await cur(p)) === 3 && (await p.evaluate(() => document.querySelector('.bn-slide[aria-hidden="false"]').dataset.id)) === 'region');
    await ctx.close();
  }

  /* ── 마우스를 올리면 잠시 멈춘다 (데스크톱) ── */
  {
    const ctx = await newCtx({ w: 1280, h: 800, mobile: false }); const p = await home(ctx, { clock: true });
    const box = await p.locator('#banner').boundingBox();
    check('넓은 화면: 배너가 앱 칸(430px) 안에 머물고 화면이 넘치지 않는다', box.width <= 431 && (await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0, JSON.stringify(box));
    await p.locator('#banner').scrollIntoViewIfNeeded();
    await p.mouse.move(box.x + 60, box.y + 60); await p.waitForTimeout(150);
    await p.clock.runFor(15000); await p.waitForTimeout(300);
    check('마우스를 올려 두면 자동 넘김이 멈춘다', (await cur(p)) === 0, String(await cur(p)));
    await p.mouse.move(5, 5); await p.waitForTimeout(150);
    await p.clock.runFor(6500); await p.waitForTimeout(500);
    check('마우스를 치우면 다시 넘어간다', (await cur(p)) === 1, String(await cur(p)));
    await ctx.close();
  }

  /* ── 움직임 줄이기 ── */
  {
    const ctx = await newCtx({ reduced: true }); const p = await home(ctx, { clock: true });
    check('움직임 줄이기: 자동 넘김이 꺼진 채 시작한다(재생 버튼이 "시작")', (await p.getAttribute('#bnPlay', 'aria-pressed')) === 'true');
    await p.clock.runFor(20000); await p.waitForTimeout(300);
    check('움직임 줄이기: 시간이 지나도 넘어가지 않는다', (await cur(p)) === 0);
    const an = await p.evaluate(() => ({ draw: getComputedStyle(document.querySelector('.bn-art .draw')).animationName, fill: getComputedStyle(document.querySelector('.bn-dot[aria-current] i'), '::after').animationName }));
    check('움직임 줄이기: 그리기·진행 애니메이션이 없다', an.draw === 'none' && an.fill === 'none', JSON.stringify(an));
    await p.click('#bnNext'); await p.waitForTimeout(300);
    check('움직임 줄이기: 직접 누르면 바로 넘어간다', (await cur(p)) === 1);
    await ctx.close();
  }

  /* ── 눌렀을 때 ── */
  {
    const ctx = await newCtx(); const p = await home(ctx);
    await p.click('#bnPlay');
    const hrefs = await p.evaluate(() => [...document.querySelectorAll('.bn-slide')].map(a => a.getAttribute('href')));
    check('배너: 이동 위치가 설정대로다 (경로·목록·통계·제보·데이터)', hrefs.join(',') === '#route,pages/route.html,pages/list.html,pages/stats.html,pages/report.html,pages/data.html', hrefs.join(','));
    const ev = []; await p.exposeFunction('__ev', e => ev.push(e)); await p.evaluate(() => document.addEventListener('sd:banner', e => __ev(e.detail)));
    await p.click('.bn-slide[data-id="route"]');
    await p.waitForTimeout(500);
    check('첫 장을 누르면 출발지 입력칸으로 이동한다', (await p.evaluate(() => document.activeElement && document.activeElement.id)) === 'ro');
    check("누르면 'sd:banner' 이벤트(click)가 나간다 (측정 연결 지점)", ev.some(e => e.type === 'click' && e.id === 'route'), JSON.stringify(ev));
    await goDot(p, 5);
    check("보일 때 'sd:banner' 이벤트(view)가 나간다", ev.some(e => e.type === 'view' && e.id === 'trust'), JSON.stringify(ev));
    await p.click('.bn-slide[data-id="trust"]'); await p.waitForTimeout(400);
    check('마지막 장을 누르면 데이터 안내 시트가 열린다', await p.evaluate(() => document.getElementById('infoSheet').classList.contains('on')));
    await ctx.close();
    for (const [i, id, url] of [[1, 'how', /pages\/route\.html$/], [2, 'map', /pages\/list\.html$/], [3, 'region', /pages\/stats\.html$/], [4, 'report', /pages\/report\.html$/]]) {
      const c2 = await newCtx(); const q = await home(c2); await q.click('#bnPlay'); await goDot(q, i);
      await Promise.all([q.waitForURL(u => url.test(u.pathname)), q.click(`.bn-slide[data-id="${id}"]`)]).then(() => check(`${i + 1}번째 장을 누르면 ${id} 화면으로 이동한다`, true), e => check(`${i + 1}번째 장을 누르면 ${id} 화면으로 이동한다`, false, e.message.slice(0, 80)));
      await c2.close();
    }
  }

  /* ── 데이터가 없어도 ── */
  {
    const ctx = await newCtx({ noData: true }); const p = await home(ctx);
    const t = await p.evaluate(() => ({ n: document.querySelectorAll('.bn-slide').length, t3: document.querySelector('.bn-slide[data-id="map"] .bn-title').textContent, s4: document.querySelector('.bn-slide[data-id="region"] .bn-sub').textContent }));
    check('데이터를 못 불러와도 배너는 숫자 없는 문구로 보인다', t.n === 6 && !/\d/.test(t.t3) && !/\d/.test(t.s4), JSON.stringify(t));
    await ctx.close();
  }

  /* ── 아이폰 가로 화면 · 오프라인 파일 목록 ── */
  {
    const ctx = await newCtx({ w: 844, h: 390 }); const p = await home(ctx); await p.click('#bnPlay');
    const r = await p.evaluate(() => ({ hs: document.documentElement.scrollWidth - document.documentElement.clientWidth, w: Math.round(document.getElementById('banner').getBoundingClientRect().width) }));
    check('아이폰 가로 화면: 배너가 앱 칸 안에 머물고 가로로 넘치지 않는다', r.hs <= 0 && r.w <= 431, JSON.stringify(r));
    await ctx.close();
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    check('sw.js: js/banner.js 가 오프라인 파일 목록(SHELL)에 들어 있다', /'js\/banner\.js'/.test(sw));
  }

  check('자바스크립트 오류가 없다', errs.length === 0, errs.slice(0, 3).join(' | '));
} finally { await browser.close(); server.close(); }
console.log(`\n${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
