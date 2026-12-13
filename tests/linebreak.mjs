/* linebreak.mjs — 한글 줄바꿈 점검. 실행: node tests/linebreak.mjs  (키·네트워크 불필요 — 카카오와 Leaflet 은 가짜)
   아이폰 폭(375·390·430px)에서 확인: ① 말줄임(…)으로 글이 잘리지 않는다 ② 글자 중간에서 끊기지 않는다(긴 낱말 제외)
   ③ '사고 396건'·'2019–2025 누적' 같은 숫자+단위는 한 덩어리 ④ '출발 → 도착' 화살표가 줄 끝에 홀로 남지 않는다 ⑤ 화면 폭이 넘치지 않는다 */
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
async function open(ctx, url, wait = 1300) {
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(`${url}: ${e.message}`));
  await p.goto(B + url); await p.waitForTimeout(wait); return p;
}
const newCtx = async (w, seed) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR' });
  await ctx.route('**/js/config.local.js', r => r.fulfill({ contentType: 'text/javascript', body: "CONFIG.KAKAO_REST_KEY = 'TEST_KEY_NOT_REAL';" }));
  await ctx.route('**unpkg.com/**', r => r.request().url().endsWith('.js') ? r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(FX, 'stub-leaflet.js'), 'utf8') }) : r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route('**tile.openstreetmap.org/**', r => r.abort());
  if (seed) await ctx.addInitScript(() => {
    if (localStorage.getItem('sd_seeded')) return; localStorage.setItem('sd_seeded', '1');
    localStorage.setItem('sd_favorites', JSON.stringify([{ id: 'fv_r1', kind: 'route', origin: '서울특별시 영등포구 국제금융로 10 서울국제금융센터', destination: '서울대입구역 2호선 3번 출구 앞 버스정류장', savedAt: '11/23' }]));
    localStorage.setItem('sd_recent', JSON.stringify([{ id: 'rc_1', kind: 'route', origin: '서울특별시 영등포구 국제금융로 10 서울국제금융센터', destination: '서울대입구역 2호선 3번 출구 앞 버스정류장', at: '11/23 10:00' }]));
  });
  return ctx;
};

