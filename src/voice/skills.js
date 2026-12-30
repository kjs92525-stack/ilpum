/* ================= 비서가 할 수 있는 일 (2026-12-30 사용자: "비서로 할 수 있는 모든 기능 넣어줘") =================
   보기: 남은 자리·예약 수·예약 찾기·안 온 손님·예약금·출근/휴무·웨이팅·브리핑
   바꾸기: 예약 넣기·시간/인원/날짜/테이블 변경·메모·취소·노쇼·도착·입금확인·반환완료·웨이팅 추가/입장
   예약을 바꾸는 말은 '바꿀 내용'을 보여 주고 눌러야 저장(도착·웨이팅은 바로 하고 되돌리기). 급여·매출은 말로 답하지 않음(옆에서 들을 수 있음), 휴무 바꾸기·문자 보내기는 안 함 */
const isCxlAny=x=>!x.deleted&&(/취소|노쇼/.test(x.tnote||'')||/노쇼|취소(?!\s*(불가|시|하면|하실|할\s*경우|규정|수수료|안내))/.test(x.req||''));
/*DEPCORE*/
const SCH=(()=>{ /*SCHCORE*/
  return {buildD,resolve,shLbl}; })();
const todayK=()=>ds(new Date()), plusK=(k,n)=>{ const d=new Date(k+'T00:00'); d.setDate(d.getDate()+n); return ds(d); }, nowMin=()=>{ const n=new Date(); return n.getHours()*60+n.getMinutes(); };
const nmz=s=>String(s||'').replace(/\s+/g,'');
const card=(h,b)=>`<div class="card"><h2>${h}</h2>${b}</div>`, para=t=>`<div class="pp">${t}</div>`;
const tbl=x=>{ const t=x.tables||[]; if(!t.length) return '테이블 미정'; return tabT(t.map(String)); };
const resRow=(x,d)=>`<div class="rs"><b>${esc(x.time)}</b><span>${d?`<i>${dLbl(d)}</i>`:''}${esc(x.name)} ${esc(x.pp)}명${x.done?' · 도착':''}${x.phone?` <a href="tel:${esc(String(x.phone).replace(/\D/g,''))}">${esc(x.phone)}</a>`:''}${x.req?`<em>${esc(x.req)}</em>`:''}</span><small>${esc(tbl(x))}</small></div>`;
const byTime=(a,b)=>(mins(a.time)??0)-(mins(b.time)??0);
// 화면에 답 보여 주기: 늦게 온 옛 답이 새 답을 덮지 않게 번호(SEQ) 확인
function screen(){ PEND=null; const my=++SEQ, said=SAID; return (h,on)=>{ if(my!==SEQ) return false; main(`<p class="said">“${esc(said)}”</p>${h}<button class="again" id="bk">${DR?'하던 예약으로 돌아가기':'처음으로'}</button>`); foot(); $('#bk').onclick=()=>DR?draw():home(); if(on) on(); return true; }; }
async function guard(out,fn){ out('<p class="tip">찾아보는 중…</p>'); try{ await fn(); }catch(e){ if(e.auth) return needLogin(); out(card('불러오지 못했어요',para('인터넷을 확인하고 다시 말해 주세요.'))); } }

/* ---- 앞으로 60일 예약(이름 찾기·예약금용, 2분 기억) ---- */
let RNG={};
async function range(){ const c=RNG[SID]; if(c&&Date.now()-c.at<120000) return c.L; const a=todayK();
  const r=await fx(`/rest/v1/res_days?store_id=eq.${SID}&id=gte.${a}&id=lte.${plusK(a,60)}&select=id,data&order=id`); if(!r.ok) throw Object.assign(new Error('HTTP '+r.status),{auth:r.status===401});
  const L=[]; (await r.json()).forEach(row=>((row.data&&row.data.items)||[]).forEach(x=>{ if(x&&!x.deleted) L.push({d:row.id,x}); })); RNG[SID]={at:Date.now(),L}; return L; }
