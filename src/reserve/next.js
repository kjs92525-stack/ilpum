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
const led=mk('button','nxLed','btn','배치 수정'), cxl=mk('button','nxCxl','btn','취소·노쇼 보기'); const pbt=mk('button','nxPosBtn','btn','포스 연결'); menu.append(cxl,led,pbt,$('.buildv'));
$('.gsearch').after($('#nWait'));      // 새 예약 알림: 타임라인을 가리지 않게 검색칸 옆으로
$('#nxA').after($('#wlBtn')); $('#nxSt').append($('#sync'));
$('#gq').placeholder='이름·번호로 찾기, 또는 새 예약 적기 (가온별 7시 6명 창가)'; $('#resUndo').textContent='되돌리기'; $('#todayBtn').textContent='오늘';
more.onclick=e=>{ e.stopPropagation(); led.hidden=!canEditLayout()||!!layoutEdit; pbt.hidden=!canEditLayout(); menu.hidden=!menu.hidden; };
document.addEventListener('click',e=>{ if(!e.target.closest('#nxMore')) setTimeout(()=>{ menu.hidden=true; },0); });
led.onclick=()=>$('#boardPanel [data-led=start]')?.click(); cxl.onclick=()=>cxlDialog(); pbt.onclick=()=>posDialog();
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
  $('#nxFlow').innerHTML=s.map(x=>{ const n=sum(x.l), c=sum(x.l.filter(y=>y.done)), on=!followNow&&ui.t>=x.m&&ui.t<x.m+30; return `<button type="button" data-nxt="${x.m}" aria-pressed="${on}" title="${fromMin(x.m)} ${x.l.length}팀 ${n}명"><em>${n||''}</em><i style="height:${n?`max(4px,calc(var(--fh,28px)*${(n/mx).toFixed(3)}))`:0}"><u style="height:${n?c/n*100:0}%"></u></i><span>${x.m%60?':30':x.m/60+'시'}</span></button>`; }).join('')+(today()&&nowMin()>=a&&nowMin()<z+30?`<div id="nxNow" style="left:${(nowMin()-a)/(z+30-a)*100}%"></div>`:'');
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

/* ---- 포스 화면 인식(2027-01-02 사용자) ---- 포스기의 ilpum-pos.exe 가 사용 중인 자리 번호만 올림 → cfg 'pos'. 이 화면에만 표시.
   예약 30분 전부터 새로 앉으면 "앉았어요 · 도착"(자동 도착 아님), 그보다 전에 앉았으면 다른 손님 = 회색 + 아래에 다음 예약, 예약 30분 전까지 안 비면 주황 */
let POS=null; const POSGAP=30, POSLIVE=15*6e4, POSOLD=150*6e4, hm=ms=>{ const d=new Date(ms); return d.getHours()*60+d.getMinutes(); };
const posOn=()=>!!POS&&Date.now()-(POS.at||0)<POSLIVE, posFl=t=>{ if(!POS||!live()||!posOn()) return null; const f=FLOORS.find(z=>floorHas(z,t)), q=f&&POS.f&&POS.f[f.key]; return q&&Date.now()-q.at<POSOLD?q:null; };
function posAt(t){ const q=posFl(t), v=q&&q.t&&q.t[t]; if(!v||ds(new Date(v[0]))!==todayStr()) return null; const s=hm(v[0]);
  if(active(ui.date).some(x=>x.outT&&has(x,t)&&toMin(x.outT)>=s&&(x.done||x.inT))) return null;      // 이미 나감을 누른 손님이 아직 포스에 남아 있는 것
  return {s,m:Math.max(0,Math.floor((Date.now()-v[0])/6e4)),ap:!!v[1]}; }
