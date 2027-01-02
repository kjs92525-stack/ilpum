/* ===== NEW 예약 관리 (2027-01-02 사용자: "왼쪽에 예약관리 밑에 new 예약관리 메뉴 하나 더, 기능 똑같이") =====
   reserve.html 을 그대로 쓰고(저장·실시간·네이버·문자·휴지통·자리 이동…) 그리는 함수만 갈아 끼움 → 기능은 reserve.html 한 곳만 고치면 두 화면에 같이 들어감.
   빌드(build_all.sh)가 reserve.html + next.css + next.js 를 합쳐 dist/reserve-next.html 로 만듦. 원래 화면(reserve.html)에는 이 파일이 안 들어감.
   이 화면만의 것: 도착 시각 x.inT('HH:MM') — 원래 화면은 모르고 지나감(있어도 해 없음). 나감은 원래 쓰던 x.outT 그대로. */
(()=>{
const $=s=>document.querySelector(s), OUTMIN=20, OUTSHOW=90;      // 나감 단추가 생기기까지(분, 도착과 헷갈려 누르지 않게) / 나간 손님 흔적을 남겨 두는 시간(분)
const today=()=>ui.date===todayStr(), live=()=>today()&&followNow, whole=()=>!today()&&followNow;      // whole: 다른 날짜는 시간을 고르기 전엔 자리마다 첫 손님을 보여 줌
const has=(x,t)=>(x.tables||[]).map(String).includes(t), M=x=>toMin(x.time);
const NX=window.__NX={care:'',open:false,eat:0,fl:'all',pin:false}; try{ NX.fl=localStorage.getItem('nx-floor2')||'all'; NX.pin=localStorage.getItem('nx-list')==='1'; }catch(e){}      // 층 보기(2027-01-02 사용자): all=같이(보는 층은 크게, 다른 층은 옆에 작게) / one=1층만·2층만. pin=명단을 예전처럼 왼쪽에 계속 켜 둠

/* ---- 머리 ---- */
const bar=$('body>header .bar'), mk=(tag,id,cls,html)=>{ const e=document.createElement(tag); if(id) e.id=id; if(cls) e.className=cls; if(html!=null) e.innerHTML=html; if(tag==='button') e.type='button'; return e; };
const more=mk('button','nxMore','btn','더보기'), add=mk('button','nxAdd','btn primary','+ 새 예약'), menu=mk('div','nxMenu'); menu.hidden=true;
const top=mk('div','nxTop','','<div id="nxFlow"></div><div id="nxBar"><div id="nxA"></div><div id="nxC"></div><span class="spacer"></span><div id="nxSeat" class="seatline"></div><div id="nxSt"></div></div>');
bar.append(menu); $('.gsearch').after(add,$('#resUndo'),$('#printBtn'),$('#battBtn'),more); $('body>header').after(top);
menu.append($('#xlsxBtn'),$('#importIn').closest('label'),$('#resRedo'),$('#trashBtn'),$('#dedupeBtn'));
const led=mk('button','nxLed','btn','배치 수정'), cxl=mk('button','nxCxl','btn','취소·노쇼 보기'); menu.append(cxl,led,$('.buildv'));
$('.gsearch').after($('#nWait'));      // 새 예약 알림: 타임라인을 가리지 않게 검색칸 옆으로
$('#nxA').after($('#wlBtn')); $('#nxSt').append($('#sync'));
$('#gq').placeholder='이름·번호로 찾기, 또는 새 예약 적기 (가온별 7시 6명 창가)'; $('#resUndo').textContent='되돌리기'; $('#todayBtn').textContent='오늘';
more.onclick=e=>{ e.stopPropagation(); led.hidden=!canEditLayout()||!!layoutEdit; menu.hidden=!menu.hidden; };
document.addEventListener('click',e=>{ if(!e.target.closest('#nxMore')) setTimeout(()=>{ menu.hidden=true; },0); });
led.onclick=()=>$('#boardPanel [data-led=start]')?.click(); cxl.onclick=()=>cxlDialog();
add.onclick=()=>drawer(true,'','qName');
const pinSet=v=>{ NX.pin=v; try{ localStorage.setItem('nx-list',v?'1':''); }catch(e){} };
function drawer(on,care='',focus){ if(!on&&NX.pin){ on=true; care=''; } NX.open=on; NX.care=on?care:''; if(on&&care) ui.filter='all'; document.body.dataset.p=on?'open':''; renderList(); renderBoard(); if(focus) setTimeout(()=>document.getElementById(focus)?.focus(),30); }

/* ---- 자리 상태: 원래 계산에서 두 가지만 다름(다른 날짜는 하루 전체 / 방금 나감은 바로 빠짐) ---- */
const map0=boardMap, state0=stateOf, save0=saveItem, list0=renderList, seat0=paintSeatStat, add0=quickAdd, search0=runSearch, load0=loadDate;
stateOf=(it,T)=>live()&&it.outT&&toMin(it.outT)<=nowMin()?null:state0(it,T);
boardMap=T=>{ if(!whole()) return map0(T); const m={}; active(ui.date).filter(x=>M(x)!=null&&!x.outT).sort((a,b)=>M(a)-M(b)).forEach(it=>(it.tables||[]).forEach(t=>(m[t]=m[t]||[]).push({it,st:it.done?'use':'soon',diff:0}))); return m; };
saveItem=(d,it,g)=>{ const b=dayDoc(d).items.find(x=>x.id===it.id);      // 도착 시각 남기기
  if(!it.done) delete it.inT; else if(!it.inT){ if(b&&b.inT) it.inT=b.inT; else if(d===todayStr()&&!it.outT&&!(b&&b.done)) it.inT=nowHM(); }
  return save0(d,it,g); };

/* ---- 챙길 것 ---- */
const lateBy=x=>{ const m=M(x); if(!today()||x.done||m==null) return 0; const n=nowMin()-m; return n>=5&&n<=WIN?n:0; };
function cares(){ const l=active(ui.date), w=l.filter(x=>!x.done); return [['new','새 예약',l.filter(unck),'b'],['late','늦는 손님',w.filter(lateBy)],['dup','자리 겹침',l.filter(x=>CONF.who[x.id])],['dep','예약금',items(ui.date).filter(depAct)],['none','자리 없음',w.filter(x=>!(x.tables||[]).length)]].filter(c=>c[2].length); }

/* ---- 위쪽: 하루 흐름 + 챙길 것 ---- */
function paintTop(){
  const l=active(ui.date).filter(x=>M(x)!=null), ms=l.map(M), a=Math.max(600,Math.floor(Math.min(660,...ms)/30)*30), z=Math.min(1320,Math.floor(Math.max(1230,...ms)/30)*30), s=[];
  for(let m=a;m<=z;m+=30) s.push({m,l:l.filter(x=>M(x)>=m&&M(x)<m+30)}); const sum=q=>q.reduce((n,x)=>n+people(x.pp),0), mx=Math.max(20,...s.map(x=>sum(x.l)));
  $('#nxFlow').innerHTML=s.map(x=>{ const n=sum(x.l), c=sum(x.l.filter(y=>y.done)), on=!followNow&&ui.t>=x.m&&ui.t<x.m+30; return `<button type="button" data-nxt="${x.m}" aria-pressed="${on}" title="${fromMin(x.m)} ${x.l.length}팀 ${n}명"><em>${n||''}</em><i style="height:${n?Math.max(3,n/mx*16):0}px"><u style="height:${n?c/n*100:0}%"></u></i><span>${x.m%60?':30':x.m/60+'시'}</span></button>`; }).join('')+(today()&&nowMin()>=a&&nowMin()<z+30?`<div id="nxNow" style="left:${(nowMin()-a)/(z+30-a)*100}%"></div>`:'');
  const left=active(ui.date).filter(x=>!x.done).length, C=cares(), nc=items(ui.date).filter(isCxlAny).length, b=(d,p,t,c='')=>`<button type="button" class="nxc ${c}" ${d} aria-pressed="${!!p}">${t}</button>`;
  $('#nxA').innerHTML=(layoutEdit||FLOORS.length<2?'':`<span class="nxf">${FLOORS.map(f=>b(`data-floor="${esc(f.key)}"`,NX.fl==='one'&&f.key===ui.floor||!canAll()&&f.key===ui.floor,`${esc(f.name)}${canAll()?'만':''} <small>빈자리 ${freeN(f)}</small>`)).join('')}${canAll()?b('data-nxall="1"',NX.fl==='all','같이'):''}</span>`)+b('data-nxp="list"',NX.open&&!NX.care,`명단 <small>${left}</small>`);
  $('#nxC').innerHTML=C.map(c=>b(`data-care="${c[0]}"`,NX.open&&NX.care===c[0],`${c[1]} ${c[2].length}`,c[3]||'r')).join('')+(nc?b('data-nxcxl="1"',false,`취소 ${nc}`,'g'):'')+(followNow?'':b('data-nxnow="1"',false,today()?`${fromMin(ui.t)} 보는 중 · 지금으로`:`${fromMin(ui.t)} 보는 중 · 하루 전체`,'v'));
  updateUndo();
}
top.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; const d=b.dataset;
  if(d.nxt){ followNow=false; ui.t=Math.max(600,Math.min(1320,+d.nxt)); return renderBoard(); }
  if(d.floor||d.nxall){ NX.fl=d.floor?'one':'all'; try{ localStorage.setItem('nx-floor2',NX.fl); }catch(e){} if(d.floor) ui.floor=d.floor; return renderBoard(); }
  if(d.nxp){ const v=!(NX.open&&!NX.care); pinSet(v); if(v) ui.floor=FLOORS[0].key; return drawer(v); }      // 명단이랑 볼 때는 1층만(2027-01-02 사용자)
  if(d.care) return drawer(!(NX.open&&NX.care===d.care),d.care);
  if(d.nxcxl) return cxlDialog();
  if(d.nxnow) return toNow(); });
