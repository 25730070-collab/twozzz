/* suggest.js — 장소 자동완성 (카카오 로컬 키워드 검색). 키가 없거나 검색이 실패하면 조용히 아무것도 보여 주지 않는다.
   후보를 고르면 이름을 입력창에 넣고, 그 장소의 좌표를 기억해 두었다가 경로를 만들 때 쓴다 (route-api.js 의 rememberPlace). */
function attachSuggest(input, { onPick } = {}) {
  const host = input.closest('.fld'); if (!host) return;
  const ul = document.createElement('ul'); ul.className = 'sug'; ul.id = 'sug-' + input.id; ul.setAttribute('role', 'listbox'); ul.hidden = true; host.appendChild(ul);
  input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-controls', ul.id); input.setAttribute('aria-expanded', 'false');
  let items = [], act = -1, seq = 0, timer = null, picking = false;

  const close = () => { ul.hidden = true; act = -1; input.setAttribute('aria-expanded', 'false'); };
  const paint = () => {
    ul.innerHTML = items.map((it, i) => `<li role="option" data-i="${i}" aria-selected="${i === act}" class="${i === act ? 'on' : ''}"><b>${esc(it.name)}</b><span>${esc(it.addr)}</span></li>`).join('');
  };
  const open = () => { paint(); ul.hidden = false; input.setAttribute('aria-expanded', 'true'); };
  /* 후보가 없을 때 : 없음(결과 없음)과 실패(서비스 연결 안 됨)를 구분해 한 줄 안내를 보여 준다 (고를 수는 없다) */
  const note = (cls, text) => { items = []; act = -1; ul.innerHTML = `<li class="sug-msg ${cls}" role="status" aria-live="polite">${text}</li>`; ul.hidden = false; input.setAttribute('aria-expanded', 'false'); };
  const pick = i => {
    const it = items[i]; if (!it) return;
    picking = true; input.value = it.name; rememberPlace(it.name, it.ll); close();
    input.dispatchEvent(new Event('input', { bubbles: true })); picking = false;     // 버튼 활성 상태 등을 갱신
    if (onPick) onPick(it);
  };

  input.addEventListener('input', () => {
    if (picking) return;
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 2 || q === '내 위치') return close();
    timer = setTimeout(async () => {
      const my = ++seq; let r = [], failed = false;
      try { r = await searchPlaces(q); } catch (e) { failed = true; console.warn('장소 검색 실패:', e.message); }
      if (my !== seq) return;                                                         // 더 새로운 입력이 있으면 이전 결과는 버린다
      items = r; act = -1;
      if (items.length) open();
      else if (failed) note('fail', '장소 검색에 연결하지 못했어요. 입력한 이름으로 바로 검색할 수 있어요');
      else if (typeof CONFIG !== 'undefined' && CONFIG.KAKAO_REST_KEY) note('none', `‘${esc(q)}’ 검색 결과가 없어요. 동·건물·역 이름으로 다시 입력해 보세요`);
      else close();                                                                   // 장소 검색 키가 없으면 조용히 닫는다 (자동완성 없이 쓰는 모드)
    }, 250);
  });
  input.addEventListener('keydown', e => {
    if (ul.hidden || !items.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); act = (act + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; paint(); }
    else if (e.key === 'Enter' && act >= 0) { e.preventDefault(); e.stopImmediatePropagation(); pick(act); }   // 후보를 고른 Enter는 '경로 비교 시작'으로 넘어가지 않게
    else if (e.key === 'Escape') { e.preventDefault(); close(); }          // 목록만 닫는다 (type=search 의 Esc 기본 동작은 입력 내용을 지워 버리므로 막는다)
  }, true);
  ul.addEventListener('pointerdown', e => { const li = e.target.closest('li:not(.sug-msg)'); if (!li) return; e.preventDefault(); pick(Number(li.dataset.i)); });   // 입력창이 포커스를 잃기 전에 처리
  input.addEventListener('blur', () => setTimeout(close, 150));
}

/* 경로 입력 폼 공통 (홈·경로 찾기) : 자동완성 · 지우기(×) · 출발/도착 바꾸기 · 같은 장소 오류 · 검색 버튼 활성/로딩 */
function setupRouteForm() {
  const ro = $('#ro'), rd = $('#rd'), go = $('#goRoute'), err = $('#routeErr'), swap = $('#swapRoute');
  const showErr = m => { err.textContent = m || ''; err.hidden = !m; [ro, rd].forEach(el => el.setAttribute('aria-invalid', m ? 'true' : 'false')); };
  const same = () => ro.value.trim() && ro.value.trim() === rd.value.trim();
  const sync = () => {
    showErr(same() ? '출발지와 도착지가 같아요. 다른 장소를 입력해 주세요.' : '');
    go.disabled = !(ro.value.trim() && rd.value.trim()) || !!same();
    [ro, rd].forEach(el => { const x = el.parentNode.querySelector('.clr'); if (x) x.hidden = !el.value; });
  };
  [ro, rd].forEach(el => {
    const x = document.createElement('button'); x.type = 'button'; x.className = 'clr'; x.hidden = true; x.setAttribute('aria-label', (el === ro ? '출발지' : '도착지') + ' 지우기');
    x.innerHTML = '<svg class="ico s" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    x.addEventListener('click', () => { el.value = ''; sync(); el.focus(); });
    el.parentNode.appendChild(x);
    el.addEventListener('input', sync);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && !go.disabled) go.click(); });
  });
  attachSuggest(ro, { onPick: () => { if (!rd.value.trim()) rd.focus(); } }); attachSuggest(rd);
  swap.addEventListener('click', () => { [ro.value, rd.value] = [rd.value, ro.value]; sync(); });
  $('#useMe').addEventListener('click', () => { ro.value = '내 위치'; sync(); rd.focus(); });
  go.addEventListener('click', () => {
    if (go.disabled) return;
    go.disabled = true; go.classList.add('busy'); go.textContent = '경로 찾는 중…';
    location.href = `${BASE}compare.html?${pair(ro.value.trim(), rd.value.trim())}`;
  });
  window.addEventListener('pageshow', () => { go.classList.remove('busy'); go.textContent = '경로 검색'; sync(); });   // 뒤로가기로 돌아왔을 때 버튼 복구
  sync();
}