const forget=()=>{ DAY={}; RNG={}; };
// 말한 문장에 이름이 들어 있는 예약 찾기 (긴 이름 먼저: '김철'·'김철수'가 있으면 김철수)
async function findRes(s,d){ const z=nmz(s); let L=(await range()).filter(o=>!isCxlAny(o.x)&&nmz(o.x.name).length>=2&&z.includes(nmz(o.x.name))); const mx=Math.max(0,...L.map(o=>nmz(o.x.name).length)); L=L.filter(o=>nmz(o.x.name).length===mx); return d?L.filter(o=>o.d===d):L; }

/* ---- 예약 하나 바꾸기 + 되돌리기 ---- */
async function mutate(d,id,mut){ let before=null, after=null;
  await change(d,L=>{ const i=L.findIndex(x=>x.id===id); if(i<0||L[i].deleted) throw new Error('예약이 지워졌거나 바뀌었어요. 다시 찾아 주세요'); before=JSON.parse(JSON.stringify(L[i])); after=JSON.parse(JSON.stringify(L[i])); mut(after); after.u=Math.max(Date.now(),(+before.u||0)+1); L[i]=after; return L; });
  forget(); return {after,undo:()=>change(d,L=>{ const i=L.findIndex(x=>x.id===id); if(i<0||L[i].u!==after.u) throw new Error('그 뒤에 또 바뀐 예약이라 되돌리지 않았어요'); L[i]={...before,u:after.u+1}; return L; }).then(forget)}; }
function doneCard(title,body,undo){ const out=screen(); out(card(title,body+(undo?'<div class="btns"><button id="un">되돌리기</button></div>':'')),()=>{ if(undo) $('#un').onclick=async e=>{ const b=e.target; if(BUSY) return; BUSY=true; b.disabled=true; try{ await undo(); BUSY=false; screen()(card('되돌렸어요',para('원래대로 돌려놨어요.'))); }catch(x){ BUSY=false; b.disabled=false; if(x.auth) return needLogin(); toast(errT(x)); } }; }); }
const errT=e=>/fetch|HTTP/i.test(e.message||'')?'인터넷 연결을 확인해 주세요':e.message||'저장하지 못했어요';
async function run1(btn,fn){ if(BUSY) return; BUSY=true; const t=btn&&btn.textContent; if(btn){ btn.disabled=true; btn.textContent='저장 중…'; } try{ await fn(); BUSY=false; }catch(e){ BUSY=false; if(btn&&btn.isConnected){ btn.disabled=false; btn.textContent=t; } if(e.auth) return needLogin(); if(btn) toast(errT(e)); else screen()(card('못 했어요',para(esc(errT(e))))); } }
// 바꿀 예약 고르기 → 하나면 바로, 여러 개면 목록에서
async function pick(s,d,then,empty){ const out=screen(); await guard(out,async()=>{ const L=await findRes(s,d);
    if(!L.length){ const n=voiceName(s); return out(card('예약을 못 찾았어요',para(`${n?`${esc(n)}님 예약이 `:'말한 이름의 예약이 '}${d?dLbl(d)+'에':'앞으로 60일 안에'} 없어요.<br>${esc(empty||'예약에 적힌 이름과 날짜를 같이 말해 주세요.')}`))); }
    if(L.length===1) return then(L[0]);
    out(card('어느 예약인가요?',L.slice(0,10).map((o,i)=>`<button class="pk" data-p="${i}">${resRow(o.x,o.d)}</button>`).join('')),()=>document.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>then(L[+b.dataset.p]))); }); }
const one=(d,x)=>`<div class="when">${esc(x.name)} ${esc(x.pp)}명</div><div class="pp">${dLbl(d)} ${tLbl(x.time||'0:00')} · ${esc(tbl(x))}${x.req?'<br>'+esc(x.req):''}</div>`;
function confirmCard(title,body,label,fn,warn){ const out=screen(); out(card(title,body+`${warn?`<div class="note warn">${warn}</div>`:''}<div class="btns"><button id="no">그만두기</button><button class="go" id="yes">${label}</button></div>`),()=>{ PEND=()=>run1($('#yes'),fn); $('#yes').onclick=()=>PEND&&PEND(); $('#no').onclick=home; }); }
let PEND=null;   // 확인을 기다리는 일 — "응", "저장해줘"라고 말해도 됨

