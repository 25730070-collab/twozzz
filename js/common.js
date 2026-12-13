/* common.js — 선택자 · 렌더 헬퍼 · 출처/필드 태그 · 카드 이동 · 뒤로가기 · 가입 칩 · TOP 버튼 */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const BASE = document.body.dataset.base || '';                       // index.html: 'pages/', pages/*.html: ''
const HOME_URL = document.body.dataset.page === 'home' ? 'index.html' : '../index.html';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const qs = () => new URLSearchParams(location.search);
/* ── 한글 줄바꿈 도우미 (보이는 글자는 그대로, 끊어도 되는 자리만 정한다) ──
   roadHtml : 도로명은 '(' 앞에서 먼저 줄을 바꾸고, '부근)' 만 따로 남지 않게 하며, 아주 길 때만 '…역 / 교차로 부근)' 처럼 끊는다
   parenText: 짧은 괄호 설명은 한 덩어리로 묶어 괄호부터 줄을 바꾼다
   nwText   : 한 덩어리로 묶는다 ('사고 396건'·'2019–2025 누적' 처럼 숫자와 단위가 갈라지면 안 되는 말)
   accText  : '사고 N건' 묶음 (숫자 칸은 .accidentCount 로 남긴다)
   arrowText: '출발 → 도착' 에서 화살표를 도착지 앞에 붙여 둔다 (화살표만 줄 끝에 남지 않게) */
const roadHtml = n => esc(n)
  .replace(/\(/g, '<wbr>(')                                              // 동 이름 / (장소 …) 에서 먼저 끊는다
  .replace(/( (?:부근|인근)\))$/, '<span class="nw">$1</span>')            // '부근)'·'인근)' 만 따로 줄에 남지 않게 앞 낱말에 붙인다
  .replace(/\(([^ )]+?)(교차로|사거리|오거리|삼거리|네거리)(?=<span)/, (m, a, b) => a.length + b.length >= 9 ? `(${a}<wbr>${b}` : m);   // 한 줄에 안 들어갈 만큼 길 때만 '…역 / 교차로 부근)' 처럼 끊는다
const nwText = t => `<span class="nw">${t}</span>`;
/* parenText : 짧은 괄호 설명 '(…)' 은 한 덩어리로 묶어서, 줄이 모자라면 괄호부터 다음 줄로 내린다 (.pg = inline-block 이라 아주 좁아도 넘치지 않는다) */
const parenText = t => esc(t).replace(/(\S)?\(([^()]{1,20})\)/g, (m, a, b) => (a ? a + '<wbr>' : '') + `<span class="pg">(${b})</span>`);
const accText = (n, pre = '사고') => `<span class="nw">${pre} <span class="accidentCount">${n}</span>건</span>`;
const arrowText = (o, d) => `${esc(o)} →&nbsp;${esc(d)}`;
const guOf = s => (s.address || '').split(' ')[1] || '구 정보 없음';

