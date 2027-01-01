/* ================= 비서가 할 수 있는 일 (2026-12-30 사용자: "비서로 할 수 있는 모든 기능 넣어줘") =================
   보기: 남은 자리·예약 수·예약 찾기·안 온 손님·예약금·출근/휴무·웨이팅·브리핑
   바꾸기: 예약 넣기·시간/인원/날짜/테이블 변경·메모·취소·노쇼·도착·입금확인·반환완료·웨이팅 추가/입장
   예약을 바꾸는 말은 '바꿀 내용'을 보여 주고 눌러야 저장(도착·웨이팅은 바로 하고 되돌리기). 급여·매출은 말로 답하지 않음(옆에서 들을 수 있음), 휴무 바꾸기는 안 함. 손님 문자는 내용을 보고 눌러야만 나감 */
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
function screen(){ PEND=null; MSG=null; CTX=null; const my=++SEQ, said=SAID; return (h,on)=>{ if(my!==SEQ) return false; main(`<p class="said">“${esc(said)}”</p>${h}<button class="again" id="bk">${DR?'하던 예약으로 돌아가기':'처음으로'}</button>`); foot(); $('#bk').onclick=()=>DR?draw():home(); if(on) on(); return true; }; }
async function guard(out,fn){ out('<p class="tip">찾아보는 중…</p>'); try{ await fn(); }catch(e){ if(e.auth) return needLogin(); out(card('불러오지 못했어요',para('인터넷을 확인하고 다시 말해 주세요.'))); } }

/* ---- 앞으로 60일 예약(이름 찾기·예약금용, 2분 기억) ---- */
let RNG={};
async function range(){ const c=RNG[SID]; if(c&&Date.now()-c.at<120000) return c.L; const a=todayK();
  const r=await fx(`/rest/v1/res_days?store_id=eq.${SID}&id=gte.${a}&id=lte.${plusK(a,60)}&select=id,data&order=id`); if(!r.ok) throw Object.assign(new Error('HTTP '+r.status),{auth:r.status===401});
  const L=[]; (await r.json()).forEach(row=>((row.data&&row.data.items)||[]).forEach(x=>{ if(x&&!x.deleted) L.push({d:row.id,x}); })); RNG[SID]={at:Date.now(),L}; return L; }
const forget=()=>{ DAY={}; RNG={}; HIST={}; };
// 비슷한 이름(2026-12-30 사용자: "동일한 이름이 없으면 같은 날짜·시간의 비슷한 이름으로, 발음이 어려운 손님도 있으니")
// 글자를 첫소리·가운뎃소리·받침으로 나눠 다른 만큼 셈. 헷갈리는 소리(ㅐㅔ, ㄱㅋㄲ, ㄴㅁㅇ 받침 …)는 반만. 날짜·시간을 말했고 맞으면 더 너그럽게. 찾아도 바로 안 하고 꼭 물어봄(pick)
const SND=[['ㄱㅋㄲ','ㄷㅌㄸ','ㅂㅍㅃ','ㅈㅊㅉ','ㅅㅆ','ㄴㄹㅁ','ㅇㅎ'],['ㅐㅔㅖㅒ','ㅚㅙㅞㅟ','ㅓㅗㅕㅛ','ㅡㅜㅠ','ㅣㅢㅡ','ㅏㅑ','ㅓㅕ','ㅗㅛ','ㅜㅠ'],['ㄴㅁㅇ','ㄱㄷㅂㅅㅈㅌㅍ','ㄹㄴ']];
const JA=['ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ','ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ',' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
const jamo=c=>{ const n=c.charCodeAt(0)-0xAC00; return n>=0&&n<11172?[JA[0][Math.floor(n/588)],JA[1][Math.floor(n%588/28)],JA[2][n%28]]:null; };
function sylD(a,b){ if(a===b) return 0; const x=jamo(a), y=jamo(b); if(!x||!y) return 3; return x.reduce((s,c,i)=>s+(c===y[i]?0:SND[i].some(g=>g.includes(c)&&g.includes(y[i]))||(i===2&&(c===' '||y[i]===' '))?.5:1),0); }
function nameD(a,b){ const D=[...Array(a.length+1)].map((_,i)=>[i*2]); for(let j=1;j<=b.length;j++) D[0][j]=j*2; for(let i=1;i<=a.length;i++) for(let j=1;j<=b.length;j++) D[i][j]=Math.min(D[i-1][j]+2,D[i][j-1]+2,D[i-1][j-1]+sylD(a[i-1],b[j-1])); return D[a.length][b.length]; }
async function nearRes(s,d){ const at=s.search(/예약(?!금)/), head=at>0?s.slice(0,at):s, T=mins(voiceParse(head,todayK()).time);
  const W=s.replace(/[^가-힣\s]/g,' ').split(/\s+/).filter(Boolean), st=[]; let z=''; W.forEach(w=>{ if(!NOTNAME.test(w)&&!/^(?:예약|손님|전화|문자|메시지|메모|취소|노쇼|도착|입금|반환|테이블|룸|저녁|점심|내일|모레|월|화|수|목|금|토|일)(?:요일)?/.test(w)) st.push(z.length); z+=w; });
  const O=[]; (await range()).forEach(o=>{ if(isCxlAny(o.x)||(d&&o.d!==d)) return; const n=String(o.x.name||'').replace(/[^가-힣]/g,''); if(n.length<2) return; const m=mins(o.x.time), near=T!=null&&m!=null&&Math.min(Math.abs(m%720-T%720),720-Math.abs(m%720-T%720))<=60; if(T!=null&&!near) return;
    const lim=n.length*(near?1.1:d?.8:.6); let best=9, h=''; st.forEach(i=>[n.length,n.length-1,n.length+1].forEach(k=>{ const w=z.slice(i,i+k); if(w.length<2||w.length<k) return; const v=nameD(n,w); if(v<best){ best=v; h=w; } })); if(best<=lim) O.push({...o,v:best,h}); });
  O.sort((a,b)=>a.v-b.v||a.d.localeCompare(b.d)||byTime(a.x,b.x)); const L=O.filter(o=>o.v<=O[0].v+1).slice(0,5); if(L.length) L.heard=L[0].h; return L; }
// 말한 문장에 이름이 들어 있는 예약 찾기 (긴 이름 먼저: '김철'·'김철수'가 있으면 김철수)
async function findRes(s,d){ if(PICK1) return [PICK1]; const z=nmz(s); let L=(await range()).filter(o=>!isCxlAny(o.x)&&nmz(o.x.name).length>=2&&z.includes(nmz(o.x.name))); const mx=Math.max(0,...L.map(o=>nmz(o.x.name).length)); L=L.filter(o=>nmz(o.x.name).length===mx); L=d?L.filter(o=>o.d===d):L; return L.length?L:nearRes(s,d); }

/* ---- 예약 하나 바꾸기 + 되돌리기 ---- */
async function mutate(d,id,mut){ let before=null, after=null;
  await change(d,L=>{ const i=L.findIndex(x=>x.id===id); if(i<0||L[i].deleted) throw new Error('예약이 지워졌거나 바뀌었어요. 다시 찾아 주세요'); before=JSON.parse(JSON.stringify(L[i])); after=JSON.parse(JSON.stringify(L[i])); mut(after); after.u=Math.max(Date.now(),(+before.u||0)+1); L[i]=after; return L; });
  forget(); return {after,undo:()=>change(d,L=>{ const i=L.findIndex(x=>x.id===id); if(i<0||L[i].u!==after.u) throw new Error('그 뒤에 또 바뀐 예약이라 되돌리지 않았어요'); L[i]={...before,u:after.u+1}; return L; }).then(forget)}; }
function doneCard(title,body,undo){ const out=screen(); out(card(title,body+(undo?'<div class="btns"><button id="un">되돌리기</button></div>':'')),()=>{ if(RET&&!DR){ const b=RET; $('#bk').textContent='목록으로 돌아가기'; $('#bk').onclick=b; } if(undo) $('#un').onclick=async e=>{ const b=e.target; if(BUSY) return; BUSY=true; b.disabled=true; try{ await undo(); BUSY=false; screen()(card('되돌렸어요',para('원래대로 돌려놨어요.'))); }catch(x){ BUSY=false; b.disabled=false; if(x.auth) return needLogin(); toast(errT(x)); } }; }); }
const errT=e=>/fetch|HTTP/i.test(e.message||'')?'인터넷 연결을 확인해 주세요':e.message||'저장하지 못했어요';
async function run1(btn,fn){ if(BUSY) return; BUSY=true; const t=btn&&btn.textContent; if(btn){ btn.disabled=true; btn.textContent='저장 중…'; } try{ await fn(); BUSY=false; }catch(e){ BUSY=false; if(btn&&btn.isConnected){ btn.disabled=false; btn.textContent=t; } if(e.auth) return needLogin(); if(btn) toast(errT(e)); else screen()(card('못 했어요',para(esc(errT(e))))); } }
// 바꿀 예약 고르기 → 하나면 바로, 여러 개면 목록에서
async function pick(s,d,then,empty,narrow){ const out=screen(); await guard(out,async()=>{ let L=await findRes(s,d); const heard=L.heard; if(narrow) L=await narrow(L);
    if(!L.length){ const n=voiceName(s); return out(card('예약을 못 찾았어요',para(`${n?`${esc(n)}님 예약이 `:'말한 이름의 예약이 '}${d?dLbl(d)+'에':'앞으로 60일 안에'} 없어요.<br>${esc(empty||'예약에 적힌 이름과 날짜를 같이 말해 주세요.')}`))); }
    const maybe=heard||L.maybe; if(L.length===1&&!maybe) return then(L[0]);
    out(card(maybe?(L.length>1?'이 중에 있나요?':'이 손님인가요?'):'어느 예약인가요?',(heard?para(`‘${esc(heard)}’ 이름의 예약이 없어서 발음이 비슷한 예약을 찾았어요.`):L.maybe?para('그 이름은 못 찾았고, 말한 시간에 있는 예약이에요.'):'')+L.slice(0,10).map((o,i)=>`<button class="pk" data-p="${i}">${resRow(o.x,o.d).replace(/<a [^>]*>|<\/a>/g,'')}</button>`).join('')+(maybe&&L.length===1?'<div class="btns"><button id="pn">아니요</button><button class="go" id="py">네, 맞아요</button></div>':'')),()=>{ if(maybe&&L.length===1) { PEND=()=>then(L[0]); $('#py').onclick=()=>then(L[0]); $('#pn').onclick=home; } document.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>then(L[+b.dataset.p])); }); }); }