const posPaid=(t,it)=>{ const q=posFl(t), v=q&&q.c&&q.c[t]; return !!v&&!(q.t&&q.t[t])&&ds(new Date(v[1]))===todayStr()&&hm(v[1])>toMin(it.inT||it.time); };      // 앉아 있던 손님의 포스가 비워짐 = 계산 끝
const posNext=(t,T)=>active(ui.date).filter(x=>has(x,t)&&!x.done&&!x.outT&&M(x)!=null&&M(x)>T).sort((a,b)=>M(a)-M(b))[0];
const posTxt=p=>p.ap?`${p.m}분+`:p.m<1?'방금':`${p.m}분째`;
function posApply(d){ POS=d&&d.f?d:null; paintPos(); if(!layoutEdit&&!MV&&!dlg.open) renderBoard(); }
function paintPos(){ let e=$('#nxPos'); if(!POS){ if(e) e.remove(); return; } if(!e){ e=mk('span','nxPos'); $('#nxSt').prepend(e); } const on=posOn(), old=FLOORS.map(f=>[f,POS.f[f.key]]).filter(x=>x[1]&&Date.now()-x[1].at>10*6e4).map(x=>`${x[0].name}은 ${Math.round((Date.now()-x[1].at)/6e4)}분 전에 본 모습`);
  e.className=on?'on':'off'; e.textContent=on?'포스':'포스 꺼짐'; e.title=on?(old.length?old.join(', ')+'이에요. 포스에서 그 층을 한 번 누르면 새로 읽어요':'포스 화면과 연결되어 있어요'):'포스기에서 "일품집 포스 연결" 프로그램이 켜져 있는지 봐 주세요'; }
async function posPull(){ if(!REST||!SID) return; try{ const r=await fx(`/rest/v1/sch_items?store_id=eq.${SID}&kind=eq.cfg&id=eq.pos&deleted=eq.false&select=id,data`); if(!r.ok) return; const a=(await r.json()).find(x=>x.id==='pos'); posApply(a&&a.data); }catch(e){} }
window.cfgHook=(id,d)=>{ if(id==='pos') posApply(d); }; window.cfgPull=posPull;
/* 연결: 코드는 여기서 만들고 서버에는 해시만 저장 */
async function posDialog(){ const box=h=>{ dlgBody.innerHTML=`<h3>포스 연결</h3>${h}`; if(!dlg.open) dlg.showModal(); }, foot=h=>`<div class="dfoot">${h}<span class="spacer"></span><button class="btn" data-d="close">닫기</button></div>`;
  box(`<ol class="poshelp"><li>포스기에서 <a href="ilpum-pos.exe" download>포스 연결 프로그램 받기</a>를 눌러 받고 실행해요.</li><li>아래 <b>연결 코드 복사</b>를 눌러요.</li><li>프로그램에서 <b>코드 붙여넣고 연결</b>을 눌러요.</li></ol><div class="hint">사용 중인 자리 번호만 받아요. 금액·메뉴는 안 받아요. 코드는 다른 사람에게 보내지 마세요.</div><div class="hint" id="posMsg" role="status"></div>`+foot(`<button class="btn primary" data-pos="new">연결 코드 복사</button>${POS?'<button class="btn" data-pos="off">연결 끊기</button>':''}`)); }
const posSave=(id,data)=>fx('/rest/v1/sch_items?on_conflict=store_id,kind,id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({store_id:SID,kind:'cfg',id,data,deleted:false})});
dlgBody.addEventListener('click',async e=>{ const b=e.target.closest('[data-pos]'); if(!b) return; e.stopPropagation(); const msg=s=>{ const m=$('#posMsg'); if(m) m.textContent=s; }; b.disabled=true;
  try{ if(b.dataset.pos==='off'){ const a=await posSave('poskey',{h:[]}), c=await posSave('pos',{f:null}); if(!a.ok||!c.ok) throw 0; POS=null; paintPos(); dlg.close(); renderBoard(); return toast('포스 연결을 끊었어요'); }
    const k='IP'+[...crypto.getRandomValues(new Uint8Array(24))].map(x=>x.toString(16).padStart(2,'0')).join(''), h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(k)))].map(x=>x.toString(16).padStart(2,'0')).join('');
    const r=await fx(`/rest/v1/sch_items?store_id=eq.${SID}&kind=eq.cfg&id=eq.poskey&deleted=eq.false&select=id,data`); if(!r.ok) throw 0; const old=((await r.json()).find(x=>x.id==='poskey')||{}).data, s=await posSave('poskey',{h:[h,...((old&&old.h)||[])].slice(0,4),at:Date.now()}); if(!s.ok) throw 0;
    try{ await navigator.clipboard.writeText(k); msg('복사했어요. 이제 프로그램에서 "코드 붙여넣고 연결"을 누르세요.'); }catch(x){ const m=$('#posMsg'); m.innerHTML='아래 코드를 복사해 프로그램에 붙여넣으세요.<input id="posCode" readonly style="width:100%;margin-top:6px">'; $('#posCode').value=k; $('#posCode').select(); }
  }catch(x){ msg('연결 코드를 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.'); } finally{ b.disabled=false; } });