/* ---------- 아이콘 : 한 가지 선형 스타일 (24px · 선 1.9) ---------- */
const ICON_PATH = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-6h4v6"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
  route: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
  login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9Z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  locate: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22"/>',
  data: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  play: '<path d="M7 4.5v15l12-7.5Z"/>',
  reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  volume: '<path d="M4 9v6h4l5 4V5L8 9Z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/>',
  mute: '<path d="M4 9v6h4l5 4V5L8 9Z"/><path d="m17 9 5 6M22 9l-5 6"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16Z"/>',
  straight: '<path d="M12 20V5M6 11l6-6 6 6"/>',
  left: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 6 6v5"/>',
  right: '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0-6 6v5"/>',
  uturn: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h12l-2 4 2 4H5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 7.8v.01"/>',
  chart: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
  share: '<path d="M12 15V3"/><path d="m7 8 5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>'
};
const ico = (n, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON_PATH[n] || ''}</svg>`;

const segById = id => (typeof _hazards !== 'undefined' && _hazards ? _hazards : []).find(s => s.segmentId === id);

/* ---------- 주소 ---------- */
const segUrl = id => `${BASE}detail.html?seg=${encodeURIComponent(id)}`;

/* ---------- 위험 계산 ---------- */
/* ---------- 렌더 헬퍼 ---------- */
/* 위험도 표현: 4단계 이름 + 아이콘 + 등급 (색만으로 알리지 않는다). 등급 계산 기준은 그대로(사고 건수 사분위수) */
const RISK_COLOR = { 1: '#16a34a', 2: '#facc15', 3: '#f59e0b', 4: '#ef4444' };
const RISK_NAME = { 1: '안전', 2: '주의', 3: '위험', 4: '매우 위험' };
const RISK_ICON = { 1: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', 2: '<path d="M12 5v9M12 19h.01"/>', 3: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>', 4: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5h.01"/>' };
const riskIcon = n => `<svg class="ico s" viewBox="0 0 24 24" aria-hidden="true">${RISK_ICON[n] || ''}</svg>`;
const levelBadge = n => `<span class="bg r${n} riskLevel" data-risk="${n}" title="${n}등급 (4단계 중)">${riskIcon(n)}${RISK_NAME[n] || n + '등급'}</span>`;

/* 데이터 출처 태그 : J = JSON 파일(static), A = API 호출(api) */
const SRC = { static: { k: 'j', t: 'J', n: 'JSON 파일 데이터' }, api: { k: 'a', t: 'A', n: 'API 호출 데이터' }, user: { k: 'u', t: 'U', n: '사용자 제보 데이터' } };
const srcBadge = s => { const o = SRC[s.source] || SRC.static;
  return `<span class="src ${o.k}" data-source="${s.source}" title="${o.n}" aria-label="${o.n}">${o.t}</span>`; };

/* null·빈 값 표준 표기 : '정보 없음' + [미입력/추정] 태그 */
const isNil = v => v === null || v === undefined || v === '';
const infoText = (v, unit = '') => isNil(v) ? '정보 없음' : `${esc(v)}${unit}`;
const typeTag = (label, k) => `<span class="type-tag ${k}">${label}</span>`;
/* 값이 비면 '미입력' 태그 */
const fieldTag = (s, key) => isNil(s[key]) ? typeTag('미입력', 'nil') : '';

/* 필드 유형 : meta 의 api → real → dummy 순으로 판단 (meta 가 없으면 출처로 추정) */
function defaultMeta(s) {
  const all = ['roadName', 'accidentCount', 'riskLevel', 'address', 'lat', 'lng', 'year'];
  if (s.source === 'api') return { source: 'api', real: ['roadName', 'accidentCount', 'address', 'lat', 'lng', 'year'], derived: ['riskLevel'], dummy: [], api: [] };
  if (s.source === 'user') return { source: 'user', real: [], dummy: [], api: [], user: all };
  return { source: 'json', real: ['roadName', 'accidentCount', 'address', 'lat', 'lng', 'year'], derived: ['riskLevel'], dummy: [], api: [] };
}
function fieldType(s, key) {
  const m = s.meta || defaultMeta(s);
  if ((m.api || []).includes(key)) return 'api';
  if ((m.real || []).includes(key)) return 'real';
  if ((m.user || []).includes(key)) return 'user';
  if ((m.derived || []).includes(key)) return 'derived';
  if ((m.dummy || []).includes(key)) return 'dummy';
  return '';
}
const FIELD_LABEL = { real: '실제', derived: '가공', dummy: '더미', api: 'API', user: '제보' };
const typeBadge = (s, key) => { const t = fieldType(s, key); return t ? `<span class="type-tag ft-${t}">${FIELD_LABEL[t]}</span>` : ''; };

/* 표준 빈 화면 : 아이콘 + 한 줄 설명 + 해결 방법 안내 + 버튼 (검색 결과 없음·데이터 없음 공통) */
const EMPTY_ICON = '<svg viewBox="0 0 120 72" width="120" height="72" aria-hidden="true"><rect x="1" y="1" width="118" height="70" rx="14" fill="#f8fafc"/><path d="M46 70 54 8M74 70 66 8" stroke="#cbd5e1" stroke-width="3" fill="none"/><path d="M60 62V52M60 42V32M60 22V12" stroke="#cbd5e1" stroke-width="3" stroke-linecap="round"/><circle cx="92" cy="26" r="11" fill="#fff" stroke="#2563eb" stroke-width="3"/><path d="m100 34 9 9" stroke="#2563eb" stroke-width="3" stroke-linecap="round"/></svg>';
/* 연도 표기 : 누적 장소는 '2019–2023 누적', 그 외는 'N년' */
const yearText = s => isNil(s.year) ? '' : (s.years && s.years.length > 1 ? nwText(`${s.yearFrom}–${s.yearTo} 누적`) : nwText(`${s.years ? s.years[0] : s.year}년`));
function emptyState({ title, tips = [], actions = [] }) {
  return `<div class="empty">${EMPTY_ICON}<b>${title}</b>
    ${tips.length ? `<ul>${tips.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
    <div class="empty-act">${actions.map(a => a.href ? `<a class="btn" href="${a.href}">${a.label}</a>` : `<button class="btn" id="${a.id}">${a.label}</button>`).join('')}</div></div>`;
}