const one=(d,x)=>`<div class="when">${esc(x.name)} ${esc(x.pp)}명</div><div class="pp">${dLbl(d)} ${tLbl(x.time||'0:00')} · ${esc(tbl(x))}${x.req?'<br>'+esc(x.req):''}</div>`;
function confirmCard(title,body,label,fn,warn){ const out=screen(); out(card(title,body+`${warn?`<div class="note warn">${warn}</div>`:''}<div class="btns"><button id="no">그만두기</button><button class="go" id="yes">${label}</button></div>`),()=>{ PEND=()=>run1($('#yes'),fn); $('#yes').onclick=()=>PEND&&PEND(); $('#no').onclick=home; }); }
let MSG=null;    // 쓰고 있는 손님 문자
/* ---- 손님에게 문자(2026-12-30 사용자: "특정 예약된 손님한테 메시지 보내는 건?") ----
   (같은 날 사용자: 몇 시 누구 손님한테 문자 보낼게 하면 그 번호로 문자 보내는 창을 띄워줘, 내용도 말로, 보내기는 내가) → 쓰는 폰의 문자 앱을 번호·내용 채워 엶(sms:), 전송은 사람이.
   가게 번호로 보내려면 작은 버튼: 예약금·미도착 앱과 같은 길(cfg sms.hook → 가게 폰 MacroDroid) */
const smsHref=(n,m)=>`sms:${n}${/iPhone|iPad|Mac OS/.test(navigator.userAgent)?'&':'?'}body=${encodeURIComponent(m)}`;
const SMS_OK=`안녕하세요 일품집입니다

{이름}님 예약 안내드립니다.
{날짜} ({요일}) {시간} / {인원}명

변경이나 취소는 미리 연락 주세요. 감사합니다.`;
const telOf=x=>{ const n=String((x&&x.phone)||'').replace(/\D/g,''); return /^0\d{8,10}$/.test(n)?n:''; };
// 들은 말 → 손님에게 하는 말: "준비했다고" → "준비했습니다", "된다고" → "됩니다", "늦지 않게 오시라고" → "늦지 않게 와 주세요"
function polite(b){ b=String(b||'').trim().replace(/[.\s]+$/,''); const jong=c=>{ const n=c.charCodeAt(0)-0xAC00; return n>=0&&n<11172?n%28:-1; };
  if(/냐고$/.test(b)) return b.replace(/냐고$/,'나요?'); if(/(?:오시|오)라고$/.test(b)) return b.replace(/(?:오시|오)라고$/,'와 주세요.'); if(/[가-힣]\s*달라고$/.test(b)) return b.replace(/\s*달라고$/,' 주세요.'); if(/(?:이라고|라고)$/.test(b)) return b.replace(/(?:이라고|라고)$/,'')+(/이라고$/.test(b)?'입니다.':'');
  if(/는다고$/.test(b)) return b.replace(/는다고$/,'습니다.'); const m=b.match(/([가-힣])다고$/); if(m){ const h=b.slice(0,-3), j=jong(m[1]), c=m[1].charCodeAt(0); return h+(j===4?String.fromCharCode(c+13)+'니다.':j===0?String.fromCharCode(c+17)+'니다.':m[1]+'습니다.'); }
  return b&&!/[?!.]$/.test(b)?b+'.':b; }
// 말에서 문자 내용만. 정해진 문구(확인·예약금·계좌 …)를 부탁한 말이면 빈 값
const TO=/^.*?(?:한테|에게|님께|께)\s*/;
function msgBody(s){ let b=String(s).replace(TO,''), tail=(b.match(/(?:보낼게요?|보낼께요?|보내\s*줘요?|보내\s*주세요)[\s,.]+(.+)$/)||[])[1]||''; b=b.replace(/\s*(?:좀\s*)?(?:보내|보낼|전송|전해|넣어)(?!\s*(?:드|주시|신)).*$/,''); if(tail&&!b.replace(/문자|메시지|메세지|를|로|\s/g,'')) b=tail; b=b.replace(/(?:문자|메시지|메세지)\s*(?:를|로|도|좀|하나)?(?=\s|$)/g,' ').replace(/\s+/g,' ').trim(); if(/^(?:보내|보낼|전송)/.test(b)) b='';
  const left=b.replace(/예약금|예약|확정|입금|계좌|반환|확인|안내|취소|미도착|노쇼|요청|알림|문구|해?\s*달라고|하라고|하는|부탁|용|\s/g,''); return left.length<2?'':polite(b); }
const msgWrap=(x,b)=>`안녕하세요 일품집입니다\n\n${x.name}님, ${b}`;
function msgKinds(o){ const x=o.x, m=mins(x.time), L=[['ok','예약 확인',SMS_OK]]; if(depNeed(x)) L.unshift(['dep','예약금 안내']); if(depBack(x)) L.unshift(['back','반환 계좌']); if(o.d===todayK()&&!x.done&&m!=null&&m<nowMin()) L.unshift(['late','안 오신 손님']); L.push(['free','직접 쓰기']); return L; }
const MSGAT={dep:'sms',back:'sms2',late:'sms3',ok:'sms4',free:'sms4'};
async function compose(o,s){ const out=screen(), sid=SID, x=o.x; await guard(out,async()=>{
    if(!telOf(x)) return out(card('전화번호가 없는 예약이에요',one(o.d,x)+para(`이렇게 말해서 먼저 번호를 넣어 주세요.<br>“${esc(x.name)} 예약 번호 010-0000-0000으로 바꿔줘”`)));
    SMSCFG=null; const c=await smsCfg(); if(SID!==sid) return;   // 매장마다 보내는 폰이 달라서 늘 새로 읽음
    const K=msgKinds(o), body=s?msgBody(s):''; const has=k=>K.some(z=>z[0]===k); let k=body?'free':/반환/.test(s)&&has('back')?'back':/예약금|입금|계좌/.test(s)&&has('dep')?'dep':/안\s*(?:왔|온|오)|미도착|노쇼/.test(s)&&has('late')?'late':'ok';
    const text=k=>k==='free'?msgWrap(x,body):smsFill(k==='dep'?c.tpl:k==='back'?c.tpl2:k==='late'?c.tpl3:SMS_OK,x,o.d).trim();
    const last=Math.max(0,...['sms','sms2','sms3','sms4'].map(z=>+x[z]||0));
    const ok=out(card(`${esc(x.name)}님께 보낼 문자`,`<div class="pp">${esc(x.phone)}<br>${dLbl(o.d)} ${tLbl(x.time||'0:00')}, ${esc(x.pp)}명</div><div class="mc mt">${K.map(z=>`<button data-k2="${z[0]}" aria-pressed="${z[0]===k}">${z[1]}</button>`).join('')}</div><textarea id="msgT" aria-label="보낼 문자 내용">${esc(text(k))}</textarea>${last?`<div class="note warn">이 손님께 ${esc(smsAt(last))}에 문자를 보냈어요.</div>`:''}<div class="btns"><button id="no">그만두기</button><a class="go" id="msgA" href="#">문자 창 열기</a></div>${c.hook?'<button class="again" id="msgGo">가게 폰 번호로 바로 보내기</button>':''}<p class="tip">마이크를 누르고 말하면 내용이 그 말로 바뀌어요.</p>`));
    if(!ok) return; MSG={x}; foot(); $('#no').onclick=home;
    document.querySelectorAll('[data-k2]').forEach(b=>b.onclick=()=>{ k=b.dataset.k2; document.querySelectorAll('[data-k2]').forEach(z=>z.setAttribute('aria-pressed',z===b)); $('#msgT').value=text(k); if(k==='free') $('#msgT').focus(); });
    $('#msgA').onclick=e=>{ const m=$('#msgT').value.trim(); if(!m){ e.preventDefault(); return toast('문자 내용을 써 주세요'); } e.currentTarget.href=smsHref(telOf(x),m); };
    if($('#msgGo')) $('#msgGo').onclick=e=>{ const msg=$('#msgT').value.trim(); if(msg.replace(/^안녕하세요 일품집입니다\s*/,'').replace(x.name+'님,','').trim().length<2) return toast('문자 내용을 써 주세요');
      run1(e.target,async()=>{ if(SID!==sid) throw new Error('매장이 바뀌었어요. 처음부터 다시 해 주세요');
        try{ await fetch(c.hook+(c.hook.includes('?')?'&':'?')+'phone='+encodeURIComponent(telOf(x))+'&msg='+encodeURIComponent(msg),{mode:'no-cors',cache:'no-store'}); }catch(_){ throw new Error('가게 폰에 전하지 못했어요. 인터넷을 확인해 주세요'); }
        let rec=true; try{ await mutate(o.d,x.id,y=>{ y[MSGAT[k]]=Date.now(); }); }catch(_){ rec=false; }
        screen()(card('가게 폰으로 보냈어요',`<div class="when">${esc(x.name)}님</div><div class="msgV">${esc(msg)}</div>`+para(`가게 폰 화면이 켜져 있어야 문자가 나가요.${rec?'':'<br>보낸 시각은 예약에 못 적었어요.'}`))); }); }; }); }
// "여섯 시 김철수 손님한테 …": 받는 사람은 '한테' 앞에서만 찾음(내용 속 시간·이름과 안 섞이게). 이름 없이 시간만 말하면 그 시간 예약
function toWho(who,then,tip){ const p=voiceParse(who,todayK()), T=mins(p.time), same=o=>{ const v=mins(o.x.time); return v!=null&&v%720===T%720; };
  return pick(who,p.date,then,tip,async L=>{ if(T==null) return L; const M=L.filter(same); if(M.length) return M; if(L.length) return L; const d=p.date||todayK(), Z=(await range()).filter(o=>o.d===d&&!isCxlAny(o.x)&&same(o)); if(voiceName(who)) Z.maybe=true; return Z; }); }
/* ---- 자리 옮기기·바꾸기(2026-12-30 사용자: "3번 괜찮네") ---- "12번 손님 15번으로 옮겨줘"(그 팀이 통째로 옮김), "12번이랑 15번 바꿔줘"(두 팀이 서로). 날짜·시간을 안 말하면 오늘, 여러 팀이면 고름 */
const TBT=/룸\s*\d(?:\s*-\s*\d)?(?:\s*번)?(?!\s*(?:명|시|인))|\d{1,2}\s*번\s*룸|\d{1,2}\s*번(?!째)/g;
const tbTok=x=>{ const n=x.match(/\d+/g); return /룸/.test(x)?'R'+n.join('-'):String(+n[0]); };
function moveParse(s){ if(!/옮겨|옮길|바꿔|바꾸|이동|변경|교체/.test(s)) return null; const q=s.replace(/010-\d{4}-\d{4}/g,' '), M=[...q.matchAll(TBT)]; if(M.length<2) return null;
  const pre=q.slice(0,M[0].index), g=i=>q.slice(M[i].index+M[i][0].length,M[i+1]?M[i+1].index:undefined), K=M.map(m=>tbTok(m[0])), A=/^\s*(?:에\s*(?:있는|앉은|앉아\s*있는)\s*)?(?:테이블|자리)?\s*(?:에서|에\s*있는|손님|팀|예약|분)/;
  const src=A.test(g(0)); if(!src&&voiceName(pre)) return null;
  if(M.length===2&&!/^\s*(?:번|테이블|자리|손님|팀|쪽)?\s*(?:으로|로)/.test(g(1))&&/(?:이랑|하고|랑|과|와|,|손님|\s)/.test(g(0))) return {swap:true,a:K[0],b:[K[1]],pre};
  if(!/(?:으로|로)/.test(g(M.length-1))) return null; if(!src&&/^\s*(?:이랑|하고|랑|과|와)/.test(g(0))) return null; return {a:K[0],b:K.slice(1),pre}; }
