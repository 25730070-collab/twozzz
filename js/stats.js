/* stats.js — 지역별 통계 : data/*.json 의 실제 구간 데이터만으로 계산한다 (제보·가상 수치 없음).
   기준 연도 = 데이터에 있는 가장 최근 연도. 연도별 추이는 연도가 2개 이상일 때만 보여 준다. */
const stBody = $('#stBody');
let ROWS = [], ALL = [], selGu = '', YEAR = null;

const sumN = a => a.reduce((t, s) => t + s.accidentCount, 0);
const bars = (items, max, { href } = {}) => items.map(([k, n, tone]) =>
  `<div class="stat" ${href ? `role="button" tabindex="0" data-gu="${esc(k)}"` : ''}${selGu === k ? ' aria-pressed="true" class="stat on"' : ''}><span class="nm">${esc(k)}</span><span class="bar"><i style="width:${Math.max(2, Math.round(n / max * 100))}%;${tone ? `background:${tone}` : ''}"></i></span><span class="v">${n}${href ? '건' : '개'}</span></div>`).join('');

function render() {
  const rows = selGu ? ROWS.filter(s => guOf(s) === selGu) : ROWS;
  const total = sumN(rows), top = [...rows].sort((a, b) => b.accidentCount - a.accidentCount);
  const risky = rows.filter(s => s.riskLevel >= 3).length;

  $('#kpis').innerHTML = [
    ['위험 장소', rows.length + '곳'], ['누적 사고 건수', total + '건'], ['위험·매우 위험', risky + '곳'],
  ].map(([k, v]) => `<div class="kpi"><span class="mu">${k}</span><b>${v}</b></div>`).join('');

  /* 지역별 막대 (선택과 무관하게 전체 지역 비교) */
  const byGu = {}; ROWS.forEach(s => { byGu[guOf(s)] = (byGu[guOf(s)] || 0) + s.accidentCount; });
  const gu = Object.entries(byGu).sort((a, b) => b[1] - a[1]);
  $('#guBars').innerHTML = bars(gu.slice(0, 10), gu[0][1], { href: true }) + (gu.length > 10 ? `<p class="mu more-note">상위 10개 지역 · 전체 ${gu.length}개 지역</p>` : '');

  /* 위험도 분포 */
  const cnt = { 1: 0, 2: 0, 3: 0, 4: 0 }; rows.forEach(s => { if (cnt[s.riskLevel] !== undefined) cnt[s.riskLevel]++; });
  const mx = Math.max(1, ...Object.values(cnt));
  $('#riskDist').innerHTML = [4, 3, 2, 1].map(n =>
    `<div class="stat"><span class="nm rl">${levelBadge(n)}</span><span class="bar"><i style="width:${Math.round(cnt[n] / mx * 100)}%;background:${RISK_COLOR[n]}"></i></span><span class="v">${cnt[n]}곳</span></div>`).join('');

  /* 연도별 추이 (선택한 지역 기준) */
  const yrs = [...new Set(ALL.map(s => +s.year).filter(Boolean))].sort();
  const tb = $('#trendBox');
  if (yrs.length >= 2) {
    const ys = yrs.map(y => { const r = ALL.filter(s => +s.year === y && s.source !== 'user' && (!selGu || guOf(s) === selGu)); return [String(y), sumN(r), r.length]; });
    const m = Math.max(1, ...ys.map(y => y[1]));
    tb.hidden = false;
    $('#trendNote').innerHTML = '연도마다 수집된 구간 수가 달라 구간 수를 함께 표시해요.<br>단순 증감 비교에는 주의가 필요해요.';
    $('#trend').innerHTML = ys.map(([y, n, c]) => `<div class="stat"><span class="nm">${y}</span><span class="bar"><i style="width:${Math.max(2, Math.round(n / m * 100))}%"></i></span><span class="v">${n}건<small class="mu"> · ${c}곳</small></span></div>`).join('');
  } else tb.hidden = true;

  /* 해당 지역 사고 많은 구간 */
  $('#topTitle').textContent = selGu ? `${selGu} 사고 많은 구간` : '사고 많은 구간';
  $('#topMore').href = selGu ? `list.html?q=${encodeURIComponent(selGu)}` : 'list.html';
  $('#stTop').innerHTML = top.slice(0, 5).map(s => segCard(s)).join('') || emptyState({ title: '표시할 구간이 없어요', tips: ['다른 지역을 선택해 보세요'] });

  $('#guChips').innerHTML = `<button class="chip${selGu ? '' : ' on'}" data-gu="">전체</button>` + gu.slice(0, 12).map(([g]) => `<button class="chip${selGu === g ? ' on' : ''}" data-gu="${esc(g)}" aria-pressed="${selGu === g}">${esc(g)}</button>`).join('');
}

function pickGu(g) { selGu = (g === selGu ? '' : g); render(); }
document.addEventListener('click', e => {
  const t = e.target.closest('[data-gu]'); if (t) { e.stopImmediatePropagation(); pickGu(t.dataset.gu); }
  if (e.target.id === 'retryStats') start();
}, true);
document.addEventListener('keydown', e => { const t = e.target.closest && e.target.closest('.stat[data-gu]'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pickGu(t.dataset.gu); } });

async function start() {
  $('#st-loading').hidden = false; $('#st-error').hidden = true; stBody.hidden = true;
  try {
    const [cur, all] = await Promise.all([loadHazards(), loadAllHazards()]);
    ROWS = cur.filter(s => s.source !== 'user' && !isNil(s.accidentCount)); ALL = all.filter(s => !isNil(s.accidentCount));
  } catch { ROWS = []; }
  $('#st-loading').hidden = true;
  if (!ROWS.length) { $('#st-error').hidden = false; $('#basis').textContent = ''; return; }
  YEAR = DATA_STATUS.year;
  $('#basis').innerHTML = `${YEAR ? nwText(DATA_STATUS.yearFrom + '–' + YEAR + ' 누적') : '수집된 데이터'} 기준 · 위험 장소 ${ROWS.length}곳`;
  $('#basisLong').innerHTML = `도로교통공단 지자체별 교통사고 다발지역(서울) ${YEAR ? nwText(DATA_STATUS.yearFrom + '–' + YEAR + '년') : ''} 데이터를 같은 장소(반경 150m)끼리 묶어 누적한 값이에요.<br>연도별 목록은 그 해 다발지역으로 뽑힌 곳만 담고 있어서, 목록에 없는 해는 0건이 아니라 '뽑히지 않음'이에요.<br>위험도(안전~매우 위험)는 구간별 사고 건수를 4분위로 나눈 상대 등급이며, 별도의 안전 점수는 만들지 않아요.<br>사용자 제보는 통계에서 제외해요.`;
  stBody.hidden = false; render();
}
start();