function segCard(s) {
  return `<div class="card" data-href="${segUrl(s.segmentId)}" data-segment-id="${s.segmentId}">
    <div><b class="roadName">${roadHtml(s.roadName)}</b>
      <p class="mu">${guOf(s)}${isNil(s.year) || (s.years && s.years.length > 1) ? '' : ` · ${yearText(s)}`} · ${isNil(s.accidentCount) ? '사고 건수 정보 없음' : accText(s.accidentCount, `${s.years && s.years.length > 1 ? '누적 ' : ''}사고`)}</p></div>
    <span class="tags">${srcBadge(s)}${levelBadge(s.riskLevel)}</span></div>`;
}

/* ---------- 공통 동작 ---------- */
/* 카드 클릭 이동 (카드 안의 버튼·링크는 각자 처리) */
document.addEventListener('click', e => {
  if (e.target.closest('button, a, input, label')) return;
  const c = e.target.closest('[data-href]');
  if (c) location.href = c.dataset.href;
});

/* ---------- 공통 셸 : 글로벌 헤더 · 하단 탭바 · 로그아웃 확인 · 토스트 (모든 화면이 같은 코드로 만든다) ---------- */
const HOME_PAGE = document.body.dataset.page === 'home';
const HREF = { home: HOME_URL, list: `${BASE}list.html`, stats: `${BASE}stats.html`, route: `${BASE}route.html`, my: `${BASE}my.html`, data: `${BASE}data.html`, signup: `${BASE}signup.html` };
const TAB_ON = { home: 'home', route: 'route', compare: 'route', preview: 'route', drive: 'route', list: 'list', detail: 'list', stats: 'stats', my: 'my', report: 'my', data: 'my', signup: 'my', admin: 'my' };

function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
}
const flash = msg => { try { sessionStorage.setItem('sd_flash', msg); } catch {} };

/* 회원 서버 주소·로그인 토큰 (account.js 와 로그아웃이 같이 쓴다) */
const TOKEN_KEY = 'sd_token';
const apiBase = () => (typeof CONFIG !== 'undefined' && CONFIG.API_URL ? String(CONFIG.API_URL).replace(/\/+$/, '') : '');
const getToken = () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } };
/* 서버 호출 한 곳. authed 면 로그인 토큰을 붙인다. 실패하면 Error(message, {code, status, data}) */
async function apiCall(method, path, body, authed, timeoutMs = 15000) {
  const headers = { 'Content-Type': 'application/json' };
  if (authed) { const t = getToken(); if (t) headers.Authorization = 'Bearer ' + t; }
  let res;
  try { res = await fetch(apiBase() + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) }); }
  catch { throw Object.assign(new Error('서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요'), { code: 'network' }); }
  let j = null; try { j = await res.json(); } catch {}
  if (!res.ok || !j || j.ok === false) throw Object.assign(new Error((j && j.message) || '요청을 처리하지 못했어요'), { code: (j && j.error) || 'http_' + res.status, status: res.status, data: j || {} });
  return j;
}