function doMove(v){ const out=screen(); return guard(out,async()=>{ await loadLay(); const p=voiceParse(v.pre,todayK()), d=p.date||todayK(), T=mins(p.time), a=parseTables(v.a), b=[...new Set(v.b.flatMap(x=>parseTables(x)))];
    const bad=[...a,...b].filter(t=>!ALL_TABLES.includes(t)); if(bad.length||!a.length||!b.length) return out(card(`${esc(bad.length?tabT(bad):'그 자리')}은 이 매장 배치에 없어요`,para('테이블 번호를 다시 말해 주세요.')));
    DAY={}; const L=(await dayItems(d)).filter(x=>!x.outT), on=ts=>L.filter(x=>[...tset(x)].some(t=>ts.includes(t))), nT=T??(d===todayK()?nowMin():null);
    let A=on(a); if(T!=null) A=A.filter(x=>Math.abs((mins(x.time)??0)%720-T%720)<=60); A.sort((x,y)=>nT==null?byTime(x,y):Math.abs((mins(x.time)??0)-nT)-Math.abs((mins(y.time)??0)-nT));
    if(!A.length) return out(card(`${esc(tabT(a))}에 예약이 없어요`,para(`${dLbl(d)} ${T!=null?tLbl(p.time)+' 앞뒤':''} 예약 기준이에요. 다른 날이면 날짜를 같이 말해 주세요.`)));
    const go=x=>{ const tA=(x.tables||[]).map(String); let y=null; if(v.swap) y=on(b).filter(z=>z.id!==x.id&&Math.abs((mins(z.time)??0)-(mins(x.time)??0))<WIN).sort((p,q)=>Math.abs(mins(p.time)-mins(x.time))-Math.abs(mins(q.time)-mins(x.time)))[0]||null;
      const nA=y?(y.tables||[]).map(String):b, W=[], hit=(ts,z)=>clash(L.filter(o=>o.id!==x.id&&(!y||o.id!==y.id)),ts,z.time).forEach(o=>W.push(`${tabT(ts)}에 ${esc(o.time)} ${esc(o.name)} 예약이 있어요`)); if(x.time) hit(nA,x); if(y&&y.time) hit(tA,y);
      if(v.swap&&!y) W.unshift(`${tabT(b)}에는 그 시간 예약이 없어서 옮기기만 해요`); if(W.length&&!v.swap) W.push(`서로 바꾸려면 “${tabT(a)}이랑 ${tabT(b)} 바꿔줘”라고 말해 주세요`);
      const cap=nA.reduce((n,t)=>n+(seatOf(t)||4),0), row=(z,f,g)=>`<div class="chg"><em>${esc(z.time)} ${esc(z.name)} ${esc(z.pp)}명</em><span>${esc(tabT(f))}</span><b>→ ${esc(tabT(g))}</b></div>`; if(ppl(x.pp)>cap+2) W.push(`${esc(x.pp)}명이 앉기에 좁을 수 있어요`);
      confirmCard(y?'서로 바꿀까요?':'이 자리로 옮길까요?',`<div class="pp">${dLbl(d)}</div>${row(x,tA,nA)}${y?row(y,nA,tA):''}`,y?'바꾸기':'옮기기',async()=>{ const pairs=[[x,tA,nA],...(y?[[y,nA,tA]]:[])], same=(p,q)=>[...p].sort().join()===[...q].sort().join();
        const put=back=>change(d,Q=>{ pairs.forEach(([z,f,g])=>{ const i=Q.findIndex(o=>o.id===z.id); if(i<0||Q[i].deleted||!same((Q[i].tables||[]).map(String),back?g:f)) throw new Error('그사이 자리가 바뀐 예약이 있어요. 다시 말해 주세요'); }); pairs.forEach(([z,f,g])=>{ const i=Q.findIndex(o=>o.id===z.id); Q[i]={...Q[i],tables:back?f:g,u:Math.max(Date.now(),(+Q[i].u||0)+1)}; }); return Q; }).then(forget);
        await put(false); doneCard(y?'자리를 바꿨어요':'자리를 옮겼어요',row(x,tA,nA)+(y?row(y,nA,tA):''),()=>put(true)); },W.join('. ')); };
    if(A.length===1||T!=null&&A.length&&(mins(A[0].time)===T||mins(A[0].time)===T+720)) return go(A[0]);
    out(card('어느 손님인가요?',A.map((x,i)=>`<button class="pk" data-p="${i}">${resRow(x).replace(/<a [^>]*>|<\/a>/g,'')}</button>`).join('')),()=>document.querySelectorAll('[data-p]').forEach(z=>z.onclick=()=>go(A[+z.dataset.p]))); }); }
const tset=x=>new Set((x.tables||[]).flatMap(t=>{ t=String(t); const r=/^R(\d+)$/.exec(t); return r&&ROOM_SUBS[r[1]]?[t,...ROOM_SUBS[r[1]].map(n=>`R${r[1]}-${n}`)]:[t]; }));
function doMsg(s){ const m=s.match(TO); return toWho(m?m[0]:s,o=>compose(o,SAID),'예약에 적힌 이름이나 시간으로 말해 주세요. 문자는 한 분씩 보낼 수 있어요.'); }
// 전화(2026-12-30 사용자: "전화할게 하면 전화창 띄워주고"): 번호가 채워진 전화 걸기 창(tel:). 거는 건 사람이
const CALLRE=/(?:전화|통화)\s*(?:를|좀|한\s*통)?\s*(?:할게|할께|할래|하자|해\s*줘|해\s*주세요|해\s*볼게|해야|걸어|걸게|걸께|걸래|연결|창)/;
const callCard=(n,h,o)=>{ screen()(card('전화를 걸까요?',`${h}<div class="btns">${o?'<button id="toM">문자 쓰기</button>':''}<a class="go" id="telA" href="tel:${n}">전화 창 열기</a></div>`),()=>{ if(o) $('#toM').onclick=()=>compose(o,''); }); };
function doCall(s){ const num=(voiceParse(s,todayK()).phone||'').replace(/\D/g,''); if(num) return callCard(num,`<div class="when">${esc(fmtPhone(num))}</div>`);
  if(LASTC.test(s.replace(CALLRE,' '))){ const out=screen(); return guard(out,async()=>{ const c=await getCalls(); if(!c.rows.length) return out(card('최근에 받은 전화가 없어요',para('이름이나 시간으로 말해 주세요.'))); const z=c.rows[0]; callCard(z.n,`<div class="when">${esc(fmtPhone(z.n))}</div><div class="pp">${ago(z.t)} 온 전화</div>`); }); }
  return toWho(s.replace(CALLRE,' 전화 ').replace(/전화.*$/,'').replace(TO,m=>m),o=>{ const n=telOf(o.x); if(!n) return screen()(card('전화번호가 없는 예약이에요',one(o.d,o.x))); callCard(n,one(o.d,o.x)+`<div class="when" style="margin-top:8px">${esc(o.x.phone)}</div>`,o); },'예약에 적힌 이름이나 시간으로 말해 주세요.'); }
let PEND=null;   // 확인을 기다리는 일 — "응", "저장해줘"라고 말해도 됨

function doCancel(s,d){ const no=/노쇼/.test(s); return pick(s.replace(/예약|취소|노쇼/g,' '),d,o=>confirmCard(no?'노쇼로 적을까요?':'이 예약을 취소할까요?',one(o.d,o.x),no?'노쇼로 적기':'예약 취소',async()=>{ const r=await mutate(o.d,o.x.id,y=>{ y.tnote=((y.tnote||'').trim()+(no?' 노쇼':' 전화 취소')).trim(); }); doneCard(no?'노쇼로 적었어요':'예약을 취소했어요',one(o.d,r.after),r.undo); },depBack(o.x)?'예약금을 받은 예약이에요. 반환할지 확인해 주세요.':'')); }
function doArrive(s){ return pick(s,todayK(),o=>run1(null,async()=>{ if(o.x.done) return screen()(card('이미 도착한 손님이에요',one(o.d,o.x))); const r=await mutate(o.d,o.x.id,y=>{ y.done=true; }); doneCard('도착으로 적었어요',one(o.d,r.after),r.undo); }),'오늘 예약에 적힌 이름으로 말해 주세요.'); }
function doPaid(s,d,back){ return pick(s.replace(/예약금|입금/g,' '),d,o=>{ const x=o.x;
    if(back?!depBack(x):!depNeed(x)) return screen()(card(back?'반환할 예약금이 없어요':'입금 확인할 예약금이 없어요',one(o.d,x)+para('예약 요청사항을 확인해 주세요.')));
    const req=back?String(x.req).replace(/\(\s*입완\s*\)/,'(입완)(반완)'):depDone(x.req);
    confirmCard(back?'예약금을 반환했나요?':'입금을 확인했나요?',one(o.d,x)+`<div class="chg"><span>${esc(x.req)}</span><b>→ ${esc(req)}</b></div>`,back?'반환완료':'입금확인',async()=>{ const r=await mutate(o.d,x.id,y=>{ y.req=back?String(y.req||'').replace(/\(\s*입완\s*\)/,'(입완)(반완)'):depDone(y.req); if(back){ delete y.sms; delete y.sms2; } }); doneCard(back?'반환완료로 적었어요':'입금확인으로 적었어요',one(o.d,r.after),r.undo); }); }); }
