/* home.js — 홈: 경로 비교(주 행동) · 위험 구간 즐겨찾기 · 사고 많은 구간 · 지역별 (모두 data/*.json 의 실제 데이터에서 계산) */

setupRouteForm();

function paintFavs(rows) {
  const favs = getFavs().map(f => f.kind === 'route' ? routeCard(f) : (rows.find(s => s.segmentId === f.segmentId) ? segCard(rows.find(s => s.segmentId === f.segmentId)) : '')).filter(Boolean);
  $('#favPreview').innerHTML = favs.slice(0, 3).join('');
  $('#favBox').hidden = favs.length === 0;
}

/* 지도 ↔ 목록 연결 : 목록을 누르면 지도가 그 지점으로 이동하고, 지도 점을 누르면 목록이 강조된다 */
let HM = null, markers = {}, HOME_VIEW = null, activeId = null;
function activate(id, fromMap) {
  const s = (window.__top || []).find(x => x.segmentId === id); if (!s) return;
  activeId = id;
  $$('#topList .card').forEach(c => { const on = c.dataset.id === id; c.classList.toggle('on', on); c.setAttribute('aria-current', on ? 'true' : 'false'); });
  const f = $('#focusCard');
  f.hidden = false;
  f.innerHTML = `<div><b class="roadName">${roadHtml(s.roadName)}</b><p class="mu">${guOf(s)} · ${yearText(s)} · ${nwText(`사고 ${s.accidentCount}건`)}</p></div>${levelBadge(s.riskLevel)}<a class="btn dk" href="${segUrl(s.segmentId)}">상세 보기</a>`;
  if (HM) { HM.map.setView([s.lat, s.lng], Math.max(HM.map.getZoom ? HM.map.getZoom() : 14, 14), { animate: true }); const m = markers[id]; if (m) { m.setStyle({ radius: 11, weight: 3 }); m.bringToFront(); } }
  Object.entries(markers).forEach(([k, m]) => { if (k !== id) m.setStyle({ radius: 7, weight: 2 }); });
  if (fromMap) { const c = $(`#topList .card[data-id="${CSS.escape(id)}"]`); if (c) c.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
}

async function paintMap(rows) {
  const box = $('#homeMap');
  const withLL = rows.filter(s => isFinite(s.lat) && isFinite(s.lng));
  const fail = msg => { box.classList.remove('skel'); box.innerHTML = `<p class="map-fail">${msg}</p>`; $('.map-tools').hidden = true; };
  if (!withLL.length) return fail('지도에 표시할 좌표가 없어요. 아래 목록에서 확인해 주세요.');
  HM = await createMap(box, { lite: true });
  if (!HM) return fail('지도를 불러오지 못했어요. 네트워크를 확인해 주세요. 아래 목록은 그대로 볼 수 있어요.');
  box.classList.remove('skel');
  const { L, map } = HM;
  const pts = [...withLL].sort((a, b) => b.accidentCount - a.accidentCount).slice(0, 120);
  pts.forEach(s => { const c = hazardDot(HM, s, { radius: 7 }); if (c.unbindPopup) c.unbindPopup(); c.on('click', () => activate(s.segmentId, true)); markers[s.segmentId] = c; });
  const bounds = L.latLngBounds(pts.map(s => [s.lat, s.lng]));
  HOME_VIEW = bounds; map.fitBounds(bounds, { padding: [24, 24] });
  $('#mapReset').addEventListener('click', () => { map.fitBounds(HOME_VIEW, { padding: [24, 24] }); });
  $('#mapExpand').addEventListener('click', e => {
    const b = e.currentTarget, on = box.classList.toggle('big'); b.setAttribute('aria-pressed', on); b.querySelector('span').textContent = on ? '작게 보기' : '크게 보기';
    setTimeout(() => map.invalidateSize(), 260);
  });
  if (activeId) activate(activeId);
}

function paintData(rows) {
  rows = rows.filter(s => !isNil(s.accidentCount));
  if (window.SDBanner) SDBanner.update(rows);                 // 배너의 숫자는 같은 데이터에서 계산
  if (!rows.length) {
    const none = emptyState({ title: '위험 구간 데이터를 불러오지 못했어요', tips: ['잠시 후 다시 시도해 주세요'], actions: [{ id: 'reloadData', label: '다시 시도' }] });
    ['#topList', '#guStats'].forEach(id => { $(id).innerHTML = none; });
    $('#homeMap').classList.remove('skel'); $('#homeMap').innerHTML = '<p class="map-fail">표시할 데이터가 없어요.</p>'; $('.map-tools').hidden = true;
    return;
  }
  paintFavs(rows);
  const y = typeof DATA_STATUS !== 'undefined' && DATA_STATUS.year; if (y) $('#yearNote').innerHTML = nwText(`${DATA_STATUS.yearFrom}–${y} 누적`);

  /* 사고 많은 구간 TOP 5 */
  window.__top = [...rows].sort((a, b) => b.accidentCount - a.accidentCount).slice(0, 5);
  $('#topList').innerHTML = window.__top.map((s, i) =>
    `<div class="card pick" role="button" tabindex="0" data-id="${esc(s.segmentId)}" data-href="${segUrl(s.segmentId)}" aria-label="${esc(s.roadName)} 지도에서 보기">
      <span class="rank-n ${i < 3 ? 'top' : ''}">${i + 1}</span>
      <div><b class="roadName">${roadHtml(s.roadName)}</b><p class="mu">${guOf(s)} · ${accText(s.accidentCount, `${s.years && s.years.length > 1 ? '누적 ' : ''}사고`)}</p></div>
      <span class="tags">${srcBadge(s)}${levelBadge(s.riskLevel)}</span></div>`).join('');
  paintMap(rows);

  /* 지역별 사고 건수 TOP 5 — 누르면 그 지역의 구간 목록 */
  const byGu = {};
  rows.forEach(s => { byGu[guOf(s)] = (byGu[guOf(s)] || 0) + s.accidentCount; });
  const guRows = Object.entries(byGu).sort((a, b) => b[1] - a[1]), max = guRows[0][1];
  $('#guStats').innerHTML = guRows.slice(0, 5).map(([g, n]) =>
    `<div class="stat" data-href="${BASE}list.html?q=${encodeURIComponent(g)}"><span class="nm">${esc(g)}</span><span class="bar"><i style="width:${Math.round(n / max * 100)}%"></i></span><span class="v">${n}건</span></div>`).join('');
}

/* 홈 목록은 '지도에서 보기'(선택). 상세 보기는 아래 카드의 버튼 */
document.addEventListener('click', e => {
  const c = e.target.closest('#topList .card.pick'); if (!c) return;
  e.stopImmediatePropagation(); activate(c.dataset.id);
}, true);
document.addEventListener('keydown', e => {
  const c = e.target.closest && e.target.closest('#topList .card.pick');
  if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); activate(c.dataset.id); }
});

/* 바로가기 숫자 (이 기기에 저장된 것만) */
const nFav = getFavs().length, nRec = getRecent().filter(r => r.kind === 'route').length;
if (nFav) $('#qFavN').textContent = `${nFav}개 저장됨`; if (nRec) $('#qRecentN').textContent = `${nRec}개 기록`;

$('#topList').innerHTML = $('#guStats').innerHTML = '<div class="skel-row"></div><div class="skel-row"></div><div class="skel-row"></div>';
loadHazards().then(paintData).catch(() => paintData([]));
document.addEventListener('click', e => { if (e.target.id === 'reloadData') location.reload(); });
