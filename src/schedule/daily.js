/* 일용직 원장: 개인정보는 공개 HTML 대신 기존 pay RLS로 보호되는 행에만 보관. */
const DW={sheet:null,year:null,store:null,a:null,b:null,drag:null,drafts:new Map(),busy:false,auto:{timer:null,saving:false,fail:0,at:''},search:'',hits:[],target:null,searchTimer:null,hideAmount:false,people:null,menuHidden:false,wide:false,mobileTools:false};
const dwClone=x=>JSON.parse(JSON.stringify(x));
const dwKey=()=>APP.sid+'|'+DW.sheet;
const dwSheets=()=>Object.keys(APP.D.pay||{}).filter(k=>k.startsWith('daily:')).sort();
const dwLabel=key=>`${key.slice(6,10)}년 ${+key.slice(-2)}월`;
const dwMonthKey=(year,month)=>`daily:${year}-${String(month).padStart(2,'0')}`;
function dwSheet(){ return DW.drafts.get(dwKey())||APP.D.pay[DW.sheet]; }
// 월별 편집 이력은 이 탭의 메모리에만 보관한다. 자동 저장은 새 편집으로 기록하지 않는다.
const dwHistories=new Map();
// JSONB에서 돌아온 속성 순서가 달라도 같은 원장으로 비교한다.
function dwSheetData(){
  return JSON.stringify(dwSheet(),(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)
    ?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
}
function dwSnapshot(){
  return {data:dwSheetData(),a:DW.a,b:DW.b};
}
function dwDraft(){
  const k=dwKey(), before=dwSnapshot();
  let h=dwHistories.get(k);
  if(!h||h.states[h.at].data!==before.data){
    h={states:[before],at:0};
    dwHistories.set(k,h);
  }
  h.states[h.at]=before;
  if(!DW.drafts.has(k)) DW.drafts.set(k,JSON.parse(before.data));
  return DW.drafts.get(k);
}
function dwDirty(){
  const h=dwHistories.get(dwKey()), after=dwSnapshot();
  if(h&&h.states[h.at].data!==after.data){
    h.states.splice(++h.at,Infinity,after);
    if(h.at>30){ h.states.shift(); h.at--; }
  }
  dwAutoSoon(); dwStatus(); dwHistoryButtons(); dwMissSoon();
}
function dwCanReplay(step){
  const h=dwHistories.get(dwKey());
  return !DW.busy&&!!h?.states[h.at+step];
}
function dwHistoryButtons(){
  for(const [name,step] of [['undo',-1],['redo',1]]){
    const btn=$('[data-dw="'+name+'"]');
    if(btn) btn.disabled=!dwCanReplay(step);
  }
}
function dwGridPosition(){
  const box=$('.dw-scroll');
  return {key:dwKey(),x:box?.scrollLeft||0,y:box?.scrollTop||0};
}
function dwRestorePosition(pos){
  const box=$('.dw-scroll');
  if(!box||dwKey()!==pos.key) return;
  box.scrollTo(pos.x,pos.y);
  if(DW.b) dwReady(); else box.focus({preventScroll:true});
}
function dwReplay(step){
  if(!dwCanReplay(step)) return;
  const pos=dwGridPosition(),h=dwHistories.get(pos.key);
  if(h.states[h.at].data!==dwSheetData()){
    dwHistories.delete(pos.key); dwHistoryButtons();
    toast('원장이 다른 곳에서 변경되어 이전 작업을 되돌릴 수 없어요.'); return;
  }
  h.at+=step;
  const state=h.states[h.at],s=JSON.parse(state.data);
  DW.drafts.set(pos.key,s);
  DW.a=state.a; DW.b=state.b;
  const cols=dwVisibleCols(s);
  if([DW.a,DW.b].some(p=>p&&(!cols.includes(p.c)||p.r>=dwRowCount(s)))) DW.a=DW.b=null;
  dwAutoSoon(); render(); dwRestorePosition(pos);
  toast(step<0?'실행 취소했어요':'다시 실행했어요');
}
/* 자동 저장(2026-11-15 사용자): 고친 뒤 2초 동안 더 고치지 않으면 조용히 저장(화면 다시 그리지 않음 → 선택·입력 그대로).
   고치는 중(입력 칸 열림)이면 기다림. 실패하면 점점 느리게 다시(5초→10초→…최대 5분, 전송량 규칙). 저장 버튼은 바로 저장 */
function dwAutoSoon(ms=2000){ clearTimeout(DW.auto.timer); DW.auto.timer=setTimeout(dwAutoRun,ms); }
function dwStatus(){ const el=$('#dw-status'); if(!el) return; const a=DW.auto;
  el.textContent=a.saving?'자동 저장 중…':DW.drafts.size?(a.fail?'저장 실패 · 잠시 뒤 다시 저장해요':'수정됨 · 곧 자동 저장'):(a.at?`자동 저장됨 ${a.at}`:'저장됨'); }
async function dwAutoRun(){
  const a=DW.auto; if(!DW.drafts.size||!canPay()) return;
  if(a.saving||DW.busy||$('.dw-editor')||DW.drag){ dwAutoSoon(1500); return; }
  a.saving=true; dwStatus();
  try{
    for(const [key,s] of [...DW.drafts]){ const i=key.indexOf('|'), sid=key.slice(0,i), id=key.slice(i+1), data=dwClone(s), snap=JSON.stringify(s);
      if(APP.be.putMany) await APP.be.putMany([{sid,kind:'pay',id,data}]); else await APP.be.put(sid,'pay',id,data);
      if(APP.sid===sid) APP.D.pay[id]=data;
      if(DW.drafts.get(key)===s&&JSON.stringify(s)===snap) DW.drafts.delete(key); }   // 저장하는 사이 또 고쳤으면 초안 유지 → 다음 차례에 저장
    a.fail=0; const n=new Date(); a.at=`${String(n.getHours()).padStart(2,'0')}:${String(n.getMinutes()).padStart(2,'0')}`;
  }catch(e){ a.fail++; }
  finally{ a.saving=false; dwStatus(); if(DW.drafts.size) dwAutoSoon(a.fail?Math.min(300000,5000*2**(a.fail-1)):2000); }
}
function dwCol(c){ let s=''; for(c++;c;c=Math.floor((c-1)/26)) s=String.fromCharCode(65+(c-1)%26)+s; return s; }
function dwRange(){ if(!DW.a||!DW.b) return null; return {r0:Math.min(DW.a.r,DW.b.r),r1:Math.max(DW.a.r,DW.b.r),c0:Math.min(DW.a.c,DW.b.c),c1:Math.max(DW.a.c,DW.b.c)}; }
function dwRangeText(){ const q=dwRange(); return q?`${dwCol(q.c0)}${q.r0+1}:${dwCol(q.c1)}${q.r1+1}`:'선택 없음'; }
const dwNormalize=s=>String(s??'').normalize('NFKC').replace(/\s+/g,'').toLocaleLowerCase('ko-KR');
function dwAmountCol(s){ return s.rows[0].findIndex(v=>dwNormalize(v)==='신고금액'); }
// 열 너비·행 높이 조절(2026-11-29 사용자: 행이나 열 넓히기) — 머리글 가장자리를 끌기. 열은 widths(저장 단위), 행은 heights{행:px}. 고치면 자동 저장
const dwColPx=(s,c)=>Math.max(40,Math.round(s.widths[c]*.92));
function dwResizeStart(e,el){
  if(DW.busy||!canPay()||!navAllowed('daily')) return; e.preventDefault(); e.stopPropagation(); dwCommitEditor();
  const col=el.dataset.rzc!=null, idx=+(col?el.dataset.rzc:el.dataset.rzr), s=dwSheet();
  const tgt=col?$(`.dw-grid col[data-dw-cw="${idx}"]`):el.closest('tr'); if(!tgt) return;
  const start=col?e.clientX:e.clientY, base=col?dwColPx(s,idx):tgt.getBoundingClientRect().height;
  DW.rz={col,idx,tgt,start,base,v:base,moved:false}; document.body.classList.add(col?'dw-rz-col':'dw-rz-row'); el.setPointerCapture?.(e.pointerId);
}
document.addEventListener('pointermove',e=>{ const z=DW.rz; if(!z) return; const d=(z.col?e.clientX:e.clientY)-z.start; if(Math.abs(d)>2) z.moved=true;
  z.v=Math.round(Math.max(z.col?40:26,Math.min(z.col?900:400,z.base+d))); if(z.col) z.tgt.style.width=z.v+'px'; else z.tgt.style.height=z.v+'px'; });
function dwResizeEnd(){ const z=DW.rz; if(!z) return; DW.rz=null; document.body.classList.remove('dw-rz-col','dw-rz-row'); if(!z.moved) return;
  DW.rzClick=Date.now(); const d=dwDraft(); if(z.col) d.widths[z.idx]=Math.round(z.v/.92); else (d.heights=d.heights||{})[z.idx]=z.v; dwDirty(); }
document.addEventListener('pointerup',dwResizeEnd); document.addEventListener('pointercancel',dwResizeEnd);
document.addEventListener('pointerdown',e=>{ const el=e.target.closest('.dw-rz-c,.dw-rz-r'); if(el&&e.button===0) dwResizeStart(e,el); },true);
// 끈 뒤 따라오는 클릭(열·행 전체 선택)은 무시, 두 번 누르면 원래 크기
document.addEventListener('click',e=>{ if(e.target.closest('.dw-rz-c,.dw-rz-r')||Date.now()-(DW.rzClick||0)<300){ e.stopPropagation(); e.preventDefault(); } },true);
document.addEventListener('dblclick',e=>{ const el=e.target.closest('.dw-rz-c,.dw-rz-r'); if(!el||DW.busy||!canPay()||!navAllowed('daily')) return; e.stopPropagation();
  const d=dwDraft(); if(el.dataset.rzc!=null){ const c=+el.dataset.rzc, def=[90,130,140,100,100,100,220,140,250][c]||120; d.widths[c]=def; } else if(d.heights) delete d.heights[+el.dataset.rzr]; dwDirty(); render(); },true);
function dwVisibleCols(s){ return s.widths.map((_,c)=>c).filter(c=>!DW.hideAmount||c!==dwAmountCol(s)); }
function dwReportable(s,r){
  if(r===0) return true;
  const c=s.rows[0].findIndex(v=>dwNormalize(v)==='신고가능여부');
  const status=dwNormalize(s.rows[r][c]);
  return !(/불가|불가능|신고안|신고못/.test(status)||['x','×','✕','❌','불','안됨','no','n','불능'].includes(status));
}
function dwCopyPeople(){
  if(DW.busy||!canPay()||!navAllowed('daily')) return;
  const q=dwRange(),s=dwSheet(); if(!q) return;
  const rows=s.rows.slice(Math.max(1,q.r0),q.r1+1).filter(row=>String(row[1]||'').trim());
  if(!rows.length){ toast('복사할 사람의 행을 선택해 주세요.'); return; }
  DW.people={sid:APP.sid,headers:s.rows[0].slice(),rows:dwClone(rows)};
  render(); toast(`${rows.length}명을 복사했어요. 원하는 월에서 ‘복사한 사람 추가’를 누르세요.`);
}
function dwPastePeople(){
  if(DW.busy||!canPay()||!navAllowed('daily')||!DW.people||DW.people.sid!==APP.sid) return;
  const s=dwDraft();
  while(s.rows.length>1&&s.rows.at(-1).every(v=>!String(v).trim())) s.rows.pop();
  const start=s.rows.length;
  for(const source of DW.people.rows){
    const row=s.widths.map((_,c)=>{
      const header=dwNormalize(s.rows[0][c]),from=DW.people.headers.findIndex(h=>dwNormalize(h)===header);
      return !header||/신고금액|근무일|비고|메모/.test(header)||from<0?'':source[from]||'';
    });
    s.rows.push(row);
  }
  DW.a={r:start,c:0}; DW.b={r:s.rows.length-1,c:s.widths.length-1}; dwDirty(); render();
  toast(`${DW.people.rows.length}명을 추가했어요. 근무 내역을 입력하면 자동 저장돼요.`);
}
/* 스케줄엔 있는데 명단에 없는 당일알바 (2026-12-30 사용자: "당일알바 중 이번달 스케줄에 들어갔는데 일용직근로자 당월에 없는 사람 찾는 기능")
   보고 있는 달의 단기·당일 기록 이름을 그 달 원장 성함과 견줌. 빈자리(???)는 제외. '안 넣어도 돼요'는 그 달 원장의 skip 에 남음 */
const dwNm=v=>String(v??'').normalize('NFKC').replace(/\([^)]*\)/g,'').replace(/[^가-힣a-zA-Z]/g,'').toLowerCase();
const dwNameCol=s=>{ const c=(s.rows[0]||[]).findIndex(v=>/^(성함|이름|성명)$/.test(dwNormalize(v))); return c<0?1:c; };
const dwNear=(a,b)=>a!==b&&Math.min(a.length,b.length)>=2&&(a.includes(b)||b.includes(a)||(a.length===b.length&&a.length>=3&&[...a].filter((ch,i)=>ch!==b[i]).length===1));
/* 그 달에 일한 알바: 단기·당일 기록 + 직원 중 '일용직 명단에도 넣기'(staff.dw, 명단 이름이 다르면 staff.dwName) 로 표시한 고정알바(2026-12-30 사용자).
   from: 이 날부터, now: 지금까지 출근 시간이 된 것만 */