// 바꾸기: "내일 김철수 예약 7시로 바꿔줘" — '예약'(없으면 이름) 앞은 찾는 조건, 뒤는 새 값
const NEWNM=/(?:예약자\s*)?(?:이름|성함)(?:을|은|만|를)?\s*([가-힣]{2,5}?)(?:님|씨)?\s*(?:으로|로)\s*(?:좀\s*)?(?:바꿔|변경|수정|고쳐)\S*/;
function doChange(s){ const out=screen(); return guard(out,async()=>{
    const L0=await findRes(s.replace(NEWNM,' '),''), nm=L0.length?L0.heard||L0[0].x.name:'', at=nm?s.indexOf(nm):-1; let k=s.search(/예약(?!금)/); k=k>=0&&k>=at?k+2:at>=0?at+nm.length:0;
    const t=todayK(), pre=voiceParse(s.slice(0,k),t), post=voiceParse(s.slice(k),t); const nn=s.match(NEWNM); if(nn) s=s.replace(nn[0],' 바꿔줘 '); const memo=s.match(/(?:메모|요청\s*사항|요청)(?:에|은|는|으로|로)?\s+(.+?)(?:\s*(?:이라고|라고))?\s*(?:적어|써|넣어|추가|남겨|바꿔).*$/);
    const date0=pre.date&&L0.some(o=>o.d===pre.date)?pre.date:''; await loadLay(); const N={date:post.date||(pre.date&&!date0?pre.date:''),time:post.time,pp:post.pp,phone:post.phone,tables:parseTables(post.tables.join(' ')),auto:post.tmode==='auto'||!!post.kind,kind:post.kind,req:memo?houseMemo(memo[1]):post.req,name:nn?nn[1]:''};
    if(!(N.date||N.time||N.pp||N.phone||N.tables.length||N.auto||N.req||N.name)) return out(card('무엇으로 바꿀지 못 들었어요',para('이렇게 말해 주세요.<br>“내일 김철수 예약 일곱 시로 바꿔줘”')));
    await pick(s,date0,o=>applyN(o,N)); }); }
// N 에 든 것만 바꿈. direct(손으로 고친 것)면 걸리는 게 없을 때 바로 저장
async function applyN(o,N,direct){ const t=todayK(); const x=o.x, nd=N.date||o.d, y={...x}; if(N.time) y.time=N.time; if(N.pp) y.pp=N.pp; if(N.phone) y.phone=N.phone; if(N.tables.length) y.tables=N.tables; if(N.req) y.req=reqAdd(x.req,N.req); if(N.name) y.name=N.name; if(N.noTb) y.tables=[]; if(N.reqSet!=null) y.req=N.reqSet; if(N.noPh) y.phone='';
      // 테이블을 안 말했는데 새 시간에 자리가 찼거나 "자동으로"라고 하면 예약관리 규칙으로 다시 고름
      let warn=''; { const ot=(await dayItems(nd)).filter(z=>z.id!==x.id); if(!N.tables.length&&!N.noTb&&(N.auto||((x.tables||[]).length&&(nd!==o.d||N.time)&&clash(ot,x.tables.map(String),y.time).length))){ const a=autoPick(ot,{...y,date:nd,kind:N.kind,req:y.req||''}); y.tables=N.auto&&!a.ts.length?x.tables:a.ts; N.setT=1; if(!a.ts.length) warn=N.auto?`${a.why}. 테이블은 그대로 둬요.`:'원래 테이블이 그 시간에 차 있어서 비워 둬요.'; }
        else if((y.tables||[]).length&&(nd!==o.d||N.time||N.tables.length)){ const b=clash(ot,y.tables.map(String),y.time); if(b.length) warn=`같은 테이블에 ${b.map(z=>`${esc(z.time)} ${esc(z.name)}`).join(', ')} 예약이 있어요.`; } }
      if(nd<t) return screen()(card('지난 날짜로는 못 바꿔요',one(o.d,x)));
      const rows=[['이름',x.name,y.name],['날짜',dLbl(o.d),dLbl(nd)],['시간',x.time,y.time],['인원',x.pp+'명',y.pp+'명'],['전화',x.phone||'없음',y.phone||'없음'],['테이블',tbl(x),tbl(y)],['메모',x.req||'없음',y.req||'없음']].filter(r=>r[1]!==r[2]&&r[2]);
      if(!rows.length) return screen()(card('이미 그렇게 되어 있어요',one(o.d,x)));
      const doIt=async()=>{ const put=z=>{ if(N.time) z.time=N.time; if(N.pp) z.pp=N.pp; if(N.phone) z.phone=N.phone; if(N.tables.length||N.setT) z.tables=y.tables; if(N.req) z.req=reqAdd(z.req,N.req); if(N.name) z.name=N.name; if(N.noTb) z.tables=[]; if(N.reqSet!=null) z.req=N.reqSet; if(N.noPh) z.phone=''; };
        if(nd===o.d){ const r=await mutate(o.d,x.id,put); return doneCard('예약을 바꿨어요',one(o.d,r.after),r.undo); }
        // 날짜 옮기기: 새 날짜에 먼저 넣고 옛 날짜 것을 지움(예약관리와 같은 방식). 지우기가 안 되면 새로 넣은 것도 물림
        const day=await fetchDay(o.d), cur=((day&&day.data&&day.data.items)||[]).find(z=>z.id===x.id&&!z.deleted); if(!cur) throw new Error('예약이 지워졌거나 바뀌었어요. 다시 찾아 주세요');
        const nx={...cur,id:uid(),u:Date.now()}; put(nx); const drop=()=>change(nd,A=>A.map(z=>z.id===nx.id?{...z,deleted:true,u:Date.now()}:z));
        await change(nd,A=>A.some(z=>z.id===nx.id)?A:[...A,nx]); let r; try{ r=await mutate(o.d,x.id,z=>{ z.deleted=true; }); }catch(e){ await drop(); throw e; }
        doneCard('예약을 옮겼어요',one(nd,nx),async()=>{ await r.undo(); await drop(); forget(); }); };
      if(direct&&!warn&&(!N.setT||N.auto)) return run1($('#edS'),doIt);
      confirmCard('이렇게 바꿀까요?',`<div class="when">${esc(x.name)}</div>${rows.map(r=>`<div class="chg"><em>${r[0]}</em><span>${esc(r[1])}</span><b>→ ${esc(r[2])}</b></div>`).join('')}`,'바꾸기',doIt,warn); }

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
/* ---- 예약 조회(2026-12-30 사용자: "남은예약 알려줘 했는데 남은 6인석 8인석을 알려주네, 좀 더 디테일하게") ----
   "남은 예약·손님·팀"=아직 안 온 예약, "남은 자리·룸·6인석"=빈자리. 조건(날짜·이번 주·시간대·상태·층·룸·자리·인원·메모·이름)을 겹쳐서 거르고, 줄을 누르면 그 손님 화면(CTX) — 거기서는 이름 없이 "일곱 시로 바꿔줘"라고 말해도 그 손님 */
let CTX=null, PICK1=null, BACK=null, RET=null;   // RET: 손님 화면에서 일을 마치면 돌아갈 목록
const seatAsk=s=>{ if(/안\s*정|미정|미배정/.test(s)) return false; const R=/예약(?!금)|손님|팀/.test(s), S=/자리|테이블|좌석|가능|만석|꽉\s*찼|비었|비어|빈\s|(?:할|받을|될)\s*수|예약\s*(?:돼|되|될)/.test(s), k=/룸|인석|방\s/.test(s);
  if(/남았|남아|남은/.test(s)) return S||(k?!/남은\s*(?:룸|방|\d+\s*인석)?\s*(?:예약|손님|팀)/.test(s):!R&&!/몇\s*명|사람/.test(s));
  if(/(?:자리|테이블|룸|방)\s*(?:을|를|좀)?\s*찾/.test(s)) return true;
  return /만석|꽉\s*찼|비었|비어|빈\s|(?:자리|테이블|좌석)\s*(?:있|몇)|(?:예약|자리)\s*(?:가능|할\s*수|돼|되|될)/.test(s)||(k&&!R&&/있|몇\s*(?:개|곳)/.test(s)); };
const WORDS=[['아기의자',/(?:아기|유아|애기)\s*의자/,/의자/],['유모차',/유모차/,/유모차/],['휠체어',/휠체어/,/휠체어/],['창가',/창가/,/창가/],['생일',/생일/,/생일/],['케이크',/케이크|케익/,/케이크|케익/],['돌잔치',/돌\s*잔치/,/돌잔치|돌\s/],['상견례',/상견례/,/상견례/],['콜키지',/콜키지/,/콜키지/],['주차',/주차/,/주차/],['10%',/10\s*%|십\s*프로|할인/,/%|할인/],['예약금',/예약금/,/예약금/]];
const resRe=/예약(?!금)|손님|팀|단체|룸/;
function resQ(s0){ const t=todayK(), Q={d:'',r:null,meal:'',from:null,to:null,at:null,st:'',fl:[],room:false,seats:[],tb:[],min:0,max:0,n:0,w:'',not:false,one:'',nm:'',any:false}; let s=String(s0||''), m;
  const cut=re=>{ const x=s.match(re); if(x) s=s.replace(re,' '); return x; }, S=k=>{ const q=voiceParse(k,t); return mins(q.time); };
  if(m=cut(/(이번|요번|다음|담)\s*(주말|주(?!\s*(?:[월화수목금토일]\s*요일|명))|달)|주말|(?:앞으로\s*)?(?:일주일|칠\s*일|7\s*일)(?:\s*(?:동안|간|치))?/)){ const w=new Date(t+'T00:00').getDay()||7, nx=/다음|담/.test(m[0])?7:0;
    if(/주말/.test(m[0])) Q.r=[plusK(t,Math.max(nx?6:0,6-w+nx)),plusK(t,7-w+nx),nx?'다음 주말':'이번 주말']; else if(/달/.test(m[0])){ const d=new Date(t+'T00:00'); Q.r=nx?[ds(new Date(d.getFullYear(),d.getMonth()+1,1)),ds(new Date(d.getFullYear(),d.getMonth()+2,0)),'다음 달']:[t,ds(new Date(d.getFullYear(),d.getMonth()+1,0)),'이번 달']; }
    else if(/주$/.test(m[0])) Q.r=nx?[plusK(t,8-w),plusK(t,14-w),'다음 주']:[t,plusK(t,7-w),'이번 주']; else Q.r=[t,plusK(t,6),'일주일']; }
  if(m=cut(/(\d+|한|두|세|네|삼십|이십|십)\s*(시간|분)\s*(?:안|이내|내|동안|사이)(?:에|으로)?/)){ const n=({한:1,두:2,세:3,네:4,십:10,이십:20,삼십:30})[m[1]]||+m[1]; Q.from=nowMin(); Q.to=Q.from+n*(m[2]==='분'?1:60); Q.st='left'; Q.lb=`${n}${m[2]} 안에 오는`; }
  const p=voiceParse(s,t); Q.d=p.date||t; if(p.date&&/[월화수목금토일]\s*요일|\d\s*일/.test(s)) Q.r=null;
  if(Q.from==null){ if(m=s.match(/^(.*?)부터(.*?)까지/)){ Q.from=S(m[1]); Q.to=S(m[2]); if(Q.from!=null&&Q.to!=null&&Q.to<Q.from&&Q.to+720>=Q.from) Q.to+=720; } else { const T=mins(p.time); if(T!=null){ if(/이후|부터|넘어|지나서|뒤/.test(s)) Q.from=T; else if(/이전|전까지|까지|전에|전\s/.test(s)) Q.to=T; else Q.at=T; } } }
  if(Q.from==null&&Q.to==null&&Q.at==null) Q.meal=/저녁|밤/.test(s)?'저녁':/낮|오전|점심/.test(s)?'점심':'';
  if(/안\s*(?:온|왔|오신)|남은|남았|남아|앞으로|더\s*(?:와|오|올)|올\s*(?:손님|팀|사람|예약)|오는\s*손님/.test(s)) Q.st='left'; else if(/(?:온|왔던|오신|도착한|다녀간)\s*(?:손님|팀|예약|사람)|몇\s*(?:팀|명)\s*(?:이나\s*)?(?:왔|도착)/.test(s)) Q.st='done';
  if(/다음\s*(?:손님|팀|예약)/.test(s)){ Q.one='next'; Q.st='left'; } else if(/마지막|제일\s*늦|가장\s*늦/.test(s)) Q.one='last'; else if(/첫\s*(?:손님|팀|예약|번째)|제일\s*(?:빠|먼저|이른)|가장\s*(?:빠|먼저|이른)/.test(s)) Q.one='first'; else if(/(?:제일|가장)\s*(?:큰|많은)/.test(s)) Q.one='big';
  Q.fl=askFloors(s); Q.seats=[...new Set([...s.matchAll(/(\d{1,2})\s*인석/g)].map(m=>+m[1]))]; Q.tb=[...s.matchAll(TBT)].map(m=>tbTok(m[0])); Q.room=!Q.tb.some(x=>x[0]==='R')&&/룸|방\s/.test(s);
  const n=ppl(p.pp); if(/단체/.test(s)&&!n) Q.min=8; if(n){ if(/이상|넘/.test(s)) Q.min=n; else if(/이하|미만|까지/.test(s)) Q.max=n-(/미만/.test(s)?1:0); else Q.n=n; }
  const w=WORDS.find(w=>w[1].test(s)); if(w) Q.w=w[0]; if(/(?:테이블|자리).*(?:안\s*정|미정|없)|미배정/.test(s)) Q.not=true;
  Q.any=!!(Q.r||Q.st||Q.one||Q.from!=null||Q.to!=null||Q.fl.length||Q.seats.length||Q.tb.length||Q.room||Q.min||Q.max||Q.n||Q.w||Q.not||Q.meal);
  Q.nm=voiceName(s.replace(/(?:\d|[일이삼]|아래|위|윗)\s*층(?:에|은|는)?|마지막|처음|첫|제일|가장|늦은|빠른|이른|큰|많은|오는|오신|왔던|도착한|다녀간|올(?=\s)|온(?=\s)|안(?=\s)|아직|앞으로|이상|이하|미만|넘는|이후|이전|부터|까지|필요한|있는|없는|정한|짜리|인원|목록|리스트|현황|전체|전부|모든|찾아\S*|찾을\S*|찾고\S*|찾자|찾는|검색\S*|조회\S*|확인\S*|예약자|성함|이름(?:이|은)?(?=\s)/g,' ').replace(/예약.*$/,' ')); if(/^(?:이후|이전|손님|단체|아기|의자|창가|생일|테이블|자리)/.test(Q.nm)) Q.nm=''; return Q; }