async function logout() {                            // 이 기기의 로그인 정보를 지운다. 즐겨찾기는 그대로, 제보·최근 검색의 이 기기 사본은 지운다(서버 계정에는 남아 있다)
  const tk = getToken();
  if (tk) {
    try { await Promise.race([syncUp(), new Promise(ok => setTimeout(ok, 3000))]); } catch {}      // 아직 서버에 못 올린 것이 있으면 한 번 올려 본다
    try { fetch(apiBase() + '/api/auth/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + tk }, keepalive: true }).catch(() => {}); } catch {}
    try { localStorage.removeItem(TOKEN_KEY); } catch {}
    store.remove(KEY.report); store.remove(KEY.recent);            // 다음 사람이 이 기기에서 내 제보·검색 기록을 보지 않게
  }
  store.remove(KEY.user);
  flash('로그아웃했어요');
  location.reload();
}

function buildShell() {
  const user = store.get(KEY.user);
  /* 헤더 : 로고 · 로그인/로그아웃 아이콘 */
  const hd = $('.app-header');
  if (hd) {
    hd.innerHTML = `<a class="logo" href="${HOME_URL}" aria-label="Safe Drive 홈"><span class="logo-mark">${ico('route')}</span>Safe Drive</a>
      ${user ? `<button class="hd-btn on" id="authBtn" aria-label="로그아웃" title="${esc(user.nickname)} · 로그아웃">${ico('logout')}</button>`
             : `<a class="hd-btn" id="authBtn" href="${HREF.signup}" aria-label="로그인·가입" title="로그인·가입">${ico('login')}</a>`}`;
  }
  addEventListener('keydown', e => { if (e.key === 'Escape') closeConfirm(); });
  /* 로그아웃 확인 */
  const md = document.createElement('div'); md.className = 'modal'; md.id = 'logoutModal'; md.setAttribute('role', 'dialog'); md.setAttribute('aria-modal', 'true'); md.setAttribute('aria-label', '로그아웃 확인');
  md.innerHTML = `<div class="modal-box"><h3>로그아웃할까요?</h3><p class="mu">이 기기의 로그인 정보가 지워져요. 즐겨찾기와 제보는 그대로 남아요.</p>
    <div class="row"><button class="btn" id="lgNo">취소</button><button class="btn dk" id="lgYes">로그아웃</button></div></div>`;
  document.body.appendChild(md);
  const openConfirm = () => { md.classList.add('on'); $('#lgNo').focus(); };
  window.closeConfirm = () => md.classList.remove('on');
  md.addEventListener('click', e => { if (e.target === md) closeConfirm(); });
  $('#lgNo').addEventListener('click', closeConfirm);
  $('#lgYes').addEventListener('click', logout);
  const ab = $('#authBtn'); if (user) ab.addEventListener('click', openConfirm);
  window.openLogoutConfirm = openConfirm;
  /* 하단 탭바 (모바일) */
  const tb = $('.tabbar');
  if (tb) {
    const tab = (id, label, icon, href) => { const on = TAB_ON[document.body.dataset.page] === id; return `<a href="${href}" class="${on ? 'on' : ''}"${on ? ' aria-current="page"' : ''}>${ico(icon)}${label}</a>`; };
    tb.setAttribute('aria-label', '하단 메뉴');
    tb.innerHTML = tab('home', '홈', 'home', HREF.home) + tab('route', '경로 찾기', 'route', HREF.route) + tab('list', '위험 구간', 'pin', HREF.list) + tab('stats', '통계', 'chart', HREF.stats) + tab('my', '마이', 'user', HREF.my);
  }
  /* 서브 바 뒤로가기 아이콘 */
  const bb = $('#backBtn'); if (bb) bb.innerHTML = ico('back');
  /* 로그아웃 직후 안내 */
  try { const m = sessionStorage.getItem('sd_flash'); if (m) { sessionStorage.removeItem('sd_flash'); toast(m); } } catch {}
}
/* ---------- 데이터 안내 시트 : 화면마다 붙이던 출처·유의 문구를 한 곳에 모아, ⓘ 버튼이나 마이에서 연다 ---------- */
function buildInfoSheet() {
  const lim = typeof CONFIG !== 'undefined' && CONFIG.SAFE_TIME_LIMIT ? CONFIG.SAFE_TIME_LIMIT : 1.35;
  const sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'infoSheet'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-label', '데이터 안내');
  sh.innerHTML = `<div class="sheet-box"><span class="grab" aria-hidden="true"></span>
    <div class="sheet-hd"><h3>데이터 안내</h3><button class="hd-btn" id="infoClose" aria-label="닫기">${ico('close')}</button></div>
    <h4>어떤 데이터를 쓰나요</h4>
    <ul class="info-list">
      <li><b>사고 다발지점</b><span>도로교통공단 지자체별 교통사고 다발지역 (서울). 구간마다 기준 연도가 달라요</span></li>
      <li><b>사고 유형 · 인명 피해</b><span>국토교통부 사고다발지점 (과거 3년 기준). 구간 좌표에서 가장 가까운 지점을 연결했어요</span></li>
      <li><b>경로 · 소요 시간</b><span>카카오모빌리티 길찾기</span></li>
      <li><b>지도</b><span>© OpenStreetMap 기여자</span></li>
    </ul>
    <h4>안전 경로는 이렇게 골라요</h4>
    <p class="mu">빠른 경로보다 ${Math.round((lim - 1) * 100)}% 넘게 오래 걸리지 않는 후보 중, 지나는 사고 다발지점의 사고 건수 합이 가장 적은 경로예요. 위험 지점을 피하는 우회 경로도 후보에 넣어 비교해요.</p>
    <h4>알아 두세요</h4>
    <ul class="info-list plain">
      <li>데이터에 없는 곳이 안전하다는 뜻은 아니에요.</li>
      <li>과거 사고 기록이라 지금의 위험이나 교통 상황을 알려 주지는 않아요.</li>
      <li>위험등급은 수집한 구간끼리 비교한 상대 등급이에요.</li>
      <li>구간 옆 J · A · U 표시는 데이터를 받은 방식이에요. J는 저장된 JSON 파일, A는 공공 API, U는 사용자 제보예요.</li>
      <li>즐겨찾기 · 최근 검색 · 제보는 이 기기에만 저장돼요. 회원 서버가 연결된 경우에만 가입 정보(닉네임 · 이메일)가 서버에 저장되고, 탈퇴하면 삭제돼요.</li>
    </ul>
    <a class="btn" href="${BASE}data.html" style="margin-top:var(--sp4)">데이터 현황 보기</a></div>`;
  document.body.appendChild(sh);
  let opener = null;
  const close = () => { sh.classList.remove('on'); document.body.classList.remove('lock'); if (opener && opener.focus) opener.focus(); };
  window.openInfo = el => { opener = el || null; sh.classList.add('on'); document.body.classList.add('lock'); $('#infoClose').focus(); };
  sh.addEventListener('click', e => { if (e.target === sh) close(); });
  $('#infoClose').addEventListener('click', close);
  addEventListener('keydown', e => { if (e.key === 'Escape' && sh.classList.contains('on')) close(); });
  document.addEventListener('click', e => { const t = e.target.closest('[data-info]'); if (t) { e.preventDefault(); openInfo(t); } });
}
buildShell();
buildInfoSheet();
$$('.state').forEach(el => { if (!el.hasAttribute('aria-live')) el.setAttribute('aria-live', 'polite'); });   // 불러오는 중·오류 문구가 바뀌면 보조기기가 읽어 준다
$$('.more').forEach(a => { a.innerHTML = ico('next'); });   // 더보기는 글자 대신 화살표 아이콘

/* 서브 화면 뒤로가기 (로고는 항상 홈으로) */
const backBtn = $('#backBtn');
if (backBtn) backBtn.addEventListener('click', () => {
  if (document.referrer && history.length > 1) history.back();
  else location.href = backBtn.dataset.fallback || HOME_URL;
});

/* TOP 버튼 */
const topBtn = document.createElement('button');
topBtn.className = 'totop';
topBtn.setAttribute('aria-label', '맨 위로');
topBtn.innerHTML = ico('up');
document.body.appendChild(topBtn);
addEventListener('scroll', () => topBtn.classList.toggle('show', scrollY > 400));
topBtn.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));