function dwWorkers(month,from='',now=null){
  const D=APP.D,by=new Map(),today=now?ds(now):'',min=now?now.getHours()*60+now.getMinutes():0;
  const add=(name,date,pos,sh,fix)=>{ const k=dwNm(name); if(!k||date<from) return; if(now&&(date>today||(date===today&&spanOf(D.store,sh)[0]>min))) return;
    const o=by.get(k)||{k,name:String(name).trim(),dates:new Set(),pos:{},fix:false}; o.dates.add(date); o.fix=o.fix||fix; if(pos) o.pos[pos]=(o.pos[pos]||0)+1; by.set(k,o); };
  for(const x of Object.values(D.spot||{})) if(x&&!x.vac&&String(x.date||'').startsWith(month+'-')) add(x.name,x.date,x.pos,x.sh,false);
  if(Object.values(D.staff||{}).some(s=>s&&s.dw)){ const rules=rulesSorted(D),last=new Date(+month.slice(0,4),+month.slice(5),0).getDate();
    for(let n=1;n<=last;n++){ const d=new Date(+month.slice(0,4),+month.slice(5)-1,n),key=ds(d); if(key<from||(now&&key>today)) continue;
      for(const x of resolve(D,d,{rules,quiet:true}).list){ const s=x.sid&&D.staff[x.sid]; if(s&&s.dw&&!x.payoff) add(s.dwName||s.name,key,x.pos,x.sh,true); } } }
  return by;
}
/* 성을 빼고 적은 이름도 같은 사람으로(2026-12-30 사용자: "이름에 성있고 없고도 같이나오지?"). 스케줄 이름 → 명단 이름.
   짝이 한 명뿐이고, 같은 날 둘 다 일한 적 없고, 다른 달 명단에 따로 적힌 적 없을 때만. s.alias: '이름'=같은 사람, ''=다른 사람(사용자가 정함) */