function doCancel(s,d){ const no=/노쇼/.test(s); return pick(s.replace(/예약|취소|노쇼/g,' '),d,o=>confirmCard(no?'노쇼로 적을까요?':'이 예약을 취소할까요?',one(o.d,o.x),no?'노쇼로 적기':'예약 취소',async()=>{ const r=await mutate(o.d,o.x.id,y=>{ y.tnote=((y.tnote||'').trim()+(no?' 노쇼':' 전화 취소')).trim(); }); doneCard(no?'노쇼로 적었어요':'예약을 취소했어요',one(o.d,r.after),r.undo); },depBack(o.x)?'예약금을 받은 예약이에요. 반환할지 확인해 주세요.':'')); }
function doArrive(s){ return pick(s,todayK(),o=>run1(null,async()=>{ if(o.x.done) return screen()(card('이미 도착한 손님이에요',one(o.d,o.x))); const r=await mutate(o.d,o.x.id,y=>{ y.done=true; }); doneCard('도착으로 적었어요',one(o.d,r.after),r.undo); }),'오늘 예약에 적힌 이름으로 말해 주세요.'); }
function doPaid(s,d,back){ return pick(s.replace(/예약금|입금/g,' '),d,o=>{ const x=o.x;
    if(back?!depBack(x):!depNeed(x)) return screen()(card(back?'반환할 예약금이 없어요':'입금 확인할 예약금이 없어요',one(o.d,x)+para('예약 요청사항을 확인해 주세요.')));
    const req=back?String(x.req).replace(/\(\s*입완\s*\)/,'(입완)(반완)'):depDone(x.req);
    confirmCard(back?'예약금을 반환했나요?':'입금을 확인했나요?',one(o.d,x)+`<div class="chg"><span>${esc(x.req)}</span><b>→ ${esc(req)}</b></div>`,back?'반환완료':'입금확인',async()=>{ const r=await mutate(o.d,x.id,y=>{ y.req=back?String(y.req||'').replace(/\(\s*입완\s*\)/,'(입완)(반완)'):depDone(y.req); if(back){ delete y.sms; delete y.sms2; } }); doneCard(back?'반환완료로 적었어요':'입금확인으로 적었어요',one(o.d,r.after),r.undo); }); }); }