/* ---------- 경로 ---------- */
const routeCard = (r, extra = '') => `<div class="card" data-href="${BASE}compare.html?origin=${encodeURIComponent(r.origin)}&destination=${encodeURIComponent(r.destination)}">
  <div><b>${arrowText(r.origin, r.destination)}</b><p class="mu">빠른 경로 · 안전 경로 비교 ${extra}</p></div><span class="go">${ico('next', 's')}</span></div>`;
const TYPE_LABEL = { fast: '빠른 경로', safe: '안전 경로' };
const pair = (o, d) => `origin=${encodeURIComponent(o)}&destination=${encodeURIComponent(d)}`;
const compareUrl = r => `${BASE}compare.html?${pair(r.origin, r.destination)}`;
const previewUrl = (r, type) => `${BASE}preview.html?${pair(r.origin, r.destination)}&type=${type}`;
const driveUrl = (r, type) => `${BASE}drive.html?${pair(r.origin, r.destination)}&type=${type}`;
/* 경로를 만들 수 없을 때 표준 안내 */
/* 경로 실패 화면 — 종류별로 무엇이 문제이고 무엇을 할 수 있는지 알려 준다.
   notfound : 검색 결과 없음 (장소·경로를 못 찾음)  /  api : 길찾기 서비스(카카오)에 연결하지 못함  /  gps : 내 위치를 못 씀  /  그 밖 */
