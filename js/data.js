/* data.js — 데이터셋 불러오기 : JSON(J) + API(A) + 사용자 제보(U), 상태 기록, 데이터 점검 */
let _hazards = null, _all = null;
const DATA_STATUS = { static: 'wait', api: 'wait', user: 0, pnt: 'wait', pntMatched: 0 };   // static/api : ok | empty | fail

function fromFallback(prefix, src) {
  return new Promise(res => {
    if (window.SD_FALLBACK) return res(window.SD_FALLBACK[src] || null);
    const sc = document.createElement('script');
    sc.src = prefix + 'segments.fallback.js';
    sc.onload = () => res(window.SD_FALLBACK ? window.SD_FALLBACK[src] || null : null);
    sc.onerror = () => res(null);
    document.head.appendChild(sc);
  });
}

/* 국토교통부 사고다발지점 + 지점별 개별 사고 요약 (tools/fetch_pntfr.mjs 가 만든 data/pntfr_points.json) */
async function loadPnt(prefix) {
  try { const r = await fetch(prefix + 'pntfr_points.json'); if (!r.ok) throw new Error('HTTP ' + r.status); const l = await r.json(); return Array.isArray(l) && l.length ? l : null; }
  catch (e) { console.info('[사고 상세] pntfr_points.json 을 불러오지 못했어요 —', e.message); return null; }
}
/* 서울 단속 카메라(위치·제한속도) : 공공데이터 파일을 tools/build_cameras.mjs 로 바꿔 만든 data/speed_cameras.json.
   파일이 없으면 null — 그때는 제한속도·카메라 안내를 아예 보여 주지 않는다 (없는 값을 지어내지 않는다) */
async function loadCams(prefix) {
  try {
    const r = await fetch(prefix + 'speed_cameras.json'); if (!r.ok) throw new Error('HTTP ' + r.status);
    const l = await r.json();
    return Array.isArray(l) ? (l.filter(c => isFinite(c.lat) && isFinite(c.lng)).length ? l.filter(c => isFinite(c.lat) && isFinite(c.lng)) : null) : null;
  } catch (e) { console.info('[단속 카메라] speed_cameras.json 을 불러오지 못했어요 —', e.message); return null; }
}
function pntDist(a, b) {                                   // 두 점 사이 거리(m)
  const R = 6371000, r = x => x * Math.PI / 180, dl = r(b[0] - a[0]), dg = r(b[1] - a[1]);
  return 2 * R * Math.asin(Math.sqrt(Math.sin(dl / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dg / 2) ** 2));
}
function nearestPnt(seg, pts, maxM = 150) {
  if (seg.source === 'user' || isNil(seg.lat) || isNil(seg.lng)) return null;
  let best = null, bd = maxM;
  for (const p of pts) { if (!p.detail || isNil(p.lat)) continue; const dd = pntDist([seg.lat, seg.lng], [p.lat, p.lng]); if (dd <= bd) { bd = dd; best = p; } }
  return best ? { ...best, distM: Math.round(bd) } : null;
}
const PNT_SUM = [['death', '사망'], ['serious', '중상'], ['minor', '경상'], ['injured', '부상신고']];
/* 목록용 한 줄 요약: 가장 많은 사고 유형 + 사망·중상 */
function pntBrief(s) {
  const p = s && s.pnt; if (!p || !p.detail) return '';
  const top = Object.entries(p.detail.types || {}).sort((a, b) => b[1] - a[1])[0];
  const parts = [];
  if (top) parts.push(top[0].split(' · ').pop());
  if (p.detail.death) parts.push(`사망 ${p.detail.death}`);
  if (p.detail.serious) parts.push(`중상 ${p.detail.serious}`);
  return parts.join(' · ');
}

/* 가장 많은 사고 유형에 맞춘 한 줄 주의 안내.
   유형 이름(국토교통부 분류)에 들어 있는 낱말로만 찾고, 맞는 게 없으면 빈 문자열을 돌려 준다.
   유형은 데이터 값이고, 안내 문구는 일반적인 안전 운전 수칙이다 */