/* ---- 자리 한 칸 ---- 원래 화면처럼 가운데 맞춤, 칸마다 같은 크기(2027-01-02 사용자: 왼쪽에 몰아넣은 넓은 칸은 "글씨가 지저분해 보인다") */
const ft=h=>h?`<span class="ft">${h}</span>`:'', nxT=x=>x?`<span class="nx">${esc(x.time)}<span class="nn"> ${esc(x.name)}</span></span>`:'';
function posCell(t,lab,p,nx,gb){ const warn=nx&&M(nx)-nowMin()<=POSGAP; return `<div class="cell n-pos${warn?' warn':''}${lab.length>2?' rk':''}" data-cell="${t}" data-pick="${t}" title="예약 없이 앉은 손님(포스 기준)${nx?` · 다음 예약 ${esc(nx.time)} ${esc(nx.name)} ${esc(nx.pp)}명`:''}"><span class="k">${lab}</span><span class="cn">${posTxt(p)}</span>${ft(nx?nxT(nx):gb)}</div>`; }
cellHtml=(t,map)=>{
  if(t==null||!validTid(String(t))) return '<div class="cell blank"></div>'; t=String(t);
  const L=map[t]||[], dup=cellDup(t,L), it=L[0]&&L[0].it, lab=esc(tLabel(t)), A=active(ui.date).filter(x=>has(x,t)&&M(x)!=null);
  if(dup.length>1){ dup.sort((a,b)=>M(a)-M(b)); return `<div class="cell n-dup" data-cell="${t}" data-pick="${t}"><span class="ci">${lab} 겹침</span>${dup.slice(0,3).map(x=>`<span class="dn">${esc(x.time)} ${esc(x.name)}</span>`).join('')}${ft(live()&&dup[0].done&&nowMin()-toMin(dup[0].inT||dup[0].time)>=OUTMIN?`<button type="button" class="o" data-nxout="${dup[0].id}">${esc(dup[0].name)} 나감</button>`:'')}</div>`; }
  const nxs=A.filter(x=>x!==it&&x.id!==(it&&it.id)&&!x.done&&!x.outT&&M(x)>(it?M(it):whole()?-1:ui.t)).sort((a,b)=>M(a)-M(b)), nx=nxs[0];
  const gone=live()&&!(it&&it.done)&&A.filter(x=>x.outT&&nowMin()-toMin(x.outT)>=0&&nowMin()-toMin(x.outT)<OUTSHOW).sort((a,b)=>toMin(b.outT)-toMin(a.outT))[0];
  const gb=gone?`<button type="button" class="o u" data-nxback="${gone.id}" title="잘못 눌렀으면 누르세요">나감 ${esc(gone.name)} ↩</button>`:'';
  const big=seatOf(t)||(!Object.keys(SEATS).length&&(STORES.find(z=>z.id===SID)||{}).is_hq&&Object.values(BIG6).flat().includes(t)?6:0);
  const p=posAt(t), rv=p&&(it&&!it.done?it:!it?nx:null), sat=rv&&p.s>=M(rv)-POSGAP;      // sat: 예약 30분 전부터 앉음 = 예약 손님일 수 있음
  if(p&&!(it&&it.done)&&!sat) return posCell(t,lab,p,rv,gb);
  if(!it) return `<div class="cell empty${big>=6?' big':''}" data-cell="${t}" data-pick="${t}"><span class="no">${lab}</span>${big?`<span class="ci">${big}인</span>`:''}${ft(gb||nxT(nx))}</div>`;
  const use=!!it.done, late=live()?lateBy(it):0, e=use&&today()?nowMin()-toMin(it.inT||it.time):-1, st=use?'in':late?'late':today()&&M(it)-(live()?nowMin():ui.t)<=35?'soon':'r';
  const need=depNeed(it), memo=String(it.req||'').replace(/(^|[^0-9])10\s*[%％]/g,'$1').replace(/예약금\s*[\d,.]+\s*만?\s*원?\s*(\([^)]*\))?|확인\s*필요?|입완/g,'').trim();
  const tag=(need?'<i class="bad">예약금 확인</i>':hasDep(it)?'<i class="dp">예약금</i>':'')+(hasPct(it)?'<i class="pc">10%</i>':'')+(memo?`<i class="me">${memo.length<=6?esc(memo):'메모'}</i>`:'');
  const paid=live()&&use&&posPaid(t,it), foot=sat&&it?`<button type="button" class="o s" data-arrck="${it.id}" title="포스에 이 자리가 사용 중이에요. 예약 손님이면 누르세요">앉았어요 · 도착</button>`:live()&&use&&(e>=OUTMIN||paid)?`<button type="button" class="o${paid?' s':''}" data-nxout="${it.id}">${paid?'계산 끝 · 나감':'나감'}</button>`:unck(it)?`<button type="button" class="o n" data-ckok="${it.id}" title="네이버 ${autoL(it)} 예약이에요. 내용을 봤으면 누르세요">네이버 확인</button>`:gb;
  const arr=!use&&!sat&&ui.date<=todayStr()?`<button type="button" class="a" data-arrck="${it.id}" aria-label="${esc(it.name)} 도착" title="도착"></button>`:'';      // 손님 있는 칸에 "뒤 19:00" 은 안 씀(2027-01-02 사용자 "없느니만 못해"). 다른 날짜를 볼 때만 같은 자리 다음 손님을 온전한 글로
  return `<div class="cell h n-${st}${late?' late':''}${lab.length>2?' rk':''}" data-cell="${t}" data-pick="${t}" title="${esc([it.time,it.name,it.pp&&it.pp+'명',it.req].filter(Boolean).join(' '))}"><span class="k">${lab}</span><span class="cn">${esc(it.name)}</span><span class="ci">${esc(it.pp)}명 · ${use&&it.inT&&e>=0?(e<1?'방금':e+'분째'):esc(it.time)}</span>${ft((sat?foot:'')+(late&&!sat?`<i class="lt">${late}분 늦음</i>`:'')+(sat?'':foot)+tag+(whole()?nxT(nx):''))}${arr}</div>`;
};

