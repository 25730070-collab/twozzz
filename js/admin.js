/* admin.js — 관리자 화면. 서버(server/)의 /api/admin/* 만 쓴다. 토큰은 이 탭의 sessionStorage 에만 두어 탭을 닫으면 로그아웃된다. */
const AK = 'sd_admin';
const getA = () => { try { return sessionStorage.getItem(AK); } catch { return null; } };
const setA = v => { try { v ? sessionStorage.setItem(AK, v) : sessionStorage.removeItem(AK); } catch {} };
const fmtFull = ms => { if (!ms) return '-'; const d = new Date(ms), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
async function adm(method, path, body) {
  const headers = { 'Content-Type': 'application/json' }, t = getA(); if (t) headers.Authorization = 'Bearer ' + t;
  let res; try { res = await fetch(apiBase() + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(12000) }); }
  catch { throw Object.assign(new Error('서버에 연결하지 못했어요'), { code: 'network' }); }
  let j = null; try { j = await res.json(); } catch {}
  if (!res.ok || !j || j.ok === false) throw Object.assign(new Error((j && j.message) || '요청을 처리하지 못했어요'), { code: (j && j.error) || 'http_' + res.status, status: res.status });
  return j;
}
const show = (loggedIn) => { $('#loginBox').hidden = loggedIn; $('#admBody').hidden = !loggedIn; };
const off = msg => { $('#loginBox').hidden = true; $('#admBody').hidden = true; $('#admOff').classList.add('on'); $('#admOff').innerHTML = emptyState({ title: msg, tips: ['서버(server/)를 실행하고 .env 에 ADMIN_ID·ADMIN_PASSWORD 를 정해야 쓸 수 있어요', 'GitHub Pages 만 쓰는 경우에는 관리자 기능이 없어요'], actions: [{ id: 'admRetry', label: '다시 확인' }] }); };

const RL = n => `<span class="bg r${n}">${riskIcon(n)}${RISK_NAME[n] || n}</span>`;
function paint(sum, users, reps) {
  $('#admAt').textContent = `서버 시각 ${fmtFull(sum.serverTime)}`;
  $('#admKpi').innerHTML = [['회원', sum.users + '명'], ['최근 7일 가입', sum.usersWeek + '명'], ['제보', sum.reports + '건'], ['최근 검색', sum.recents + '건'], ['로그인 중', sum.sessions + '명'], ['서버 위험 구간', sum.segments + '곳']]
    .map(([k, v]) => `<div class="kpi"><span class="mu">${k}</span><b>${v}</b></div>`).join('');
  $('#admSys').innerHTML = `<p>DB: ${sum.db === 'mysql' ? 'MySQL' : 'SQLite(개발용)'} · 메일: ${sum.mail === 'smtp' ? '실제 발송(SMTP)' : '발송 안 함(터미널 출력)'}</p>
    <p>마지막 데이터 동기화: ${sum.lastBatch ? `${fmtFull(sum.lastBatch.ranAt)} · 추가 ${sum.lastBatch.added} · 삭제 ${sum.lastBatch.removed} · 변경 ${sum.lastBatch.changed} · ${sum.lastBatch.applied ? '반영함' : '미리보기만'}` : '기록 없음'}</p>`;
  $('#admUsers').innerHTML = users.length ? users.map(u => `<div class="card plain"><div><b>${esc(u.nickname)}</b><p class="mu" style="white-space:normal">${esc(u.email)} · 가입 ${fmtFull(u.createdAt)}<br>마지막 로그인 ${fmtFull(u.lastLoginAt)} · 제보 ${u.reports}건</p></div>
    <button class="chip" data-del="user" data-id="${esc(u.uid)}" data-name="${esc(u.nickname)}">삭제</button></div>`).join('') : '<p class="mu">가입한 회원이 없어요</p>';
  $('#admReports').innerHTML = reps.length ? reps.map(r => `<div class="card plain"><div><b>${roadHtml(r.roadName)}</b><p class="mu" style="white-space:normal">${esc(r.address)} · ${r.accidentCount == null ? '건수 없음' : r.accidentCount + '건'} · ${esc(r.by)} · ${fmtFull(r.createdAt)}</p></div>
    <span class="tags">${RL(r.riskLevel)}</span><button class="chip" data-del="report" data-id="${esc(r.id)}" data-name="${esc(r.roadName)}">삭제</button></div>`).join('') : '<p class="mu">등록된 제보가 없어요</p>';
}
async function load() {
  try {
    const [s, u, r] = await Promise.all([adm('GET', '/api/admin/summary'), adm('GET', '/api/admin/users'), adm('GET', '/api/admin/reports')]);
    show(true); paint(s, u.users, r.reports);
  } catch (e) {
    if (e.code === 'admin_off') return off('관리자 기능이 꺼져 있어요');
    if (e.code === 'network') return off('서버에 연결하지 못했어요');
    setA(null); show(false);
    if (e.status && e.status !== 401) { $('#admErr').textContent = e.message; $('#admErr').hidden = false; }
  }
}
$('#admForm').addEventListener('submit', async e => {
  e.preventDefault();
  const go = $('#admGo'), err = $('#admErr'); err.hidden = true;
  if (!$('#admId').value.trim() || !$('#admPw').value) { err.textContent = '아이디와 비밀번호를 입력해 주세요'; err.hidden = false; return; }
  go.disabled = true; go.textContent = '확인 중…';
  try { const r = await adm('POST', '/api/admin/login', { id: $('#admId').value.trim(), password: $('#admPw').value }); setA(r.token); $('#admPw').value = ''; await load(); }
  catch (x) {
    if (x.code === 'admin_off') off('관리자 기능이 꺼져 있어요'); else if (x.code === 'network') off('서버에 연결하지 못했어요');
    else { err.textContent = x.message; err.hidden = false; }
  } finally { go.disabled = false; go.textContent = '로그인'; }
});
$('#admOut').addEventListener('click', () => { setA(null); show(false); });

