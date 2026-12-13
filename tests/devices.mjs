/* devices.mjs — 여러 기기 크기(폰 12종·태블릿·노트북·가로 모드)에서 하단 탭바/하단 막대가 화면 아래에 붙는지, 끝까지 스크롤해도 내용이 가려지지 않는지, 가로로 넘치지 않는지 확인한다.  실행: npm run test:devices */
import { chromium } from 'playwright'; import http from 'http'; import fs from 'fs'; import path from 'path';
import { fileURLToPath } from 'url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');   // 이 파일이 있는 프로젝트 폴더 (경로 고정 없음)
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';const f=path.join(root,p);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end()}const t={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'}[path.extname(f)]||'application/octet-stream';r.setHeader('content-type',t+';charset=utf-8');r.end(fs.readFileSync(f))}).listen(0);
await new Promise(r=>srv.on('listening',r));
const B=`http://127.0.0.1:${srv.address().port}/`;
const DEV={ 'iPhone SE(1)':[320,568],'iPhone SE(3)':[375,667],'iPhone 12 mini':[360,780],'iPhone 16':[393,852],'iPhone 16 Pro Max':[440,956],'Galaxy S8':[360,740],'Galaxy S23 Ultra':[412,915],'Pixel 7':[412,915],'Galaxy Fold 접힘':[280,653],'가로 모드(폰)':[844,390],'iPad mini':[768,1024],'노트북':[1280,720] };
const PAGES=['index.html','pages/route.html','pages/list.html','pages/stats.html','pages/my.html','pages/data.html','pages/report.html','pages/signup.html','pages/admin.html'];
const b=await chromium.launch(); const bad=[]; let n=0;
for (const [name,[w,h]] of Object.entries(DEV)) {
  const c=await b.newContext({viewport:{width:w,height:h},isMobile:w<700,hasTouch:w<700,serviceWorkers:'block'}); const p=await c.newPage();
  await p.route(/unpkg|openstreetmap/,r=>r.abort());
  for (const u of PAGES) {
    await p.goto(B+u); await p.waitForTimeout(450);
    await p.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight)); await p.waitForTimeout(150);
    const r=await p.evaluate(()=>{ const tb=document.querySelector('.tabbar'); const vv=innerHeight; const tr=tb&&tb.getBoundingClientRect();
      const de=document.documentElement; const main=document.querySelector('main')||document.body;
      // 마지막으로 보이는 콘텐츠의 아래 끝
      const kids=[...main.querySelectorAll('*')].filter(e=>{const s=getComputedStyle(e);const b=e.getBoundingClientRect();return b.height>0&&b.width>0&&s.visibility!=='hidden'&&s.position!=='fixed'&&!e.closest('[hidden],.modal,.sheet,.offline,.totop,.toast')});
      const last=Math.max(...kids.map(e=>e.getBoundingClientRect().bottom));
      return { tb: !!tb, tbBottom: tr&&Math.round(tr.bottom), tbTop: tr&&Math.round(tr.top), vv, hOverflow: de.scrollWidth>de.clientWidth+1, tabsW:[...document.querySelectorAll('.tabbar a')].map(a=>a.scrollWidth>a.clientWidth+1), lastBottom: Math.round(last), canScroll: de.scrollHeight>vv+1, atBottom: Math.round(scrollY+vv)>=de.scrollHeight-2 }; });
    n++;
    const issues=[];
    if(!r.tb) { const cta=await p.evaluate(()=>{const c=document.querySelector('.cta-bar');return c&&Math.round(c.getBoundingClientRect().bottom)===innerHeight}); if(cta===false) issues.push('하단 막대가 화면 아래에 붙지 않음'); }
    else { if (r.tbBottom!==r.vv) issues.push(`탭바가 화면 아래에 붙지 않음(${r.tbBottom}/${r.vv})`); if (r.lastBottom>r.tbTop+1 && r.canScroll) issues.push(`끝까지 스크롤해도 내용이 탭바에 가려짐(${r.lastBottom}>${r.tbTop})`); if (r.tabsW.some(Boolean)) issues.push('탭 글자 넘침'); }
    if(r.hOverflow) issues.push('가로 넘침');
    if(r.canScroll && !r.atBottom) issues.push('끝까지 스크롤 안 됨');
    if(issues.length) bad.push(`${name} ${w}x${h} ${u}: ${issues.join(', ')}`);
  }
  await c.close();
}
console.log(`검사 ${n}건 · 문제 ${bad.length}건`); bad.forEach(x=>console.log(' -',x));
if (bad.length) process.exitCode = 1;
await b.close(); srv.close();
