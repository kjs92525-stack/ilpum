// 설날 테마 — 예약관리 화면만 (2027-01-01 사용자: 쪽빛으로, 세 가지 색 다 남겨 두고 나중에 바꿀 수 있게, 2월 9일까지 자동)
// 다음 해에 다시 쓰려면 SEASON 날짜만 바꾸면 됨. 기본 색은 DEFAULT. 고른 색은 그 기기에만 저장(ilpum-seol)
(() => {
const SEASON=['2027-01-01','2027-02-09'], DEFAULT='indigo', KEY='ilpum-seol';   // 한국 날짜, 끝날 포함
const PICK=[['indigo','쪽빛','#2C4A6E'],['jujube','대추색','#8A3A3A'],['jade','옥색','#3B7A73'],['off','원래 색','#EEF1EF']];
const root=document.documentElement;
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'});
const inSeason=()=>{ const t=today(); return t>=SEASON[0]&&t<=SEASON[1]; };
const read=()=>{ let v=null; try{ v=localStorage.getItem(KEY); }catch(e){} return PICK.some(p=>p[0]===v)?v:DEFAULT; };
let btn=null, menu=null;
function apply(){
  const s=inSeason(), v=read(), on=s&&v!=='off';
  root.classList.toggle('seol',on);
  if(on) root.dataset.seol=v; else delete root.dataset.seol;
  if(btn) btn.hidden=!s;
  if(menu){ if(!s) menu.hidden=true; menu.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===v))); }
}
apply();   // 그리기 전에 먼저 — 깜박임 없게

/* ---- 색동 뿔 양 그림 ---- */
const INK='#17202E', RED='#A8433F', NAVY='#2C4A6E';
const C=['#E2B44A','#3F8576','#E3A0A6','#FBF4E2','#35588C','#C66E45','#8FAA62','#744363'];
function horn(f){ // 색동 뿔: 소용돌이를 조각내어 색을 번갈아
  const cx=128,cy=-6,N=26,A0=-158,A1=430;let s='';
  const P=(u,o)=>{const a=(A0+(A1-A0)*u)*Math.PI/180,r=112*(1-u*.8),w=(78*Math.pow(1-u,.85)+5)*o;return [cx+(r+w/2)*Math.cos(a),cy+(r+w/2)*Math.sin(a)]};
  const seg=(a,b,o)=>{const k=8,p=[];for(let i=0;i<=k;i++)p.push(P(a+(b-a)*i/k,o));for(let i=k;i>=0;i--)p.push(P(a+(b-a)*i/k,-o));return 'M'+p.map(q=>q.map(v=>v.toFixed(1)).join(',')).join('L')+'Z'};
  s+=`<path d="${seg(0,.5,1.14)}${seg(.5,1,1.2)}" fill="${INK}"/>`;
  for(let i=0;i<N;i++){const a=1-Math.pow(1-i/N,1.25),b=1-Math.pow(1-(i+1)/N,1.25);s+=`<path d="${seg(a,b,1)}" fill="${C[i%C.length]}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`}
  return `<g transform="scale(${f},1)">${s}</g>`}