const inFl=(x,fl)=>{ const S=FLOORS.filter(f=>fl.includes(floorNo(f))).flatMap(f=>floorTables(f)); return (x.tables||[]).some(t=>S.some(z=>String(t)===z||String(t).startsWith(z+'-')||z.startsWith(String(t)+'-'))); };
const isIn=x=>!!(x.done||x.outT), wMatch=(w,x)=>{ const z=WORDS.find(q=>q[0]===w); return !!z&&z[2].test(`${x.req||''} ${x.tnote||''}`); };
const sumT=L=>`${L.length}팀 · ${L.reduce((a,o)=>a+ppl(o.x.pp),0)}명`, gapT=n=>n<60?`${n}분`:`${Math.floor(n/60)}시간${n%60?' '+n%60+'분':''}`;
function resHit(Q,o,skip){ const x=o.x, m=mins(x.time);
  if(Q.meal&&!(m!=null&&(Q.meal==='점심'?m<960:m>=960))) return false; if(Q.at!=null&&!(m!=null&&Math.abs(m-Q.at)<=30)) return false; if(Q.from!=null&&!(m!=null&&m>=Q.from)) return false; if(Q.to!=null&&!(m!=null&&m<=Q.to)) return false;
  if(Q.fl.length&&!inFl(x,Q.fl)) return false; if(Q.tb.length){ const S=tset(x); if(!Q.tb.some(t=>S.has(t)||[...S].some(z=>z.startsWith(t+'-')))) return false; }
  if(Q.seats.length){ const S=new Set(Q.seats.flatMap(k=>unitsOf(k).flatMap(u=>u.ts))); if(!(x.tables||[]).some(t=>S.has(String(t)))) return false; }
  if(Q.n&&ppl(x.pp)!==Q.n) return false; if(Q.max&&ppl(x.pp)>Q.max) return false; if(Q.not&&(x.tables||[]).length) return false; if(Q.nm&&!nmz(x.name).includes(nmz(Q.nm))) return false;
  if(skip) return true; return (!Q.room||isRoom(x))&&(!Q.min||ppl(x.pp)>=Q.min)&&(!Q.w||wMatch(Q.w,x)); }
// 목록 맨 위 날짜 줄(2027-01-01 사용자: "남은예약 누르면 위에 다른 날짜도 고를 수 있게"): 오늘부터 2주, 그 밖의 날은 오른쪽 달력
const dayBar=Q=>{ const t=todayK(), d=Q.r?'':Q.d, far=d&&(d<t||d>plusK(t,13)), D=far?[t,...[-2,-1,0,1,2,3,4].map(i=>plusK(d,i)).filter(k=>k!==t)]:Array.from({length:14},(_,i)=>plusK(t,i));
  return `<div class="dys"><div class="dyl">${D.map(k=>{ const w=new Date(k+'T00:00').getDay(); return `<button data-d="${k}" aria-pressed="${k===d}" aria-label="${dLbl(k)}" class="${w===0?'su':w===6?'sa':''}"><small>${k===t?'오늘':k===plusK(t,1)?'내일':'일월화수목금토'[w]}</small>${+k.slice(5,7)}/${+k.slice(8)}</button>`; }).join('')}</div><label class="dyc"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 2.8v4M16 2.8v4"/></svg><input type="date" id="dyI" value="${d||t}" aria-label="달력에서 날짜 고르기"></label></div>`; };
function showRes(Q){ const out=screen(), t=todayK(), sid=SID; return guard(out,async()=>{ await loadLay(); const now=nowMin(), day=!Q.r, td=day&&Q.d===t;
    const all=day?(await dayItems(Q.d)).map(x=>({d:Q.d,x})):(await range()).filter(o=>o.d>=Q.r[0]&&o.d<=Q.r[1]&&!isCxlAny(o.x)); if(SID!==sid) return;
    const late=o=>o.d===t&&!isIn(o.x)&&mins(o.x.time)!=null&&mins(o.x.time)<now, left=o=>o.d>t||(o.d===t&&!isIn(o.x)&&!late(o)), srt=L=>L.sort((a,b)=>a.d.localeCompare(b.d)||byTime(a.x,b.x));
    const base=srt(all.filter(o=>resHit(Q,o,true))), st=td?Q.st:'', inSt=o=>st==='left'?left(o):st==='done'?isIn(o.x):true, pass=o=>(!Q.room||isRoom(o.x))&&(!Q.min||ppl(o.x.pp)>=Q.min)&&(!Q.w||wMatch(Q.w,o.x));
    const L=base.filter(o=>inSt(o)&&pass(o)), LT=st==='left'&&Q.one!=='next'?base.filter(o=>late(o)&&now-mins(o.x.time)<=180&&pass(o)&&(Q.from==null||Q.lb)):[], R=[];
    const when=Q.r?Q.r[2]:dLbl(Q.d), tm=Q.lb?Q.lb+' ':Q.from!=null&&Q.to!=null?`${tL(Q.from)}~${tL(Q.to)} `:Q.from!=null?tL(Q.from)+' 이후 ':Q.to!=null?tL(Q.to)+' 이전 ':Q.at!=null?tL(Q.at)+' 앞뒤 30분 ':Q.meal?Q.meal+' ':'';
    const what=[Q.fl.map(x=>x+'층').join(', '),Q.lb?'':st==='left'?'남은':st==='done'?'도착한':'',Q.not?'테이블 안 정한':'',Q.tb.length?tabT(Q.tb):'',Q.seats.map(k=>k+'인석').join(', '),Q.n?Q.n+'명':'',Q.max?Q.max+'명 이하':'',Q.min===8?'단체(8명 이상)':Q.min?Q.min+'명 이상':'',Q.room?'룸':'',Q.w,Q.nm].filter(Boolean).join(' ');
    const row=(o,x,cls)=>{ R.push(o); const m=mins(o.x.time), g=o.d===t&&m!=null&&!isIn(o.x)?(m<now?`<u class="w">${gapT(now-m)} 지남</u>`:m-now<=180?`<u>${m===now?'지금':gapT(m-now)+' 뒤'}</u>`:''):''; return `<button class="pk" data-r="${R.length-1}"><div class="rs${isIn(o.x)&&st!=='done'?' dn':''}"><b>${esc(o.x.time)}${g}</b><span>${esc(o.x.name)} ${esc(o.x.pp)}명${isIn(o.x)?' · 도착':''}${o.x.req?`<em>${esc(o.x.req)}</em>`:''}</span><small>${esc(tbl(o.x))}</small></div></button>`; };
    const toDay=k=>{ if(!/^\d{4}-\d\d-\d\d$/.test(k||'')||(!Q.r&&k===Q.d)) return; SAID=dLbl(k)+' 예약'; showRes({...Q,d:k,r:null,one:'',...(Q.lb?{lb:'',from:null,to:null}:{})}); };
    const bind=()=>{ document.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>toDay(b.dataset.d)); const ci=$('#dyI'); if(ci){ ci.onclick=()=>{ try{ ci.showPicker(); }catch(e){} }; ci.onchange=()=>toDay(ci.value); const l=$('.dyl'), p=l.querySelector('[aria-pressed=true]'); if(p) l.scrollLeft=p.offsetLeft-l.offsetLeft-(l.clientWidth-p.offsetWidth)/2; }
      document.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>resOne(R[+b.dataset.r],()=>showRes(Q))); document.querySelectorAll('[data-st]').forEach(b=>b.onclick=()=>showRes({...Q,st:b.dataset.st,one:'',...(Q.lb?{lb:'',from:null,to:null}:{})})); document.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{ const [k,v]=b.dataset.f.split(':'), on=b.getAttribute('aria-pressed')==='true'; showRes({...Q,one:'',[k]:on?(k==='w'?'':k==='room'?false:0):k==='room'?true:k==='min'?8:v}); }); };
    if(Q.one&&L.length){ const P=Q.one==='last'?[L.at(-1)]:Q.one==='big'?L.slice().sort((a,b)=>ppl(b.x.pp)-ppl(a.x.pp)).slice(0,3):L.filter(o=>o.d===L[0].d&&o.x.time===L[0].x.time), rest=Q.one==='next'?L.slice(P.length,P.length+3):[]; const h=Q.one==='last'?'마지막 예약':Q.one==='big'?'인원이 많은 예약':Q.one==='first'?'첫 예약':'다음 손님', m=mins(P[0].x.time);
      return out(card(`${esc(when)} ${h}`,`<div class="when">${Q.one==='next'?(m===now?'지금':gapT(m-now)+' 뒤에 와요'):esc(P[0].x.name)+' '+esc(P[0].x.pp)+'명'}</div>${P.map(o=>row(o)).join('')}${rest.length?`<div class="hh"><span>그다음</span></div>${rest.map(o=>row(o)).join('')}`:''}`),bind); }
    const cnt=f=>base.filter(o=>inSt(o)&&f(o)).length, ch=(f,n,l,on)=>n||on?`<button data-f="${f}" aria-pressed="${!!on}">${l} ${n}</button>`:'';
    const chips=[ch('room:1',cnt(o=>isRoom(o.x)),'룸',Q.room),ch('min:8',cnt(o=>ppl(o.x.pp)>=8),Q.min&&Q.min!==8?Q.min+'명 이상':'단체',!!Q.min),...WORDS.map(w=>ch('w:'+w[0],cnt(o=>wMatch(w[0],o.x)),w[0],Q.w===w[0]))].join('');
    const seg=td?`<div class="seg">${[['left','남은 예약'],['done','도착'],['','전체']].map(z=>`<button data-st="${z[0]}" aria-pressed="${z[0]===st}">${z[1]}</button>`).join('')}</div>`:'';
    const nx=td&&st==='left'&&L[0]?`<p class="sm">다음은 <b>${mins(L[0].x.time)===now?'지금':gapT(mins(L[0].x.time)-now)+' 뒤'} ${esc(L[0].x.name)} ${esc(L[0].x.pp)}명</b></p>`:td&&!st&&L.length?`<p class="sm">도착 <b>${L.filter(o=>isIn(o.x)).length}팀</b>, 남은 예약 <b>${L.filter(left).length}팀</b></p>`:'';
    let h=LT.length?`<div class="hh lt"><span>시간이 지났는데 도착 표시가 없어요</span><small>${LT.length}팀</small></div>${LT.map(o=>row(o)).join('')}`:'', key='';
    const kOf=o=>Q.r?o.d:mins(o.x.time)==null?'?':String(Math.floor(mins(o.x.time)/60)), kL=k=>Q.r?dLbl(k):k==='?'?'시간 없음':hLbl(+k*60)+'대', MAX=60;
    L.slice(0,MAX).forEach(o=>{ const k=kOf(o); if(k!==key){ key=k; const g=L.filter(z=>kOf(z)===k); h+=`<div class="hh"><span>${kL(k)}</span><small>${sumT(g)}</small></div>`; } h+=row(o); });
    out(dayBar(Q)+card(`${esc(when)} ${tm}${esc(what)}${/(?:오는)\s*$/.test(tm)?'손님':' 예약'}`.replace(/\s+/g,' '),`<div class="when">${L.length?sumT(L):'없어요'}</div>${nx}${seg}${chips?`<div class="mc">${chips}</div>`:''}${h}${L.length>MAX?`<p class="all">그 밖에 ${L.length-MAX}팀은 예약관리에서 볼 수 있어요</p>`:''}`)+(day&&Q.d>=t?`<button class="lk" id="toSeat">${dLbl(Q.d)} 남은 자리 보기</button>`:''),()=>{ bind(); const b=$('#toSeat'); if(b) b.onclick=()=>ask(`${+Q.d.slice(5,7)}월 ${+Q.d.slice(8)}일 ${Q.meal} 남은 자리`); }); }); }