// 바꾸기: "내일 김철수 예약 7시로 바꿔줘" — '예약'(없으면 이름) 앞은 찾는 조건, 뒤는 새 값
function doChange(s){ const out=screen(); return guard(out,async()=>{
    const L0=await findRes(s,''), nm=L0.length?L0[0].x.name:'', at=nm?s.indexOf(nm):-1; let k=s.search(/예약(?!금)/); k=k>=0&&k>=at?k+2:at>=0?at+nm.length:0;
    const t=todayK(), pre=voiceParse(s.slice(0,k),t), post=voiceParse(s.slice(k),t); const memo=s.match(/(?:메모|요청\s*사항|요청)(?:에|은|는|으로|로)?\s+(.+?)(?:\s*(?:이라고|라고))?\s*(?:적어|써|넣어|추가|남겨|바꿔).*$/);
    const date0=pre.date&&L0.some(o=>o.d===pre.date)?pre.date:''; await loadLay(); const N={date:post.date||(pre.date&&!date0?pre.date:''),time:post.time,pp:post.pp,phone:post.phone,tables:parseTables(post.tables.join(' ')),auto:post.tmode==='auto'||!!post.kind,kind:post.kind,req:memo?memo[1].trim():post.req};
    if(!(N.date||N.time||N.pp||N.phone||N.tables.length||N.auto||N.req)) return out(card('무엇으로 바꿀지 못 들었어요',para('이렇게 말해 주세요.<br>“내일 김철수 예약 일곱 시로 바꿔줘”')));
    await pick(s,date0,async o=>{ const x=o.x, nd=N.date||o.d, y={...x}; if(N.time) y.time=N.time; if(N.pp) y.pp=N.pp; if(N.phone) y.phone=N.phone; if(N.tables.length) y.tables=N.tables; if(N.req&&!String(x.req||'').includes(N.req)) y.req=[x.req,N.req].filter(Boolean).join(', ');
      // 테이블을 안 말했는데 새 시간에 자리가 찼거나 "자동으로"라고 하면 예약관리 규칙으로 다시 고름
      let warn=''; { const ot=(await dayItems(nd)).filter(z=>z.id!==x.id); if(!N.tables.length&&(N.auto||((x.tables||[]).length&&(nd!==o.d||N.time)&&clash(ot,x.tables.map(String),y.time).length))){ const a=autoPick(ot,{...y,date:nd,kind:N.kind,req:y.req||''}); y.tables=N.auto&&!a.ts.length?x.tables:a.ts; N.setT=1; if(!a.ts.length) warn=N.auto?`${a.why}. 테이블은 그대로 둬요.`:'원래 테이블이 그 시간에 차 있어서 비워 둬요.'; }
        else if((y.tables||[]).length&&(nd!==o.d||N.time||N.tables.length)){ const b=clash(ot,y.tables.map(String),y.time); if(b.length) warn=`같은 테이블에 ${b.map(z=>`${esc(z.time)} ${esc(z.name)}`).join(', ')} 예약이 있어요.`; } }
      if(nd<t) return screen()(card('지난 날짜로는 못 바꿔요',one(o.d,x)));
      const rows=[['날짜',dLbl(o.d),dLbl(nd)],['시간',x.time,y.time],['인원',x.pp+'명',y.pp+'명'],['전화',x.phone||'없음',y.phone],['테이블',tbl(x),tbl(y)],['요청',x.req||'없음',y.req]].filter(r=>r[1]!==r[2]&&r[2]);
      if(!rows.length) return screen()(card('이미 그렇게 되어 있어요',one(o.d,x)));
      confirmCard('이렇게 바꿀까요?',`<div class="when">${esc(x.name)}</div>${rows.map(r=>`<div class="chg"><em>${r[0]}</em><span>${esc(r[1])}</span><b>→ ${esc(r[2])}</b></div>`).join('')}`,'바꾸기',async()=>{
        const put=z=>{ if(N.time) z.time=N.time; if(N.pp) z.pp=N.pp; if(N.phone) z.phone=N.phone; if(N.tables.length||N.setT) z.tables=y.tables; if(N.req&&!String(z.req||'').includes(N.req)) z.req=[z.req,N.req].filter(Boolean).join(', '); };
        if(nd===o.d){ const r=await mutate(o.d,x.id,put); return doneCard('예약을 바꿨어요',one(o.d,r.after),r.undo); }
        // 날짜 옮기기: 새 날짜에 먼저 넣고 옛 날짜 것을 지움(예약관리와 같은 방식). 지우기가 안 되면 새로 넣은 것도 물림
        const day=await fetchDay(o.d), cur=((day&&day.data&&day.data.items)||[]).find(z=>z.id===x.id&&!z.deleted); if(!cur) throw new Error('예약이 지워졌거나 바뀌었어요. 다시 찾아 주세요');
        const nx={...cur,id:uid(),u:Date.now()}; put(nx); const drop=()=>change(nd,A=>A.map(z=>z.id===nx.id?{...z,deleted:true,u:Date.now()}:z));
        await change(nd,A=>A.some(z=>z.id===nx.id)?A:[...A,nx]); let r; try{ r=await mutate(o.d,x.id,z=>{ z.deleted=true; }); }catch(e){ await drop(); throw e; }
        doneCard('예약을 옮겼어요',one(nd,nx),async()=>{ await r.undo(); await drop(); forget(); }); },warn); }); }); }

/* ---- 보기 ---- */
function showLate(){ const out=screen(); return guard(out,async()=>{ const n=nowMin(), L=(await dayItems(todayK())).filter(x=>!x.done&&mins(x.time)!=null&&mins(x.time)<=n&&n-mins(x.time)<=180).sort(byTime);
    out(card('시간이 지났는데 안 온 손님',`<div class="when">${L.length?L.length+'팀':'없어요'}</div>${L.map(x=>resRow({...x,req:`${n-mins(x.time)}분 지남`})).join('')}`)); }); }