function toNow(){ followNow=true; ui.t=Math.max(600,Math.min(1320,Math.round(nowMin()/10)*10)); renderBoard(); }
loadDate=()=>{ followNow=true; if(today()) ui.t=Math.max(600,Math.min(1320,Math.round(nowMin()/10)*10)); return load0(); };

/* ---- 명단(평소엔 닫힘) ---- */
renderList=()=>{ list0(); const P=$('#listPanel'); P.insertAdjacentHTML('afterbegin','<button type="button" class="nxx" data-nxclose="1" aria-label="명단 닫기">×</button>');
  const c=NX.care&&cares().find(z=>z[0]===NX.care); P.classList.toggle('care',!!c); if(NX.care&&!c){ NX.care=''; if(!NX.pin){ NX.open=false; document.body.dataset.p=''; } return; } if(!c) return;
  const ids=new Set(c[2].map(x=>x.id)); P.querySelectorAll('[data-row]').forEach(r=>{ r.hidden=!ids.has(r.dataset.row); }); P.querySelectorAll('.tgroup').forEach(g=>{ g.hidden=!g.querySelector('[data-row]:not([hidden])'); });
  const h=P.querySelector('h2'); if(h) h.textContent=`${c[1]} ${c[2].length}`; };
$('#listPanel').addEventListener('click',e=>{ if(e.target.closest('[data-nxclose]')){ if(!NX.care) pinSet(false); drawer(false); } });
paintSeatStat=()=>{ seat0(); const s=$('#seatStat'); $('#nxSeat').innerHTML=s&&!whole()?s.innerHTML:''; };
quickAdd=()=>{ quickRead(); const n=quick.name, last=resHistory.at(-1); add0(); if(n&&!quick.name&&resHistory.at(-1)!==last){ $('#gq').value=''; followNow=true; drawer(false); if(today()) toNow(); } };