const tL=m=>tLbl(`${Math.floor(m/60)}:${String(m%60).padStart(2,'0')}`);
// 손님 한 분: 눌러서 처리하거나, 이름 없이 말해서 바꿈
function resOne(o,back){ const out=screen(), x=o.x, td=o.d===todayK(), n=telOf(x), go=f=>()=>{ PICK1=o; f(); }; BACK=back; RET=back===home?null:back;
  out(`<div id="lv2">${card(`${dLbl(o.d)} 예약`,`<div class="when">${esc(x.name)} ${esc(x.pp)}명</div><div class="pp">${tLbl(x.time||'0:00')} · ${esc(tbl(x))}${isIn(x)?' · 도착했어요':''}${x.phone?`<br>${esc(x.phone)}`:''}</div><button class="reg" id="rgL" hidden></button>${x.req?`<div class="note">${esc(x.req)}</div>`:''}${o.d>=todayK()?'<button class="edg" id="aEd">시간, 인원, 테이블 바꾸기</button>':''}<div class="act">${td&&!isIn(x)?'<button class="g" id="aIn">도착</button>':''}${n?'<button class="b" id="aTel">전화</button><button class="b" id="aMsg">문자</button>':''}${depNeed(x)?'<button class="g" id="aPay">입금확인</button>':''}${isIn(x)?'':'<button class="r" id="aNo">노쇼</button><button class="r" id="aCx">취소</button>'}</div>${DR?'':'<p class="tip">이름 없이 말로 바꿔도 돼요.<br>“일곱 시로 바꿔줘” “다섯 명으로 바꿔줘”<br>“15번으로 옮겨줘” “메모 창가 적어줘”</p>'}`)}</div>`,()=>{ CTX=o; $('#bk').textContent=back===home?'처음으로':'목록으로 돌아가기'; $('#bk').onclick=back; if($('#aEd')) $('#aEd').onclick=()=>editOne(o,back);
    if(telOf(x)) hist('phone',telOf(x)).then(L=>{ const e=$('#rgL'); if(!e||CTX!==o) return; const P=L.filter(z=>!(z.d===o.d&&z.x.id===x.id)), S=regStat(P); e.hidden=false; if(!P.length){ e.textContent='기록에 처음인 손님이에요'; e.disabled=true; e.classList.add('nm'); return; } e.textContent=regLine(S)+' ›'; e.classList.toggle('w',S.ns.length>0); e.onclick=()=>showWho('phone',telOf(x)); }).catch(()=>{});
    [['aIn',()=>doArrive('')],['aNo',()=>doCancel('노쇼','')],['aCx',()=>doCancel('취소','')],['aPay',()=>doPaid('','',false)],['aMsg',()=>compose(o,'')],['aTel',()=>callCard(n,one(o.d,x)+`<div class="when" style="margin-top:8px">${esc(x.phone)}</div>`,o)]].forEach(([i,f])=>{ const b=$('#'+i); if(b) b.onclick=go(f); }); }); }
// 손으로 고치기(2026-12-30 사용자: "홈에서 남은 예약 목록 보는 버튼, 바꾸기 쉽게")
function editOne(o,back,E){ const out=screen(), x=o.x, tb0=(x.tables||[]).map(String); E=E||{date:o.d,time:normT(x.time||''),pp:String(x.pp||''),name:x.name||'',phone:x.phone||'',req:x.req||'',tables:tb0,tmode:'keep'}; BACK=()=>resOne(o,back); RET=back===home?null:back;
  const f=(k,l,a)=>`<label class="row"><span>${l}</span><input data-e="${k}" ${a} value="${esc(E[k])}"></label>`, st=(k,l,a)=>`<div class="row"><span>${l}</span><div class="stp"><button type="button" data-s="${k}:-1" aria-label="${l} 줄이기">−</button><input data-e="${k}" aria-label="${l}" ${a} value="${esc(E[k])}"><button type="button" data-s="${k}:1" aria-label="${l} 늘리기">+</button></div></div>`;
  out(`<div id="lv3">${card(`${esc(x.name)}님 예약 바꾸기`,st('time','시간','type="time"')+st('pp','인원','inputmode="numeric" autocomplete="off"')+`<button class="row tb" id="edT"><span>테이블</span><b>${E.tmode==='auto'?'자동으로 정하기':E.tables.length?esc(tabT(E.tables)):'안 정함'}</b><em>바꾸기</em></button>`+f('date','날짜',`type="date" min="${todayK()}"`)+f('req','메모','autocomplete="off"')+f('name','이름','autocomplete="off"')+f('phone','전화','inputmode="tel" autocomplete="off"')+'<div class="btns"><button id="edN">그만두기</button><button class="go" id="edS">저장</button></div>')}</div>`,()=>{ CTX=o; const bk=()=>resOne(o,back); $('#bk').hidden=true; $('#edN').onclick=bk;
    const I=k=>document.querySelector(`[data-e="${k}"]`); document.querySelectorAll('[data-e]').forEach(i=>i.oninput=()=>{ E[i.dataset.e]=i.value.trim(); });
    document.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{ const [k,d]=b.dataset.s.split(':'); if(k==='pp'){ if(!/^\d+$/.test(E.pp)) return toast('인원을 직접 적어 주세요'); E.pp=String(Math.max(1,+E.pp+ +d)); } else { const m=mins(E.time); if(m==null) return; const n=+d>0?Math.floor(m/30)*30+30:Math.ceil(m/30)*30-30; if(n<0||n>1439) return; E.time=`${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`; } I(k).value=E[k]; });
    $('#edT').onclick=()=>pickTable({r:E,id:x.id,ok:()=>!!$('#lv3'),done:()=>editOne(o,back,E)});
    $('#edS').onclick=()=>{ if(!E.name||!ppl(E.pp)||mins(E.time)==null||!E.date) return toast('시간, 인원, 이름을 채워 주세요'); const ph=E.phone.replace(/\D/g,''), p2=E.phone===(x.phone||'')?'':fmtPhone(/^\d{8}$/.test(ph)&&!/^0/.test(ph)?'010'+ph:E.phone);
      const pp=E.pp.replace(/\s*명$/,''), N={date:E.date!==o.d?E.date:'',time:E.time!==normT(x.time||'')?E.time:'',pp:pp!==String(x.pp||'')?pp:'',name:E.name!==(x.name||'')?E.name:'',phone:p2,noPh:!E.phone&&!!x.phone,tables:E.tmode==='pick'&&E.tables.join()!==tb0.join()?E.tables:[],noTb:E.tmode==='none'&&tb0.length>0,auto:E.tmode==='auto',kind:0,req:'',reqSet:E.req!==(x.req||'')?E.req:null};
      if(!(N.date||N.time||N.pp||N.name||N.phone||N.noPh||N.tables.length||N.noTb||N.auto||N.reqSet!=null)) return toast('바뀐 내용이 없어요');
      applyN(o,N,true).catch(e=>e.auth?needLogin():toast(errT(e))); }; }); }