function showDep(back){ const out=screen(); return guard(out,async()=>{ const L=await range(), a=L.filter(o=>depNeed(o.x)&&!isCxlAny(o.x)), b=L.filter(o=>depBack(o.x)); const sec=(t,l)=>`<h3>${t} ${l.length}팀</h3>${l.slice(0,12).map(o=>resRow(o.x,o.d)).join('')||''}`;
    out(card('예약금',(back?sec('반환할 것',b)+sec('입금 기다리는 것',a):sec('입금 기다리는 것',a)+sec('반환할 것',b))+'<p class="all">오늘부터 60일까지예요. 지난 것은 예약금 앱에서 볼 수 있어요.</p>')); }); }
let SCHC={};
async function schD(d){ const wk=plusK(d,-8), k=SID+wk, c=SCHC[k]; if(c&&Date.now()-c.at<120000) return c.D; const items={};
  for(let from=0;;from+=990){ const r=await fx(`/rest/v1/sch_items?store_id=eq.${SID}&deleted=eq.false&or=(kind.in.(staff,rule,aw,spot),and(kind.eq.cfg,id.in.(store,positions)),and(kind.eq.dc,id.gte.${wk},id.lt.${plusK(d,24)}))&select=kind,id,data&order=kind,id&limit=1000&offset=${from}`); if(!r.ok) throw Object.assign(new Error('HTTP '+r.status),{auth:r.status===401});
    const a=await r.json(); a.forEach(x=>(items[x.kind]=items[x.kind]||{})[x.id]=x.data); if(a.length<1000) break; }
  const D=SCH.buildD(items,''); SCHC[k]={at:Date.now(),D}; return D; }
const dOf=k=>new Date(k+'T00:00');
function groupPos(D,L,f){ const m={}; L.forEach(x=>(m[x.pos||'기타']=m[x.pos||'기타']||[]).push(f(x))); const o=[...D.positions.map(p=>p.name),'기타']; return o.filter(p=>m[p]).map(p=>`<div class="who"><span>${esc(p)}</span><b>${esc(m[p].join(', '))}</b></div>`).join(''); }
const offOf=(D,R)=>R.offs.filter(o=>!o.missing).map(o=>({...o,pos:(D.staff[o.sid]||{}).pos}));
function showStaff(s,d0){ const out=screen(); return guard(out,async()=>{ const d=d0||todayK();
    if(/바꿔|변경|넣어|추가|빼|등록|옮겨|쉬(?:게|라)|(?:휴무|월차|반차)\s*(?:로\s*)?(?:처리|해)/.test(s)) return out(card('휴무는 근무 스케줄에서 바꿔 주세요',para('월차, 반차, 고정 휴무가 얽혀 있어서 말로는 바꾸지 않아요. 누가 쉬는지는 물어보면 알려줘요.')));
    const D=await schD(d), z=nmz(s), st=Object.values(D.staff).filter(x=>x&&x.active!==false&&nmz(x.name).length>=2&&(z.includes(nmz(x.name))||(nmz(x.name).length===3&&z.includes(nmz(x.name).slice(1))))).sort((a,b)=>b.name.length-a.name.length)[0];
    if(!st&&!Object.keys(D.staff).length) return out(card('근무표를 볼 수 없어요',para('이 매장 근무표에 직원이 없거나 볼 권한이 없어요.')));
    if(st){ const R=k=>SCH.resolve(D,dOf(k)), on=k=>R(k).list.find(x=>x.sid===st.id), of=k=>R(k).offs.find(x=>x.sid===st.id);
      const when=d0?(()=>{ const w=on(d0), f=of(d0); return `<div class="when">${dLbl(d0)}<br>${w?'출근'+(SCH.shLbl(w.sh,D.store)?' · '+esc(SCH.shLbl(w.sh,D.store)):''):f&&!f.missing?'쉬어요':'아직 안 정해졌어요'}</div>`; })():'';
      const off=[]; for(let i=0;i<14;i++){ const k=plusK(todayK(),i), f=of(k); if(f&&!f.missing) off.push(dLbl(k)+(f.reason&&!/^고정휴무$/.test(f.reason)?` ${f.reason}`:'')); }
      return out(card(`${esc(st.name)} 근무`,when+`<h3>앞으로 2주 쉬는 날</h3>${off.length?off.map(x=>`<p class="all">${esc(x)}</p>`).join(''):'<p class="all">없어요</p>'}`)); }
    const R0=SCH.resolve(D,dOf(d)), pos=D.positions.map(q=>q.name).find(q=>q&&s.includes(q)), pf=L=>pos?L.filter(x=>x.pos===pos):L, R={list:pf(R0.list),offs:R0.offs}, off=pf(offOf(D,R0)), miss=R.offs.filter(o=>o.missing).length, wantOn=/출근|근무|일해|나와|나오|(?:주방|홀|직원|알바)\s*(?:에|은|는|이)?\s*(?:몇|누구)/.test(s)&&!/쉬|휴무/.test(s);
    out(card(`${dLbl(d)} ${pos?esc(pos)+' ':''}${wantOn?'출근':'쉬는 사람'}`,wantOn?`<div class="when">${R.list.length}명</div>${groupPos(D,R.list,x=>x.name+(SCH.shLbl(x.sh,D.store)?` ${SCH.shLbl(x.sh,D.store)}`:''))}`:`<div class="when">${off.length?off.length+'명 쉬어요':'쉬는 사람이 없어요'}</div>${groupPos(D,off,o=>o.name+(o.reason&&!/휴무$/.test(o.reason)?`(${o.reason})`:''))}${miss?`<div class="note">이번 주 근무를 아직 안 적은 사람이 ${miss}명 있어요.</div>`:''}`)); }); }