/* ---- 현황판: 넓으면 1·2층을 한 화면에 ---- */
const nCols=f=>f.groups.reduce((n,g)=>n+g.cols.length,0);
function canBoth(){ return !NX.open&&FLOORS.length>1&&FLOORS.length<4&&!FLOORS.some(f=>f.mode==='free')&&$('#boardPanel').clientWidth>=FLOORS.reduce((n,f)=>n+nCols(f),0)*130; }
const both=()=>NX.fl==='all'&&canBoth();
let map1={}; const busyOf=m=>new Set(Object.keys(m).filter(t=>m[t].some(x=>x.st==='use'||x.st==='res'))), freeN=f=>{ const b=busyOf(map1); return floorTables(f).filter(t=>!b.has(t)&&!posAt(t)).length; };
/* 한 층씩 볼 때 다른 층은 옆에 작게(2027-01-02 사용자 "더 좋은 아이디어가 없나" — 테이블만 커지고 내용이 그대로면 목록 없앤 의미가 없다). 누르면 그 층이 커짐 */
const miniOk=()=>!NX.open&&FLOORS.length===2&&!canBoth()&&!FLOORS.some(f=>f.mode==='free')&&$('#boardPanel').clientWidth>=900, canMini=()=>NX.fl==='all'&&miniOk(), canAll=()=>canBoth()||miniOk();
function miniHtml(f,map){ const R=Math.max(1,...f.groups.flatMap(g=>g.cols.map(c=>c.length))), bar=f.bar&&f.bar.row.length?f.bar.row:null;
  const c=t=>{ if(t==null||!validTid(String(t))) return '<i></i>'; t=String(t); const L=map[t]||[], dup=cellDup(t,L).length>1, x=L[0]&&L[0].it, n=x?null:active(ui.date).filter(y=>has(y,t)&&M(y)!=null&&!y.done&&!y.outT&&M(y)>(whole()?-1:ui.t)).sort((a,b)=>M(a)-M(b))[0], late=x&&live()&&lateBy(x), p=!(x&&x.done)&&dup===false&&posAt(t), g=p&&!((x||n)&&p.s>=M(x||n)-POSGAP);
    if(g) return `<span class="nxq q-pos"><small>${esc(tLabel(t)).replace('룸','')}</small><b>${posTxt(p)}</b>${x||n?`<em>${esc((x||n).time)}</em>`:''}</span>`;
    return `<span class="nxq ${dup?'q-dup':!x?'':x.done?'q-in':late?'q-late':today()&&M(x)-(live()?nowMin():ui.t)<=35?'q-soon':'q-r'}"><small>${esc(tLabel(t)).replace('룸','')}</small>${x||n?`<b>${esc((x||n).name)}</b><em>${esc((x||n).time)}</em>`:''}</span>`; };
  return `<button type="button" class="nxmf" data-nxmini="${esc(f.key)}" title="누르면 ${esc(f.name)}이 크게 보여요"><span class="nmt">${esc(f.name)} 크게 보기</span><span class="nmb"><span class="nmg" style="flex:${R}">${f.groups.map(g=>g.cols.map(k=>`<span class="nmc" style="grid-template-rows:repeat(${R},minmax(0,1fr))">${k.map(c).join('')}</span>`).join('')).join('')}</span>${bar?`<span class="nmr">${bar.map(c).join('')}</span>`:''}</span></button>`; }