/* ---- 단골 알아보기(2026-12-30 사용자: "단골알아보기는 만들고") ----
   전화번호(없으면 이름)로 이 매장 예약 기록을 찾아 방문·노쇼·취소·지난 예약을 보여 줌. 서버에서 그 번호가 든 날만 받아 옴(data @> {"items":[{"phone":…}]}), 5분 기억.
   보이는 곳: "방금 전화 온 사람 누구야?"·"010-… 누구야"·"김철수 몇 번 왔어?", 예약 넣는 화면 전화 줄 아래, 손님 화면 */
let HIST={};
async function hist(key,val){ const k=SID+key+val, c=HIST[k]; if(c&&Date.now()-c.at<300000) return c.L; const dg=v=>String(v||'').replace(/\D/g,''), sid=SID;
  const vs=key==='phone'?[...new Set([fmtPhone(dg(val)),dg(val)])]:[val], L=[], seen=new Set();
  const rs=await Promise.all(vs.map(v=>fx(`/rest/v1/res_days?store_id=eq.${sid}&data=cs.${encodeURIComponent(JSON.stringify({items:[{[key]:v}]}))}&select=id,data&order=id.desc&limit=80`)));
  for(const r of rs){ if(!r.ok) throw Object.assign(new Error('HTTP '+r.status),{auth:r.status===401});
    (await r.json()).forEach(row=>((row.data&&row.data.items)||[]).forEach(x=>{ if(x&&!x.deleted&&(key==='phone'?dg(x.phone)===dg(val):nmz(x.name)===nmz(val))&&!seen.has(row.id+'/'+x.id)){ seen.add(row.id+'/'+x.id); L.push({d:row.id,x}); } })); }
  L.sort((a,b)=>b.d.localeCompare(a.d)||byTime(b.x,a.x)); HIST[k]={at:Date.now(),L}; return L; }
function regStat(L){ const t=todayK(), ns=L.filter(o=>isCxlAny(o.x)&&/노쇼/.test(`${o.x.tnote||''} ${o.x.req||''}`)), cx=L.filter(o=>isCxlAny(o.x)&&!ns.includes(o)), ok=L.filter(o=>!isCxlAny(o.x));
  const past=ok.filter(o=>o.d<t||(o.d===t&&isIn(o.x))); return {past,next:ok.filter(o=>!past.includes(o)).reverse(),ns,cx}; }
const dS=d=>`${d.slice(0,4)!==todayK().slice(0,4)?d.slice(0,4)+'년 ':''}${+d.slice(5,7)}월 ${+d.slice(8)}일`, dAgo=d=>{ const n=Math.round((new Date(todayK()+'T00:00')-new Date(d+'T00:00'))/864e5); return n<=0?'오늘':n<31?n+'일 전':n<365?Math.round(n/30)+'달 전':Math.floor(n/365)+'년 전'; };
const topOf=a=>{ const m={}; a.filter(Boolean).forEach(v=>m[v]=(m[v]||0)+1); return Object.keys(m).sort((x,y)=>m[y]-m[x])[0]||''; }, topName=L=>topOf(L.map(o=>String(o.x.name||'').trim()));
function regLine(S){ const p=[]; if(S.past.length) p.push(`${S.past.length}번 오신 손님`,`지난번 ${dS(S.past[0].d)} ${S.past[0].x.pp}명`); else if(S.next.length) p.push('다른 예약이 있는 손님'); if(S.ns.length) p.push(`노쇼 ${S.ns.length}번`); if(S.cx.length&&(S.cx.length>1||!p.length)) p.push(`취소 ${S.cx.length}번`); return p.join(' · '); }
function regShow(r,ok){ const n=telOf(r); if(!n) return; hist('phone',n).then(L=>{ const e=$('#reg'); if(!ok()||!e||DR!==r||!L.length) return; const S=regStat(L), nm=topName(L); e.textContent=regLine(S)+' ›'; e.classList.toggle('w',S.ns.length>0); e.hidden=false; e.onclick=()=>showWho('phone',n);
    if(!r.name&&nm){ const b=document.createElement('button'); b.className='reg nm'; b.id='regN'; b.textContent=`이름 ‘${nm}’ 넣기`; b.onclick=()=>{ r.name=nm; draw(); }; e.after(b); } }).catch(()=>{}); }
function newFrom(name,phone){ DR={date:'',time:'',pp:'',name,phone,req:'',tables:[],kind:0,tmode:'auto'}; EDIT=false; draw(); }
function whoCard(out,L,ph,note){ const S=regStat(L), nm=topName(L), names=[...new Set(L.map(o=>String(o.x.name||'').trim()).filter(Boolean))].filter(z=>z!==nm), pp=topOf(S.past.map(o=>String(ppl(o.x.pp)||''))), n=ph.replace(/\D/g,'');
  const memo=WORDS.filter(w=>w[0]!=='예약금').map(w=>[w[0],L.filter(o=>wMatch(w[0],o.x)).length]).filter(z=>z[1]).sort((a,b)=>b[1]-a[1]).slice(0,4), old=L.filter(o=>!S.next.includes(o));
  const tag=o=>isCxlAny(o.x)?(S.ns.includes(o)?'노쇼':'취소'):'', row=o=>`<div class="rs${tag(o)?' dn':''}"><b>${+o.d.slice(5,7)}.${+o.d.slice(8)}</b><span>${esc(o.x.time)} · ${esc(o.x.pp)}명${tag(o)?' · '+tag(o):''}${o.x.req?`<em>${esc(o.x.req)}</em>`:''}</span><small>${esc(tbl(o.x))}</small></div>`;
  out(card('손님 기록',`<div class="when">${esc(nm||'이름 없음')}님</div><div class="pp">${esc(ph||'전화번호 없음')}${note?'<br>'+note:''}${names.length?`<br>다른 이름: ${esc(names.slice(0,3).join(', '))}`:''}</div><div class="st3"><div><b>${S.past.length}</b><span>방문</span></div><div class="${S.ns.length?'w':''}"><b>${S.ns.length}</b><span>노쇼</span></div><div><b>${S.cx.length}</b><span>취소</span></div></div>`
    +(S.past.length?`<p class="sm">마지막 방문 <b>${dS(S.past[0].d)}</b> (${dAgo(S.past[0].d)})${pp?`, 보통 <b>${pp}명</b>`:''}${memo.length?`<br>자주 남긴 메모: <b>${memo.map(z=>`${z[0]} ${z[1]}번`).join(', ')}</b>`:''}</p>`:'<p class="sm">아직 다녀간 기록은 없어요.</p>')
    +(S.next.length?`<h3>앞으로 예약</h3>${S.next.map(o=>resRow(o.x,o.d).replace(/<a [^>]*>[^<]*<\/a>/g,'')).join('')}`:'')+(old.length?`<h3>지난 기록</h3>${old.slice(0,12).map(row).join('')}${old.length>12?`<p class="all">그 전 기록 ${old.length-12}건은 줄였어요</p>`:''}`:'')
    +`<div class="btns">${telOf({phone:n})?'<button id="wTel">전화</button>':''}${DR?(DR.name||!nm?'':'<button class="go" id="wNm">하던 예약에 이름 넣기</button>'):'<button class="go" id="wNew">이 손님으로 예약 넣기</button>'}</div><p class="tip">이 프로그램에 남아 있는 예약 기록으로 세요.</p>`),()=>{ const b=(i,f)=>{ const e=$('#'+i); if(e) e.onclick=f; };
      b('wTel',()=>callCard(n,`<div class="when">${esc(nm)}님</div><div class="pp">${esc(ph)}</div>`)); b('wNew',()=>newFrom(nm,ph)); b('wNm',()=>{ DR.name=nm; draw(); }); }); }
function showWho(key,val,note){ const out=screen(); return guard(out,async()=>{ const L=await hist(key,val), dg=o=>String(o.x.phone||'').replace(/\D/g,''), ph=key==='phone'?fmtPhone(String(val).replace(/\D/g,'')):'';
    if(!L.length) return out(card(key==='phone'?'처음 보는 번호예요':'기록이 없는 손님이에요',`<div class="when">${esc(ph||val)}</div>`+para((note?note+'<br>':'')+'이 매장 예약 기록에 없어요.'+(key==='name'?'<br>전화번호로 물어보면 더 정확해요.':''))+(ph&&!DR?'<div class="btns"><button class="go" id="wNew">이 번호로 예약 넣기</button></div>':'')),()=>{ const b=$('#wNew'); if(b) b.onclick=()=>newFrom('',ph); });
    if(key==='phone') return whoCard(out,L,ph,note);
    const G={}; L.forEach(o=>(G[dg(o)]=G[dg(o)]||[]).push(o)); const K=Object.keys(G); if(K.length===1) return whoCard(out,L,K[0]?fmtPhone(K[0]):'');
    out(card('어느 손님인가요?',para(`${esc(val)} 이름으로 된 번호가 ${K.length}개예요.`)+K.map((k,i)=>`<button class="pk" data-w="${i}"><div class="rs"><b>${G[k].length}건</b><span>${k?esc(fmtPhone(k)):'전화번호 없음'}<em>최근 ${dS(G[k][0].d)}</em></span><small></small></div></button>`).join('')),()=>document.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{ const k=K[+b.dataset.w]; k?showWho('phone',k):whoCard(screen(),G[k],''); })); }); }
const WHOQ=/단골|몇\s*번\s*(?:째|왔|오셨|방문|와)|방문\s*(?:기록|이력|횟수)|지난\s*번에?|저번에|예전에|왔었|오셨었|온\s*적|오신\s*적|노쇼\s*(?:한\s*적|이력|기록)|손님\s*기록|기록\s*(?:보여|알려|있)/, LASTW=/(?:방금|아까|마지막|지금)\s*(?:에\s*)?(?:전화\s*)?(?:온|걸려\s*온|건|하신|한|주신)?\s*(?:사람|분|손님|번호|전화)/;
function doWho(s,p,c){ const who=/누구|누군|어떤\s*(?:분|손님)/.test(s); if(!(WHOQ.test(s)||who)) return false;
  if(p.phone) return showWho('phone',p.phone);
  if(LASTW.test(s)||LASTC.test(s)){ const out=screen(); return guard(out,async()=>{ const z=(await getCalls()).rows[0]; if(!z) return out(card('최근에 받은 전화가 없어요',para('전화번호나 이름으로 물어봐 주세요.'))); showWho('phone',z.n,`${ago(z.t)} 온 전화`); }); }
  if(!WHOQ.test(s)) return false; const w1=(s.match(/^\s*([가-힣]{2,5}?)(?:\s*(?:손님|님|씨|고객))?(?=\s)/)||[])[1]||'', nm=p.name||(w1&&!NOTNAME.test(w1)&&!/^(?:오늘|내일|모레|어제|우리|이번|지난|저번|예전|단골|손님|방금|아까|노쇼|방문|기록|그|이|저)/.test(w1)?w1:'')||voiceName(s.replace(WHOQ,' ').replace(/손님|고객|언제|마지막으로|얼마나|자주|있어|있나|알려줘|보여줘|이야|야\??$|[?.]/g,' '));
  if(nm) return showWho('name',nm); if(c) return telOf(c.x)?showWho('phone',telOf(c.x)):showWho('name',c.x.name); return false; }