const TYPE_ADVICE = [
  [/횡단|보도|사람/, '보행자를 주의하세요'],
  [/후미|추돌/, '앞차와 간격을 넓히세요'],
  [/측면|직각|교차/, '교차로에서 좌우를 살피세요'],
  [/정면/, '마주 오는 차량에 주의하세요'],
  [/전도|전복|단독|이탈|공작물/, '속도를 줄이세요']
];
function pntAdvice(s) {
  const p = s && s.pnt; if (!p || !p.detail) return '';
  const top = Object.entries(p.detail.types || {}).sort((a, b) => b[1] - a[1])[0];
  if (!top) return '';
  const hit = TYPE_ADVICE.find(([re]) => re.test(top[0]));
  return hit ? hit[1] : '';
}

async function loadHazards() {
  if (_hazards) return _hazards;
  const prefix = document.body.dataset.page === 'home' ? 'data/' : '../data/';
  const rows = [];
  for (const [src, f] of [['static', 'segments_static.json'], ['api', 'segments_api.json']]) {
    try {
      const r = await fetch(prefix + f);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const list = await r.json();
      DATA_STATUS[src] = list.length ? 'ok' : 'empty';
      rows.push(...list);
    } catch (e) {
      // 파일을 더블클릭(file://)으로 열면 브라우저가 fetch를 막는다 → 같은 내용의 복사본(segments.fallback.js)으로 대신한다
      const list = location.protocol === 'file:' ? await fromFallback(prefix, src) : null;
      if (list) { DATA_STATUS[src] = list.length ? 'ok' : 'empty'; rows.push(...list); console.info('[데이터] file:// 에서 열어 복사본을 사용했습니다 —', f); }
      else { DATA_STATUS[src] = 'fail'; console.warn('[데이터 불러오기 실패]', f, e.message); }
    }
  }
  /* 국토교통부 사고다발지점(사고 유형·인명 피해): 구간 좌표에서 150m 안의 가장 가까운 지점을 붙인다 (파일이 없으면 붙이지 않는다) */
  const pts = await loadPnt(prefix);
  DATA_STATUS.pnt = pts ? 'ok' : 'fail'; DATA_STATUS.pntMatched = 0;
  if (pts) rows.forEach(r => { const m = nearestPnt(r, pts); if (m) { r.pnt = m; DATA_STATUS.pntMatched++; } });
  if (typeof syncDown === 'function') await syncDown();         // 로그인 중이면 서버의 내 제보를 먼저 받아 온다 (못 받으면 이 기기의 복사본)
  const mine = typeof getReports === 'function' ? getReports() : [];
  DATA_STATUS.user = mine.length;
  rows.push(...mine);
  _all = rows;                          // 더미 대체 없음: 못 불러오면 빈 배열 → 화면에서 불러오기 실패 안내
  checkData(_all);
  /* 누적 집계: 연도마다 따로 모은 '사고 다발지역' 목록이라 같은 장소가 해마다 다른 행·다른 이름으로 들어 있다.
     같은 구 안에서 150m 이내의 행을 한 장소로 묶어(한 장소에 한 해는 한 번만) 연도별 사고 건수를 합산한다.
     화면(목록·홈·경로 비교·통계·안내)은 이 누적 장소를 쓰고, 원본 행 전체는 loadAllHazards() (데이터 관리·연도별 추이용).
     주의: 각 연도 목록은 그 해 다발지역으로 뽑힌 곳만 담고 있어서, 어떤 해에 빠진 장소는 '0건'이 아니라 '목록에 없음'이다 → 합계는 '다발지역으로 뽑힌 해의 사고 합' */
  const pub = rows.filter(r => r.source !== 'user' && r.year != null);
  const years = pub.map(r => +r.year);
  DATA_STATUS.year = years.length ? Math.max(...years) : null;
  DATA_STATUS.yearFrom = years.length ? Math.min(...years) : null;
  _sites = mergeSites(pub);
  DATA_STATUS.sites = _sites.length;
  _hazards = [..._sites, ...rows.filter(r => r.source === 'user' || r.year == null)];
  return _hazards;
}
async function loadAllHazards() { await loadHazards(); return _all; }