function showBrief(d0){ const out=screen(); return guard(out,async()=>{ const d=d0||todayK(), t=d===todayK(); const [items,D,W]=await Promise.all([dayItems(d),schD(d).catch(e=>{ if(e.auth) throw e; return null; }),t?wlGet().catch(()=>null):null]);
    const S=L=>`${L.length}팀 ${L.reduce((a,x)=>a+ppl(x.pp),0)}명`, L1=items.filter(x=>mins(x.time)!=null&&mins(x.time)<960), L2=items.filter(x=>mins(x.time)==null||mins(x.time)>=960), big=items.filter(x=>ppl(x.pp)>=8).sort(byTime), dep=items.filter(depNeed), nt=items.filter(x=>!(x.tables||[]).length), n=nowMin(), late=t?items.filter(x=>!x.done&&mins(x.time)!=null&&n-mins(x.time)>=0&&n-mins(x.time)<=180):[];
    const off=D?offOf(D,SCH.resolve(D,dOf(d))).map(o=>o.name):null, li=(a,b)=>`<div class="who"><span>${a}</span><b>${b}</b></div>`;
    out(card(`${dLbl(d)} 브리핑`,`<div class="when">예약 ${S(items)}</div>${li('점심',S(L1))}${li('저녁',S(L2))}${isAskRoom(items)?li('룸',S(items.filter(isRoom))):''}${W?li('웨이팅',W.filter(r=>(r.t||r.p)&&!r.done).length+'팀'):''}${off?li('휴무',off.length?esc(off.join(', ')):'없음'):''}`
      +(late.length?`<h3>시간 지났는데 안 온 손님</h3>${late.map(x=>resRow(x)).join('')}`:'')+(dep.length?`<h3>예약금 입금 확인 필요</h3>${dep.map(x=>resRow(x)).join('')}`:'')+(big.length?`<h3>단체(8명 이상)</h3>${big.map(x=>resRow(x)).join('')}`:'')+(nt.length?`<div class="note">테이블을 아직 안 정한 예약이 ${nt.length}팀 있어요.</div>`:''))); }); }
function showBusy(d0){ const out=screen(); return guard(out,async()=>{ const d=d0||todayK(), m={}; (await dayItems(d)).forEach(x=>{ const t=mins(x.time); if(t!=null){ const h=Math.floor(t/60); (m[h]=m[h]||[0,0])[0]++; m[h][1]+=ppl(x.pp); } }); const L=Object.keys(m).map(Number).sort((a,b)=>a-b), top=L.slice().sort((a,b)=>m[b][1]-m[a][1])[0];
    out(card(`${dLbl(d)} 시간별 예약`,L.length?`<div class="when">${hLbl(top*60)}대가 제일 많아요</div>${L.map(h=>`<div class="who"><span>${hLbl(h*60)}대</span><b>${m[h][0]}팀 ${m[h][1]}명</b></div>`).join('')}`:'<div class="when">예약이 없어요</div>')); }); }