/* ---- 자리 한 칸 ---- (wide: 한 층씩 볼 때의 넓은 칸 — 2027-01-02 사용자 "안에 내용은 똑같은데 테이블만 키우면 목록 없앤 의미가 없다" → 목록에서 보던 뒤 손님들·요청사항을 칸 안에) */
let wide=false; const SP=x=>`${esc(x.time)} <b>${esc(x.name)}</b> ${esc(x.pp)}명`;
const laters=(l,cap)=>l.length?`<span class="ls">${l.slice(0,cap).map((x,i)=>`<span class="l">${SP(x)}${l.length>1&&!i?`<i class="m1">+${l.length-1}</i>`:''}${i===1&&l.length>2?`<i class="m2">+${l.length-2}</i>`:''}</span>`).join('')}</span>`:'';
cellHtml=(t,map)=>{
  if(t==null||!validTid(String(t))) return '<div class="cell blank"></div>'; t=String(t);
  const L=map[t]||[], dup=cellDup(t,L), it=L[0]&&L[0].it, lab=esc(tLabel(t)), A=active(ui.date).filter(x=>has(x,t)&&M(x)!=null);
  if(dup.length>1){ dup.sort((a,b)=>M(a)-M(b)); return `<div class="cell n-dup${wide?' wd':''}" data-cell="${t}" data-pick="${t}"><span class="ci">${lab} 겹침</span>${dup.slice(0,3).map(x=>`<span class="dn">${esc(x.time)} ${esc(x.name)}${wide?` ${esc(x.pp)}명`:''}</span>`).join('')}${live()&&dup[0].done&&nowMin()-toMin(dup[0].inT||dup[0].time)>=OUTMIN?`<button type="button" class="o" data-nxout="${dup[0].id}">${esc(dup[0].name)} 나감</button>`:''}</div>`; }
  const nxs=A.filter(x=>x!==it&&x.id!==(it&&it.id)&&!x.done&&!x.outT&&M(x)>(it?M(it):whole()?-1:ui.t)).sort((a,b)=>M(a)-M(b)), nx=nxs[0];
  const gone=live()&&!(it&&it.done)&&A.filter(x=>x.outT&&nowMin()-toMin(x.outT)>=0&&nowMin()-toMin(x.outT)<OUTSHOW).sort((a,b)=>toMin(b.outT)-toMin(a.outT))[0];
  const gb=gone?`<button type="button" class="o u" data-nxback="${gone.id}" title="잘못 눌렀으면 누르세요">나감 ${esc(gone.name)} ↩</button>`:'';
  const big=seatOf(t)||(!Object.keys(SEATS).length&&(STORES.find(z=>z.id===SID)||{}).is_hq&&Object.values(BIG6).flat().includes(t)?6:0);
  if(!it&&wide&&nx) return `<div class="cell empty wd${big>=6?' big':''}" data-cell="${t}" data-pick="${t}"><span class="r1"><b class="k">${lab}</b>${big?`<span class="ci">${big}인</span>`:''}</span>${laters(nxs,3)}${gb}</div>`;
  if(!it) return `<div class="cell empty${big>=6?' big':''}" data-cell="${t}" data-pick="${t}"><span class="no">${lab}</span>${big?`<span class="ci">${big}인</span>`:''}${gb||(nx?`<span class="nx">${esc(nx.time)} ${esc(nx.name)}</span>`:'')}</div>`;
  const use=!!it.done, late=live()?lateBy(it):0, e=use&&today()?nowMin()-toMin(it.inT||it.time):-1, st=use?'in':late?'late':today()&&M(it)-(live()?nowMin():ui.t)<=35?'soon':'r';
  const need=depNeed(it), tag=(need?'<i class="bad">예약금 확인</i>':hasDep(it)?'<i class="dp">예약금</i>':'')+(hasPct(it)?'<i class="pc">10%</i>':'')+(it.c&&it.c===ui.date?'<i class="sd">당일</i>':''), memo=String(it.req||'').replace(/(^|[^0-9])10\s*[%％]/g,'$1').trim();
  const foot=live()&&use&&e>=OUTMIN?`<button type="button" class="o" data-nxout="${it.id}">나감</button>`:unck(it)?`<button type="button" class="o n" data-ckok="${it.id}" title="네이버 ${autoL(it)} 예약이에요. 내용을 봤으면 누르세요">네이버 확인</button>`:gb;
const nn=nx?`뒤 ${esc(nx.time)}`:'', mm=memo.replace(/예약금\s*[\d,.]+\s*만?\s*원?\s*(\([^)]*\))?|확인\s*필요?|입완/g,'').trim(), line=tag?tag:(foot?'':memo?esc(memo):''), arr=!use&&ui.date<=todayStr()?`<button type="button" class="a" data-arrck="${it.id}" aria-label="${esc(it.name)} 도착" title="도착"></button>`:'';
  if(wide) return `<div class="cell h wd n-${st}${late?' late':''}${arr?' w':''}" data-cell="${t}" data-pick="${t}" title="${esc([it.time,it.name,it.pp&&it.pp+'명',it.req].filter(Boolean).join(' '))}"${e>=0?` style="--p:${Math.min(100,e/WIN*100)}%"`:''}>
    <span class="r1"><b class="k">${lab}</b><span class="cn">${esc(it.name)}</span><span class="pp">${esc(it.pp)}명</span></span><span class="r2"><b>${esc(it.time)}</b>${use&&it.inT&&e>=0?` <b class="e">${e}분째</b>`:''}${late?` <b class="lt">${late}분 늦음</b>`:''} ${tag}${mm?` <span class="me">${esc(mm)}</span>`:''}</span>${laters(nxs,2)}${foot}${arr}</div>`;
  return `<div class="cell h n-${st}${late?' late':''}${arr?' w':''}${lab.length>2?' rk':''}" data-cell="${t}" data-pick="${t}" title="${esc([it.time,it.name,it.pp&&it.pp+'명',it.req].filter(Boolean).join(' '))}"${e>=0?` style="--p:${Math.min(100,e/WIN*100)}%"`:''}>
    <span class="k">${lab}</span>${nx&&!arr?`<span class="p${TIGHT.table[t]?' tt':''}">${nn}</span>`:''}<span class="cn">${esc(it.name)}</span><span class="ci">${use?`${esc(it.pp)}명 ${it.inT&&e>=0?e+'분째':esc(it.time)}`:`${esc(it.time)} ${esc(it.pp)}명`}</span>${late?`<span class="lt">${late}분 늦음</span>`:line?`<span class="mm">${line}</span>`:''}${foot||(nx&&arr?`<span class="nx">${nn}<span class="nn"> ${esc(nx.name)}</span></span>`:'')}${arr}</div>`;
};

