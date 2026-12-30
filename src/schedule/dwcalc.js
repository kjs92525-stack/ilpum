/* 일용직 한 달 금액 계산 (2026-12-30 사용자: "한 명씩 눌러서 출근일 다 확인하고 금액설정도, 특정일도 바꿀 수 있게, 총합 1달치" + "내가 확인하면 신고금액란에 들어가게")
   날짜별 금액 순서: 직접 고친 금액 > 스케줄에 적힌 금액(그날 금액·메모 숫자) > 이 사람 금액 설정(종일/오후 × 평일/주말, 시급) > 직원 급여 설정.
   저장: 그 달 원장 data.calc[이름] = {r:{fw,fe,pw,pe,'t17:30-21:00w',h}, we:[주말로 볼 요일], ig:적힌 금액 무시, d:{날짜:{a:금액|x:1 안 나옴(a·m 과 같이 올 수 있음)|m:근무 종류 f|p|a|t시각 직접 추가한 날}}, nost:직원으로 일한 날 안 넣기로 함, ok:확인한 실제 총액, beforeSplit:초과액 입력 전 근무일 내용}.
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
/* 근무 종류 열쇠: 종일 f · 오후 p · 오전 a · 시간 지정 t17:30-21:00 → 뒤에 w(평일)/e(주말)를 붙여 금액을 저장(2026-12-30 사용자: "5시반출근 이런것도 누락되면 안돼") */
const dwcKind=sh=>!sh||sh.k==='full'?'f':sh.k==='pm'?'p':sh.k==='am'?'a':`t${sh.s}-${sh.e||APP.D.store.close}`;
const dwcKindSh=t=>t==='f'?null:t==='p'?{k:'pm'}:t==='a'?{k:'am'}:{k:'t',s:t.slice(1).split('-')[0],e:t.split('-')[1]||''};
const dwcKindL=t=>shLbl(dwcKindSh(t),APP.D.store)||'종일';
// 주차는 9시 퇴근: 늦게 적은 퇴근은 9시로, 5시~9시는 '오후'와 같은 근무로 봄
function dwcSh(sh,pos){ const st=APP.D.store,ps=posStore(st,pos); if(ps===st||!sh||sh.k!=='t') return sh||null; const e=sh.e&&tMin(sh.e)<tMin(ps.close)?sh.e:ps.close; return e===ps.close&&sh.s===(st.pmStart||'17:00')?{k:'pm'}:{...sh,e}; }
// 그 달에 일한 날(이름 → 날짜 목록). 단기·당일 + '일용직 명단에도 넣기'로 표시한 고정알바(휴무지급·쉬는 날에 적은 금액 메모도 포함)
function dwcStaffDays(D,month,pick,add){
  const rules=rulesSorted(D),last=new Date(+month.slice(0,4),+month.slice(5),0).getDate();
  for(let n=1;n<=last;n++){ const d=new Date(+month.slice(0,4),+month.slice(5)-1,n),key=ds(d),wd=d.getDay(),L=resolve(D,d,{rules,quiet:true}).list;
    for(const s of pick){ const x=L.find(x=>x.sid===s.id),dc=(D.dc||{})[key+'|'+s.id];
      if(x) add(s,{date:key,wd,sh:dwcSh(x.sh,x.pos),memo:x.memo||'',tag:x.payoff?'휴무지급':'',w:dwcWritten(x,key,wd,x.memo)});
      else if(dc&&memoMan(dc.memo)&&!(s.last&&key>s.last)&&!(s.join&&key<s.join)) add(s,{date:key,wd,sh:null,memo:dc.memo,tag:'쉬는 날인데 금액이 적혀 있어요',w:dwcWritten({sid:s.id,sh:null,ruleIds:[]},key,wd,dc.memo)}); } }
}
function dwcShifts(month){
  const D=APP.D,by=new Map(),add=(name,o)=>{ const k=dwNm(name)||'?'; o.nm=String(name||'').trim(); (by.get(k)||by.set(k,[]).get(k)).push(o); };
  for(const x of Object.values(D.spot||{})) if(x&&!x.vac&&String(x.date||'').startsWith(month+'-')){ const wd=pd(x.date).getDay(); add(x.name,{date:x.date,wd,sh:dwcSh(x.sh,x.pos),memo:x.memo||'',w:dwcWritten({spotId:x.id,pos:x.pos,sh:x.sh||null,ruleIds:[]},x.date,wd,x.memo)}); }
  const dw=staffList(D).filter(s=>s.dw); if(dw.length) dwcStaffDays(D,month,dw,(s,o)=>add(s.dwName||s.name,o));
  for(const [k,to] of Object.entries(dwAlias(dwSheet(),DW.sheet,new Map([...by].map(([k,L])=>[k,L.map(x=>x.date)]))))){ const L=by.get(k); L.forEach(x=>{ x.as=x.nm; x.ak=k; }); by.set(to,[...(by.get(to)||[]),...L]); by.delete(k); }
  return by;
}
// 직원 목록에 같은 이름이 있는데 고정알바 표시가 없거나 퇴사 처리된 사람: 직원으로 일한 날이 빠지지 않게 물어봄
function dwcStaffLeft(k,c){
  if(c.own.nost) return []; const D=APP.D,have=new Set(c.rows.map(x=>x.date)),out=[];
  const keys=[...new Set(dwcPeople(dwSheet()).map(p=>p.k))],hit=n=>n&&(n===k||(!keys.includes(n)&&dwShort(n,k)&&keys.filter(x=>dwShort(x,n)).length===1));
  const S=Object.values(D.staff||{}).filter(s=>s&&s.type!=='spot'&&!(s.dw&&s.active!==false)&&(s.dwName?hit(dwNm(s.dwName)):hit(dwNm(s.name)))); if(!S.length) return out;
  const D2={...D,spot:{},staff:Object.fromEntries(S.map(s=>[s.id,{...s,active:true}]))};
  dwcStaffDays(D2,DW.sheet.slice(6),S,(s,o)=>{ if(!have.has(o.date)){ have.add(o.date); out.push({...o,gone:s.active===false,who:s.name}); } }); return out;
}
function dwcRate(R,sh,wd){
  const e=R.we.includes(wd),t=dwcKind(sh),v=R.r[t+(e?'e':'w')]; if(v) return {v,src:`${dwcKindL(t)} ${e?'주말':'평일'} 금액`};
  const h=hoursOf(APP.D.store,sh); return t[0]==='t'&&R.r.h?{v:Math.round(R.r.h*h),src:`시급 × ${h}시간`}:null;
}
function dwcCalc(k,shifts){
  const own=dwcOwn(dwSheet(),k),R=dwcRates(k),D=own.d||{},seen={},rows=[];
  const src=[...(shifts.get(k)||[]),...Object.entries(D).filter(([,v])=>v&&v.m).map(([id,v])=>{ const date=id.slice(1); return {id,date,wd:pd(date).getDay(),sh:dwcKindSh(v.m),memo:'',w:null,man:true}; })];
  for(const e of src.sort((a,b)=>a.date.localeCompare(b.date))){
    let id=e.id; if(!id){ seen[e.date]=(seen[e.date]||0)+1; id=e.date+(seen[e.date]>1?'#'+seen[e.date]:''); }
    const o=D[id]||{},rate=dwcRate(R,e.sh,e.wd),wr=e.w,auto=(wr&&!wr.low&&!R.ig?wr:null)||rate||wr;
    rows.push({...e,id,off:!!o.x,edit:o.a!=null,auto,dup:id.includes('#'),v:o.x?0:o.a!=null?o.a:auto?auto.v:null,src:o.x?'안 나온 날':o.a!=null?'직접 고침':auto?auto.src:'금액 없음'}); }
  const on=rows.filter(x=>!x.off); return {rows,R,own,days:new Set(on.map(x=>x.date)).size,total:on.reduce((a,x)=>a+(x.v||0),0),miss:on.filter(x=>x.v==null).length,
    pm:on.filter(x=>x.sh&&x.sh.k!=='full').length,full:on.filter(x=>!x.sh||x.sh.k==='full').length};
}
const dwcCell=(s,r)=>String(s.rows[r]?.[dwAmountCol(s)]??'').trim();
const dwcNum=v=>/\d/.test(v)&&!/[^\d,.\s원]/.test(v)?+v.replace(/[^\d]/g,''):null;
const DWC_CUT=1050000;
const dwcDayCol=s=>s.rows[0].findIndex(v=>dwNormalize(v)==='근무일');
function dwcSplit(total){
  const amount=Math.min(total,DWC_CUT);
  return {amount,over:total-amount};
}
function dwcState(s,r,c){
  if(c.own.ok==null) return ['확인 전',''];
  const {amount,over}=dwcSplit(c.total);
  const matches=!c.miss&&c.own.ok===c.total&&dwcNum(dwcCell(s,r))===amount
    &&(!over||dwcNum(String(s.rows[r][dwcDayCol(s)]??''))===over);
  return matches?['확인함','ok']:['확인 뒤 금액이 달라졌어요','bad'];
}
const dwcPeople=s=>{ const nc=dwNameCol(s); return s.rows.map((row,r)=>({r,name:String(row[nc]||'').trim(),pos:String(row[0]||'').trim(),k:dwNm(row[nc])})).filter(x=>x.r>0&&x.k); };
const dwcMon=()=>+DW.sheet.slice(-2);
// 지난 기록(메모 숫자)에서 이 사람이 받던 금액 찾기 → 누르면 채움
function dwcFound(name,rows){
  const k=dwNm(name),R=dwcRates(k),cur=DW.sheet.slice(6),at={},out={},use=new Set([...dwcKinds(rows)]);
  const see=(date,sh,memo)=>{ const m=memoMan(memo),kd=dwcKind(sh); if(!m||m.includes('+')||!use.has(kd)) return; const t=kd+(R.we.includes(pd(date).getDay())?'e':'w'); if(!at[t]||date>at[t]){ at[t]=date; out[t]=Math.round(parseFloat(m)*10000); } };
  Object.values(APP.D.spot||{}).forEach(x=>{ if(x&&!x.vac&&dwNm(x.name)===k&&String(x.date).slice(0,7)<=cur) see(x.date,dwcSh(x.sh,x.pos),x.memo); });
  rows.forEach(x=>{ if(!x.man&&!x.tag) see(x.date,x.sh,x.memo); });
  Object.keys(out).forEach(t=>{ if(R.r[t]) delete out[t]; }); return out;
}
// 금액 칸 줄: 종일·오후는 늘, 오전·시간 지정은 그 달에 그렇게 일한 날이 있을 때
const dwcKinds=rows=>['f','p',...[...new Set(rows.map(x=>dwcKind(x.sh)))].filter(t=>t!=='f'&&t!=='p').sort()];
const dwcRateL=t=>t==='h'?'시급':`${dwcKindL(t.slice(0,-1))} ${t.endsWith('e')?'주말':'평일'}`;
// 계산에 안 들어간 근무: 명단에 없는 이름 전부
function dwcOut(sh,P){ const keys=new Set(P.map(p=>p.k)); return [...sh].filter(([k])=>!keys.has(k)).map(([,L])=>({name:L[0].nm||'이름 없음',n:L.length,days:[...new Set(L.map(x=>+x.date.slice(8)))].sort((a,b)=>a-b)})); }
function dwcOver(total){
  const {amount,over}=dwcSplit(total);
  return over?`신고금액 ${won(amount)} · 근무일 ${won(over)}`:'';
}
// 초과액을 갱신해도 원래 근무일은 보관한다. 이후 직접 수정한 칸은 복원 대상에서 제외한다.
function dwcSaveAmounts(s,r,k,total,ac,dc){
  const {amount,over}=dwcSplit(total),row=dwEnsureRow(s,r);
  s.calc=s.calc||{};
  const own=s.calc[k]=s.calc[k]||{};
  function put(col,value){
    row[col]=value;
    const td=$(`.dw-grid td[data-dwr="${r}"][data-dwc="${col}"]`);
    if(td) td.textContent=value;
  }
  if(dc>=0){
    const old=String(row[dc]??''),legacy=/^105만원 빼면 [\d,]+원$/.test(old.trim());
    const auto=own.beforeSplit!=null&&own.ok>DWC_CUT&&dwcNum(old)===own.ok-DWC_CUT;
    if(over){
      if(!auto) own.beforeSplit=legacy?'':old;
      put(dc,over.toLocaleString('ko-KR'));
    }else{
      if(auto||legacy) put(dc,auto?own.beforeSplit||'':'');
      delete own.beforeSplit;
    }
  }
  put(ac,amount.toLocaleString('ko-KR'));
  own.ok=total;
  dwDirty();
}
function dwcListHtml(){
  const s=dwSheet(),sh=dwcShifts(DW.sheet.slice(6)),L=dwcPeople(s).map(p=>{ const c=dwcCalc(p.k,sh); return {...p,c,left:dwcStaffLeft(p.k,c).length}; }),X=dwcOut(sh,L),all=[...sh.values()].reduce((a,x)=>a+x.length,0),xn=X.reduce((a,x)=>a+x.n,0),done=L.filter(p=>dwcState(s,p.r,p.c)[1]==='ok').length;
  return `<div class="dwc-sum"><b>${won(L.reduce((a,p)=>a+p.c.total,0))}</b><span>${L.length}명 중 ${done}명 확인함</span></div>
    <div class="dwc-aud"><b>${dwcMon()}월 스케줄 근무 ${all}건 중 ${all-xn}건이 계산에 들어 있어요</b>${X.length?`<p>명단에 없어서 빠진 근무 ${xn}건: ${X.map(x=>`${esc(x.name)} ${x.days.join('·')}일`).join(' / ')}</p>`:'<p>빠진 근무가 없어요</p>'}</div>
    <ul class="dwc-list">${L.map(p=>{ const [t,cl]=dwcState(s,p.r,p.c),cell=dwcCell(s,p.r); return `<li><button data-dwc="open" data-r="${p.r}"><span><b>${esc(p.name)}</b> <small>${esc(p.pos)}${dwReportable(s,p.r)?'':' · 신고 불가'}</small><em class="${cl}">${p.c.rows.length?t:'스케줄 기록 없음'}${p.c.miss?` · 금액 없는 날 ${p.c.miss}일`:''}</em>${dwcOver(p.c.total)?`<em class="soft">${dwcOver(p.c.total)}</em>`:''}${p.left?`<em class="bad">직원으로 일한 날 ${p.left}일 확인 필요</em>`:''}</span><span class="r"><b>${won(p.c.total)}</b><small>${p.c.days}일${cell?` · 신고금액 ${esc(cell)}`:''}</small></span></button></li>`; }).join('')}</ul>`;
}
/* 달력에서 날짜를 눌러 출근/안 나옴(2026-12-30 사용자: "안나온날 안나옴 하나하나 다 눌러야돼 불편하다"). 빈 날을 누르면 출근 추가, 금액 없는 날은 한 번에 처리 */
const dwcTurn=(o,x,on)=>{ o.d=o.d||{}; if(!on){ o.d[x.id]={...o.d[x.id],x:1}; return; } const v=o.d[x.id]; if(!v) return; delete v.x; if(!Object.keys(v).length) delete o.d[x.id]; };
function dwcCalHtml(c){
  const m=DW.sheet.slice(6),n=new Date(+m.slice(0,4),+m.slice(5),0).getDate(),on=c.rows.filter(x=>!x.off).length;
  const cell=i=>{ const d=`${m}-${pad(i)}`,wd=pd(d).getDay(),R=c.rows.filter(x=>x.date===d),L=R.filter(x=>!x.off),bad=L.some(x=>x.v==null),t=!R.length?'':!L.length?'안 나옴':bad?'금액 없음':wonS(L.reduce((a,x)=>a+x.v,0));
    return `<button data-dwc="day" data-d="${d}" aria-pressed="${!!L.length}" class="${!R.length?'':!L.length?'x':bad?'bad':'on'}" aria-label="${i}일 ${t||'근무 없음'}"><b class="${wd===0?'su':wd===6?'sa':''}">${i}</b><small>${t}</small></button>`; };
  return `<section><h4>출근한 날 <small>날짜를 누르면 바뀌어요</small></h4><div class="dwc-cal">${DOW.map(w=>`<span>${w}</span>`).join('')}${'<i></i>'.repeat(pd(m+'-01').getDay())}${Array.from({length:n},(_,i)=>cell(i+1)).join('')}</div>
    ${c.rows.length?`<div class="dwc-bulk"><button class="btn sm" data-dwc="alloff" ${on?'':'disabled'}>모두 안 나옴</button><button class="btn sm" data-dwc="allon" ${on<c.rows.length?'':'disabled'}>모두 출근</button></div>`:''}</section>`;
}
function dwcMissHtml(c){
  const L=c.rows.filter(x=>!x.off&&x.v==null); if(!L.length) return '';
  const need=[...new Set(L.map(x=>dwcRateL(dwcKind(x.sh)+(c.R.we.includes(x.wd)?'e':'w'))))];
  return `<div class="dwc-need"><b>금액 없는 날 ${L.length}일: ${L.map(x=>+x.date.slice(8)+'일').join(', ')}</b><p>출근했으면 아래에서 ${need.join(', ')} 금액을 정하세요. 정하기 전에는 총합에서 빠져요.</p><button class="btn" data-dwc="missoff">${L.length}일 모두 안 나옴</button></div>`;
}
function dwcOneHtml(p){
  const s=dwSheet(),c=dwcCalc(p.k,dwcShifts(DW.sheet.slice(6))),R=c.R,found=dwcFound(p.name,c.rows),left=dwcStaffLeft(p.k,c),as=c.rows.filter(x=>x.as),fk=Object.keys(found),cell=dwcCell(s,p.r),today=ds(new Date()),later=c.rows.filter(x=>!x.off&&x.date>today).length,same=dwcPeople(s).filter(x=>x.k===p.k).length;
  const inp=t=>`<input type="text" inputmode="decimal" data-dwc-rate="${t}" value="${R.r[t]?R.r[t].toLocaleString('ko-KR'):''}" placeholder="예: 6.5" aria-label="${dwcRateL(t)} 금액">`;
  return `<button class="btn sm" data-dwc="list">‹ 전체 명단</button>
    <div class="dwc-sum"><b>${won(c.total)}</b><span>${c.days}일 근무 (종일 ${c.full}, 오후·시간 ${c.pm})</span>${dwcOver(c.total)?`<span>${dwcOver(c.total)}</span>`:''}${later?`<em class="soft">앞으로 일할 ${later}일도 들어 있어요</em>`:''}${same>1?`<em>명단에 같은 이름이 ${same}줄 있어요</em>`:''}</div>
    ${left.length?`<div class="dwc-need"><b>직원으로 일한 날 ${left.length}일이 아직 안 들어갔어요: ${left.map(x=>+x.date.slice(8)+'일').join(', ')}</b><p>${dwNm(left[0].who)!==p.k?`직원 목록의 '${esc(left[0].who)}' 님과 이름이 비슷해요. 다른 사람이면 '안 넣기'를 누르세요. `:''}${left[0].gone?'직원 목록에서 퇴사 처리된 사람이라 예전 스케줄로 찾았어요. 넣은 뒤 실제로 안 나온 날은 달력에서 빼세요.':'직원 스케줄에 있는 날이에요.'}</p><div class="dwc-bulk"><button class="btn" data-dwc="stadd">${left.length}일 넣기</button><button class="btn" data-dwc="stno">안 넣기</button></div></div>`:''}${as.length?`<p class="dwc-none">스케줄에 '${esc([...new Set(as.map(x=>x.as))].join(', '))}'(으)로 적힌 ${as.map(x=>+x.date.slice(8)+'일').join(', ')}도 같은 사람으로 합쳤어요. <button class="btn sm" data-dwc="split">다른 사람이에요</button></p>`:''}${dwcMissHtml(c)}${dwcCalHtml(c)}
    <section class="dwc-rate"><h4>이 사람 금액 설정${R.from?` <small>${dwLabel(R.from)} 설정을 가져왔어요</small>`:''}</h4>
      <table><tr><th></th><th>평일</th><th>주말</th></tr>${dwcKinds(c.rows).map(t=>`<tr><th>${esc(dwcKindL(t))}</th><td>${inp(t+'w')}</td><td>${inp(t+'e')}</td></tr>`).join('')}${c.rows.some(x=>dwcKind(x.sh)[0]==='t')?`<tr><th>시급</th><td>${inp('h')}</td><td class="n">시간으로 적은 날에 금액이 비어 있으면</td></tr>`:''}</table>
      <div class="dwc-we"><span>주말 금액을 주는 요일</span>${[1,2,3,4,5,6,0].map(w=>`<button data-dwc="we" data-w="${w}" aria-pressed="${R.we.includes(w)}">${DOW[w]}</button>`).join('')}</div>
      ${fk.length?`<button class="btn dwc-fill" data-dwc="fill">지난 메모 금액으로 채우기: ${fk.map(t=>`${dwcRateL(t)} ${wonS(found[t])}`).join(', ')}</button>`:''}
      <label class="ck"><input type="checkbox" data-dwc-ig ${R.ig?'checked':''}> 스케줄에 적힌 금액 대신 위 금액으로 계산</label></section>
    <section><h4>날짜별 금액 <small>더 준 날은 금액만 고치세요</small></h4>${c.days?'':'<p class="dwc-none">출근한 날이 없어요. 위 달력에서 날짜를 눌러 넣으세요.</p>'}
      <ul class="dwc-days">${c.rows.filter(x=>!x.off).map(x=>`<li class="${x.v==null?'miss':''}"><span class="d"><b class="${x.wd===0?'su':x.wd===6?'sa':''}">${+x.date.slice(8)}일 (${DOW[x.wd]})</b><small>${esc(shLbl(x.sh,APP.D.store)||'종일')}${x.memo&&!memoMan(x.memo)?` · ${esc(x.memo)}`:''}${x.dup?' · 같은 날 한 번 더 적힘':''}${x.tag?` · ${x.tag}`:''}${x.as?` · 스케줄엔 ${esc(x.as)}`:''}</small></span>
        <span class="a"><input type="text" inputmode="decimal" data-dwc-day="${esc(x.id)}" value="${x.v==null?'':x.v.toLocaleString('ko-KR')}" placeholder="금액" aria-label="${+x.date.slice(8)}일 금액"><small class="${x.edit?'ed':''}">${esc(x.src)}${x.edit&&x.auto?` (원래 ${won(x.auto.v)})`:''}</small></span>
        ${x.man&&dwcKind(x.sh)[0]!=='t'?`<button class="btn sm" data-dwc="kind" data-id="${esc(x.id)}">${x.sh?'종일로':'오후로'}</button>`:x.edit?`<button class="btn sm" data-dwc="reset" data-id="${esc(x.id)}">원래대로</button>`:`<button class="btn sm" data-dwc="off" data-id="${esc(x.id)}">안 나옴</button>`}</li>`).join('')}</ul></section>
    ${cell?`<p class="dwc-none">지금 신고금액 칸: ${esc(cell)}</p>`:''}`;
}
function dwcShow(first){
  const s=dwSheet(); if(!s||!canPay()) return; const P=dwcPeople(s),i=P.findIndex(p=>p.r===DWC.r),p=P[i];
  const title=p?`${p.name} · ${dwcMon()}월 금액`:`${dwcMon()}월 알바 금액`,sub=p?`${esc(p.pos)}${dwReportable(s,p.r)?'':' · 신고 불가'}`:'이름을 누르면 출근일과 금액을 볼 수 있어요',body=p?dwcOneHtml(p):dwcListHtml();
  const c=p&&dwcCalc(p.k,dwcShifts(DW.sheet.slice(6))),foot=p?`<button class="btn" data-dwc="go" data-r="${i>0?P[i-1].r:''}" ${i>0?'':'disabled'} aria-label="이전 사람">‹</button><button class="btn pri grow" data-dwc="ok">${dwcOver(c.total)?'확인 · 두 칸에 나눠 넣기':`확인 · 신고금액에 ${won(c.total)} 넣기`}</button><button class="btn" data-dwc="go" data-r="${i<P.length-1?P[i+1].r:''}" ${i<P.length-1?'':'disabled'} aria-label="다음 사람">›</button>`:'';
  if(first){ openDrawer(title,sub,body,foot); $('#dBody').scrollTop=0; return; }
  const B=$('#dBody'),y=B.scrollTop,f=document.activeElement,sel=f&&B.contains(f)?(f.dataset.dwcRate?`[data-dwc-rate="${f.dataset.dwcRate}"]`:f.dataset.dwcDay?`[data-dwc-day="${f.dataset.dwcDay}"]`:f.dataset.d?`[data-d="${f.dataset.d}"]`:''):'',typed=sel?f.value:'';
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
  const s0=dwSheet(),c=dwcCalc(p.k,dwcShifts(DW.sheet.slice(6))),ac=dwAmountCol(s0),dc=dwcDayCol(s0);
  if(ac<0) return toast('명단에 신고금액 칸이 없어요');
  if(!c.days) return toast('출근한 날이 없어요. 달력에서 날짜를 눌러 넣으세요');
  if(dwcStaffLeft(p.k,c).length){ toast('직원으로 일한 날을 넣을지 먼저 골라주세요'); $('#dBody').scrollTop=0; return; }
  if(c.miss){ toast(`금액 없는 날 ${c.miss}일을 먼저 정해주세요`); $('#dBody').scrollTop=0; return; }
  if(c.total>DWC_CUT&&dc<0) return toast('명단에 초과금액을 넣을 근무일 칸이 없어요');
  dwcSaveAmounts(dwDraft(),p.r,p.k,c.total,ac,dc);
  const s=dwSheet(),sh=dwcShifts(DW.sheet.slice(6)),P=dwcPeople(s),i=P.findIndex(x=>x.r===p.r),nx=[...P.slice(i+1),...P.slice(0,i)].find(x=>{ const y=dwcCalc(x.k,sh); return y.rows.length&&dwcState(s,x.r,y)[1]!=='ok'; });
  toast(`${p.name} 님 ${dwcOver(c.total)||'신고금액 '+won(c.total)} 입력`); DWC.r=nx?nx.r:null; dwcShow(); $('#dBody').scrollTop=0;
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-dwc]'); if(!b||b.tagName!=='BUTTON'||DW.busy||!canPay()||!navAllowed('daily')||!dwSheet()) return; const a=b.dataset.dwc,p=DWC.r!=null?dwcP():null,id=b.dataset.id; clearTimeout(DWC.timer);
  if(a==='start'||a==='one'){ dwCommitEditor(); DWC.r=a==='one'?+b.dataset.r:null; if(document.activeElement) document.activeElement.blur(); dwcShow(true); return; }
  if(a==='list'){ DWC.r=null; dwcShow(); $('#dBody').scrollTop=0; return; }
  if((a==='open'||a==='go')&&b.dataset.r){ DWC.r=+b.dataset.r; dwcShow(); $('#dBody').scrollTop=0; return; }
  if(!p) return;
  if(a==='ok') return dwcOk(p);
  const rows=()=>dwcCalc(p.k,dwcShifts(DW.sheet.slice(6))).rows,bulk=(L,on)=>{ if(L.length) dwcEdit(p.k,o=>L.forEach(x=>dwcTurn(o,x,on))); };
  if(a==='day'){ const d=b.dataset.d,all=rows(),L=all.filter(x=>x.date===d),on=L.filter(x=>!x.off);
    if(!L.length){ const n={}; all.forEach(x=>{ const t=dwcKind(x.sh); n[t]=(n[t]||0)+1; }); const m=(Object.entries(n).sort((x,y)=>y[1]-x[1])[0]||['f'])[0]; dwcEdit(p.k,o=>{ o.d=o.d||{}; o.d['m'+d]={m}; }); toast(`${+d.slice(8)}일을 ${dwcKindL(m)} 근무로 넣었어요`); }
    else if(on.length&&L.every(x=>x.man)) dwcEdit(p.k,o=>L.forEach(x=>{ delete o.d[x.id]; }));
    else bulk(on.length?on:L,!on.length); }
  if(a==='off') bulk(rows().filter(x=>x.id===id),false);
  if(a==='alloff') bulk(rows().filter(x=>!x.off),false);
  if(a==='allon') bulk(rows().filter(x=>x.off),true);
  if(a==='missoff') bulk(rows().filter(x=>!x.off&&x.v==null),false);
  if(a==='kind') dwcEdit(p.k,o=>{ o.d[id].m=o.d[id].m==='p'?'f':'p'; });
  if(a==='reset') dwcEdit(p.k,o=>{ if(o.d) delete o.d[id]; });
  if(a==='we'){ const w=+b.dataset.w; dwcSetR(p.k,o=>{ o.we=o.we.includes(w)?o.we.filter(x=>x!==w):[...o.we,w]; }); }
  if(a==='split'){ const s=dwDraft(),ks=[...new Set(rows().filter(x=>x.ak).map(x=>x.ak))]; s.alias={...(s.alias||{})}; ks.forEach(k=>{ s.alias[k]=''; }); s.skip=(s.skip||[]).filter(k=>!ks.includes(k)); dwDirty(); toast('따로 떼었어요. 명단에 없는 사람 목록에서 등록할 수 있어요'); }
  if(a==='stno') dwcEdit(p.k,o=>{ o.nost=true; });
  if(a==='stadd'){ const L=dwcStaffLeft(p.k,dwcCalc(p.k,dwcShifts(DW.sheet.slice(6)))); if(L.length) dwcEdit(p.k,o=>{ o.d=o.d||{}; L.forEach(x=>{ o.d['m'+x.date]={m:dwcKind(x.sh),...(x.w&&!x.w.low?{a:x.w.v}:{})}; }); }); }
  if(a==='fill'){ const f=dwcFound(p.name,rows()); dwcSetR(p.k,o=>Object.assign(o.r,f)); }
  dwcShow();
});
// 표에서 사람을 고르면 그 사람 금액 버튼
function dwcOneBtn(){
  const s=dwSheet(),q=dwRange(),nm=s&&q&&q.r0===q.r1&&q.r0>0?String(s.rows[q.r0]?.[dwNameCol(s)]||'').trim():''; return nm?`<button class="dw-history" data-dwc="one" data-r="${q.r0}">${esc(nm)} ${dwcMon()}월 금액 보기</button>`:'';
}