function failView(e, back = '../index.html') {
  const l = $('#state-loading'); if (l) l.classList.remove('on');
  const msg = e && e.message ? e.message : String(e);
  const kind = (e && e.kind) || (/찾지 못했어요|받지 못했어요/.test(msg) ? 'notfound' : /연결|네트워크|서버|한도|키|서비스/.test(msg) ? 'api' : /위치/.test(msg) ? 'gps' : 'other');
  const list = { href: `${BASE}list.html`, label: '위험 구간만 보기' };
  const V = {
    notfound: { title: '검색 결과가 없어요', tips: [esc(msg), '동·건물·역 이름으로 다시 검색해 보세요 (예: 강남역, 서울시청)', '자동완성 목록에서 장소를 골라 주세요'], actions: [{ href: back, label: '다시 입력하기' }] },
    api: { title: '길찾기 서비스에 연결하지 못했어요', tips: [esc(msg), '사고 다발 구간 지도와 목록은 그대로 볼 수 있어요'], actions: [{ id: 'retryRoute', label: '다시 시도' }, list, { href: back, label: '다시 입력하기' }] },
    gps: { title: '내 위치를 쓸 수 없어요', tips: [esc(msg), '출발지를 직접 입력해 주세요'], actions: [{ href: back, label: '출발지 직접 입력' }] },
    other: { title: '경로를 만들 수 없어요', tips: [esc(msg), '출발지와 도착지를 확인하고 다시 시도해 주세요'], actions: [{ id: 'retryRoute', label: '다시 시도' }, { href: back, label: '다시 입력하기' }] }
  }[kind];
  const html = emptyState(V).replace('class="empty"', `class="empty" data-fail="${kind}" role="alert"`);
  const title = $('main .route-title'), bar = $('#favRow');             // 제목 아래에 놓는다 (제목이 오류 카드 뒤로 밀리지 않게)
  if (bar) bar.hidden = true;                                           // 경로를 못 만들었으면 즐겨찾기·공유 버튼은 숨김
  if (title) title.insertAdjacentHTML('afterend', html); else ($('main') || document.body).insertAdjacentHTML('afterbegin', html);
  const retry = $('#retryRoute'); if (retry) retry.addEventListener('click', () => location.reload());
  console.warn('[경로 실패]', kind, e);
}
/* 사고 다발지점 요약 문구 (실제 사고 건수 합) */
const hazardSum = st => st.hazards.length ? `사고 다발지점 ${st.hazards.length}곳 · 사고 ${st.score}건` : '지나는 사고 다발지점 없음';

/* ---------- 오프라인 지원 : 서비스 워커 등록 + 오프라인 안내 띠 (https 또는 localhost 에서만 동작) ---------- */
if ('serviceWorker' in navigator && window.isSecureContext) {                        // https · localhost · 127.0.0.1 에서만
  addEventListener('load', () => navigator.serviceWorker.register((document.body.dataset.base ? '' : '../') + 'sw.js').catch(() => {}));
}
(() => {
  const bar = document.createElement('div'); bar.className = 'offline'; bar.setAttribute('role', 'status'); bar.hidden = true;
  bar.textContent = '오프라인이에요 · 저장된 사고 데이터는 볼 수 있고, 경로는 연결되면 만들 수 있어요';
  document.body.appendChild(bar);
  const sync = () => { bar.hidden = navigator.onLine; };
  addEventListener('online', sync); addEventListener('offline', sync); sync();
})();

/* 전 기종 대응 : 키보드가 올라오면 하단 고정 막대를 숨기고, 뒤로가기(bfcache)로 돌아왔을 때 스크롤 잠금이 남지 않게 한다 */
(() => {
  const vv = window.visualViewport;
  let full = window.innerHeight;
  const sync = () => {
    if (!vv) return;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
    full = Math.max(full, window.innerHeight);
    document.body.classList.toggle('kb-open', typing && vv.height < full * 0.75);
  };
  if (vv) { vv.addEventListener('resize', sync); addEventListener('focusin', sync); addEventListener('focusout', () => setTimeout(sync, 50)); }
  addEventListener('pageshow', e => { if (e.persisted) { document.body.classList.remove('lock'); sync(); } });
  addEventListener('orientationchange', () => { full = window.innerHeight; setTimeout(sync, 300); });
})();