const dwShort=(a,b)=>a!==b&&Math.min(a.length,b.length)>=2&&Math.abs(a.length-b.length)<=2&&(a.endsWith(b)||b.endsWith(a));
function dwAlias(s,sheetKey,days){
  const of=p=>new Set(p.rows.slice(1).map(r=>dwNm(r[dwNameCol(p)])).filter(Boolean)),keys=of(s),all=[...new Set([...keys,...days.keys()])],out={}; let past=null;
  for(const [k,L] of days){ if(keys.has(k)) continue; const a=(s.alias||{})[k]; if(a!=null){ if(keys.has(a)) out[k]=a; continue; }
    const c=all.filter(x=>dwShort(x,k)),to=c[0]; if(c.length!==1||!keys.has(to)||all.some(x=>x!==k&&dwShort(x,to))) continue;
    const have=new Set(days.get(to)||[]); if([...L].some(d=>have.has(d))) continue;
    past=past||dwSheets().filter(x=>x!==sheetKey).map(x=>of(DW.drafts.get(APP.sid+'|'+x)||APP.D.pay[x])); if(past.some(q=>q.has(k)&&q.has(to))) continue;
    out[k]=to; }
  return out;
}
// 이름이 비슷해도 다른 달 명단에 둘 다 따로 적혀 있으면 서로 다른 사람
function dwMissCalc(s,sheetKey,by){
  const out={list:[],skipped:[],total:by.size},names=p=>{ const c=dwNameCol(p); return p.rows.slice(1).map(r=>String(r[c]||'').trim()).filter(Boolean); };
  const have=names(s),keys=new Set(have.map(dwNm)),skip=new Set(s.skip||[]),others=dwSheets().filter(k=>k!==sheetKey),order=[...others.filter(k=>k<sheetKey).reverse(),...others.filter(k=>k>sheetKey)];
  const past=order.map(key=>{ const p=DW.drafts.get(APP.sid+'|'+key)||APP.D.pay[key]; return {key,p,set:new Set(names(p).map(dwNm))}; });
  const staff=new Set(Object.values(APP.D.staff||{}).filter(Boolean).map(x=>dwNm(x.name)));
  const al=dwAlias(s,sheetKey,new Map([...by].map(([k,o])=>[k,[...o.dates]]))); out.same=[];
  for(const o of by.values()){ if(keys.has(o.k)) continue; if(al[o.k]&&!skip.has(o.k)){ out.same.push(`${o.name} → ${have.find(n=>dwNm(n)===al[o.k])}`); out.total--; continue; }
    o.dates=[...o.dates].sort(); o.pos=(Object.entries(o.pos).sort((a,b)=>b[1]-a[1])[0]||[''])[0]; o.staff=!o.fix&&staff.has(o.k);
    o.near=(s.alias||{})[o.k]===''?'':have.find(n=>{ const k=dwNm(n); return dwNear(k,o.k)&&!past.some(q=>q.set.has(k)&&q.set.has(o.k)); })||'';
    const q=past.find(q=>q.set.has(o.k)); if(q){ const c=dwNameCol(q.p); o.src={key:q.key,r:q.p.rows.findIndex((row,i)=>i>0&&dwNm(row[c])===o.k)}; }
    (skip.has(o.k)?out.skipped:out.list).push(o); }
  const sort=(a,b)=>a.dates[0].localeCompare(b.dates[0])||a.name.localeCompare(b.name,'ko'); out.list.sort(sort); out.skipped.sort(sort); return out;
}
const dwMissing=()=>dwSheet()&&DW.sheet?dwMissCalc(dwSheet(),DW.sheet,dwWorkers(DW.sheet.slice(6))):{list:[],skipped:[],same:[],total:0};
/* 체크한 사람만 등록(2026-12-30 사용자: "자동등록 말고 버튼눌러서" → "선택한 사람만 등록되게"). 처음엔 아무도 체크 안 됨, 달을 바꾸면 체크 해제 */
const dwPick=()=>{ if(!DW.pick||DW.pick.key!==dwKey()) DW.pick={key:dwKey(),set:new Set()}; return DW.pick.set; };
const dwPicked=()=>{ const p=dwPick(); return dwMissing().list.filter(o=>p.has(o.k)); };
function dwPickPaint(){ const n=dwPicked().length,all=$$('#dw-miss [data-miss-pick]'),b=$('#dw-miss [data-dw="missgo"]'),a=$('#dw-miss [data-dw="missall"]'); if(b){ b.textContent=n?`선택한 ${n}명 등록`:'등록할 사람을 체크하세요'; b.disabled=DW.busy||!n; } if(a) a.textContent=n&&n===all.length?'전체 해제':'전체 선택'; }
document.addEventListener('change',e=>{ const x=e.target.closest('[data-miss-pick]'); if(!x) return; if(x.checked) dwPick().add(x.dataset.missPick); else dwPick().delete(x.dataset.missPick); dwPickPaint(); });
function dwMissHtml(){
  const m=dwMissing(),mon=+DW.sheet.slice(-2),dis=DW.busy?'disabled':''; if(!m.total) return '';
  const day=k=>`${+k.slice(8)}일`, pick=dwPick(), n=m.list.filter(o=>pick.has(o.k)).length, came=dwWorkers(DW.sheet.slice(6),'',new Date());
  const row=o=>`<li><label class="dw-miss-who"><input type="checkbox" data-miss-pick="${esc(o.k)}" ${pick.has(o.k)?'checked':''} ${dis}><span><b>${esc(o.name)}</b>${o.fix?'고정알바 ':''}${esc(o.pos)}${o.pos?' ':''}${o.dates.length}일 근무: ${o.dates.map(day).join(', ')}${came.has(o.k)?'':' (아직 출근 전)'}${o.near?`<em>명단에 비슷한 이름이 있어요: ${esc(o.near)}</em>`:''}${o.staff?'<em>직원 목록에도 있는 이름이에요</em>':''}<i>${o.src?`${dwLabel(o.src.key)} 명단의 정보도 같이 들어가요`:'예전 정보가 없어 이름만 들어가요'}</i></span></label>
    <button class="btn sm" data-dw="missskip" data-k="${esc(o.k)}" ${dis}>${o.near?'같은 사람이에요':'안 넣어도 돼요'}</button></li>`;
  return `<div class="dw-miss-top"><p role="status">${m.list.length?`<b>${mon}월 스케줄엔 있는데 명단에 없는 알바 ${m.list.length}명</b><span>${m.list.map(o=>esc(o.name)).join(', ')}</span>`:`<b class="ok">${mon}월에 일한 알바 ${m.total}명이 모두 확인됐어요</b>`}${m.same.length?`<span>같은 사람으로 봤어요: ${esc(m.same.join(', '))}</span>`:''}</p>${m.list.length||m.skipped.length?`<button class="btn ${m.list.length&&!DW.missOpen?'pri':''}" data-dw="miss" aria-expanded="${!!DW.missOpen}">${DW.missOpen?'접기':m.list.length?'골라서 등록':'뺀 사람 보기'}</button>`:''}</div>
    ${DW.missOpen?`${m.list.length?`<ul>${m.list.map(row).join('')}</ul><div class="dw-miss-go"><button class="btn" data-dw="missall" ${dis}>${n&&n===m.list.length?'전체 해제':'전체 선택'}</button><button class="btn pri" data-dw="missgo" ${n&&!DW.busy?'':'disabled'}>${n?`선택한 ${n}명 등록`:'등록할 사람을 체크하세요'}</button></div>`:''}${m.skipped.length?`<div class="dw-miss-skip"><span>안 넣기로 한 사람</span>${m.skipped.map(o=>`<button class="btn sm" data-dw="missback" data-k="${esc(o.k)}" ${dis}>${esc(o.name)} 되돌리기</button>`).join('')}</div>`:''}`:''}`;
}
const dwMissCard=()=>{ const h=dwMissHtml(); return `<div class="card dw-miss" id="dw-miss" ${h?'':'hidden'}>${h}</div>`; };
// 표에서 이름을 고치면 조금 뒤 목록도 새로(바로 바꾸면 누르던 버튼이 사라져 눌리지 않음)
let dwMissTimer=null;
function dwMissSoon(){ clearTimeout(dwMissTimer); dwMissTimer=setTimeout(()=>{ const el=$('#dw-miss'); if(!el||!dwSheet()||!canPay()) return; const h=dwMissHtml(); if(h!==el.dwHtml){ el.innerHTML=h; el.dwHtml=h; el.hidden=!h; } },400); }
function dwMissRow(s,o){
  const nc=dwNameCol(s),p=o.src?(DW.drafts.get(APP.sid+'|'+o.src.key)||APP.D.pay[o.src.key]):null;
  const row=s.widths.map((_,c)=>{ const h=dwNormalize(s.rows[0][c]),from=p&&h&&!/신고금액|근무일|비고|메모/.test(h)?p.rows[0].findIndex(v=>dwNormalize(v)===h):-1; return from<0?'':p.rows[o.src.r][from]||''; });
  row[nc]=o.name; if(nc!==0&&!row[0]) row[0]=/주방/.test(o.pos)?'주방':/홀/.test(o.pos)?'홀':o.pos; return row;
}
function dwMissAdd(list){
  if(!list.length) return; const s=dwDraft(),nc=dwNameCol(s);
  while(s.rows.length>1&&s.rows.at(-1).every(v=>!String(v).trim())) s.rows.pop();
  const start=s.rows.length;
  for(const o of list) s.rows.push(dwMissRow(s,o));
  DW.a={r:start,c:0}; DW.b={r:s.rows.length-1,c:s.widths.length-1}; DW.target=null; dwDirty(); render();
  $(`.dw-grid td[data-dwr="${start}"][data-dwc="${nc}"]`)?.scrollIntoView({block:'nearest',inline:'nearest'});
  toast(`${list.length===1?list[0].name+' 님을':list.length+'명을'} 명단 맨 아래에 추가했어요`);
}
function dwMissSkip(k,on){ const near=on?(dwMissing().list.find(o=>o.k===k)||{}).near:'',s=dwDraft(),set=new Set(s.skip||[]); on?set.add(k):set.delete(k); s.skip=[...set]; s.alias=s.alias||{}; if(on) s.alias[k]=near?dwNm(near):''; else if(s.alias[k]) delete s.alias[k]; if(!Object.keys(s.alias).length) delete s.alias; dwDirty(); render(); }
function dwFind(){
  const query=dwNormalize(DW.search),hits=[];
  if(query) for(const key of dwSheets().reverse()){
    const s=DW.drafts.get(APP.sid+'|'+key)||APP.D.pay[key];
    s.rows.forEach((row,r)=>{ if(r>0&&row.some(v=>dwNormalize(v).includes(query))) hits.push({key,r,name:row[1]||'(이름 없음)',pos:row[0]||'',month:dwLabel(key)}); });
  }
  DW.hits=hits; return hits;
}
function dwReveal(){ if(DW.target&&DW.target.key===DW.sheet) $(`.dw-grid td[data-dwr="${DW.target.r}"][data-dwc="1"]`)?.scrollIntoView({block:'center',inline:'nearest'}); }
function dwGoSheet(key,r=null){
  if(DW.busy||!dwSheets().includes(key)) return;
  dwCommitEditor();
  DW.sheet=key; DW.year=+key.slice(6,10); DW.a=DW.b=null;
  DW.target=r==null?DW.hits.find(h=>h.key===key)||null:{key,r}; render(); dwReveal();
}
function dwSearchRun(){
  if(APP.view!=='daily'||!canPay()) return;
  const input=$('#dw-search'),focused=document.activeElement===input;
  dwFind(); DW.target=DW.hits[0]||null;
  if(DW.target){ DW.sheet=DW.target.key; DW.year=+DW.sheet.slice(6,10); DW.a=DW.b=null; }
  render(); dwReveal(); if(focused) $('#dw-search')?.focus({preventScroll:true});
}
function dwSearchBox(){
  return `<div class="dw-searchbar"><label for="dw-search">전체 기간 검색</label><input id="dw-search" type="search" placeholder="이름·연락처·메모 검색" value="${esc(DW.search)}" autocomplete="off" ${DW.busy?'disabled':''}><span role="status">${DW.search.trim()?`${DW.hits.length}건`:'모든 연도·월에서 찾아요'}</span></div>
    ${DW.search.trim()?`<div class="dw-results" aria-label="전체 월 검색 결과">${DW.hits.length?DW.hits.map((h,i)=>`<button type="button" class="dw-result" data-dw-hit="${i}" aria-current="${DW.target?.key===h.key&&DW.target?.r===h.r?'true':'false'}"><b>${esc(h.name)}</b><span>${esc(h.month)} · ${esc(h.pos)} · ${h.r+1}행</span></button>`).join(''):'<p class="dw-noresult">일치하는 내용이 없어요.</p>'}</div>`:''}`;
}
function dwCellText(row,r,c,hit){
  const value=esc(row[c]||'');
  return hit&&(c===1||dwNormalize(row[c]).includes(dwNormalize(DW.search)))?`<mark>${value}</mark>`:value;
}
// 원본 강조 구분은 유지하고 화면과 PDF에 같은 차분한 팔레트를 사용.
function dwTone(color,ink=false){
  const m=/^#([\da-f]{6})$/i.exec(color||''); if(!m) return ink?'#34413c':null;
  const v=[0,2,4].map(i=>parseInt(m[1].slice(i,i+2),16)/255),max=Math.max(...v),min=Math.min(...v),d=max-min;
  if(d<.08) return ink?'#34413c':null;
  let h=max===v[0]?(v[1]-v[2])/d:max===v[1]?2+(v[2]-v[0])/d:4+(v[0]-v[1])/d; h=(h*60+360)%360;
  if(h<35||h>=345) return ink?'#925e58':'#f6e9e4';
  if(h<75) return ink?'#887044':'#f8f1dd';
  if(h<175) return ink?'#52705d':'#e9f1e9';
  if(h<265) return ink?'#5c718b':'#eaf0f7';
  return ink?'#886879':'#f3eaf0';
}
function dwCellTheme(s,r,c){ const t=(s.styles||{})[r+','+c]||{},pos=r>0&&c===0?({홀:'#f2cd62',주방:'#83c99a',주차:'#c09bdb'}[dwNormalize(s.rows[r]?.[c])]):null; return {bg:pos||dwTone(t.bg)||(r===0?'#edf2ee':r%2?'#ffffff':'#fafbf9'),fg:t.fg?dwTone(t.fg,true):r===0?'#3d5747':'#26362d',bold:true,align:pos?'center':t.align||'left'}; }
function dwStyle(s,r,c){ const t=dwCellTheme(s,r,c); return `background:${t.bg};color:${t.fg};font-weight:${t.bold?800:700};text-align:${t.align}`; }
function dwMonthTools(){
  const years=[...new Set([...dwSheets().map(k=>+k.slice(6,10)),DW.year-1,DW.year,DW.year+1])].sort((a,b)=>a-b);
  return `<div class="card dw-tools">${dwSearchBox()}<div class="dw-yearbar"><button class="btn sm" data-dw-year="${DW.year-1}" ${DW.busy?'disabled':''} aria-label="이전 연도">‹</button><label>연도 <select id="dw-year" ${DW.busy?'disabled':''}>${years.map(y=>`<option value="${y}" ${y===DW.year?'selected':''}>${y}년</option>`).join('')}</select></label><button class="btn sm" data-dw-year="${DW.year+1}" ${DW.busy?'disabled':''} aria-label="다음 연도">›</button><button class="btn sm" data-dw="newmonth" ${DW.busy?'disabled':''}>+ 월 만들기</button></div>
    <div class="dw-months" role="group" aria-label="월 선택">${Array.from({length:12},(_,i)=>{ const key=dwMonthKey(DW.year,i+1),exists=dwSheets().includes(key); return `<button type="button" ${exists?`data-dw-month="${key}"`:`data-dw-newmonth="${i+1}" class="dw-month-empty"`} aria-pressed="${key===DW.sheet}" ${DW.busy?'disabled':''}>${exists?'':'+ '}${i+1}월</button>`; }).join('')}</div></div>`;
}
// 화면에만 여분의 칸을 두고 입력한 행까지만 원장에 추가한다.
const dwRowCount=s=>s.rows.length+20;
function dwEnsureRow(s,r){
  while(s.rows.length<=r) s.rows.push(s.widths.map(()=>''));
  return s.rows[r];
}
function dwRowHtml(s,r,visible,hit=false){
  const row=s.rows[r]||[];
  return `<tr class="${hit?'dw-search-hit':''} ${DW.target?.key===DW.sheet&&DW.target?.r===r?'dw-search-current':''}" ${s.heights?.[r]?`style="height:${s.heights[r]}px"`:''}><th data-dw-row="${r}" tabindex="0" role="button" aria-label="${r+1}행 전체 선택">${r+1}<span class="dw-rz-r" data-rzr="${r}" title="끌어서 행 높이 바꾸기 · 두 번 누르면 원래대로" aria-hidden="true"></span></th>${visible.map(c=>`<td data-dwr="${r}" data-dwc="${c}" style="${dwStyle(s,r,c)}" aria-selected="${dwContains(r,c)}" class="${dwContains(r,c)?'dw-selected':''} ${[2,3,7].includes(c)?'dw-compact':''}">${dwCellText(row,r,c,hit)}</td>`).join('')}</tr>`;
}
function dwExtendGrid(s){
  const body=$('.dw-grid tbody'), visible=dwVisibleCols(s);
  if(!body) return;
  // 편집 종료 시 표 전체를 다시 그리면 다음 칸의 포커스와 스크롤이 사라진다.
  for(let r=body.rows.length;r<dwRowCount(s);r++)
    body.insertAdjacentHTML('beforeend',dwRowHtml(s,r,visible));
}
// 탭 진입 때만 한국 시간 기준 월을 선택한다. 검색·저장·실시간 갱신 중에는 선택을 유지한다.
function dwOpenCurrentMonth(){
  dwCommitEditor();
  const kst=new Date(Date.now()+9*3600000);
  DW.year=kst.getUTCFullYear();
  DW.sheet=dwMonthKey(DW.year,kst.getUTCMonth()+1);
  DW.a=DW.b=DW.target=null;
  DW.search=''; DW.hits=[]; clearTimeout(DW.searchTimer);
}
function vDaily(){
  if(!navAllowed('daily')) return '';
  if(DW.store!==APP.sid){
    DW.store=APP.sid; DW.people=null;
    dwOpenCurrentMonth();
  }
  if(!canPay()) return `<div class="vh"><h1>일용직근무자</h1>${payToggle()}</div><div class="card empty"><b>개인정보가 포함된 원장이에요</b>위의 ‘금액 보기’를 눌러 열어주세요.</div>`;
  const s=dwSheet();
  dwFind();
  if(!s&&DW.sheet) return `<div class="vh dw-heading"><h1>일용직근무자</h1>${payToggle()}</div>${dwMonthTools()}
    <div class="card empty"><b>${dwLabel(DW.sheet)} 원장이 아직 없어요</b>
      <button class="btn pri" data-dw="newmonth">${+DW.sheet.slice(-2)}월 원장 만들기</button></div>`;
  if(!s) return `<div class="vh dw-heading"><h1>일용직근무자</h1>${payToggle()}</div>${dwMonthTools()}<div class="card empty"><b>${DW.year}년에 등록된 원장이 없어요</b>원하는 월의 + 버튼을 눌러 새로 만든 뒤 필요한 사람만 복사해 추가하세요.</div>`;
  const visible=dwVisibleCols(s);
  const hitRows=new Set(DW.hits.filter(h=>h.key===DW.sheet).map(h=>h.r));
  return `<section class="dw-workspace ${DW.wide?'dw-wide':''} ${DW.mobileTools?'dw-expanded':''}">
    <div class="vh dw-heading"><div><h1>일용직근무자 <small>${esc(s.name)}</small></h1></div>
      ${payToggle()}
      <button class="btn pri" data-dwc="start">한 달 금액 계산</button>
      <button class="btn" data-dw="menu" aria-pressed="${DW.menuHidden}">${DW.menuHidden?'왼쪽 메뉴 보이기':'왼쪽 메뉴 숨기기'}</button>
      <button class="btn" data-dw="tools" aria-expanded="${DW.mobileTools}">${DW.mobileTools?'도구 접기':'검색·월·편집'}</button>
      <button class="btn" data-dw="wide" aria-pressed="${DW.wide}">${DW.wide?'기본 보기':'표 넓게 보기'}</button>
    </div>
    ${dwMonthTools()}
    ${dwMissCard()}
    <div class="card dw-toolbar">
    <div class="dw-tool-row"><div class="dw-tool-group" role="group" aria-label="범위 선택과 편집"><button class="btn" data-dw="all">전체 선택</button><button class="btn" data-dw="clear">선택 해제</button><button class="btn" data-dw="copy" ${DW.busy||!dwRange()?'disabled':''}>선택 범위 복사</button><button class="btn" data-dw="add" ${DW.busy?'disabled':''}>+ 행 추가</button></div><div class="dw-tool-group dw-view-group"><button class="btn" data-dw="amount" aria-pressed="${DW.hideAmount}">${DW.hideAmount?'신고금액 보이기':'신고금액 숨기기'}</button></div></div>
    <div class="dw-tool-row dw-tool-bottom"><div class="dw-tool-group" role="group" aria-label="사람 복사"><button class="btn" data-dw="copypeople" ${DW.busy||!dwRange()?'disabled':''}>선택한 사람 복사</button><button class="btn" data-dw="pastepeople" ${DW.busy||!DW.people||DW.people.sid!==APP.sid?'disabled':''}>복사한 사람 추가${DW.people?.sid===APP.sid?' ('+DW.people.rows.length+'명)':''}</button></div><div class="dw-save-group"><span id="dw-status" role="status">${DW.busy?'저장 중…':DW.auto.saving?'자동 저장 중…':DW.drafts.has(dwKey())?(DW.auto.fail?'저장 실패 · 잠시 뒤 다시 저장해요':'수정됨 · 곧 자동 저장'):DW.auto.at?`자동 저장됨 ${DW.auto.at}`:'저장됨'}</span>
    <button class="btn" data-dw="save" ${DW.busy?'disabled':''}>저장</button><button class="btn pri" data-dw="pdf" ${DW.busy||!dwRange()?'disabled':''}>선택 범위 PDF</button></div></div></div>
    <div class="dw-info">
      <button class="dw-history" data-dw="undo" title="실행 취소 (Ctrl+Z)" ${dwCanReplay(-1)?'':'disabled'}>↶ 실행 취소</button>
      <button class="dw-history" data-dw="redo" title="다시 실행 (Ctrl+Y / Ctrl+Shift+Z)" ${dwCanReplay(1)?'':'disabled'}>↷ 다시 실행</button>
      <details class="dw-guide"><summary>사용법</summary><p class="help dw-help">Ctrl+Z 실행 취소 · Ctrl+Y / Ctrl+Shift+Z 다시 실행 · Ctrl+S 저장 · Ctrl+F 전체 기간 검색<br>
      Ctrl+A 전체 선택 · Ctrl+C 복사 · Ctrl+X 잘라내기 · Ctrl+V 붙여넣기 · Ctrl+D 맨 위 값으로 아래 채우기 · Ctrl+R 맨 왼쪽 값으로 오른쪽 채우기<br>
      Shift+방향키 범위 선택 · Shift+Space 행 선택 · Ctrl+Space 열 선택 · Home / End 행 처음·끝 · Ctrl+Home / Ctrl+End 표 처음·끝 · F2 수정 · Esc 입력 취소 · 아래 빈 행에 입력하면 새 행이 자동으로 생겨요 · 더블클릭 수정 · 방향키로 입력 확정 후 셀 이동 · Tab 오른쪽 / Enter 아래쪽 · Alt+Enter 줄바꿈. 사람 복사는 기본정보만 가져와요. PDF는 신고 불가능한 행과 숨긴 신고금액 열을 제외해요. 편집을 마치면 자동 저장됩니다.</p></details>
    <div class="dw-selection" id="dw-range" aria-live="polite">${dwRangeText()}</div><span id="dw-one">${dwcOneBtn()}</span></div>
    <div class="dw-scroll" tabindex="0" role="region" aria-label="일용직근무자 표"><table class="dw-grid" role="grid" aria-label="${esc(s.name)} 일용직근무자"><colgroup><col style="width:44px">${visible.map(c=>`<col data-dw-cw="${c}" style="width:${dwColPx(s,c)}px">`).join('')}</colgroup>
    <thead><tr><th></th>${visible.map(c=>`<th data-dw-col="${c}" tabindex="0" role="button" aria-label="${dwCol(c)}열 전체 선택">${dwCol(c)}<span class="dw-rz-c" data-rzc="${c}" title="끌어서 열 너비 바꾸기 · 두 번 누르면 원래대로" aria-hidden="true"></span></th>`).join('')}</tr></thead><tbody>${Array.from({length:dwRowCount(s)},(_,r)=>dwRowHtml(s,r,visible,hitRows.has(r))).join('')}</tbody></table></div></section>`;
}
function dwContains(r,c){ const q=dwRange(); return !!q&&r>=q.r0&&r<=q.r1&&c>=q.c0&&c<=q.c1; }
function dwPaint(){
  $$('.dw-grid td').forEach(t=>{ const on=dwContains(+t.dataset.dwr,+t.dataset.dwc); t.classList.toggle('dw-selected',on); t.setAttribute('aria-selected',String(on)); });
  if($('#dw-range')) $('#dw-range').textContent=dwRangeText();
  if($('#dw-one')) $('#dw-one').innerHTML=dwcOneBtn();
  for(const action of ['pdf','copy','copypeople']){ const btn=$(`[data-dw="${action}"]`); if(btn) btn.disabled=DW.busy||!dwRange(); }
}

