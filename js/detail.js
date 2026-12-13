/* detail.js — 구간 상세 (공공데이터 값만 표시) */
const q = qs();
(async () => {
const seg = await findSegment(q.get('seg'));
if (!seg) { $('main').innerHTML = emptyState({ title: '구간 정보를 찾을 수 없어요', tips: ['삭제됐거나 데이터가 바뀐 구간일 수 있어요'], actions: [{ href: 'list.html', label: '목록으로' }] }); return; }

$$('.roadName').forEach(el => { el.innerHTML = roadHtml(seg.roadName); });
$('#accCell').innerHTML = isNil(seg.accidentCount) ? `정보 없음${typeTag('미입력', 'nil')}` : `${seg.accidentCount}건`;
$('#yearCell').innerHTML = isNil(seg.year) ? `정보 없음${typeTag('미입력', 'nil')}` : yearText(seg);
if (seg.years && seg.years.length > 1) {
  $('#yearCell').innerHTML = nwText(`${seg.yearFrom}–${seg.yearTo}`);            // '누적'은 아래 이름표로 옮겨 숫자 칸이 한 줄에 들어가게
  $('#yearCell').nextElementSibling.textContent = '누적 집계 기간';
  const mx = Math.max(...seg.years.map(y => seg.byYear[y]));
  $('#yearBars').innerHTML = seg.years.map(y => `<div class="stat"><span class="nm">${y}년</span><span class="bar"><i style="width:${Math.max(2, Math.round(seg.byYear[y] / mx * 100))}%"></i></span><span class="v">${seg.byYear[y]}건</span></div>`).join('');
  $('#yearNote2').textContent = `이 장소(반경 ${SITE_RADIUS_M}m)가 사고 다발지역으로 뽑힌 해의 사고 건수예요. 목록에 없는 해는 0건이 아니라 다발지역으로 뽑히지 않은 해예요. 합계 ${seg.accidentCount}건.`;
  $('#yearBox').hidden = false;
}
$('.address').innerHTML = infoText(seg.address);
/* 지도 : 가장 위. 불러오는 동안 자리를 먼저 잡아 두고(깜빡임 방지), 못 불러오면 좌표 안내 카드를 보여 준다 */
$('#mapView').innerHTML = isNil(seg.lat) || isNil(seg.lng)
  ? `${ico('pin')}위치 정보가 없어요`
  : `${ico('pin')}위도 ${(+seg.lat).toFixed(4)} · 경도 ${(+seg.lng).toFixed(4)}`;
if (!isNil(seg.lat) && !isNil(seg.lng)) {
  const hero = $('#heroMap'); hero.hidden = false; $('#mapView').hidden = true;
  createMap(hero, { center: [seg.lat, seg.lng], zoom: 15.5, lite: true }).then(async m => {
    if (!m) { hero.hidden = true; $('#mapView').hidden = false; return; }          // 실패하면 좌표 문구로 되돌린다
    hero.classList.remove('skel');
    const near = (await loadHazards()).filter(s => s.segmentId !== seg.segmentId && !isNil(s.lat) && !isNil(s.lng) && hav([seg.lat, seg.lng], [+s.lat, +s.lng]) <= 1000);
    near.forEach(s => hazardDot(m, s, { radius: 6 }));
    hazardDot(m, seg, { current: true });
    const cap = $('#heroCap'); cap.textContent = near.length ? `주변 1km 다발지점 ${near.length}곳` : '주변 1km에 다른 다발지점 없음'; cap.hidden = false;
    m.map.invalidateSize();
  });
}
const badge = $('#riskBadge');
badge.className = `bg r${seg.riskLevel} riskLevel`;
badge.dataset.risk = seg.riskLevel;
badge.innerHTML = `${riskIcon(seg.riskLevel)}${RISK_NAME[seg.riskLevel] || seg.riskLevel + '등급'}`; badge.title = `${seg.riskLevel}등급 (4단계 중)`;
$('#srcBadge').innerHTML = srcBadge(seg);

/* 응답에 있을 때만 보이는 실제 부가 필드 (없으면 영역 자체를 숨김) */
const EXTRA_LABEL = { casualtyCount: '사상자', deathCount: '사망자', seriousCount: '중상자', minorCount: '경상자', injuryReportCount: '부상신고' };
const ex = Object.keys(EXTRA_LABEL).filter(k => !isNil(seg[k]));
$('#extraList').innerHTML = ex.map(k => `<div><b>${seg[k]}<small>명</small></b><span class="mu">${EXTRA_LABEL[k]}</span></div>`).join('');
$('#extraBox').hidden = ex.length === 0;

/* 사고 유형 · 인명 피해 (국토교통부 사고다발지점, 구간 좌표 150m 안에서 가장 가까운 지점) */
if (seg.pnt && seg.pnt.detail) {
  const p = seg.pnt, dt = p.detail, types = Object.entries(dt.types || {}).sort((a, b) => b[1] - a[1]), top = types.length ? types[0][1] : 1;
  $('#pntTypes').innerHTML = types.slice(0, 6).map(([n, c]) => `<div class="tb"><span class="tn">${esc(n)}</span><span class="tv">${c}건</span><span class="bar"><i style="width:${Math.max(c / top * 100, 4)}%"></i></span></div>`).join('')
    || '<p class="mu">사고 유형 정보가 없어요</p>';
  $('#pntCas').innerHTML = PNT_SUM.map(([k, l]) => `<div><b>${dt[k] ?? 0}<small>명</small></b><span class="mu">${l}</span></div>`).join('');
  /* 줄바꿈: '기준' 뒤에서 한 번 끊고, 아래 줄은 · 단위로 묶어 숫자와 단위가 갈라지지 않게 */
  $('#pntNote').innerHTML = `국토교통부 사고다발지점 「${esc(p.name)}」 기준<br>${nwText(`${esc(p.year)}년까지 과거 3년 ·`)} ${nwText(`개별 사고 ${esc(dt.accidents)}건 ·`)} ${nwText(`이 구간에서 약 ${esc(p.distM)}m`)}`;
  const tip = pntAdvice(seg), topName = types.length ? types[0][0].split(' · ').pop() : '';
  if (tip) { $('#pntTip').innerHTML = `운전 팁 · ${esc(tip)}<br>(가장 많은 사고 유형: ${esc(topName)})`; $('#pntTip').hidden = false; }
  $('#pntBox').hidden = false;
}

else if (seg.source !== 'user') {                          // 사고 유형 칸이 없는 이유를 숨기지 않고 알려 준다
  const n = $('#pntNone');
  n.textContent = DATA_STATUS.pnt === 'fail' ? '사고 유형·인명 피해 데이터를 불러오지 못했어요' : '이 구간 가까이(150m 안)에 연결된 사고 유형·인명 피해 정보가 없어요';
  n.hidden = false;
}

/* 출처 한 줄 (구간 데이터의 종류에 맞게) */
$('#metaSum').innerHTML = seg.source === 'user'
  ? '사용자가 제보한 구간이에요.<br>확인되지 않은 정보일 수 있어요'
  : '사고 건수 출처 · 도로교통공단 지자체별 교통사고 다발지역.<br>위험등급은 수집한 구간의 사고 건수를 비교한 상대 등급이에요';

/* 같은 구의 다른 구간 */
const sameGu = (await loadHazards()).filter(s => s.segmentId !== seg.segmentId && guOf(s) === guOf(seg));
$('#relatedTitle').textContent = `${guOf(seg)}의 다른 구간`;
$('#relatedList').innerHTML = sameGu.slice(0, 8).map(segCard).join('') || '<p class="mu" style="padding:12px 0">같은 지역의 다른 구간이 없어요</p>';

/* 즐겨찾기 (구간) */
const favBtn = $('#favBtn');
const match = f => f.kind === 'segment' && f.segmentId === seg.segmentId;
const paintFav = () => {
  const on = getFavs().some(match);
  favBtn.dataset.fav = String(on);
  favBtn.innerHTML = `${ico('star', on ? 'fill' : '')}${on ? '즐겨찾기 됨' : '구간 즐겨찾기'}`;
};
favBtn.addEventListener('click', () => {
  let favs = getFavs();
  const on = favs.some(match);
  if (on) favs = favs.filter(f => !match(f));
  else favs.unshift({ id: 'fv' + Date.now(), kind: 'segment', segmentId: seg.segmentId, savedAt: nowText().slice(0, 5) });
  store.set(KEY.fav, favs); paintFav();
  toast(on ? '즐겨찾기를 해제했어요' : '즐겨찾기에 저장했어요');
});
paintFav();
})();