let pending = null;
const closeM = () => $('#admModal').classList.remove('on');
document.addEventListener('click', async e => {
  const d = e.target.closest('[data-del]');
  if (d) {
    pending = d.dataset; const u = d.dataset.del === 'user';
    $('#admModalT').textContent = u ? `'${d.dataset.name}' 회원을 삭제할까요?` : `'${d.dataset.name}' 제보를 삭제할까요?`;
    $('#admModalP').textContent = u ? '이 회원의 제보·최근 검색·로그인 정보가 모두 삭제돼요. 되돌릴 수 없어요.' : '되돌릴 수 없어요.';
    $('#admModal').classList.add('on'); $('#admNo').focus(); return;
  }
  if (e.target.id === 'admNo' || e.target.id === 'admModal') closeM();
  if (e.target.id === 'admRetry') location.reload();
  if (e.target.id === 'admYes' && pending) {
    const { del, id } = pending; pending = null; e.target.disabled = true;
    try { await adm('DELETE', `/api/admin/${del === 'user' ? 'users' : 'reports'}/${encodeURIComponent(id)}`); toast('삭제했어요'); closeM(); await load(); }
    catch (x) { toast(x.message); closeM(); if (x.status === 401) { setA(null); show(false); } }
    finally { e.target.disabled = false; }
  }
});
addEventListener('keydown', e => { if (e.key === 'Escape') closeM(); });

/* 서버가 있고 관리자 기능이 켜져 있는지 먼저 확인한다 (apiBase 가 비어 있으면 같은 주소의 서버) */
fetch(apiBase() + '/api/health', { signal: AbortSignal.timeout(6000) }).then(r => r.json()).then(h => {
  if (!h || h.service !== 'safe-drive') throw 0;
  if (!h.admin) return off('관리자 기능이 꺼져 있어요');
  if (getA()) load(); else show(false);
}).catch(() => off('서버에 연결하지 못했어요'));