function dwCommitEditor(){ $('.dw-editor')?.dwCommit?.(); }
const DW_ARROWS={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]};
function dwMoveArrow(r,c,key,extend=false){
  const [dr,dc]=DW_ARROWS[key], s=dwSheet(), cols=dwVisibleCols(s);
  const row=Math.max(0,Math.min(dwRowCount(s)-1,r+dr));
  const col=Math.max(0,Math.min(cols.length-1,cols.indexOf(c)+dc));
  dwFocusCell(row,cols[col],false,extend);
}
function dwFocusCell(r,c,edit=false,extend=false){
  DW.b={r,c};
  if(!extend) DW.a=DW.b;
  dwPaint();
  const td=$(`.dw-grid td[data-dwr="${r}"][data-dwc="${c}"]`);
  td?.scrollIntoView({block:'nearest',inline:'nearest'});
  if(edit) dwEdit(td); else dwReady();
}
function dwStep(r,c,key,reverse,edit){
  const s=dwSheet(),cols=dwVisibleCols(s),last=cols.length-1,dir=reverse?-1:1;
  if(key==='Tab'){
    let i=cols.indexOf(c)+dir;
    if(i>last){ if(r<dwRowCount(s)-1){ r++; i=0; } else i=last; }
    if(i<0){ if(r>0){ r--; i=last; } else i=0; }
    c=cols[i];
  }else r=Math.max(0,Math.min(dwRowCount(s)-1,r+dir));
  dwFocusCell(r,c,edit);
}
// 첫 글자를 keydown의 물리 키로 추측하지 않고, 선택 시부터 실제 입력칸으로 IME 조합을 받는다.
function dwReady(){
  const box=$('.dw-scroll');
  if(!box||!DW.b) return;
  const td=box.querySelector(`td[data-dwr="${DW.b.r}"][data-dwc="${DW.b.c}"]`);
  if(!td||DW.touch||DW.busy||!canPay()){ box.focus({preventScroll:true}); return; }
  if(td.querySelector('.dw-ready')) return;
  const input=document.createElement('textarea');
  input.className='dw-ready'; input.tabIndex=-1; input.spellcheck=false;
  input.setAttribute('aria-label',dwCol(DW.b.c)+(DW.b.r+1)+' 입력');
  input.addEventListener('blur',()=>{ if(input.matches('.dw-ready')) input.remove(); });
  input.addEventListener('input',()=>{ if(input.matches('.dw-ready')&&input.value) dwEdit(td,input); });
  td.append(input); input.focus({preventScroll:true});
}
function dwEdit(td,pending){
  if(!td||DW.busy||!canPay()||!navAllowed('daily')||$('.dw-editor')) return;
  const r=+td.dataset.dwr,c=+td.dataset.dwc,old=dwSheet().rows[r]?.[c]||'';
  const height=Math.max(36,td.clientHeight);
  const input=pending||document.createElement('textarea');
  if(!pending){ input.value=old; td.textContent=''; td.append(input); }
  else for(const node of [...td.childNodes]) if(node!==input) node.remove();
  input.className='dw-editor'; input.setAttribute('aria-label',`${dwCol(c)}${r+1} 수정`);

  input.rows=1;
  function fit(){
    input.style.height=height+'px';
    input.style.height=Math.max(height,Math.min(180,input.scrollHeight+4))+'px';
  }
  input.addEventListener('input',fit);
  fit(); input.scrollIntoView({block:'nearest',inline:'nearest'}); input.focus({preventScroll:true}); if(!pending) input.select();
  let done=false;
  const finish=cancel=>{ if(done) return; done=true; const v=cancel?old:input.value; if(v!==old){ const s=dwDraft(); dwEnsureRow(s,r)[c]=v; dwExtendGrid(s); dwDirty(); } input.remove(); td.textContent=v; td.setAttribute('style',dwStyle(dwSheet(),r,c)); };
  // 바로 타이핑으로 기존 셀을 덮어쓴 경우 브라우저 입력 이력에는 원래 값이 없다.
  input.dwReplace=!!pending;
  input.dwEdited=!!pending;
  input.addEventListener('input',()=>input.dwEdited=true);
  input.dwCommit=()=>finish(false);
  input.addEventListener('blur',()=>finish(false));
  input.addEventListener('keydown',e=>{
    e.stopPropagation(); if(e.key!=='Tab'&&(e.isComposing||e.keyCode===229)) return; // 한글 조합 확정 Enter는 이동하지 않음
    if(e.key==='Escape'){ e.preventDefault(); finish(true); dwReady(); }
    else if(DW_ARROWS[e.key]&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
      e.preventDefault(); finish(false); dwMoveArrow(r,c,e.key);
    }
    else if((e.key==='Enter'&&!e.altKey)||e.key==='Tab'){ e.preventDefault(); finish(false); dwStep(r,c,e.key,e.shiftKey,true); }
    else if(e.key==='Enter'&&e.altKey){ e.preventDefault(); input.setRangeText('\n',input.selectionStart,input.selectionEnd,'end'); fit(); }
  });
}
async function dwSave(){
  if(DW.busy||!canPay()||!navAllowed('daily')) return false;
  dwCommitEditor();
  if(DW.auto.saving){ dwAutoSoon(300); toast('자동 저장 중이에요'); return true; }
  const key=dwKey(),s=DW.drafts.get(key); if(!s) return true;
  const pos=dwGridPosition(),sid=APP.sid,id=DW.sheet,data=dwClone(s); DW.busy=true; render(); dwRestorePosition(pos);
  try{
    if(APP.be.putMany) await APP.be.putMany([{sid,kind:'pay',id,data}]); else await APP.be.put(sid,'pay',id,data);
    if(APP.sid===sid) APP.D.pay[id]=data;
    DW.drafts.delete(key); toast('일용직 원장을 저장했어요'); return true;
  }catch(e){ toast('저장하지 못했어요. 수정 내용은 유지돼요. 다시 저장해 주세요.'); return false; }
  finally{ DW.busy=false; render(); dwRestorePosition(pos); }
}