/* ---- 현황판: 넓으면 1·2층을 한 화면에 ---- */
const nCols=f=>f.groups.reduce((n,g)=>n+g.cols.length,0);
function canBoth(){ return !NX.open&&FLOORS.length>1&&FLOORS.length<4&&!FLOORS.some(f=>f.mode==='free')&&$('#boardPanel').clientWidth>=FLOORS.reduce((n,f)=>n+nCols(f),0)*130; }
const both=()=>NX.fl==='all'&&canBoth();
let map1={}; const busyOf=m=>new Set(Object.keys(m).filter(t=>m[t].some(x=>x.st==='use'||x.st==='res'))), freeN=f=>{ const b=busyOf(map1); return floorTables(f).filter(t=>!b.has(t)).length; };
/* 한 층씩 볼 때 다른 층은 옆에 작게(2027-01-02 사용자 "더 좋은 아이디어가 없나" — 테이블만 커지고 내용이 그대로면 목록 없앤 의미가 없다). 누르면 그 층이 커짐 */
const miniOk=()=>!NX.open&&FLOORS.length===2&&!canBoth()&&!FLOORS.some(f=>f.mode==='free')&&$('#boardPanel').clientWidth>=900, canMini=()=>NX.fl==='all'&&miniOk(), canAll=()=>canBoth()||miniOk();
function miniHtml(f,map){ const R=Math.max(1,...f.groups.flatMap(g=>g.cols.map(c=>c.length))), bar=f.bar&&f.bar.row.length?f.bar.row:null;
  const c=t=>{ if(t==null||!validTid(String(t))) return '<i></i>'; t=String(t); const L=map[t]||[], dup=cellDup(t,L).length>1, x=L[0]&&L[0].it, n=x?null:active(ui.date).filter(y=>has(y,t)&&M(y)!=null&&!y.done&&!y.outT&&M(y)>(whole()?-1:ui.t)).sort((a,b)=>M(a)-M(b))[0], late=x&&live()&&lateBy(x);
    return `<span class="nxq ${dup?'q-dup':!x?'':x.done?'q-in':late?'q-late':today()&&M(x)-(live()?nowMin():ui.t)<=35?'q-soon':'q-r'}"><small>${esc(tLabel(t)).replace('룸','')}</small>${x||n?`<b>${esc((x||n).name)}</b><em>${esc((x||n).time)}</em>`:''}</span>`; };
  return `<button type="button" class="nxmf" data-nxmini="${esc(f.key)}" title="누르면 ${esc(f.name)}이 크게 보여요"><span class="nmt">${esc(f.name)} 크게 보기</span><span class="nmb"><span class="nmg" style="flex:${R}">${f.groups.map(g=>g.cols.map(k=>`<span class="nmc" style="grid-template-rows:repeat(${R},minmax(0,1fr))">${k.map(c).join('')}</span>`).join('')).join('')}</span>${bar?`<span class="nmr">${bar.map(c).join('')}</span>`:''}</span></button>`; }