/* ---- 예약 찾기(2026-12-30 사용자: "예약 찾아줘 했는데 못 찾고 새 예약을 만들려고 하네, 지금은 이름이 변경됐어") ----
   그 날 같은 이름 → 비슷한 발음(꼭 물어봄) → 다른 날 같은 이름 → 취소된 예약 → 없으면 그 날(말한 시간 앞뒤) 예약을 비슷한 이름 순으로. 어떤 경우에도 새 예약으로 안 넘어감 */
function doFind(s,p,nm){ const out=screen(), d=p.date||'', T=mins(p.time), tail=(s.match(/(?:뒷|끝)\s*(?:번호|자리)?\s*(?:네\s*자리\s*)?(\d{4})/)||s.match(/번호\s*(\d{4})(?!\d)/)||[])[1]||''; nm=nmz(nm);
  return guard(out,async()=>{ const A=await range(), live=A.filter(o=>!isCxlAny(o.x)), at=o=>{ const m=mins(o.x.time); return T==null||(m!=null&&Math.min(Math.abs(m%720-T%720),720-Math.abs(m%720-T%720))<=60); }, R=[];
    const row=o=>{ R.push(o); return `<button class="pk" data-f2="${R.length-1}">${resRow(o.x,o.d).replace(/<a [^>]*>|<\/a>/g,'').replace('</b><span>',`</b><span>${isCxlAny(o.x)?'<i>취소·노쇼로 적힌 예약</i>':''}`)}</button>`; };
    const show=(h,note,L)=>out(card(h,(note?para(note):'')+L.map(row).join('')),()=>document.querySelectorAll('[data-f2]').forEach(b=>b.onclick=()=>resOne(R[+b.dataset.f2],()=>doFind(s,p,nm))));
    if(tail){ const L=live.filter(o=>String(o.x.phone||'').replace(/\D/g,'').endsWith(tail)&&(!d||o.d===d)); if(L.length===1) return resOne(L[0],home); return L.length?show(`뒷번호 ${tail} 예약`,'',L.slice(0,20)):out(card('예약을 못 찾았어요',para(`뒷번호가 ${tail}인 예약이 ${d?dLbl(d)+'에':'앞으로 60일 안에'} 없어요.`))); }
    const same=o=>nmz(o.x.name).includes(nm), on=o=>!d||o.d===d; let L=live.filter(o=>same(o)&&on(o)); if(L.length>1&&T!=null&&L.some(at)) L=L.filter(at);
    if(L.length===1) return resOne(L[0],home); if(L.length) return show('어느 예약인가요?','',L.slice(0,20));
    const N=await nearRes(s.replace(/예약.*$/,' ')+' 예약',d), O=live.filter(same), C=A.filter(o=>isCxlAny(o.x)&&same(o)), q=`‘${esc(nm)}’`, dn=d?dLbl(d)+'에 ':'';
    if(N.length||O.length||C.length) return show(N.length&&N.length+O.length+C.length===1?'이 예약인가요?':'이 중에 있나요?',`${dn}${q} 이름의 예약은 없어요. ${N.length?'발음이 비슷한 예약이에요.':O.length?'다른 날짜에 있어요.':'취소된 예약이 있어요.'}`,[...N,...O.filter(o=>!N.includes(o)),...C].slice(0,20));
    if(d){ const ds=v=>{ const z=String(v.x.name||'').replace(/[^가-힣]/g,''); return z?nameD(z,nm)/Math.max(z.length,1):9; }; let D=live.filter(o=>o.d===d&&at(o)); if(!D.length) D=live.filter(o=>o.d===d); if(D.length) return show('이 중에 있나요?',`${dn}${q} 이름의 예약이 없어요. 이름이 바뀌었을 수 있어서 그날 예약을 비슷한 이름부터 보여드려요.`,D.sort((a,b)=>ds(a)-ds(b)).slice(0,40)); }
    const H=await hist('name',nm).catch(()=>[]); out(card('예약을 못 찾았어요',para(`${dn}${q} 이름의 예약이 ${d?'없고, 그날 다른 예약도 없어요.':'앞으로 60일 안에 없어요.<br>날짜를 같이 말하면 그날 예약에서 비슷한 이름을 찾아드려요.'}`)+(H.length?'<div class="btns"><button class="go" id="fH">지난 기록 보기</button></div>':'')),()=>{ if($('#fH')) $('#fH').onclick=()=>showWho('name',nm); }); }); }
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
const isAskQ=s=>FINDRE.test(s)||/몇|얼마|누구|언제|있어|있나|알려|보여|\?$/.test(s);
function route(s){ const c=CTX, ret=RET; PICK1=null; RET=null;
  if(c&&!DR&&!isAskQ(s)&&!voiceName(s.replace(NEWNM,' '))&&/문자|메시지|전화|통화|노쇼|취소|입금|반환|바꿔|바꾸|변경|옮겨|미뤄|당겨|메모|적어|도착|왔|(?:시|분|명|번|룸)(?:으로|로)\s*$/.test(s)){ PICK1=c; RET=ret;   // 손님 화면에서는 이름 없이 말해도 그 손님
    if(!/문자|메시지|노쇼|취소|입금|반환|도착|왔/.test(s)&&!CALLRE.test(s)) return doChange(`${c.x.name} 예약 ${/바꿔|바꾸|변경|옮겨|미뤄|당겨|적어|써|넣어|추가|남겨/.test(s)?s:s+' 바꿔줘'}`); }
  const p=voiceParse(s,todayK()), make=/예약\s*(?:좀\s*)?(?:해|할게|할께|하자|잡아|넣어|받아|추가)|(?:잡아|넣어)\s*(?:줘|주세요)/.test(s);
  if(/급여|월급|시급|일당|매출/.test(s)) return screen()(card('급여와 매출은 말로 답하지 않아요',para('옆에서 볼 수 있어서요. 통합관리에서 확인해 주세요.')));
  if(/문자|메시지|메세지/.test(s)&&/보내|보낼|전송|전해|넣어/.test(s)&&!/보내\s*(?:도|면)\s*(?:돼|되)/.test(s)) return doMsg(s);
  if(CALLRE.test(s)&&!(p.time&&p.pp)) return doCall(s);
  if(!make&&!(p.time&&p.pp)&&doWho(s,p,c)!==false) return;
  if(/(?:제일|가장|언제|몇\s*시).*(?:바빠|바쁘|바쁜|몰려)/.test(s)) return showBusy(p.date);
  if(!make&&/^.{0,14}(?:다음\s*(?:손님|팀|예약)|예약\s*(?:목록|리스트|현황|전체|전부)|예약(?:은|이)?)\s*$/.test(s)&&!(p.time&&p.pp)&&!resQ(s).nm&&(!DR||/다음|목록|리스트|현황|남은/.test(s))) return showRes(resQ(s));   // "오늘 예약", "다음 손님" 처럼 짧게
  if(!make&&/(?:예약|자리)\s*(?:가능|할\s*수|돼|되나|될까|받을\s*수)/.test(s)&&seatAsk(s)) return ask(s);
  if(/웨이팅|웨이링|대기\s*(?:손님|팀|\d|추가|올려|몇|있)/.test(s)&&!/입금\s*대기|예약금/.test(s)) return doWait(s);
  if(/브리핑|요약|정리해\s*(?:줘|봐)|상황\s*(?:알려|어때)/.test(s)) return showBrief(p.date);
  if(/안\s*(?:온|왔|오신|오셨)|미도착|아직\s*안/.test(s)) return showLate();
  if(/쉬(?:는|어|지|나|냐|게|라|고)|휴무|출근|근무|일해|월차|반차|(?:주방|홀|직원|알바)\s*(?:에|은|는|이)?\s*(?:몇|누구)/.test(s)&&!make) return showStaff(s,p.date);
  if(DR&&!(isAsk(s))) return false;   // 예약을 넣는 중이면 나머지는 그 예약을 고치는 말
  if(!DR&&!make){
    if(/반환\s*(?:완료|했|해|처리|보냈)|돌려줬/.test(s)) return doPaid(s,p.date,true);
    if(/입금\s*(?:확인|했|됐|완료|들어|받)|입완|예약금\s*(?:들어왔|받았|들어옴)/.test(s)&&!isAskQ(s)) return doPaid(s,p.date,false);
    if(/노쇼|취소/.test(s)&&!isAskQ(s)) return doCancel(s,p.date);
    const mv=!isAskQ(s)&&moveParse(s); if(mv) return doMove(mv);
    if(/바꿔|바꾸|변경|옮겨|미뤄|당겨|수정|(?:메모|요청|예약금|의자|\d%).*(?:적어|써|넣어|추가|남겨)/.test(s)&&!isAskQ(s)) return doChange(s);
    if(/도착|왔어|왔다|왔습|오셨|오신\s*거/.test(s)&&!isAskQ(s)&&!(p.time&&p.pp)) return doArrive(s); }
  if(/예약금|입금|반환/.test(s)&&!make&&(isAsk(s)||!(p.time||p.pp))) return showDep(/반환/.test(s));
  if(/최근\s*통화|통화\s*(?:목록|기록|내역)|(?:방금|아까|마지막).*(?:번호|전화|통화)/.test(s)&&(!p.name||p.time||p.pp)) return false;
  if(FINDRE.test(s)&&!seatAsk(s)&&!/예약금|웨이팅/.test(s)){ if(p.phone) return showWho('phone',p.phone); const Q=resQ(s), nm=Q.nm||(p.name||''); if(/(?:뒷|끝)\s*(?:번호|자리)|번호\s*\d{4}/.test(s)||(nm&&!/^(?:남은|단체|예약|손님)/.test(nm))) return doFind(s,p,nm); return showRes(Q); }
  if(!make&&!p.phone&&(isAsk(s)||/번호|연락처/.test(s)||(resRe.test(s)&&/예약|손님/.test(s)&&!(p.time&&p.pp)&&/이상|이하|이후|이전|까지|안에|이번|요번|다음|주말|마지막|첫|남은|앞으로|단체/.test(s)))){
    if(seatAsk(s)) return ask(s); const Q=resQ(s);
    if(Q.nm&&!Q.r&&!Q.room&&!Q.min&&!Q.seats.length&&!Q.w&&!Q.meal&&/예약|언제|번호|연락처|몇\s*시|몇\s*명|어디|자리|왔/.test(s)) return doFind(s,p,Q.nm);   // 이름이 들어간 질문이면 그 손님
    return showRes(Q); }
  return false; }