function wool(rows){let s='';rows.forEach(([y,n,r,w],k)=>{for(let i=0;i<n;i++){const x=n>1?-w+2*w*i/(n-1):0;s+=`<g transform="translate(${x.toFixed(1)},${y+Math.abs(x)*.16})"><circle r="${r}" fill="#FFF9EC" stroke="${INK}" stroke-width="3"/><path d="M${-r*.5},${r*.05} a${r*.5},${r*.5} 0 1 1 ${r*.72},${r*.42} a${r*.28},${r*.28} 0 1 1 ${-r*.3},${-r*.4}" fill="none" stroke="#D9A441" stroke-width="3.2" stroke-linecap="round"/></g>`}});return s}
function ram(){return `<g>${wool([[330,9,44,300],[275,8,44,250],[222,7,42,196],[172,5,40,128]])}
 <g fill="#2B2230" stroke="${INK}" stroke-width="3"><path d="M52,34 C92,40 128,62 140,92 C108,98 70,84 48,60Z"/><path d="M-52,34 C-92,40 -128,62 -140,92 C-108,98 -70,84 -48,60Z"/></g><path d="M66,48 C92,54 112,68 122,84 C98,84 76,74 62,60Z M-66,48 C-92,54 -112,68 -122,84 C-98,84 -76,74 -62,60Z" fill="#F08CA0"/>
 <path d="M-66,-34 C-74,20 -62,70 -46,124 C-38,158 -24,176 0,176 C24,176 38,158 46,124 C62,70 74,20 66,-34 C40,-64 -40,-64 -66,-34Z" fill="#2B2230" stroke="${INK}" stroke-width="4"/>
 <path d="M0,-30 C10,20 12,70 0,128 C-12,70 -10,20 0,-30Z" fill="#40334A"/>
 <g><path d="M-58,30 Q-38,8 -17,32 Q-38,48 -58,30Z M58,30 Q38,8 17,32 Q38,48 58,30Z" fill="#EAD8B1"/><rect x="-48" y="25" width="21" height="9" rx="4.5" fill="${INK}"/><rect x="27" y="25" width="21" height="9" rx="4.5" fill="${INK}"/><circle cx="-43" cy="26" r="2.6" fill="#fff"/><circle cx="32" cy="26" r="2.6" fill="#fff"/></g>
 <path d="M-22,136 Q0,122 22,136 Q14,152 0,152 Q-14,152 -22,136Z" fill="#F08CA0"/><path d="M0,152 V161 M-20,164 Q-8,172 0,161 Q8,172 20,164" stroke="#F08CA0" stroke-width="3.4" fill="none" stroke-linecap="round"/><circle cx="-38" cy="100" r="9" fill="${RED}"/><circle cx="38" cy="100" r="9" fill="${RED}"/>
 ${horn(1)}${horn(-1)}
 <g stroke="${INK}" stroke-width="3" fill="#FFF9EC">${[[-46,-34,23],[46,-34,23],[-24,-52,26],[24,-52,26],[0,-36,28],[0,-66,24]].map(c=>`<circle cx="${c[0]}" cy="${c[1]}" r="${c[2]}"/>`).join('')}</g><g fill="none" stroke="#D9A441" stroke-width="3.2" stroke-linecap="round"><path d="M-10,-34 a10,10 0 1 1 14,8 a6,6 0 1 1 -6,-8"/><path d="M-36,-52 a8,8 0 1 1 11,7"/><path d="M16,-54 a8,8 0 1 1 11,7"/></g>
 <path d="M-92,196 Q0,262 92,196" stroke="${INK}" stroke-width="25" fill="none"/><path d="M-92,196 Q0,262 92,196" stroke="${RED}" stroke-width="18" fill="none"/>
 <g transform="translate(0,262)"><path d="M-18,-30 h36 l-7,15 C44,2 48,54 0,58 C-48,54 -44,2 -11,-15Z" fill="${NAVY}" stroke="${INK}" stroke-width="4"/><path d="M-20,-13 h40" stroke="#EAD8B1" stroke-width="7" stroke-linecap="round"/><text y="39" text-anchor="middle" font-size="36" font-weight="900" fill="#EAD8B1" font-family="'Noto Sans KR','Noto Sans CJK KR','Malgun Gothic',sans-serif">복</text></g></g>`}

function build(){
  const header=document.querySelector('#reserveBrand')?.closest('header'), wl=document.getElementById('wlBtn'); if(!header||!wl) return;
  const el=(tag,cls,html)=>{ const e=document.createElement(tag); e.className=cls; if(html) e.innerHTML=html; return e; };
  const tile=el('span','seol-art seol-ram',`<svg viewBox="-286 -170 572 388" preserveAspectRatio="xMidYMin slice">${ram()}</svg>`); tile.setAttribute('aria-hidden','true'); header.prepend(tile);
  const band=el('span','seol-art seol-band'); band.setAttribute('aria-hidden','true'); header.append(band);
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