/* 화면 안의 글자를 한 글자씩 재서 줄바꿈 상태를 검사한다 */
const SCAN = () => {
  const vis = el => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('[hidden]'); };
  const out = { ellipsis: [], midword: [], hscroll: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  document.querySelectorAll('body *').forEach(el => { if (!vis(el)) return; const cs = getComputedStyle(el);
    if (cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) out.ellipsis.push((el.textContent || '').trim().slice(0, 30)); });
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = tw.nextNode())) {
    const t = n.nodeValue, pe = n.parentElement; if (!t.trim() || !pe || !vis(pe) || /^(SCRIPT|STYLE|OPTION)$/.test(pe.tagName)) continue;
    const rg = document.createRange(); let prev = null;
    for (let i = 0; i < t.length; i++) {
      rg.setStart(n, i); rg.setEnd(n, i + 1); const rs = rg.getClientRects(); const r = rs[rs.length - 1];
      const cur = /\s/.test(t[i]) || !r ? null : { c: t[i], top: Math.round(r.top), h: r.height };
      if (cur && prev && Math.abs(cur.top - prev.top) > Math.max(4, cur.h * .5) && !/[(\[「]/.test(cur.c)) out.midword.push(`${t.slice(Math.max(0, i - 5), i)}|${t.slice(i, i + 5)}`);
      prev = cur;
    }
  }
  return out;
};

try {
  for (const w of [375, 390, 430]) {
    const ctx = await newCtx(w, true);
    for (const [label, url] of [['홈', 'index.html'], ['경로 찾기', 'pages/route.html'], ['위험 구간 목록', 'pages/list.html'], ['통계', 'pages/stats.html'], ['마이', 'pages/my.html'], ['데이터', 'pages/data.html']]) {
      const p = await open(ctx, url);
      const r = await p.evaluate(SCAN);
      check(`${w}px ${label}: 말줄임(…)으로 잘린 글이 없다`, r.ellipsis.length === 0, r.ellipsis.slice(0, 3).join(' / '));
      check(`${w}px ${label}: 글자 중간에서 끊기는 곳이 없다`, r.midword.length === 0, r.midword.slice(0, 3).join(' / '));
      check(`${w}px ${label}: 가로로 넘치지 않는다`, r.hscroll <= 0, `${r.hscroll}px`);
      await p.close();
    }
    await ctx.close();
  }

  /* 낱말 단위 규칙 */
  {
    const ctx = await newCtx(390, true);
    const p = await open(ctx, 'index.html');
    const u = await p.evaluate(() => {
      const d = document.createElement('div');
      const name = '구로동(구로디지털단지역교차로 부근)';
      d.innerHTML = roadHtml(name);
      return { same: d.textContent === name, wbr: d.innerHTML.includes('<wbr>('), glue: /class="nw"> 부근\)/.test(d.innerHTML), acc: accText(5).includes('class="nw"') && accText(5).includes('accidentCount'), arrow: arrowText('가', '나'), plain: roadHtml('서울시청') === '서울시청' };
    });
    check('roadHtml: 보이는 글자는 그대로이고 "(" 앞에 끊을 자리가 생기며 "부근)" 이 따로 남지 않는다', u.same && u.wbr && u.glue, JSON.stringify(u));
    check('roadHtml: 괄호 없는 이름은 그대로, accText: "사고 N건" 한 덩어리(.accidentCount 유지)', u.plain && u.acc, JSON.stringify(u));
    check('arrowText: 화살표 뒤는 줄이 바뀌지 않는 공백', u.arrow === '가 →&nbsp;나', u.arrow);
    const tops = await p.evaluate(() => [...document.querySelectorAll('#topList .card .mu')].map(e => { const n = e.querySelector('.nw'); return !!n && /사고/.test(n.textContent) && getComputedStyle(n).whiteSpace === 'nowrap'; }));
    check('홈 TOP 5: "사고 N건"이 줄바꿈 금지 덩어리로 묶여 있다', tops.length > 0 && tops.every(Boolean), JSON.stringify(tops));
    await ctx.close();
  }

  /* 긴 장소 이름이 들어간 경로 제목 */
  {
    const ctx = await newCtx(390, true);
    const p = await open(ctx, 'pages/my.html');
    const t = await p.evaluate(() => [...document.querySelectorAll('.card b')].map(b => ({ t: b.textContent.replace(/ /g, ' '), arrowEnd: /→\s*$/.test(b.textContent), wraps: b.scrollWidth <= b.clientWidth + 1 })));
    check('마이: 긴 장소 이름의 "출발 → 도착" 카드가 잘리지 않고 끝까지 보인다', t.some(x => /국제금융센터 → 서울대입구역/.test(x.t)) && t.every(x => x.wraps), JSON.stringify(t));
    await ctx.close();
  }

  /* 문장·뜻이 끝나는 자리에서 줄을 바꾼다 (요청: 괄호 앞 · '바탕으로' 뒤 · '기준' 뒤 · '다발지역.' 뒤) */
  {
    const ctx = await newCtx(390, false);
    const p = await open(ctx, 'index.html');
    const hero = await p.evaluate(() => document.querySelector('.intro p').innerHTML);
    check('홈: 안내 문구는 "바탕으로" 뒤에서 줄이 바뀐다', /바탕으로<br>목적지까지의/.test(hero), hero);
    const url = await p.evaluate(async () => { const rows = await loadHazards(); const s = rows.find(x => x.pnt && x.pnt.detail && x.source !== 'user' && pntAdvice(x)); return s ? segUrl(s.segmentId) : null; });
    check('시험용 구간(사고 유형·운전 팁이 있는 구간)을 찾았다', !!url, String(url));
    if (url) {
      await p.goto(B + 'pages/' + url.replace(/^.*pages\//, '')); await p.waitForTimeout(1500);
      const d = await p.evaluate(() => ({ tip: document.getElementById('pntTip').innerHTML, note: document.getElementById('pntNote').innerHTML, meta: document.getElementById('metaSum').innerHTML,
        tipLines: (() => { const e = document.getElementById('pntTip'), rg = document.createRange(); rg.selectNodeContents(e); return new Set([...rg.getClientRects()].filter(x => x.width > 1).map(x => Math.round(x.top / 4))).size; })() }));
      check('상세: 운전 팁은 괄호 앞에서 줄이 바뀐다', /^운전 팁 · .+<br>\(가장 많은 사고 유형: .+\)$/.test(d.tip) && d.tipLines === 2, d.tip + ' / ' + d.tipLines);
      check('상세: 사고 유형 출처 문구는 "기준" 뒤에서 줄이 바뀌고 다음 줄은 연도로 시작한다', /기준<br><span class="nw">\d{4}년까지 과거 3년 ·<\/span>/.test(d.note), d.note);
      check('상세: 출처 문구는 "다발지역." 뒤에서 줄이 바뀐다', /다발지역\.<br>위험등급은/.test(d.meta), d.meta);
    }
    await ctx.close();
  }

  check('자바스크립트 오류가 없다', errs.length === 0, errs.slice(0, 3).join(' | '));
} finally { await browser.close(); server.close(); }
console.log(`\n${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