const board0=renderBoard;
renderBoard=()=>{
  const map=map1=boardMap(ui.t), two=both(), mini=canMini(), sc=$('#boardPanel').scrollTop; paintTop(); document.body.classList.toggle('nxed',!!layoutEdit); if(layoutEdit) return board0();
  $('#boardPanel').innerHTML=`<div class="nb${two?' two':''}">${FLOORS.filter(f=>two||f.key===ui.floor).map(f=>{ wide=!two&&f.mode!=='free'&&$('#boardPanel').clientWidth*(mini?.7:1)/Math.max(nCols(f),f.bar?f.bar.row.length:0)>=136; if(f.mode==='free') return `<section class="nf">${freeFloorHtml(f,map,false)}</section>`;
    const R=Math.max(1,...f.groups.flatMap(g=>g.cols.map(c=>c.length))), bar=f.bar&&f.bar.row.length?f.bar.row:null;
    return `<section class="nf" style="flex:${nCols(f)}">${two?`<h2>${esc(f.name)}<small>빈자리 ${freeN(f)}</small></h2>`:''}<div class="ng" style="flex:${R}">${f.groups.map(g=>`<div class="ngr" style="flex:${g.cols.length}">${g.cols.map(c=>`<div class="nc" style="grid-template-rows:repeat(${R},minmax(var(--rh),1fr))">${c.map(t=>cellHtml(t,map)).join('')}</div>`).join('')}</div>`).join('')}</div>${bar?`<div class="nbar" style="grid-template-columns:repeat(${bar.length},minmax(0,1fr))">${bar.map(t=>cellHtml(t,map)).join('')}</div>`:''}</section>`; }).join('')}${mini?miniHtml(FLOORS.find(f=>f.key!==ui.floor),map):''}</div>${canEditLayout()?'<button type="button" data-led="start" hidden></button>':''}`;
  $('#boardPanel').scrollTop=sc; paintSeatStat(); mvPaint();
};
$('#boardPanel').addEventListener('click',e=>{ if(layoutEdit) return; const stop=()=>{ e.preventDefault(); e.stopPropagation(); };
  if(Date.now()<NX.eat&&e.target.closest('.cell')?.dataset.cell===NX.eatT) return stop();      // 도착을 두 번 눌러도 창이 안 뜨게
  const b=e.target.closest('button'); if(!b) return; const d=b.dataset;
  if(d.nxmini){ stop(); ui.floor=d.nxmini; return renderBoard(); }
  if(d.arrck){ NX.eat=Date.now()+700; NX.eatT=b.closest('.cell').dataset.cell; return; }        // 도착 저장은 원래 처리가 함
  if(d.nxout||d.nxback){ stop(); const it=editableItem(ui.date,d.nxout||d.nxback); if(!it) return; if(d.nxout) it.outT=nowHM(); else delete it.outT;
    NX.eat=Date.now()+700; NX.eatT=b.closest('.cell').dataset.cell; const g=saveItem(ui.date,it); toast(`${it.name} ${d.nxout?'나감':'다시 식사 중으로 돌렸어요'}`,'되돌리기',()=>undoReservation(g)); } },true);