/* 데이터 점검 : F12 Console 의 [데이터 점검] 그룹에서 확인 (건수 · 출처 · 중복 · 자료형 · null) */
function checkData(rows) {
  const warn = [], ids = new Set(), by = { static: 0, api: 0, user: 0 }, nulls = {};
  rows.forEach((r, i) => {
    by[r.source] = (by[r.source] || 0) + 1;
    if (ids.has(r.segmentId)) warn.push(`segmentId 중복: ${r.segmentId}`); ids.add(r.segmentId);
    if (!r.meta) warn.push(`[${i}] ${r.segmentId} meta(출처 플래그) 없음`);
    else if ((r.meta.dummy || []).length) warn.push(`[${i}] ${r.segmentId} 더미 필드 있음: ${r.meta.dummy}`);
    if (!['static', 'api', 'user'].includes(r.source)) warn.push(`[${i}] source 값 이상: ${r.source}`);
    if (![1, 2, 3, 4].includes(r.riskLevel)) warn.push(`[${i}] ${r.segmentId} riskLevel 이상: ${r.riskLevel}`);
    ['roadName', 'address', 'accidentCount', 'lat', 'lng', 'year'].forEach(k => { if (r.source === 'user' && ['lat', 'lng', 'year'].includes(k)) return;   // 제보는 좌표·연도를 받지 않음
      if (r[k] === null || r[k] === undefined || r[k] === '') nulls[k] = (nulls[k] || 0) + 1; });
  });
  console.groupCollapsed(`[데이터 점검] 총 ${rows.length}건 · J ${by.static} / A ${by.api} / U ${by.user}${warn.length ? ' · 경고 ' + warn.length : ''}`);
  console.log('출처 건수', by, '| 상태', { ...DATA_STATUS });
  console.log('빈 값(null) 건수', nulls);
  warn.forEach(w => console.warn(w));
  console.groupEnd();
  window.LAST_CHECK = { total: rows.length, by, nulls, warn, at: nowText() };
  return warn;
}

/* 구간 id로 구간 찾기 : 샘플 → 전체 데이터셋 순 */
async function findSegment(id) {
  await loadHazards();
  return _hazards.find(s => s.segmentId === id || (s.memberIds && s.memberIds.includes(id))) || (await loadAllHazards()).find(s => s.segmentId === id) || null;   // 예전 연도 구간의 링크도 그 장소의 누적 화면으로 열린다      // 예전 연도 구간의 링크도 열린다
}

/* ---------- 누적 장소 만들기 ---------- */
let _sites = [];
const SITE_RADIUS_M = 150;
const distM = (la1, ln1, la2, ln2) => { const r = d => d * Math.PI / 180, h = Math.sin(r(la2 - la1) / 2) ** 2 + Math.cos(r(la1)) * Math.cos(r(la2)) * Math.sin(r(ln2 - ln1) / 2) ** 2; return 12742000 * Math.asin(Math.sqrt(h)); };
function mergeSites(rows) {
  const gu = r => String(r.address || '').split(/\s+/)[1] || '';
  const sites = [];
  [...rows].sort((a, b) => b.year - a.year || b.accidentCount - a.accidentCount).forEach(r => {
    const ok = isFinite(r.lat) && isFinite(r.lng) && !isNil(r.accidentCount);
    const t = ok && sites.find(c => c.anchor.gu === gu(r) && !c.byYear[r.year] && distM(c.anchor.lat, c.anchor.lng, +r.lat, +r.lng) <= SITE_RADIUS_M);
    if (t) { t.byYear[r.year] = r.accidentCount; t.rows.push(r); return; }
    sites.push({ anchor: { gu: gu(r), lat: +r.lat, lng: +r.lng }, byYear: ok ? { [r.year]: r.accidentCount } : {}, rows: [r], latest: r });
  });
  const out = sites.map(c => {
    const yrs = Object.keys(c.byYear).map(Number).sort((x, y) => x - y);
    if (!yrs.length) return { ...c.latest };                                   // 좌표·건수가 없는 행은 묶지 않고 그대로
    const total = yrs.reduce((t, y) => t + c.byYear[y], 0);
    return { ...c.latest, accidentCount: total, years: yrs, yearFrom: yrs[0], yearTo: yrs[yrs.length - 1], byYear: c.byYear, memberIds: c.rows.map(r => r.segmentId), latestCount: c.latest.accidentCount };
  });
  /* 누적 건수의 4분위로 위험 등급을 다시 매긴다 (상대 등급 · 기존 방식과 같은 4단계) */
  const counts = out.filter(s => s.years).map(s => s.accidentCount).sort((a, b) => a - b);
  if (counts.length >= 4) {
    const q = p => counts[Math.min(counts.length - 1, Math.floor(p * counts.length))];
    const c1 = q(.25), c2 = q(.5), c3 = q(.75);
    out.forEach(s => { if (s.years) s.riskLevel = s.accidentCount <= c1 ? 1 : s.accidentCount <= c2 ? 2 : s.accidentCount <= c3 ? 3 : 4; });
  }
  return out;
}