function dwChangeYear(year){
  if(DW.busy||!Number.isInteger(year)||year<1900||year>9999) return;
  dwCommitEditor();
  DW.year=year; DW.sheet=dwSheets().filter(k=>+k.slice(6,10)===year).at(-1)||null; DW.a=DW.b=null; DW.target=null; render();
}
function dwMonthDialog(year=DW.year,month=null){
  if(DW.busy||!canPay()||!navAllowed('daily')) return;
  dwCommitEditor();
  if(month==null&&DW.sheet&&!dwSheet()) month=+DW.sheet.slice(-2);
  if(month==null){ const next=DW.sheet?new Date(+DW.sheet.slice(6,10),+DW.sheet.slice(-2),1):new Date(year,0,1); year=next.getFullYear(); month=next.getMonth()+1; }
  openDrawer('월 만들기','기존 원장은 그대로 두고 새 월을 만들어요',
    `<div class="dw-monthform"><label>연도<input id="dw-new-year" type="number" min="1900" max="9999" value="${year}"></label><label>월<select id="dw-new-month">${Array.from({length:12},(_,i)=>`<option value="${i+1}" ${i+1===month?'selected':''}>${i+1}월</option>`).join('')}</select></label><label>양식<select id="dw-new-source">${dwSheets().map(k=>`<option value="${esc(k)}" ${k===(dwSheet()?DW.sheet:dwSheets().at(-1))?'selected':''}>${dwLabel(k)}</option>`).join('')}</select></label><p class="help">빈 월을 만들어요. 필요한 사람은 원래 월에서 ‘선택한 사람 복사’ 후 새 월에서 ‘복사한 사람 추가’를 누르세요. 신고금액·근무일·비고는 복사하지 않아요.</p><p id="dw-new-error" role="alert"></p></div>`,
    '<button class="btn" data-dw="cancelmonth">취소</button><button class="btn pri" data-dw="createmonth">만들기</button>');
}
async function dwCreateMonth(){
  if(DW.busy||!canPay()||!navAllowed('daily')) return;
  const year=Number($('#dw-new-year').value),month=Number($('#dw-new-month').value),key=dwMonthKey(year,month),error=$('#dw-new-error');
  if(!Number.isInteger(year)||year<1900||year>9999||!Number.isInteger(month)||month<1||month>12){ error.textContent='연도와 월을 확인해 주세요.'; return; }
  if(dwSheets().includes(key)){ error.textContent='이미 있는 월이에요. 다른 연도·월을 골라주세요.'; return; }
  const source=$('#dw-new-source').value,sid=APP.sid;
  const fallback={rows:[['근무형태','성함','주민번호','신고가능여부','신고금액','근무일','계좌번호','연락처','비고(근무일자 등)']],widths:[90,130,140,100,100,100,220,140,250],styles:{}};
  const data=dwClone(DW.drafts.get(sid+'|'+source)||APP.D.pay[source]||fallback); data.name=month+'월';
  data.rows=[data.rows[0].slice(),data.widths.map(()=>'')];
  delete data.skip; delete data.alias; delete data.calc;   // 그 달에만 해당
  data.styles=Object.fromEntries(Object.entries(data.styles||{}).filter(([k])=>k.startsWith('0,')));
  const btn=$('[data-dw="createmonth"]'); btn.disabled=true; DW.busy=true; error.textContent='저장 중…';
  try{
    if(APP.be===Remote){ // upsert하지 않아 다른 기기에서 먼저 만든 월도 덮어쓰지 않음
      await Remote.fetchJ('/rest/v1/sch_items',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({store_id:sid,kind:'pay',id:key,data,deleted:false})});
    }else await APP.be.put(sid,'pay',key,data);
    if(APP.sid===sid){ APP.D.pay[key]=data; DW.sheet=key; DW.year=year; DW.a=DW.b=null; DW.search=''; DW.hits=[]; DW.target=null; }
    closeDrawer(); toast(`${year}년 ${month}월을 만들었어요`);
  }catch(e){ error.textContent=/duplicate|23505|409/i.test(e.message)?'이미 만들어진 월이에요. 새로고침 후 확인해 주세요.':'만들지 못했어요. 다시 시도해 주세요.'; }
  finally{ DW.busy=false; btn.disabled=false; render(); }
}

