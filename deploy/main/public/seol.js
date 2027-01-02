// 설날 테마(한옥) — 예약관리 화면 + 통합관리 왼쪽 메뉴(<script data-nav>, html.seol-nav) (2027-01-01 사용자: 2월 9일까지 자동, 색 고르기는 빼고 한옥만, 원래대로 하는 버튼 하나)
// 다음 해에 다시 쓰려면 SEASON 날짜만 바꾸면 됨. '원래대로'를 누른 기기만 ilpum-seol2=off (쪽빛·대추색·옥색은 커밋 a41f725 에 있음)
(() => {
const SEASON=['2027-01-01','2027-02-09'], KEY='ilpum-seol2';   // 한국 날짜, 끝날 포함
const root=document.documentElement, NAV=document.currentScript?.dataset.nav!==undefined, CLS=NAV?'seol-nav':'seol';
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'});
const inSeason=()=>{ const t=today(); return t>=SEASON[0]&&t<=SEASON[1]; };
const isOff=()=>{ try{ return localStorage.getItem(KEY)==='off'; }catch(e){ return false; } };
let btn=null, bandEl=null;
function apply(){
  const s=inSeason(), on=s&&!isOff();
  root.classList.toggle(CLS,on);
  if(bandEl) eaves();
  if(btn){ btn.hidden=!s; btn.textContent=on?'원래대로':'한옥으로'; btn.title=(on?'설날 테마를 끄고 원래 화면으로':'설날 한옥 테마 켜기')+' (이 기기에서만)'; }
}
apply();   // 그리기 전에 먼저 — 깜박임 없게

/* ---- 순한 양 두 마리(엄마·아기) — 까만 얼굴 양은 '징그럽다'고 해서 바꿈 ---- */
const SD=['#C8574B','#E9BE5B','#5FA08F','#F0B3B5','#4E74A6'];
function sheep(x,y,s,o={}){
  const W='#FFFDF7',SH='#EFE4D0',F='#F9E2CB',HN='#D8A862';
  const body=[[-34,-30,17],[-18,-43,18],[4,-47,18],[24,-41,17],[37,-27,16],[30,-12,16],[-32,-13,16],[0,-16,26],[14,-14,18],[-14,-12,18]];
  const fluff=[[-17,-77,9.5],[-8,-84,10.5],[4,-85,10.5],[15,-79,9.5],[-1,-75,11]];
  const horn=f=>`<g transform="translate(${f*22},-72) scale(${f},1)"><path d="M-3,3 C2,-9 17,-9 18,3 C18.5,12 8,14 7,6.5" fill="none" stroke="${HN}" stroke-width="6.4" stroke-linecap="round"/><path d="M5,-7 l1,4.5 M12.5,-5 l-1.8,4 M17.5,1 l-4.2,1.2" stroke="#BC8A45" stroke-width="1.3" stroke-linecap="round"/></g>`;
  const eye=f=>`<path d="M${f*10-4},-60 q4,-5 8,0" fill="none" stroke="#5B4036" stroke-width="2.5" stroke-linecap="round"/>`;
  return `<g transform="translate(${x},${y}) scale(${s})">
  <g fill="#B98E6E"><rect x="-22" y="-8" width="9" height="15" rx="4"/><rect x="13" y="-8" width="9" height="15" rx="4"/></g>
  <g fill="${SH}">${body.map(c=>`<circle cx="${c[0]}" cy="${c[1]+3}" r="${c[2]}"/>`).join('')}</g><g fill="${W}">${body.map(c=>`<circle cx="${c[0]}" cy="${c[1]-1}" r="${c[2]-1}"/>`).join('')}</g>
  <path d="M-27,-20 q5,5 10,0 M17,-20 q5,5 10,0 M-4,-12 q5,5 10,0" fill="none" stroke="#E3D4B8" stroke-width="2.2" stroke-linecap="round"/>
  <g transform="translate(0,-37)">${SD.map((c,i)=>`<path d="M${-21+i*8.4},${[0,4,5.5,4,0][i]} h8.6 v8 h-8.6z" fill="${c}"/>`).join('')}</g>
  <g fill="#F3CFAF"><ellipse cx="-27" cy="-60" rx="10" ry="5.5" transform="rotate(-20 -27 -60)"/><ellipse cx="27" cy="-60" rx="10" ry="5.5" transform="rotate(20 27 -60)"/></g>
  ${o.baby?'':horn(1)+horn(-1)}
  <ellipse cy="-56" rx="22.5" ry="21" fill="${F}"/>
  <g fill="${SH}">${fluff.map(c=>`<circle cx="${c[0]}" cy="${c[1]+2}" r="${c[2]}"/>`).join('')}</g><g fill="${W}">${fluff.map(c=>`<circle cx="${c[0]}" cy="${c[1]}" r="${c[2]}"/>`).join('')}</g>
  ${eye(-1)}${eye(1)}<g fill="#F2A59C" opacity=".75"><ellipse cx="-14.5" cy="-51" rx="4.6" ry="3"/><ellipse cx="14.5" cy="-51" rx="4.6" ry="3"/></g>
  <path d="M-2.6,-53 h5.2 l-2.6,3z" fill="#B0705F" stroke="#B0705F" stroke-width="1.6" stroke-linejoin="round"/><path d="M-4.5,-46.5 q2.250,3 4.5,0 q2.250,3 4.5,0" fill="none" stroke="#8A5A4A" stroke-width="1.8" stroke-linecap="round"/></g>`}
const sheepArt=()=>`<svg viewBox="6 -7 168 126">${sheep(62,106,1.12)}${sheep(133,108,.7,{baby:1})}</svg>`;

/* ---- 한옥 처마: 양 끝이 들린 곡선을 따라 연꽃 수막새·암막새·서까래·단청 띠를 그림 (창 폭이 바뀌면 다시) ---- */
const PETAL=[0,45,90,135,180,225,270,315].map(a=>`<ellipse cx="6.1" rx="3.3" ry="2.1" transform="rotate(${a})" fill="#B4BEC2"/>`).join('');
function eaves(){
  if(!root.classList.contains(CLS)){ bandEl.textContent=''; return; }
  const k=NAV?.74:1, w=bandEl.clientWidth/k; if(!w) return; const U=60,A=NAV?9:17,c=w/2;
  const y=x=>{const t=Math.abs(x-c)/c;return A*(1-Math.pow(t,2.6))}, sl=x=>(y(x+1)-y(x-1))/2;
  const line=(o)=>{let s='';for(let x=-4;x<=w+16;x+=12)s+=(s?'L':'M')+x.toFixed(0)+','+(y(x)+o).toFixed(1);return s};
  const at=(x,o,h)=>`<g transform="translate(${x.toFixed(1)},${(y(x)+o).toFixed(1)}) rotate(${(Math.atan(sl(x))*57.3).toFixed(1)})">${h}</g>`;
  const DY=38,DS='<path d="M-5,0 H5" stroke="#A5D3C0" stroke-width="1.7"/>';let roof='',dan='',raf='',cres='',disc='';const n=Math.ceil(c/U)+1;
  // 기왓골을 처마 곡선까지 이어 줌
  for(let i=-n;i<=n;i++){const x=c+i*U;if(x<-U||x>w+U)continue;
    roof+=`<path d="M${x-11},-1 V${y(x)+8} H${x+11} V-1Z" fill="#3C4850"/><path d="M${x-6},-1 V${y(x)+8} H${x+1} V-1Z" fill="#43505A"/>`;
    cres+=at(x+U/2,9,`<path d="M-20,-7 C-17,10 17,10 20,-7Z" fill="#55636D" stroke="#2A333A" stroke-width="1.5"/><path d="M-13,-1.5 C-8,5 8,5 13,-1.5" fill="none" stroke="#8796A0" stroke-width="1.5" stroke-linecap="round"/>`);
    disc+=at(x,10,`<circle r="13.6" fill="#5B6871" stroke="#232B31" stroke-width="1.8"/><circle r="10.6" fill="#4B5861" stroke="#96A3A9" stroke-width="1.3"/>${PETAL}<circle r="2.5" fill="#E3E8E6"/>`);
    for(const d of [-U/4,U/4])raf+=at(x+d,24,`<circle r="5" fill="#8C5A36" stroke="#26180F" stroke-width="1.3"/><circle r="2.1" fill="#DDA66D"/>`);
    const dia=c=>`<path d="M-7.5,0 L0,-3.7 L7.5,0 L0,3.7Z" fill="${c}"/>`;
    dan+=at(x,DY,dia('#C4553A')+'<circle r="1.6" fill="#F3E3BB"/>')+at(x+U/2,DY,dia('#E2B44A'))+at(x+U/4,DY,DS)+at(x-U/4,DY,DS)}
  bandEl.innerHTML=`<svg aria-hidden="true"><g transform="scale(${k})"><path d="${line(0)} V-2 H-4Z" fill="#37424A"/><path d="${line(18)}" stroke="#2B1C13" stroke-width="30" fill="none"/>${raf}<path d="${line(DY)}" stroke="#F3E3BB" stroke-width="13.6" fill="none"/><path d="${line(DY)}" stroke="#2F7A66" stroke-width="10.6" fill="none"/>${dan}<path d="${line(4)}" stroke="#37424A" stroke-width="10" fill="none"/>${roof}${cres}${disc}</g></svg>`;
}

/* ---- 왼쪽 메뉴 아래 그림: 매화 가지와 아기 양(창이 높을 때만), 복주머니(늘) ---- */
const plum=(x,y,s,c='#E58A93')=>`<g transform="translate(${x},${y}) scale(${s})">${[0,72,144,216,288].map(a=>`<circle cx="0" cy="-5.6" r="5" transform="rotate(${a})" fill="${c}"/>`).join('')}<circle r="3.2" fill="#FFF1DC"/><g fill="#D9A441">${[0,72,144,216,288].map(a=>`<circle cy="-4.4" r="1" transform="rotate(${a+36})"/>`).join('')}</g></g>`;
const navArt=()=>`<svg viewBox="0 0 200 128"><g fill="none" stroke="#6B4630" stroke-linecap="round"><path d="M-4,118 C30,112 44,92 62,82 S104,64 118,38" stroke-width="6"/><path d="M52,88 C50,66 40,56 34,40 M84,72 C104,74 120,70 136,60" stroke-width="3.6"/><path d="M34,40 C30,32 30,26 32,18 M104,56 C102,44 98,38 96,28" stroke-width="2.4"/></g>
  ${plum(32,16,1.25)}${plum(44,58,1.45,'#F2B6BB')}${plum(96,26,1.15,'#F2B6BB')}${plum(119,34,1.5)}${plum(138,58,1.1)}${plum(74,76,1.3)}<g fill="#D46A75"><circle cx="22" cy="36" r="4"/><circle cx="110" cy="18" r="3.6"/><circle cx="66" cy="58" r="3.4"/></g>
  ${sheep(164,122,.66,{baby:1})}</svg><p>새해 복 많이 받으세요</p>`;
const pouch=()=>`<svg viewBox="-36 -54 72 94"><g><path d="M0,-30 C-6,-40 -14,-42 -12,-50 M0,-30 C6,-40 14,-42 12,-50" fill="none" stroke="#E2B44A" stroke-width="2.6" stroke-linecap="round"/><path d="M-15,-32 L-8,-26 L0,-33 L8,-26 L15,-32 L11,-18 C34,-4 34,36 0,37 C-34,36 -34,-4 -11,-18Z" fill="#A8433F"/><path d="M-12,-18 H12" stroke="#E2B44A" stroke-width="5" stroke-linecap="round"/><path d="M-25,20 C-14,28 14,28 25,20" fill="none" stroke="#3F8576" stroke-width="4"/><circle cy="5" r="12.5" fill="#F3E3BB"/><text y="10.5" text-anchor="middle" font-size="15" font-weight="800" fill="#A8433F" font-family="Pretendard,'Noto Sans KR','Noto Sans CJK KR','Malgun Gothic',sans-serif">복</text></g></svg>`;
function buildNav(){
  const nav=document.getElementById('nav'), br=nav?.querySelector('.brand'), gr=nav?.querySelector('.grow'); if(!br) return;
  bandEl=document.createElement('div'); bandEl.className='seol-eave'; bandEl.setAttribute('aria-hidden','true'); br.after(bandEl);
  if(gr){ const a=document.createElement('div'); a.className='seol-navart'; a.setAttribute('aria-hidden','true'); a.innerHTML=navArt(); gr.append(a); }
  const ft=nav.querySelector('.nfoot'); if(ft){ const s=document.createElement('span'); s.className='seol-pouch'; s.setAttribute('aria-hidden','true'); s.innerHTML=pouch(); ft.append(s); }
  if(window.ResizeObserver) new ResizeObserver(eaves).observe(bandEl);
  apply();
}

function build(){
  const header=document.querySelector('#reserveBrand')?.closest('header'), wl=document.getElementById('wlBtn'); if(!header||!wl) return;
  const el=(tag,cls,html)=>{ const e=document.createElement(tag); e.className=cls; if(html) e.innerHTML=html; return e; };
  const tile=el('span','seol-art seol-ram',sheepArt()); tile.setAttribute('aria-hidden','true'); header.prepend(tile);
  const band=el('span','seol-art seol-band'); band.setAttribute('aria-hidden','true'); header.append(band); bandEl=band; if(window.ResizeObserver) new ResizeObserver(eaves).observe(band);
  const hi=el('span','seol-art seol-hi'); hi.textContent='새해 복 많이 받으세요'; wl.before(hi);
  btn=el('button','btn seol-btn'); btn.type='button'; btn.id='seolBtn'; const mn=!document.documentElement.classList.contains('nx')&&document.getElementById('tbMenu'); mn?mn.insertBefore(btn,mn.querySelector('.buildv')):wl.before(btn);
  btn.onclick=()=>{ try{ localStorage.setItem(KEY,isOff()?'on':'off'); }catch(e){} apply(); };
  apply();
}
const go=NAV?buildNav:build;
document.readyState==='loading'?addEventListener('DOMContentLoaded',go):go();
addEventListener('storage',e=>{ if(e.key===KEY) apply(); });
setInterval(apply,10*60*1000);   // 하루 종일 켜 둔 화면도 날짜가 지나면 스스로 꺼짐 (서버 요청 없음)
document.addEventListener('visibilitychange',()=>{ if(!document.hidden) apply(); });
})();
