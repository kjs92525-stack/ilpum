// 설날 테마 — 예약관리 화면만 (2027-01-01 사용자: 기본은 한옥, 쪽빛·대추색·옥색도 남겨 두고 나중에 바꿀 수 있게, 2월 9일까지 자동)
// 다음 해에 다시 쓰려면 SEASON 날짜만 바꾸면 됨. 기본 색은 DEFAULT. 고른 색은 그 기기에만 저장(ilpum-seol2 — 한옥으로 바꾸면서 새로 시작)
(() => {
const SEASON=['2027-01-01','2027-02-09'], DEFAULT='hanok', KEY='ilpum-seol2';   // 한국 날짜, 끝날 포함
const PICK=[['hanok','한옥','#37424A'],['indigo','쪽빛','#2C4A6E'],['jujube','대추색','#8A3A3A'],['jade','옥색','#3B7A73'],['off','원래 색','#EEF1EF']];
const root=document.documentElement;
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'});
const inSeason=()=>{ const t=today(); return t>=SEASON[0]&&t<=SEASON[1]; };
const read=()=>{ let v=null; try{ v=localStorage.getItem(KEY); }catch(e){} return PICK.some(p=>p[0]===v)?v:DEFAULT; };
let btn=null, menu=null, bandEl=null;
function apply(){
  const s=inSeason(), v=read(), on=s&&v!=='off';
  root.classList.toggle('seol',on);
  if(on) root.dataset.seol=v; else delete root.dataset.seol;
  if(bandEl) eaves();
  if(btn) btn.hidden=!s;
  if(menu){ if(!s) menu.hidden=true; menu.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===v))); }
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
  if(root.dataset.seol!=='hanok'){ bandEl.textContent=''; return; }
  const w=bandEl.clientWidth; if(!w) return; const U=60,A=17,c=w/2;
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
  bandEl.innerHTML=`<svg aria-hidden="true"><path d="${line(0)} V-2 H-4Z" fill="#37424A"/><path d="${line(18)}" stroke="#2B1C13" stroke-width="30" fill="none"/>${raf}<path d="${line(DY)}" stroke="#F3E3BB" stroke-width="13.6" fill="none"/><path d="${line(DY)}" stroke="#2F7A66" stroke-width="10.6" fill="none"/>${dan}<path d="${line(4)}" stroke="#37424A" stroke-width="10" fill="none"/>${roof}${cres}${disc}</svg>`;
}

function build(){
  const header=document.querySelector('#reserveBrand')?.closest('header'), wl=document.getElementById('wlBtn'); if(!header||!wl) return;
  const el=(tag,cls,html)=>{ const e=document.createElement(tag); e.className=cls; if(html) e.innerHTML=html; return e; };
  const tile=el('span','seol-art seol-ram',sheepArt()); tile.setAttribute('aria-hidden','true'); header.prepend(tile);
  const band=el('span','seol-art seol-band'); band.setAttribute('aria-hidden','true'); header.append(band); bandEl=band; if(window.ResizeObserver) new ResizeObserver(eaves).observe(band);
  const hi=el('span','seol-art seol-hi'); hi.textContent='새해 복 많이 받으세요'; wl.before(hi);
  btn=el('button','btn seol-btn'); btn.type='button'; btn.id='seolBtn'; btn.textContent='테마 색'; btn.title='설날 테마 색 바꾸기 (이 기기에서만)'; btn.setAttribute('aria-haspopup','true'); wl.before(btn);
  menu=el('div','seol-menu',PICK.map(p=>`<button type="button" data-v="${p[0]}"><i style="background:${p[2]}"></i>${p[1]}</button>`).join('')); menu.id='seolMenu'; menu.hidden=true; document.body.append(menu);
  const close=()=>{ menu.hidden=true; btn.setAttribute('aria-expanded','false'); };
  btn.onclick=()=>{ if(!menu.hidden) return close(); menu.hidden=false; btn.setAttribute('aria-expanded','true'); const r=btn.getBoundingClientRect(); menu.style.top=(r.bottom+6)+'px'; menu.style.left=Math.max(8,Math.min(r.left,innerWidth-menu.offsetWidth-8))+'px'; };
  menu.onclick=e=>{ const b=e.target.closest('button'); if(!b) return; try{ localStorage.setItem(KEY,b.dataset.v); }catch(x){} apply(); close(); };
  document.addEventListener('pointerdown',e=>{ if(!menu.hidden&&!menu.contains(e.target)&&e.target!==btn) close(); });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!menu.hidden){ close(); btn.focus(); } });
  apply();
}
document.readyState==='loading'?addEventListener('DOMContentLoaded',build):build();
addEventListener('storage',e=>{ if(e.key===KEY) apply(); });
setInterval(apply,10*60*1000);   // 하루 종일 켜 둔 화면도 날짜가 지나면 스스로 꺼짐 (서버 요청 없음)
document.addEventListener('visibilitychange',()=>{ if(!document.hidden) apply(); });
})();