/* ---- 한 줄로 찾기 + 새 예약 적기 ---- */
function readLine(s){ const o={}; let m; const cut=re=>{ m=s.match(re); if(m) s=s.replace(m[0],' '); return m; }, D=(y,mo,d)=>ds(new Date(y,mo-1,d)), base=new Date(todayStr()+'T00:00');
  if(cut(/0\d{1,2}[- ]?\d{3,4}[- ]?\d{4}/)) o.phone=m[0].replace(/\D/g,'');
  const plus=n=>{ const x=new Date(base); x.setDate(x.getDate()+n); return ds(x); };
  if(cut(/오늘|내일|모레/)) o.date=plus({오늘:0,내일:1,모레:2}[m[0]]); else if(cut(/(\d{1,2})\s*(?:\/|월)\s*(\d{1,2})일?/)){ if(+m[1]<=12&&+m[2]<=31){ o.date=D(base.getFullYear(),+m[1],+m[2]); if((base-new Date(o.date+'T00:00'))/864e5>60) o.date=D(base.getFullYear()+1,+m[1],+m[2]); } } else if(cut(/([일월화수목금토])요일/)) o.date=plus(('일월화수목금토'.indexOf(m[1])-base.getDay()+7)%7);
  const am=cut(/오전|아침/); cut(/오후|저녁|점심|밤/); const T=(h,i)=>{ h=+h; i=+i||0; if(!am&&h<10) h+=12; if(h<=23&&i<60) o.time=pad(h)+':'+pad(i); };
  if(cut(/(\d{1,2})\s*시\s*반/)) T(m[1],30); else if(cut(/(\d{1,2})\s*시\s*(?:(\d{1,2})\s*분)?/)) T(m[1],m[2]); else if(cut(/(\d{1,2}):(\d{2})/)) T(m[1],m[2]); else if(cut(/(?:^|\s)(1\d|2[01])([0-5]0)(?=\s|$)/)) T(m[1],m[2]);
  if(cut(/(\d{1,2})\s*\+\s*(\d{1,2})\s*명?/)) o.pp=m[1]+'+'+m[2]; else if(cut(/(\d{1,3})\s*(?:명|인(?!석)|분)/)) o.pp=m[1];
  const tb=[]; while(cut(/(\d{1,2})\s*번/)) tb.push(m[1]); if(cut(/룸\s*(\d(?:-\d)?)/)) tb.push('r'+m[1]); if(tb.length&&parseTables(tb.join(' ')).every(t=>ALL_TABLES.includes(t))) o.tables=tb.join(' ');
  const w=s.trim().split(/\s+/).filter(Boolean); if(w.length&&/^[가-힣]{2,5}$/.test(w[0])&&!/창가|의자|생일|조용|예약/.test(w[0])) o.name=w.shift().replace(/님$/,''); if(w.length) o.req=w.join(' '); return o; }
