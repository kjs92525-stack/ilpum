/* 일용직 한 달 금액 계산 (2026-12-30 사용자: "한 명씩 눌러서 출근일 다 확인하고 금액설정도, 특정일도 바꿀 수 있게, 총합 1달치" + "내가 확인하면 신고금액란에 들어가게")
   날짜별 금액 순서: 직접 고친 금액 > 스케줄에 적힌 금액(그날 금액·메모 숫자) > 이 사람 금액 설정(종일/오후 × 평일/주말, 시급) > 직원 급여 설정.
   저장: 그 달 원장 data.calc[이름] = {r:{fw,fe,pw,pe,h}, we:[주말로 볼 요일], ig:적힌 금액 무시, d:{날짜:{a:금액|x:1 안 나옴|m:'f'|'p' 직접 추가한 날}}, ok:확인한 금액}.
   금액 설정(r)은 이번 달에 없으면 가장 가까운 지난달 것을 씀. 원장과 같은 급여 권한(RLS) 안에서만 저장·표시 */
const DWC={r:null,down:false,timer:null};
const dwcKey=o=>dwNm(o);
const dwcOwn=(s,k)=>((s.calc||{})[k])||{};
function dwcRates(k){
  const own=dwcOwn(dwSheet(),k); if(own.r) return {r:own.r,we:own.we||[0,6],ig:!!own.ig,from:''};
  for(const key of dwSheets().filter(x=>x<DW.sheet).reverse()){ const p=dwcOwn(DW.drafts.get(APP.sid+'|'+key)||APP.D.pay[key],k); if(p.r) return {r:p.r,we:p.we||[0,6],ig:!!own.ig,from:key}; }
  return {r:{},we:own.we||[0,6],ig:!!own.ig,from:''};
}
// 스케줄에 적힌 그날 금액: 그날 금액 > 메모 숫자(6.5, 6.5+0.5, '2.4 두 시간' = 만원) > '시급 1.1' 메모 > 직원 급여 설정(월급 제외)
function dwcWritten(x,key,wd,memo){
  const c=costOf(APP.D,x,key,wd), m=memoMan(memo)||(String(memo||'').match(/^\s*(\d{1,2}\.\d+)\s/)||[])[1], h=String(memo||'').match(/시급\s*(\d+(?:\.\d+)?)/);
  if(c.ov&&c.ov.k!=='bonus'&&c.c!=null) return {v:Math.round(c.c),src:'스케줄 금액'};
  if(m) return {v:Math.round(m.split('+').reduce((a,b)=>a+parseFloat(b),0)*10000),src:'스케줄 메모'};
  if(h) return {v:Math.round(parseWon(h[1])*c.h),src:`메모 시급 × ${c.h}시간`};
  if(c.base&&c.base.k!=='month'&&c.c!=null) return {v:Math.round(c.c),src:'직원 급여 설정',low:true};
  return null;
}
// 그 달에 일한 날(이름 → 날짜 목록). 단기·당일 + '일용직 명단에도 넣기'로 표시한 고정알바
function dwcShifts(month){
  const D=APP.D,by=new Map(),add=(name,o)=>{ const k=dwNm(name); if(!k) return; (by.get(k)||by.set(k,[]).get(k)).push(o); };
  for(const x of Object.values(D.spot||{})) if(x&&!x.vac&&String(x.date||'').startsWith(month+'-')){ const wd=pd(x.date).getDay(); add(x.name,{date:x.date,wd,sh:x.sh||null,memo:x.memo||'',w:dwcWritten({spotId:x.id,sh:x.sh||null,ruleIds:[]},x.date,wd,x.memo)}); }
  if(Object.values(D.staff||{}).some(s=>s&&s.dw)){ const rules=rulesSorted(D),last=new Date(+month.slice(0,4),+month.slice(5),0).getDate();
    for(let n=1;n<=last;n++){ const d=new Date(+month.slice(0,4),+month.slice(5)-1,n),key=ds(d);
      for(const x of resolve(D,d,{rules,quiet:true}).list){ const s=x.sid&&D.staff[x.sid]; if(s&&s.dw&&!x.payoff) add(s.dwName||s.name,{date:key,wd:d.getDay(),sh:x.sh,memo:x.memo,w:dwcWritten(x,key,d.getDay(),x.memo)}); } } }
  return by;
}
function dwcRate(R,sh,wd){
  const st=APP.D.store,h=hoursOf(st,sh),we=R.we.includes(wd),pick=t=>{ const v=R.r[t+(we?'e':'w')]; return v?{v,src:`${t==='f'?'종일':'오후'} ${we?'주말':'평일'} 금액`}:null; };
  if(!sh||sh.k==='full') return pick('f'); if(sh.k!=='t') return pick('p');
  if(R.r.h) return {v:Math.round(R.r.h*h),src:`시급 × ${h}시간`};
  if(h>=(+st.fullH||10)-1) return pick('f'); if(Math.abs(h-(+st.pmH||5))<=.5) return pick('p'); return null;   // 시간을 적은 날: 종일·오후와 비슷할 때만
}
function dwcCalc(k,shifts){
  const own=dwcOwn(dwSheet(),k),R=dwcRates(k),D=own.d||{},seen={},rows=[];
  const src=[...(shifts.get(k)||[]),...Object.entries(D).filter(([,v])=>v&&v.m).map(([id,v])=>{ const date=id.slice(1); return {id,date,wd:pd(date).getDay(),sh:v.m==='p'?{k:'pm'}:null,memo:'',w:null,man:true}; })];
  for(const e of src.sort((a,b)=>a.date.localeCompare(b.date))){
    let id=e.id; if(!id){ seen[e.date]=(seen[e.date]||0)+1; id=e.date+(seen[e.date]>1?'#'+seen[e.date]:''); }
    const o=D[id]||{},rate=dwcRate(R,e.sh,e.wd),wr=e.w,auto=(wr&&!wr.low&&!R.ig?wr:null)||rate||wr;
    rows.push({...e,id,off:!!o.x,edit:o.a!=null,auto,dup:id.includes('#'),v:o.x?0:o.a!=null?o.a:auto?auto.v:null,src:o.x?'안 나온 날':o.a!=null?'직접 고침':auto?auto.src:'금액 없음'}); }
  const on=rows.filter(x=>!x.off); return {rows,R,own,days:new Set(on.map(x=>x.date)).size,total:on.reduce((a,x)=>a+(x.v||0),0),miss:on.filter(x=>x.v==null).length,
    pm:on.filter(x=>x.sh&&x.sh.k!=='full').length,full:on.filter(x=>!x.sh||x.sh.k==='full').length};
}
const dwcCell=(s,r)=>String(s.rows[r]?.[dwAmountCol(s)]??'').trim();
const dwcNum=v=>/\d/.test(v)&&!/[^\d,.\s원]/.test(v)?+v.replace(/[^\d]/g,''):null;
function dwcState(s,r,c){ if(c.own.ok==null) return ['확인 전','']; return dwcNum(dwcCell(s,r))===c.total&&!c.miss?['확인함','ok']:['확인 뒤 금액이 달라졌어요','bad']; }
const dwcPeople=s=>{ const nc=dwNameCol(s); return s.rows.map((row,r)=>({r,name:String(row[nc]||'').trim(),pos:String(row[0]||'').trim(),k:dwNm(row[nc])})).filter(x=>x.r>0&&x.k); };
const dwcMon=()=>+DW.sheet.slice(-2);
// 지난 기록(메모 숫자)에서 이 사람이 받던 금액 찾기 → 누르면 채움
function dwcFound(name){
  const k=dwNm(name),R=dwcRates(k),cur=DW.sheet.slice(6),at={},out={};
  Object.values(APP.D.spot||{}).forEach(x=>{ if(!x||x.vac||dwNm(x.name)!==k||String(x.date).slice(0,7)>cur) return; const m=memoMan(x.memo),kd=kindOfSh(x.sh); if(!m||m.includes('+')||!kd) return;
    const t=(kd==='full'?'f':'p')+(R.we.includes(pd(x.date).getDay())?'e':'w'); if(!at[t]||x.date>at[t]){ at[t]=x.date; out[t]=Math.round(parseFloat(m)*10000); } });
  Object.keys(out).forEach(t=>{ if(R.r[t]) delete out[t]; }); return out;
}
const DWC_L={fw:'종일 평일',fe:'종일 주말',pw:'오후 평일',pe:'오후 주말',h:'시급'};
function dwcListHtml(){
  const s=dwSheet(),sh=dwcShifts(DW.sheet.slice(6)),L=dwcPeople(s).map(p=>({...p,c:dwcCalc(p.k,sh)})),done=L.filter(p=>dwcState(s,p.r,p.c)[1]==='ok').length;
  return `<div class="dwc-sum"><b>${won(L.reduce((a,p)=>a+p.c.total,0))}</b><span>${L.length}명 중 ${done}명 확인함</span></div>
    <ul class="dwc-list">${L.map(p=>{ const [t,cl]=dwcState(s,p.r,p.c),cell=dwcCell(s,p.r); return `<li><button data-dwc="open" data-r="${p.r}"><span><b>${esc(p.name)}</b> <small>${esc(p.pos)}${dwReportable(s,p.r)?'':' · 신고 불가'}</small><em class="${cl}">${p.c.rows.length?t:'스케줄 기록 없음'}${p.c.miss?` · 금액 없는 날 ${p.c.miss}일`:''}</em></span><span class="r"><b>${won(p.c.total)}</b><small>${p.c.days}일${cell?` · 신고금액 ${esc(cell)}`:''}</small></span></button></li>`; }).join('')}</ul>`;
}
function dwcOneHtml(p){
  const s=dwSheet(),c=dwcCalc(p.k,dwcShifts(DW.sheet.slice(6))),R=c.R,found=dwcFound(p.name),fk=Object.keys(found),cell=dwcCell(s,p.r),today=ds(new Date()),later=c.rows.filter(x=>!x.off&&x.date>today).length,same=dwcPeople(s).filter(x=>x.k===p.k).length;
  const inp=t=>`<input type="text" inputmode="decimal" data-dwc-rate="${t}" value="${R.r[t]?R.r[t].toLocaleString('ko-KR'):''}" placeholder="예: 6.5" aria-label="${DWC_L[t]} 금액">`;
  return `<button class="btn sm" data-dwc="list">‹ 전체 명단</button>
    <div class="dwc-sum"><b>${won(c.total)}</b><span>${c.days}일 근무 (종일 ${c.full}, 오후·시간 ${c.pm})</span>${c.miss?`<em>금액 없는 날 ${c.miss}일이 총합에서 빠져 있어요</em>`:''}${later?`<em class="soft">앞으로 일할 ${later}일도 들어 있어요</em>`:''}${same>1?`<em>명단에 같은 이름이 ${same}줄 있어요</em>`:''}</div>
    <section class="dwc-rate"><h4>이 사람 금액 설정${R.from?` <small>${dwLabel(R.from)} 설정을 가져왔어요</small>`:''}</h4>
      <table><tr><th></th><th>평일</th><th>주말</th></tr><tr><th>종일</th><td>${inp('fw')}</td><td>${inp('fe')}</td></tr><tr><th>오후</th><td>${inp('pw')}</td><td>${inp('pe')}</td></tr><tr><th>시급</th><td>${inp('h')}</td><td class="n">시간을 적은 날만</td></tr></table>
      <div class="dwc-we"><span>주말 금액을 주는 요일</span>${[1,2,3,4,5,6,0].map(w=>`<button data-dwc="we" data-w="${w}" aria-pressed="${R.we.includes(w)}">${DOW[w]}</button>`).join('')}</div>
      ${fk.length?`<button class="btn dwc-fill" data-dwc="fill">지난 메모 금액으로 채우기: ${fk.map(t=>`${DWC_L[t]} ${wonS(found[t])}`).join(', ')}</button>`:''}
      <label class="ck"><input type="checkbox" data-dwc-ig ${R.ig?'checked':''}> 스케줄에 적힌 금액 대신 위 금액으로 계산</label></section>
    <section><h4>출근한 날</h4>${c.rows.length?'':'<p class="dwc-none">이 달 스케줄에서 이 이름을 찾지 못했어요. 아래에서 날짜를 직접 넣을 수 있어요.</p>'}
      <ul class="dwc-days">${c.rows.map(x=>`<li class="${x.off?'off':x.v==null?'miss':''}"><span class="d"><b class="${x.wd===0?'su':x.wd===6?'sa':''}">${+x.date.slice(8)}일 (${DOW[x.wd]})</b><small>${esc(shLbl(x.sh,APP.D.store)||'종일')}${x.memo&&!memoMan(x.memo)?` · ${esc(x.memo)}`:''}${x.dup?' · 같은 날 한 번 더 적힘':''}</small></span>
        <span class="a"><input type="text" inputmode="decimal" data-dwc-day="${esc(x.id)}" value="${x.off||x.v==null?'':x.v.toLocaleString('ko-KR')}" placeholder="${x.off?'':'금액'}" ${x.off?'disabled':''} aria-label="${+x.date.slice(8)}일 금액"><small class="${x.edit?'ed':''}">${esc(x.src)}${x.edit&&x.auto?` (원래 ${won(x.auto.v)})`:''}</small></span>
        ${x.man?`<button class="btn sm" data-dwc="del" data-id="${esc(x.id)}">지우기</button>`:x.off||x.edit?`<button class="btn sm" data-dwc="reset" data-id="${esc(x.id)}">원래대로</button>`:`<button class="btn sm" data-dwc="off" data-id="${esc(x.id)}">안 나옴</button>`}</li>`).join('')}</ul>
      <div class="dwc-add"><input type="date" id="dwcDate" min="${DW.sheet.slice(6)}-01" max="${DW.sheet.slice(6)}-31" aria-label="추가할 날짜"><select id="dwcKind" aria-label="근무"><option value="f">종일</option><option value="p">오후</option></select><button class="btn sm" data-dwc="add">날짜 추가</button></div></section>
    ${cell?`<p class="dwc-none">지금 신고금액 칸: ${esc(cell)}</p>`:''}`;
}
function dwcShow(first){
  const s=dwSheet(); if(!s||!canPay()) return; const P=dwcPeople(s),i=P.findIndex(p=>p.r===DWC.r),p=P[i];
  const title=p?`${p.name} · ${dwcMon()}월 금액`:`${dwcMon()}월 알바 금액`,sub=p?`${esc(p.pos)}${dwReportable(s,p.r)?'':' · 신고 불가'}`:'이름을 누르면 출근일과 금액을 볼 수 있어요',body=p?dwcOneHtml(p):dwcListHtml();
  const c=p&&dwcCalc(p.k,dwcShifts(DW.sheet.slice(6))),foot=p?`<button class="btn" data-dwc="go" data-r="${i>0?P[i-1].r:''}" ${i>0?'':'disabled'} aria-label="이전 사람">‹</button><button class="btn pri grow" data-dwc="ok">확인 · 신고금액에 ${won(c.total)} 넣기</button><button class="btn" data-dwc="go" data-r="${i<P.length-1?P[i+1].r:''}" ${i<P.length-1?'':'disabled'} aria-label="다음 사람">›</button>`:'';
  if(first){ openDrawer(title,sub,body,foot); $('#dBody').scrollTop=0; return; }
  const B=$('#dBody'),y=B.scrollTop,f=document.activeElement,sel=f&&B.contains(f)?(f.dataset.dwcRate?`[data-dwc-rate="${f.dataset.dwcRate}"]`:f.dataset.dwcDay?`[data-dwc-day="${f.dataset.dwcDay}"]`:f.id?'#'+f.id:''):'',typed=sel?f.value:'';
  $('#dTitle').textContent=title; $('#dSub').innerHTML=sub; B.innerHTML=body; $('#dFoot').innerHTML=foot; B.scrollTop=y;
  if(sel){ const n=B.querySelector(sel); if(n){ n.focus({preventScroll:true}); if(n.type==='text'){ if(n.value!==typed&&DWC.typing) n.value=typed; n.select(); } } }
}
// 칸을 고친 뒤 누르려던 버튼이 사라지지 않게, 손을 뗀 다음에 다시 그림
document.addEventListener('pointerdown',()=>{ DWC.down=true; },true); ['pointerup','pointercancel'].forEach(ev=>document.addEventListener(ev,()=>{ DWC.down=false; },true));
function dwcSoon(){ clearTimeout(DWC.timer); DWC.timer=setTimeout(()=>{ if(DWC.down) return dwcSoon(); if($('#drawer').classList.contains('on')&&DWC.r!=null) dwcShow(); },120); }
function dwcEdit(k,fn){ const s=dwDraft(); s.calc=s.calc||{}; const o=s.calc[k]=s.calc[k]||{}; fn(o); dwDirty(); }
// 설정을 처음 고칠 때 지난달에서 가져온 값도 이번 달로 굳힘
function dwcSetR(k,fn){ const R=dwcRates(k); dwcEdit(k,o=>{ o.r=o.r||{...R.r}; o.we=o.we||R.we.slice(); fn(o); }); }
const dwcP=()=>dwcPeople(dwSheet()).find(p=>p.r===DWC.r);
document.addEventListener('change',e=>{
  const t=e.target; if(!t.closest('#dBody')||!canPay()||!dwSheet()||DWC.r==null) return; const p=dwcP(); if(!p) return;
  if(t.dataset.dwcRate){ const v=parseWon(t.value); if(Number.isNaN(v)){ toast('금액을 알아보지 못했어요. 예: 6.5 또는 65,000'); return; } dwcSetR(p.k,o=>{ if(v) o.r[t.dataset.dwcRate]=v; else delete o.r[t.dataset.dwcRate]; }); dwcSoon(); }
  else if(t.dataset.dwcDay){ const id=t.dataset.dwcDay,raw=t.value.trim(),v=raw==='0'?0:parseWon(raw); if(Number.isNaN(v)){ toast('금액을 알아보지 못했어요. 예: 7.5 또는 75,000'); return; }
    dwcEdit(p.k,o=>{ o.d=o.d||{}; const m=o.d[id]&&o.d[id].m; if(v==null){ if(m) o.d[id]={m}; else delete o.d[id]; } else o.d[id]=m?{m,a:v}:{a:v}; }); dwcSoon(); }
  else if('dwcIg' in t.dataset){ dwcEdit(p.k,o=>{ if(t.checked) o.ig=true; else delete o.ig; }); dwcSoon(); }
});
function dwcOk(p){
  const s0=dwSheet(),c=dwcCalc(p.k,dwcShifts(DW.sheet.slice(6))),ac=dwAmountCol(s0);
  if(ac<0) return toast('명단에 신고금액 칸이 없어요');
  if(!c.rows.length) return toast('출근한 날이 없어요. 날짜를 먼저 추가하세요');
  if(c.miss){ toast(`금액 없는 날 ${c.miss}일을 먼저 채워주세요`); const el=$('#dBody .dwc-days .miss input'); if(el){ el.scrollIntoView({block:'center'}); el.focus({preventScroll:true}); } return; }
  const v=c.total.toLocaleString('ko-KR'); dwcEdit(p.k,o=>{ o.ok=c.total; }); dwEnsureRow(dwDraft(),p.r)[ac]=v; dwDirty();
  const td=$(`.dw-grid td[data-dwr="${p.r}"][data-dwc="${ac}"]`); if(td) td.textContent=v;
  const s=dwSheet(),sh=dwcShifts(DW.sheet.slice(6)),P=dwcPeople(s),i=P.findIndex(x=>x.r===p.r),nx=[...P.slice(i+1),...P.slice(0,i)].find(x=>{ const y=dwcCalc(x.k,sh); return y.rows.length&&dwcState(s,x.r,y)[1]!=='ok'; });
  toast(`${p.name} 님 신고금액에 ${v}원을 넣었어요`); DWC.r=nx?nx.r:null; dwcShow(); $('#dBody').scrollTop=0;
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-dwc]'); if(!b||b.tagName!=='BUTTON'||DW.busy||!canPay()||!navAllowed('daily')||!dwSheet()) return; const a=b.dataset.dwc,p=DWC.r!=null?dwcP():null,id=b.dataset.id; clearTimeout(DWC.timer);
  if(a==='start'||a==='one'){ dwCommitEditor(); DWC.r=a==='one'?+b.dataset.r:null; if(document.activeElement) document.activeElement.blur(); dwcShow(true); return; }
  if(a==='list'){ DWC.r=null; dwcShow(); $('#dBody').scrollTop=0; return; }
  if((a==='open'||a==='go')&&b.dataset.r){ DWC.r=+b.dataset.r; dwcShow(); $('#dBody').scrollTop=0; return; }
  if(!p) return;
  if(a==='ok') return dwcOk(p);
  if(a==='off') dwcEdit(p.k,o=>{ o.d=o.d||{}; o.d[id]={x:1}; });
  if(a==='reset'||a==='del') dwcEdit(p.k,o=>{ if(o.d) delete o.d[id]; });
  if(a==='we'){ const w=+b.dataset.w; dwcSetR(p.k,o=>{ o.we=o.we.includes(w)?o.we.filter(x=>x!==w):[...o.we,w]; }); }
  if(a==='fill'){ const f=dwcFound(p.name); dwcSetR(p.k,o=>Object.assign(o.r,f)); }
  if(a==='add'){ const d=$('#dwcDate').value,k=$('#dwcKind').value; if(!d||d.slice(0,7)!==DW.sheet.slice(6)) return toast(`${dwcMon()}월 날짜를 골라주세요`); dwcEdit(p.k,o=>{ o.d=o.d||{}; o.d['m'+d]={m:k}; }); }
  dwcShow();
});
// 표에서 사람을 고르면 그 사람 금액 버튼
function dwcOneBtn(){
  const s=dwSheet(),q=dwRange(),nm=s&&q&&q.r0===q.r1&&q.r0>0?String(s.rows[q.r0]?.[dwNameCol(s)]||'').trim():''; return nm?`<button class="dw-history" data-dwc="one" data-r="${q.r0}">${esc(nm)} ${dwcMon()}월 금액 보기</button>`:'';
}