// 탭·줄바꿈·따옴표를 포함한 셀도 스프레드시트와 왕복 가능하게 처리.
function dwCopyData(){
  dwCommitEditor();
  const q=dwRange(),s=dwSheet(); if(!q||!s) return null;
  const cols=dwVisibleCols(s).filter(c=>c>=q.c0&&c<=q.c1);
  const rows=Array.from({length:q.r1-q.r0+1},(_,i)=>cols.map(c=>s.rows[q.r0+i]?.[c]||''));
  const quote=v=>/[\t\r\n"]/.test(String(v))?'"'+String(v).replace(/"/g,'""')+'"':String(v);
  return {text:rows.map(row=>row.map(quote).join('\t')).join('\r\n'),html:`<table>${rows.map(row=>`<tr>${row.map(v=>`<td style="white-space:pre-wrap;mso-number-format:'\\@'">${esc(v).replace(/\r?\n/g,'<br>')}</td>`).join('')}</tr>`).join('')}</table>`};
}
function dwParseTsv(text){
  const rows=[],row=[]; let cell='',quoted=false;
  text=String(text).replace(/\r\n?/g,'\n');
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(ch==='"'&&(quoted||cell==='')){ if(quoted&&text[i+1]==='"'){ cell+='"'; i++; }else quoted=!quoted; }
    else if(!quoted&&(ch==='\t'||ch==='\n')){ row.push(cell); cell=''; if(ch==='\n'){ rows.push(row.splice(0)); } }
    else cell+=ch;
  }
  if(cell!==''||row.length||!text.endsWith('\n')){ row.push(cell); rows.push(row); }
  return rows.length?rows:[['']];
}
async function dwCopyButton(){
  if(DW.busy||!canPay()||!navAllowed('daily')) return;
  const data=dwCopyData(); if(!data) return;
  try{
    if(navigator.clipboard?.write&&window.ClipboardItem) await navigator.clipboard.write([new ClipboardItem({'text/plain':new Blob([data.text],{type:'text/plain'}),'text/html':new Blob([data.html],{type:'text/html'})})]);
    else if(navigator.clipboard?.writeText) await navigator.clipboard.writeText(data.text);
    else throw new Error('clipboard unavailable');
    toast('선택 범위를 복사했어요. 붙일 칸을 누르고 Ctrl+V 하세요.');
  }catch(e){ toast('이 브라우저에서는 선택 후 Ctrl+C로 복사해 주세요.'); }
}
function dwPasteRows(rows){
  const q=dwRange(); if(!q||!rows.length) return;
  const s=dwDraft(),count=Math.max(...rows.map(row=>row.length)),cols=dwVisibleCols(s).filter(c=>c>=q.c0);
  while(cols.length<count){ const c=s.widths.length; s.widths.push(120); s.rows.forEach(row=>row.push('')); cols.push(c); }
  const single=rows.length===1&&count===1,r1=single?q.r1:q.r0+rows.length-1,c1=single?q.c1:cols[count-1];
  dwEnsureRow(s,r1);
  for(let r=q.r0;r<=r1;r++) for(const [i,c] of cols.entries()){
    if(c>c1) break;
    s.rows[r][c]=single?rows[0][0]:(rows[r-q.r0][i]??'');
  }

  const pos=dwGridPosition();
  DW.a={r:q.r0,c:q.c0}; DW.b={r:r1,c:c1}; dwDirty(); render(); dwRestorePosition(pos);
}