const isNew=o=>!!(o.time||o.pp);
runSearch=async()=>{ await search0(); const q=$('#gq').value.trim(), box=$('#gres'); if(!q) return; const o=readLine(q); if(!isNew(o)&&!o.name) return;
  const t=[o.date&&o.date!==ui.date?mdLbl(o.date):'',o.time,o.name,o.pp&&o.pp+'명',o.tables&&tablesText(parseTables(o.tables)).join('·')+(/r/.test(o.tables)?'':'번'),o.req].filter(Boolean).join(' '), h=`<button type="button" class="nxnew" data-nxnew="1"><b>+ 새 예약으로 적기</b><span>${esc(t)}</span></button>`;
  if(isNew(o)) box.innerHTML=h+(box.querySelector('[data-gd]')?box.innerHTML:''); else box.insertAdjacentHTML('beforeend',h); box.hidden=false; };
$('#gres').addEventListener('click',e=>{ if(!e.target.closest('[data-nxnew]')) return; e.stopPropagation(); $('#gres').hidden=true; startNew(readLine($('#gq').value.trim())); });
function startNew(o){ if(o.date&&o.date!==ui.date) ui.date=o.date;
  quick={time:o.time||'',name:o.name||'',pp:o.pp||'',tables:o.tables||'',phone:o.phone||'',req:o.req||'',auto:false};
  if(!quick.tables&&quick.time&&quick.pp&&ppNum(quick.pp)<=AUTO_MAX&&ALL_TABLES.length){ const s=suggestTables(ui.date,quick.time,quick.pp,quick.req)[0]; if(s) quick.tables=tablesInput(s.ts); }
  NX.open=true; NX.care=''; document.body.dataset.p='open'; renderList(); loadDate();
  if(quick.time){ followNow=false; ui.t=Math.max(600,Math.min(1320,Math.round(toMin(quick.time)/30)*30)); const f=quick.tables&&FLOORS.find(z=>floorHas(z,parseTables(quick.tables)[0])); if(f) ui.floor=f.key; }
  renderBoard(); setTimeout(()=>document.getElementById(!quick.name?'qName':!quick.time?'qTime':!quick.pp?'qPP':'qPhone')?.focus(),40); }
document.addEventListener('keydown',e=>{ if(e.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&!dlg.open){ e.preventDefault(); $('#gq').focus(); } if(e.key==='Escape'&&NX.open&&!dlg.open&&!MV&&!e.defaultPrevented) drawer(false); });

/* ---- 1분마다 늦음·몇 분째 갱신, 너비가 바뀌면 다시 ---- */
setInterval(()=>{ if(!layoutEdit&&!MV&&!dlg.open){ if(live()) renderBoard(); else paintTop(); } },60000);
let w0=0; new ResizeObserver(()=>{ const w=$('#boardPanel').clientWidth; if(w&&Math.abs(w-w0)>4){ w0=w; if(!layoutEdit&&!MV) renderBoard(); } }).observe($('#boardPanel'));
if(NX.pin) drawer(true); else render();
})();