const board0=renderBoard;
renderBoard=()=>{
  const map=map1=boardMap(ui.t), two=both(), mini=canMini(), sc=$('#boardPanel').scrollTop; paintTop(); document.body.classList.toggle('nxed',!!layoutEdit); if(layoutEdit) return board0();
  $('#boardPanel').innerHTML=`<div class="nb${two?' two':''}">${FLOORS.filter(f=>two||f.key===ui.floor).map(f=>{ if(f.mode==='free') return `<section class="nf">${freeFloorHtml(f,map,false)}</section>`;
    const R=Math.max(1,...f.groups.flatMap(g=>g.cols.map(c=>c.length))), bar=f.bar&&f.bar.row.length?f.bar.row:null;
    return `<section class="nf" style="flex:${nCols(f)}">${two?`<h2>${esc(f.name)}<small>빈자리 ${freeN(f)}</small></h2>`:''}<div class="ng" style="flex:${R}">${f.groups.map(g=>`<div class="ngr" style="flex:${g.cols.length}">${g.cols.map(c=>`<div class="nc" style="grid-template-rows:repeat(${R},minmax(var(--rh),1fr))">${c.map(t=>cellHtml(t,map)).join('')}</div>`).join('')}</div>`).join('')}</div>${bar?`<div class="nbar" style="grid-template-columns:repeat(${bar.length},minmax(0,1fr))">${bar.map(t=>cellHtml(t,map)).join('')}</div>`:''}</section>`; }).join('')}${mini?miniHtml(FLOORS.find(f=>f.key!==ui.floor),map):''}</div>${canEditLayout()?'<button type="button" data-led="start" hidden></button>':''}`;
  $('#boardPanel').scrollTop=sc; paintSeatStat(); paintPos(); mvPaint();
};
/* 회색 칸을 꾹 눌러 끌면 가장 가까운 다음 예약이 옮겨짐. 회색 칸에 놓으면 한 번 물어봄(2027-01-02 사용자) */
const mvS0=mvStart, mvD0=mvDrop;
mvStart=(t,id,x,y)=>{ if(!id&&posAt(t)&&!(map1[t]||[]).length){ const n=posNext(t,nowMin()-WIN); if(!n) return; id=n.id; } return mvS0(t,id,x,y); };
mvDrop=to=>{ const {d,id,t:from}=MV||{}, it=id&&items(d).find(z=>z.id===id); if(it&&!it.done&&to!==from&&d===ui.date&&posAt(to)&&!(it.tables||[]).map(String).includes(to)&&!mvBusy(it,to).length){ mvEnd(); mvAsk={d,id,from,to};
    dlgBody.innerHTML=`<h3>${esc(tLabel(to))}에 지금 손님이 있어요</h3><div class="hint" style="margin:6px 0 12px"><b>${esc(it.name)}</b> ${esc(it.time)} · ${esc(it.pp)}명 예약을 이 자리로 옮길까요?</div><div class="dfoot"><button class="btn" data-d="close">취소</button><span class="spacer"></span><button class="btn primary" data-d="mvgo">그래도 옮기기</button></div>`; dlg.showModal(); return; } return mvD0(to); };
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
setInterval(()=>{ if(POS&&!rtOk&&onScreen()&&Date.now()-lastActive<18e5) posPull(); },60000);      // 실시간이 안 될 때만 1분마다
if(NX.pin) drawer(true); else render();
})();