// PDF는 브라우저 안에서만 생성. 외부 변환 서버로 개인정보를 보내지 않음.
function dwWrap(g,text,width){
  const lines=[]; for(const line of String(text).split('\n')){ let part=''; for(const ch of line){ if(part&&g.measureText(part+ch).width>width){ lines.push(part); part=''; } part+=ch; } lines.push(part); } return lines;
}
function dwPdfBlob(pages,pageW,pageH){
  const enc=new TextEncoder(),chunks=[],offsets=[0]; let size=0;
  const add=x=>{ const a=typeof x==='string'?enc.encode(x):x; chunks.push(a); size+=a.length; };
  const obj=(n,body)=>{ offsets[n]=size; add(`${n} 0 obj\n`); add(body); add('\nendobj\n'); };
  add('%PDF-1.4\n'); obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
  obj(2,`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_,i)=>`${3+i*3} 0 R`).join(' ')}] >>`);
  pages.forEach((p,i)=>{ const n=3+i*3; obj(n,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im ${n+1} 0 R >> >> /Contents ${n+2} 0 R >>`);
    offsets[n+1]=size; add(`${n+1} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`); add(p.bytes); add('\nendstream\nendobj\n');
    const stream=`q ${pageW} 0 0 ${pageH} 0 0 cm /Im Do Q\n`; obj(n+2,`<< /Length ${enc.encode(stream).length} >>\nstream\n${stream}endstream`);
  });
  const start=size; add(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`); offsets.slice(1).forEach(o=>add(String(o).padStart(10,'0')+' 00000 n \n'));
  add(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`); return new Blob(chunks,{type:'application/pdf'});
}
async function dwMakePdf(s,q,store){
  await loadFonts();
  const cols=dwVisibleCols(s).filter(c=>c>=q.c0&&c<=q.c1),rows=s.rows.map((_,r)=>r).filter(r=>r>=q.r0&&r<=q.r1&&dwReportable(s,r));
  if(!cols.length||!rows.some(r=>r>0&&s.rows[r].some(v=>String(v).trim()))) throw new Error('NO_REPORTABLE');
  const widths=cols.map(c=>s.widths[c]).map(w=>Math.max(76,Math.round(w*.92))),sum=widths.reduce((a,b)=>a+b,0),land=sum>780;
  const W=land?1684:1190,H=land?1190:1684,margin=44,scale=Math.min(1.65,(W-2*margin)/sum),cw=widths.map(w=>w*scale),font=Math.max(14,16*scale),lh=font*1.3,pad=5;
  const pages=[]; let canvas,g,y;
  function newPage(){ canvas=document.createElement('canvas'); canvas.width=W; canvas.height=H; g=canvas.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,W,H); g.font=`700 24px ${IMG_FONT}`; g.fillStyle='#344b3f'; g.fillText(`일용직근무자 · ${s.name}`,margin,45); g.font=`14px ${IMG_FONT}`; g.fillStyle='#7b8980'; g.fillText(`${store} · ${dwCol(q.c0)}${q.r0+1}:${dwCol(q.c1)}${q.r1+1}`,margin,72); y=95; }
  async function endPage(){ g.font=`12px ${IMG_FONT}`; g.fillStyle='#666'; g.fillText(String(pages.length+1),W-margin-16,H-20); const blob=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',.97)); if(!blob) throw new Error('PDF 이미지 생성 실패'); pages.push({w:W,h:H,bytes:new Uint8Array(await blob.arrayBuffer())}); }
  newPage();
  for(const r of rows){
    const cells=cw.map((w,i)=>{ const c=cols[i],t=dwCellTheme(s,r,c),fs=[2,3,7].includes(c)?Math.max(10,font*.8):font; g.font=`${t.bold?800:700} ${fs}px ${IMG_FONT}`; return {t,fs,lines:dwWrap(g,s.rows[r][c]||'',w-pad*2)}; });
    const count=Math.max(...cells.map(c=>c.lines.length)); let offset=0;
    while(offset<count){
      if(y+lh+pad*2>H-margin){ await endPage(); newPage(); }
      const n=Math.min(count-offset,Math.floor((H-margin-y-pad*2)/lh)),height=n*lh+pad*2; let x=margin;
      cells.forEach(({t,fs,lines},i)=>{ const w=cw[i]; g.fillStyle=t.bg; g.fillRect(x,y,w,height); g.strokeStyle='#dde5df'; g.lineWidth=.8; g.strokeRect(x,y,w,height); g.fillStyle=t.fg; g.font=`${t.bold?800:700} ${fs}px ${IMG_FONT}`;
        lines.slice(offset,offset+n).forEach((line,j)=>{ const tw=g.measureText(line).width,tx=t.align==='center'?x+(w-tw)/2:t.align==='right'?x+w-pad-tw:x+pad; g.fillText(line,tx,y+pad+font+j*lh); }); x+=w; });
      offset+=n; y+=height;
    }
  }
  await endPage(); return dwPdfBlob(pages,land?842:595,land?595:842);
}
async function dwExport(){
  if(DW.busy||!canPay()||!navAllowed('daily')||!dwRange()) return;
  dwCommitEditor();
  const q={...dwRange()},s={...dwClone(dwSheet()),name:dwLabel(DW.sheet)},name=`일용직근무자_${s.name}_${dwRangeText().replace(':','-')}.pdf`,store=APP.D.store.name;
  if(!await dwSave()) return;
  DW.busy=true; render();
  try{ const blob=await dwMakePdf(s,q,store),url=URL.createObjectURL(blob),a=document.createElement('a'); a.href=url; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),30000); toast('선택한 범위의 PDF를 내보냈어요'); }
  catch(e){ toast(e.message==='NO_REPORTABLE'?'선택 범위에 PDF로 저장할 신고 가능한 사람이 없어요.':'PDF를 만들지 못했어요. 다시 시도해 주세요.'); }
  finally{ DW.busy=false; render(); }
}

document.addEventListener('input',e=>{ if(e.target.id!=='dw-search'||DW.busy) return; DW.search=e.target.value; clearTimeout(DW.searchTimer); if(!e.isComposing) DW.searchTimer=setTimeout(dwSearchRun,180); });
document.addEventListener('compositionend',e=>{ if(e.target.id==='dw-search'){ DW.search=e.target.value; clearTimeout(DW.searchTimer); DW.searchTimer=setTimeout(dwSearchRun,180); } });
document.addEventListener('keydown',e=>{ if(e.target.id==='dw-search'&&e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){ e.preventDefault(); clearTimeout(DW.searchTimer); dwSearchRun(); } });
document.addEventListener('change',e=>{ if(e.target.id==='dw-year'&&canPay()&&navAllowed('daily')) dwChangeYear(+e.target.value); });
function dwSelectHeader(el,extend=false){
  if(DW.busy||!canPay()||!navAllowed('daily')) return;
  dwCommitEditor(); const s=dwSheet(),cols=dwVisibleCols(s),q=dwRange();
  if(el.hasAttribute('data-dw-row')){
    const r=+el.dataset.dwRow,anchor=extend&&q?q.r0:r;
    DW.a={r:anchor,c:cols[0]}; DW.b={r,c:cols.at(-1)};
  }else{
    const c=+el.dataset.dwCol,anchor=extend&&q?q.c0:c;
    DW.a={r:0,c:anchor}; DW.b={r:s.rows.length-1,c};
  }
  dwPaint(); dwReady();
}
document.addEventListener('keydown',e=>{
  const h=e.target.closest('[data-dw-row],[data-dw-col]');
  if(h&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); dwSelectHeader(h,e.shiftKey); }
});
function dwSetMenu(hidden){
  DW.menuHidden=hidden;
  if(EMBED) window.parent.postMessage({type:'fr-daily-menu',hidden},location.origin);
  else document.documentElement.classList.toggle('dw-menu-hidden',hidden);
  const b=$('[data-dw="menu"]'); if(b){ b.setAttribute('aria-pressed',String(hidden)); b.textContent=hidden?'왼쪽 메뉴 보이기':'왼쪽 메뉴 숨기기'; }
}
// 빈 곳을 누르면 표 넓게 보기로 전환한다. 버튼·입력칸·표 칸·창 위는 제외
const DW_NOT_BLANK='button,a,input,select,textarea,label,summary,[role="button"],[data-dw],[data-dw-month],[data-dw-hit],[data-dw-year],.dw-grid,.dw-editor,.drawer,#drawer,dialog,.toast,.side,.mbar';
document.addEventListener('click',e=>{
  if(APP.view==='daily'&&e.button===0&&e.target.closest('#main')&&!e.target.closest(DW_NOT_BLANK)&&!getSelection().toString()&&!DW.wide&&!DW.busy){
    $('.dw-workspace [data-dw="wide"]')?.click();
  }
},true);
document.addEventListener('click',e=>{
  const header=e.target.closest('[data-dw-row],[data-dw-col]');
  if(header){ dwSelectHeader(header,e.shiftKey); return; }
  const year=e.target.closest('[data-dw-year]'),newmonth=e.target.closest('[data-dw-newmonth]');
  if((year||newmonth)&&canPay()&&navAllowed('daily')&&!DW.busy){ if(year) dwChangeYear(+year.dataset.dwYear); else dwMonthDialog(DW.year,+newmonth.dataset.dwNewmonth); return; }
  const month=e.target.closest('[data-dw-month]'),hit=e.target.closest('[data-dw-hit]');
  if((month||hit)&&canPay()&&navAllowed('daily')&&!DW.busy){ if(month) dwGoSheet(month.dataset.dwMonth); else { const h=DW.hits[+hit.dataset.dwHit]; if(h) dwGoSheet(h.key,h.r); } return; }
  const a=e.target.closest('[data-dw]')?.dataset.dw; if(!a||DW.busy||!canPay()||!navAllowed('daily')) return;
  dwCommitEditor();
  if(a==='undo'||a==='redo'){ dwReplay(a==='undo'?-1:1); return; }
  if(a==='menu') dwSetMenu(!DW.menuHidden);
  if(a==='wide'||a==='tools'){
    const wide=a==='wide', key=wide?'wide':'mobileTools';
    DW[key]=!DW[key];
    if(wide){
      if(DW.wide) DW.previousMenuHidden=DW.menuHidden;
      dwSetMenu(DW.wide||DW.previousMenuHidden);
    }
    $('.dw-workspace').classList.toggle(wide?'dw-wide':'dw-expanded',DW[key]);
    const btn=e.target.closest('[data-dw]');
    btn.setAttribute(wide?'aria-pressed':'aria-expanded',String(DW[key]));
    btn.textContent=wide?(DW.wide?'기본 보기':'표 넓게 보기'):(DW.mobileTools?'도구 접기':'검색·월·편집');
    $('.dw-heading').scrollIntoView({block:'nearest'});
  }
  if(a==='miss'){ DW.missOpen=!DW.missOpen; $('#dw-miss').innerHTML=dwMissHtml(); $('#dw-miss [data-dw="miss"]')?.focus({preventScroll:true}); }
  if(a==='missgo'){ const l=dwPicked(); DW.pick=null; dwMissAdd(l); }
  if(a==='missall'){ const p=dwPick(),l=dwMissing().list,all=l.every(o=>p.has(o.k)); p.clear(); if(!all) l.forEach(o=>p.add(o.k)); $$('#dw-miss [data-miss-pick]').forEach(x=>x.checked=!all); dwPickPaint(); }
  if(a==='missskip'||a==='missback') dwMissSkip(e.target.closest('[data-k]').dataset.k,a==='missskip');
  if(a==='copypeople') dwCopyPeople();
  if(a==='pastepeople') dwPastePeople();
  if(a==='amount'){ DW.hideAmount=!DW.hideAmount; DW.a=DW.b=null; render(); }
  if(a==='all'){ const s=dwSheet(); DW.a={r:0,c:0}; DW.b={r:s.rows.length-1,c:s.widths.length-1}; dwPaint(); dwReady(); }
  if(a==='clear'){ DW.a=DW.b=null; dwPaint(); }
  if(a==='add'){ const s=dwDraft(),r=s.rows.length; dwEnsureRow(s,r); dwExtendGrid(s); dwDirty(); dwFocusCell(r,0); }
  if(a==='cancelmonth') closeDrawer(); if(a==='save') dwSave(); if(a==='pdf') dwExport(); if(a==='copy') dwCopyButton(); if(a==='newmonth') dwMonthDialog(); if(a==='createmonth') dwCreateMonth();
});
document.addEventListener('dblclick',e=>{ const td=e.target.closest('.dw-grid td'); if(td) dwEdit(td); });
document.addEventListener('pointerdown',e=>{
  const td=e.target.closest('.dw-grid td'); if(!td||e.target.closest('.dw-editor')||e.button!==0||DW.busy) return;
  e.preventDefault(); DW.touch=e.pointerType==='touch'; const p={r:+td.dataset.dwr,c:+td.dataset.dwc}; if(!e.shiftKey||!DW.a) DW.a=p; DW.b=p; DW.drag={id:e.pointerId,x:e.clientX,y:e.clientY}; $('.dw-scroll').focus({preventScroll:true}); dwPaint(); requestAnimationFrame(dwDragFrame);
});
function dwDragFrame(){
  const d=DW.drag,box=$('.dw-scroll'); if(!d||!box) return;
  const rect=box.getBoundingClientRect(),speed=(p,lo,hi)=>p<lo+28?-Math.min(24,(lo+28-p)/2):p>hi-28?Math.min(24,(p-hi+28)/2):0;
  box.scrollBy(speed(d.x,rect.left,rect.right),speed(d.y,rect.top,rect.bottom));
  const td=document.elementFromPoint(Math.max(rect.left+46,Math.min(rect.right-2,d.x)),Math.max(rect.top+34,Math.min(rect.bottom-2,d.y)))?.closest('.dw-grid td');
  if(td){ const p={r:+td.dataset.dwr,c:+td.dataset.dwc}; if(p.r!==DW.b.r||p.c!==DW.b.c){ DW.b=p; dwPaint(); } }
  requestAnimationFrame(dwDragFrame);
}
document.addEventListener('pointermove',e=>{ if(DW.drag&&DW.drag.id===e.pointerId){ DW.drag.x=e.clientX; DW.drag.y=e.clientY; } });
document.addEventListener('pointerup',()=>{ if(DW.drag){ DW.drag=null; dwReady(); } });
document.addEventListener('pointercancel',()=>DW.drag=null);
window.addEventListener('blur',()=>DW.drag=null);
document.addEventListener('keydown',e=>{
  if(!e.target.matches('.dw-scroll,.dw-ready')||DW.busy||!canPay()) return;
  if(e.isComposing||e.keyCode===229) return;
  if((e.ctrlKey||e.metaKey)&&e.key==='a'){ e.preventDefault(); $('[data-dw="all"]').click(); return; }
  if(!DW.b) return;
  // 스프레드시트처럼: Shift+Space = 선택한 행 전체, Ctrl+Space = 선택한 열 전체 (2026-11-15 사용자)
  if(e.key===' '&&(e.shiftKey||e.ctrlKey||e.metaKey)&&!e.altKey&&!e.isComposing){ e.preventDefault(); const s=dwSheet(),cols=dwVisibleCols(s),q=dwRange()||{r0:DW.b.r,r1:DW.b.r,c0:DW.b.c,c1:DW.b.c};
    if(e.shiftKey&&!(e.ctrlKey||e.metaKey)){ DW.a={r:q.r0,c:cols[0]}; DW.b={r:q.r1,c:cols.at(-1)}; }
    else if(!e.shiftKey){ DW.a={r:0,c:q.c0}; DW.b={r:s.rows.length-1,c:q.c1}; }
    else { DW.a={r:0,c:cols[0]}; DW.b={r:s.rows.length-1,c:cols.at(-1)}; }   // Ctrl+Shift+Space = 전체
    dwPaint(); return; }
  const s=dwSheet();
  if(DW_ARROWS[e.key]){ e.preventDefault(); dwMoveArrow(DW.b.r,DW.b.c,e.key,e.shiftKey); }
  else if(e.key==='Tab'||e.key==='Enter'){ e.preventDefault(); dwStep(DW.b.r,DW.b.c,e.key,e.shiftKey,true); }
  else if(e.key==='F2'){ e.preventDefault(); dwEdit($(`.dw-grid td[data-dwr="${DW.b.r}"][data-dwc="${DW.b.c}"]`)); }
  else if(e.key==='Delete'||e.key==='Backspace'){ e.preventDefault(); dwClearRange(); }
  else if(e.target.matches('.dw-scroll')&&e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
    dwEdit($(`.dw-grid td[data-dwr="${DW.b.r}"][data-dwc="${DW.b.c}"]`));
  }
});
function dwClearRange(){
  const q=dwRange(),s=dwSheet();
  if(!q||q.r0>=s.rows.length) return;
  const cells=$$('.dw-grid td.dw-selected').filter(td=>(s.rows[+td.dataset.dwr]?.[+td.dataset.dwc]??'')!=='');
  if(!cells.length) return;
  const d=dwDraft();
  for(const td of cells){
    const r=+td.dataset.dwr,c=+td.dataset.dwc;
    d.rows[r][c]='';
    for(const node of [...td.childNodes]) if(!node.matches?.('.dw-ready')) node.remove();
    td.setAttribute('style',dwStyle(d,r,c));
  }
  dwDirty();
}
function dwFill(down){
  const q=dwRange(),s=dwSheet();
  if(!q) return;
  const cols=dwVisibleCols(s).filter(c=>c>=q.c0&&c<=q.c1);
  if(down?q.r0===q.r1:cols.length<2){ toast('원본과 채울 칸을 함께 선택해 주세요.'); return; }
  const rows=Array.from({length:q.r1-q.r0+1},(_,i)=>
    cols.map(c=>s.rows[down?q.r0:q.r0+i]?.[down?c:cols[0]]??''));
  dwPasteRows(rows);
}
// 셀 안에서 글자를 편집할 때는 브라우저의 글자 단위 실행 취소·다시 실행을 유지한다.
document.addEventListener('keydown',e=>{
  if(APP.view!=='daily'||!canPay()||!navAllowed('daily')||!$('.dw-workspace')||
     e.isComposing||e.keyCode===229||e.altKey||e.defaultPrevented||$('#drawer')?.classList.contains('on')) return;
  const mod=e.ctrlKey||e.metaKey, grid=e.target.matches('.dw-ready,.dw-scroll');
  if(grid&&DW.b&&!DW.busy&&(e.key==='Home'||e.key==='End')){
    e.preventDefault();
    const s=dwSheet(),cols=dwVisibleCols(s),end=e.key==='End';
    dwFocusCell(mod?(end?s.rows.length-1:0):DW.b.r,end?cols.at(-1):cols[0],false,e.shiftKey); return;
  }
  if(!mod) return;
  const key=e.code?.startsWith('Key')?e.code.slice(3):e.key.toUpperCase();
  if(e.shiftKey&&key!=='Z') return;
  const editor=e.target.closest('.dw-editor');
  if(key==='S'||key==='F'){
    e.preventDefault();
    if(DW.busy||e.repeat) return;
    dwCommitEditor();
    if(key==='S'){ dwSave(); return; }
    if(DW.wide) $('[data-dw="wide"]').click();
    if(!$('#dw-search').getClientRects().length) $('[data-dw="tools"]').click();
    $('#dw-search').focus(); $('#dw-search').select(); return;
  }
  if(DW.busy||DW.rz||DW.drag) return;
  if(key==='Z'||key==='Y'){
    if(editor?.dwReplace&&key==='Z'&&!e.shiftKey){
      e.preventDefault();
      if(!e.repeat){ const changed=editor.value!==dwSheet().rows[DW.b.r]?.[DW.b.c]; dwCommitEditor(); if(changed) dwReplay(-1); else dwReady(); }
      return;
    }
    if(editor?editor.dwEdited:e.target.matches('input,textarea:not(.dw-ready),select,[contenteditable]')) return;
    e.preventDefault();
    if(e.repeat) return;
    const step=key==='Y'||e.shiftKey?1:-1;
    if(dwCanReplay(step)){ dwCommitEditor(); dwReplay(step); }
  }else if(grid&&(key==='D'||key==='R')){
    e.preventDefault(); if(!e.repeat) dwFill(key==='D');
  }
},true);
for(const type of ['copy','cut']) document.addEventListener(type,e=>{
  if(!e.target.matches('.dw-scroll,.dw-ready')||!canPay()||!navAllowed('daily')||DW.busy) return;
  const data=dwCopyData(); if(!data||!e.clipboardData) return; e.preventDefault(); e.clipboardData.setData('text/plain',data.text); e.clipboardData.setData('text/html',data.html);
  if(type==='cut') dwClearRange();
});
document.addEventListener('paste',e=>{
  if(!e.target.matches('.dw-scroll,.dw-ready,.dw-editor')||!DW.b||DW.busy||!canPay()||!navAllowed('daily')) return;
  const rows=dwParseTsv(e.clipboardData.getData('text/plain'));
  if(e.target.matches('.dw-editor')&&rows.length===1&&rows[0].length===1) return;
  e.preventDefault(); dwCommitEditor(); dwPasteRows(rows);
});
window.addEventListener('beforeunload',e=>{ if(DW.drafts.size){ e.preventDefault(); e.returnValue=''; } });
