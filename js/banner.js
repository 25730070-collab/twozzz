/* banner.js — 홈 슬라이드 배너 (안내·소개용)
   ─ 내용(문구·이동 위치)은 맨 위 BANNERS 한 곳에서만 고친다. 숫자는 실제 불러온 데이터로 계산하고(홈이 불러온 뒤 SDBanner.update 로 받음),
     데이터가 없으면 숫자 없는 문구로 보인다. 지어낸 수치·이용자 수·효과 주장은 넣지 않는다.
   ─ 동작: 자동 넘김(6초) · 좌우 밀기 · 이전/다음 · 점(진행 표시) · 일시정지. 마우스를 올리거나 키보드로 들어오거나 터치 중이거나
     탭이 가려지거나 화면 밖이면 잠시 멈춘다. '움직임 줄이기' 설정이면 자동 넘김은 꺼져 있고 직접 켤 수 있다.
   ─ 접근성: 캐러셀 영역(role=region) · 슬라이드 n / N · 보이지 않는 슬라이드는 inert · 멈춤 버튼 · 키보드(← →) · 모든 버튼 40px 이상.
   ─ 측정 연결 지점: 보이거나(view) 눌렀을 때(click) document 에 'sd:banner' 이벤트를 보낸다 (detail: {id, type, index}).
     지금은 어디로도 전송하지 않는다. 분석 도구를 붙일 때 이 이벤트만 받으면 된다. */