const isAskRoom=L=>L.some(isRoom);

/* ---- 웨이팅(예약관리 웨이팅표·가로 줄과 같은 표) ---- */
const wlT=v=>String(v||'').replace(/(^|[^0-9A-Za-z가-힣])(\d{1,3})(?![0-9A-Za-z가-힣])/g,'$1$2T');
const wlNorm=d=>d&&d.date===todayK()&&Array.isArray(d.rows)?d.rows.map(r=>({t:String(r.t||''),p:String(r.p||''),done:!!r.done,...(r.done&&+r.x?{x:+r.x}:{})})):[];
async function wlGet(){ const r=await fx(`/rest/v1/sch_items?store_id=eq.${SID}&kind=eq.cfg&id=eq.waitlist&select=data`); if(!r.ok) throw Object.assign(new Error('HTTP '+r.status),{auth:r.status===401}); const a=await r.json(); return wlNorm(a[0]&&a[0].data); }
async function wlChange(op){ const rows=await wlGet(); op(rows); while(rows.length&&!rows.at(-1).t&&!rows.at(-1).p&&!rows.at(-1).done) rows.pop();
  const r=await fx('/rest/v1/sch_items?on_conflict=store_id,kind,id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({store_id:SID,kind:'cfg',id:'waitlist',data:{date:todayK(),rows,at:Date.now()},deleted:false})}); if(!r.ok) throw new Error('저장하지 못했어요 ('+r.status+')'); return rows; }
const wlLbl=r=>[r.t,r.p&&r.p+'명'].filter(Boolean).join(' · ');
function doWait(s){ const out=screen(), n=(s.match(/(\d{1,2})\s*명/)||[])[1], num=(s.match(/(\d{1,3})\s*번(?!\s*(?:테이블|자리))/)||[])[1], tb=(s.match(/(\d{1,2})\s*(?:번\s*(?:테이블|자리)|T)/i)||[])[1];
  if(/입장|들어갔|들어가|들여|앉았|보냈|빼/.test(s)&&!isAskQ(s)) return guard(out,()=>run1(null,async()=>{ let i=-1, w=null; const x=Date.now(); await wlChange(R=>{ i=num?+num-1:R.findIndex(r=>(r.t||r.p)&&!r.done); w=R[i]; if(!w||!(w.t||w.p)) throw new Error(num?`웨이팅 ${num}번이 없어요`:'기다리는 팀이 없어요'); if(w.done) throw new Error(`${i+1}번은 이미 입장했어요`); w.done=true; w.x=x; });
      doneCard(`웨이팅 ${i+1}번 입장`,`<div class="when">${esc(wlLbl(w))}</div>`,()=>wlChange(R=>{ const r=R.find(r=>r.done&&r.x===x); if(!r) throw new Error('이미 바뀌었어요'); r.done=false; delete r.x; })); }));
  if(n&&!isAskQ(s)) return guard(out,()=>run1(null,async()=>{ let i=-1, ahead=0; await wlChange(R=>{ ahead=R.filter(r=>(r.t||r.p)&&!r.done).length; R.push({t:tb?wlT(tb):'',p:n,done:false}); i=R.length-1; });
      doneCard('웨이팅에 올렸어요',`<div class="when">${i+1}번 · ${n}명${tb?' · '+tb+'T':''}</div><div class="pp">앞에 ${ahead?ahead+'팀 있어요':'기다리는 팀이 없어요'}</div>`,()=>wlChange(R=>{ const r=R[i]; if(!r||r.p!==n||r.done) throw new Error('이미 바뀌었어요'); if(i===R.length-1) R.pop(); else { r.t=''; r.p=''; } })); }));
  return guard(out,async()=>{ const L=(await wlGet()).map((r,i)=>({...r,i})).filter(r=>(r.t||r.p)&&!r.done); out(card('지금 웨이팅',`<div class="when">${L.length?`${L.length}팀 · ${L.reduce((a,r)=>a+ppl(r.p),0)}명`:'기다리는 팀이 없어요'}</div>${L.map(r=>`<div class="who"><span>${r.i+1}번</span><b>${esc(wlLbl(r))}</b></div>`).join('')}`)); }); }

/* ---- 어떤 말인지 고르기 ---- */
const isAskQ=s=>/몇|얼마|누구|언제|있어|있나|알려|보여|\?$/.test(s);
function route(s){ const p=voiceParse(s,todayK()), make=/예약\s*(?:좀\s*)?(?:해|할게|할께|하자|잡아|넣어|받아|추가)|(?:잡아|넣어)\s*(?:줘|주세요)/.test(s);
  if(/급여|월급|시급|일당|매출/.test(s)) return screen()(card('급여와 매출은 말로 답하지 않아요',para('옆에서 볼 수 있어서요. 통합관리에서 확인해 주세요.')));
  if(/(?:제일|가장|언제|몇\s*시).*(?:바빠|바쁘|바쁜|몰려)/.test(s)) return showBusy(p.date);
  if(/웨이팅|웨이링|대기\s*(?:손님|팀|\d|추가|올려|몇|있)/.test(s)&&!/입금\s*대기|예약금/.test(s)) return doWait(s);
  if(/브리핑|요약|정리해\s*(?:줘|봐)|상황\s*(?:알려|어때)/.test(s)) return showBrief(p.date);
  if(/안\s*(?:온|왔|오신|오셨)|미도착|아직\s*안/.test(s)) return showLate();
  if(/쉬(?:는|어|지|나|냐|게|라|고)|휴무|출근|근무|일해|월차|반차|(?:주방|홀|직원|알바)\s*(?:에|은|는|이)?\s*(?:몇|누구)/.test(s)&&!make) return showStaff(s,p.date);
  if(DR&&!(isAsk(s))) return false;   // 예약을 넣는 중이면 나머지는 그 예약을 고치는 말
  if(/문자/.test(s)&&/보내/.test(s)) return screen()(card('문자는 예약금 앱과 미도착 앱에서 보내 주세요',para('손님에게 가는 글이라 문구를 보고 보내야 해요.<br><a href="deposit.html">예약금 앱 열기</a> · <a href="noshow.html">미도착 앱 열기</a>')));
  if(!DR&&!make){
    if(/반환\s*(?:완료|했|해|처리|보냈)|돌려줬/.test(s)) return doPaid(s,p.date,true);
    if(/입금\s*(?:확인|했|됐|완료|들어|받)|입완|예약금\s*(?:들어왔|받았|들어옴)/.test(s)&&!isAskQ(s)) return doPaid(s,p.date,false);
    if(/노쇼|취소/.test(s)&&!isAskQ(s)) return doCancel(s,p.date);
    if(/바꿔|바꾸|변경|옮겨|미뤄|당겨|수정|(?:메모|요청).*(?:적어|써|넣어|추가|남겨)/.test(s)&&!isAskQ(s)) return doChange(s);
    if(/도착|왔어|왔다|왔습|오셨|오신\s*거/.test(s)&&!isAskQ(s)&&!(p.time&&p.pp)) return doArrive(s); }
  if(/예약금|입금|반환/.test(s)&&!make&&(isAsk(s)||!(p.time||p.pp))) return showDep(/반환/.test(s));
  if(/최근\s*통화|통화\s*(?:목록|기록|내역)|(?:방금|아까|마지막).*(?:번호|전화|통화)/.test(s)&&(!p.name||p.time||p.pp)) return false;
  if(!make&&(isAsk(s)||/번호|연락처/.test(s))&&!p.phone){
    // 이름이 들어간 질문이면 그 손님 예약 찾기
    if(!/남았|남은|비었|비어|빈\s/.test(s)&&(/예약|언제|번호|연락처|몇\s*시|몇\s*명/.test(s))&&voiceName(s.replace(/예약.*$/,' '))&&!/룸|인석|단체|저녁\s*몇|점심\s*몇/.test(s)) return pick(s,p.date,o=>screen()(card('예약을 찾았어요',resRow(o.x,o.d))));
    return ask(s); }
  return false; }