(function () {
  const root = document.getElementById('banner');
  if (!root) return;
  const DUR = 6000;                                       // 한 장을 보여 주는 시간(ms)

  /* ───────── 내용 : 여기만 고치면 된다 ─────────
     theme : navy | blue | light      art : routes | steps | dots | bars | pin | doc
     title/sub : 문자열 또는 (S) => 문자열 (S = 데이터에서 계산한 값, 없으면 null).  <br> 로 뜻이 끝나는 곳에서 줄을 바꾼다.
     go    : {href} 페이지 이동 · {focus:'#ro'} 홈의 출발지 칸으로 · {info:true} 데이터 안내 시트 열기 */
  const nf = n => Number(n).toLocaleString('ko-KR');
  const BANNERS = [
    { id: 'route', theme: 'navy', art: 'routes',
      title: '같은 목적지,<br>더 안전한 길',
      sub: '빠른 경로와 사고 기록이<br>적은 경로를 비교해요',
      cta: '출발지 입력하기', go: { focus: '#ro', href: '#route' } },
    { id: 'how', theme: 'blue', art: 'steps',
      title: '가기 전에<br>먼저 연습해 보세요',
      sub: '경로를 비교한 뒤<br>가상 주행으로 미리 체험해요',
      cta: '비교 화면 열기', go: { href: 'pages/route.html' } },
    { id: 'map', theme: 'light', art: 'dots',
      title: S => S ? `서울 ${nf(S.sites)}곳의<br>사고 다발 구간` : '서울의 사고 다발<br>구간을 한눈에',
      sub: S => S && S.range ? `${nwText(S.range + '년 누적')}<br>도로교통공단 공공데이터` : '도로교통공단 공공데이터를<br>지도에 표시해요',
      cta: '전체 구간 보기', go: { href: 'pages/list.html' } },
    { id: 'region', theme: 'navy', art: 'bars',
      title: '구별 사고 건수<br>한눈에 비교',
      sub: S => S && S.top.length ? `${nwText(esc(S.top[0][0]) + ' ' + nf(S.top[0][1]) + '건이')} 가장 많아요${S.range ? `<br>(${nwText(S.range + ' 누적')})` : ''}` : '구별 통계 화면에서<br>비교해 보세요',
      cta: '지역별 통계 보기', go: { href: 'pages/stats.html' } },
    { id: 'report', theme: 'light', art: 'pin',
      title: '위험하다고 느낀 곳을<br>알려 주세요',
      sub: '제보한 구간은 목록에<br>U 표시로 보여요',
      cta: '제보하기', go: { href: 'pages/report.html' } },
    { id: 'trust', theme: 'blue', art: 'doc',
      title: '데이터 출처와<br>한계를 공개해요',
      sub: '어떤 데이터를 쓰는지,<br>무엇이 한계인지 확인해요',
      cta: '데이터 안내 보기', go: { info: true, href: 'pages/data.html' } }
  ];

  /* ───────── 그림 (모두 직접 그린 선 그림 · 장식이라 스크린리더에는 숨김) ───────── */
  const ART = {
    routes: () => `<svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <path class="a-soft" d="M22 96 L98 24" stroke-dasharray="3 6"/>
      <circle class="a-hz-f" cx="60" cy="60" r="7"/><circle class="a-hz-o" cx="60" cy="60" r="13"/>
      <path class="a-ink draw" pathLength="1" d="M22 96 C20 70 30 40 58 32 C78 27 90 30 98 24"/>
      <circle class="a-ink-f" cx="22" cy="96" r="6"/><circle class="a-ring" cx="98" cy="24" r="8"/><circle class="a-ink-f" cx="98" cy="24" r="3"/></svg>`,
    steps: () => `<svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <path class="a-soft" d="M26 94 H50 V62 H72 V30 H94"/>
      <g transform="translate(26 94)"><circle class="a-ink-f" r="13"/><path class="a-glyph" d="M-6 -3H5M2 -6 5 -3 2 0M6 4H-5M-2 1 -5 4-2 7"/></g>
      <g transform="translate(61 62)"><circle class="a-ink-f" r="13"/><path class="a-glyph" d="M-8 0C-5 -6 5 -6 8 0 5 6 -5 6 -8 0Z"/><circle class="a-glyph" r="2.2"/></g>
      <g transform="translate(94 30)"><circle class="a-ink-f" r="13"/><path class="a-glyph-f" d="M-3 -6V6L6 0Z"/></g></svg>`,
    dots: () => `<svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <path class="a-soft" d="M14 40H106M14 78H106M40 14V106M82 14V106" opacity=".55"/>
      <circle cx="30" cy="30" r="6" fill="#16a34a"/><circle cx="58" cy="26" r="5" fill="#facc15"/><circle cx="92" cy="34" r="7" fill="#f59e0b"/>
      <circle cx="26" cy="62" r="5" fill="#facc15"/><circle cx="62" cy="58" r="11" fill="#ef4444"/><circle cx="96" cy="70" r="6" fill="#f59e0b"/>
      <circle cx="40" cy="94" r="7" fill="#f59e0b"/><circle cx="76" cy="96" r="5" fill="#16a34a"/><circle cx="104" cy="98" r="4" fill="#facc15"/></svg>`,
    bars: S => {
      const v = S && S.top.length >= 3 ? S.top.map(t => t[1]) : [90, 64, 44], m = Math.max(...v) || 1;
      const h = v.map(x => Math.round(22 + 70 * x / m));
      return `<svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <path class="a-soft" d="M14 104H106"/>
      <rect class="a-acc-f" x="20" y="${104 - h[0]}" width="22" height="${h[0]}" rx="6"/>
      <rect class="a-acc-f" opacity=".6" x="49" y="${104 - h[1]}" width="22" height="${h[1]}" rx="6"/>
      <rect class="a-acc-f" opacity=".32" x="78" y="${104 - h[2]}" width="22" height="${h[2]}" rx="6"/></svg>`;
    },
    pin: () => `<svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <ellipse class="a-soft-f" cx="58" cy="106" rx="24" ry="5" opacity=".5"/>
      <path class="a-ink-f" d="M58 104C58 104 28 78 28 54a30 30 0 0 1 60 0C88 78 58 104 58 104Z"/>
      <circle class="a-bg-f" cx="58" cy="54" r="11"/>
      <circle class="a-hz-f" cx="94" cy="26" r="13"/><path class="a-plus" d="M94 20V32M88 26H100"/></svg>`,
    doc: () => `<svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <rect class="a-ink-o" x="26" y="14" width="62" height="84" rx="10"/>
      <path class="a-soft" d="M40 36H74M40 52H74M40 68H60"/>
      <circle class="a-ink-f" cx="86" cy="88" r="17"/><path class="a-glyph" d="M78 88l6 6 11-12"/></svg>`
  };

  const I = {
    chev: '<svg class="ico s" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
    prev: '<svg class="ico s" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>',
    next: '<svg class="ico s" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
    pause: '<svg class="ico s" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg>',
    play: '<svg class="ico s" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7Z"/></svg>'
  };

  /* ───────── 만들기 ───────── */
  const track = root.querySelector('.bn-track'), dotsBox = root.querySelector('.bn-dots');
  const btnPrev = root.querySelector('#bnPrev'), btnNext = root.querySelector('#bnNext'), btnPlay = root.querySelector('#bnPlay');
  const N = BANNERS.length, REDUCE = matchMedia('(prefers-reduced-motion: reduce)');
  const val = (v, S) => typeof v === 'function' ? v(S) : v;
  let S = null;

  track.innerHTML = BANNERS.map((b, i) => `<a class="bn-slide" data-theme="${b.theme}" data-id="${b.id}" role="group" aria-roledescription="slide" aria-label="${i + 1} / ${N}" href="${b.go.href}"${b.go.info ? ' data-info' : ''}${b.go.focus ? ` data-focus="${b.go.focus}"` : ''}>
      <span class="bn-txt"><b class="bn-title"></b><span class="bn-sub"></span><span class="bn-cta">${b.cta}${I.chev}</span></span>
      <span class="bn-art" aria-hidden="true"></span></a>`).join('');
  dotsBox.innerHTML = BANNERS.map((b, i) => `<button type="button" class="bn-dot" aria-label="${i + 1}번째 배너로 이동"><i></i></button>`).join('');
  const slides = [...track.children], dots = [...dotsBox.children];

  function paint() {                                          // 문구·그림 채우기 (데이터가 오면 한 번 더)
    BANNERS.forEach((b, i) => {
      const el = slides[i];
      el.querySelector('.bn-title').innerHTML = val(b.title, S);
      el.querySelector('.bn-sub').innerHTML = val(b.sub, S);
      if (b.art === 'bars' || !el.querySelector('.bn-art').firstChild) el.querySelector('.bn-art').innerHTML = ART[b.art](S);
    });
  }
  paint();

  /* ───────── 동작 ───────── */
  let idx = 0, userPaused = REDUCE.matches, timer = null, t0 = 0, left = DUR;
  const holds = new Set(), seen = new Set();
  const emit = (type, i) => document.dispatchEvent(new CustomEvent('sd:banner', { detail: { id: BANNERS[i].id, type, index: i } }));
  const step = () => slides.length > 1 ? slides[1].offsetLeft - slides[0].offsetLeft : track.clientWidth;
  const shouldRun = () => !userPaused && holds.size === 0;

  function sync() {                                           // 타이머와 표시를 지금 상태에 맞춘다
    const run = shouldRun();
    if (run && !timer) { t0 = performance.now(); timer = setTimeout(auto, left); }
    else if (!run && timer) { clearTimeout(timer); timer = null; left = Math.max(700, left - (performance.now() - t0)); }
    root.classList.toggle('is-auto', !userPaused);
    root.classList.toggle('is-held', !run);
    track.setAttribute('aria-live', run ? 'off' : 'polite');
    btnPlay.innerHTML = userPaused ? I.play : I.pause;
    btnPlay.setAttribute('aria-label', userPaused ? '자동 넘김 시작' : '자동 넘김 멈추기');
    btnPlay.setAttribute('aria-pressed', userPaused ? 'true' : 'false');
  }
  function restart() {                                        // 새 장이 되면 시간과 진행 표시를 처음부터
    clearTimeout(timer); timer = null; left = DUR;
    const cur = dots[idx].firstElementChild; cur.style.animation = 'none'; void cur.offsetWidth; cur.style.animation = '';
    sync();
  }
  function mark() {
    slides.forEach((s, i) => { const on = i === idx; s.inert = !on; s.setAttribute('aria-hidden', on ? 'false' : 'true'); s.tabIndex = on ? 0 : -1; });
    dots.forEach((d, i) => { if (i === idx) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
    root.dataset.i = idx;
    if (!seen.has(idx)) { seen.add(idx); emit('view', idx); }
  }
  function go(i) {
    i = (i + N) % N;
    const far = Math.abs(i - idx) > 1; idx = i;
    const x = i * step();
    if (REDUCE.matches) track.scrollTo({ left: x, behavior: 'auto' });
    else if (far) { track.classList.add('bn-fade'); setTimeout(() => { track.scrollTo({ left: x, behavior: 'auto' }); track.classList.remove('bn-fade'); }, 150); }
    else track.scrollTo({ left: x, behavior: 'smooth' });
    mark(); restart();
  }
  function auto() { timer = null; go(idx + 1); }

  btnPrev.addEventListener('click', () => go(idx - 1));
  btnNext.addEventListener('click', () => go(idx + 1));
  btnPlay.addEventListener('click', () => { userPaused = !userPaused; left = DUR; restart(); });
  dots.forEach((d, i) => d.addEventListener('click', () => go(i)));

  let settle = null;                                          // 손으로 밀어서 멈춘 자리에 맞춰 현재 장을 갱신
  track.addEventListener('scroll', () => {
    clearTimeout(settle);
    settle = setTimeout(() => { const j = Math.max(0, Math.min(N - 1, Math.round(track.scrollLeft / step()))); if (j !== idx) { idx = j; mark(); restart(); } }, 110);
  }, { passive: true });

  /* 잠시 멈춤 조건 */
  const hold = k => { holds.add(k); sync(); }, free = k => { holds.delete(k); sync(); };
  root.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hold('hover'); });
  root.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') free('hover'); });
  root.addEventListener('focusin', e => { if (e.target.matches && e.target.matches(':focus-visible')) hold('focus'); });
  root.addEventListener('focusout', e => { if (!root.contains(e.relatedTarget)) free('focus'); });
  let tt = null;
  root.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { clearTimeout(tt); hold('touch'); } });
  ['pointerup', 'pointercancel'].forEach(t => root.addEventListener(t, e => { if (e.pointerType !== 'mouse') { clearTimeout(tt); tt = setTimeout(() => free('touch'), 1500); } }));
  document.addEventListener('visibilitychange', () => document.hidden ? hold('hidden') : free('hidden'));
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? free('offscreen') : hold('offscreen')); }, { threshold: .35 }).observe(root);

  root.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(idx - 1); } else if (e.key === 'ArrowRight') { e.preventDefault(); go(idx + 1); }
  });
  track.addEventListener('click', e => {
    const a = e.target.closest('.bn-slide'); if (!a) return;
    emit('click', slides.indexOf(a));
    const f = a.dataset.focus;
    if (f) { e.preventDefault(); const el = document.querySelector(f); if (el) { el.scrollIntoView({ block: 'center', behavior: REDUCE.matches ? 'auto' : 'smooth' }); el.focus({ preventScroll: true }); } }
  });
  addEventListener('resize', () => track.scrollTo({ left: idx * step(), behavior: 'auto' }));
  REDUCE.addEventListener && REDUCE.addEventListener('change', e => { if (e.matches) { userPaused = true; sync(); } });

  mark(); sync();

  /* 홈이 데이터를 불러오면 숫자를 채운다 (rows = loadHazards 결과) */
  window.SDBanner = {
    update(rows) {
      rows = (rows || []).filter(s => s.source !== 'user' && s.accidentCount != null && s.accidentCount !== '');
      if (!rows.length) { S = null; paint(); return; }
      const by = {};
      rows.forEach(s => { const g = guOf(s); if (g !== '구 정보 없음') by[g] = (by[g] || 0) + Number(s.accidentCount); });
      const y = typeof DATA_STATUS !== 'undefined' && DATA_STATUS.year, f = typeof DATA_STATUS !== 'undefined' && DATA_STATUS.yearFrom;
      S = { sites: rows.length, top: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 3), range: y && f ? `${f}–${y}` : '' };
      paint();
    }
  };
})();
