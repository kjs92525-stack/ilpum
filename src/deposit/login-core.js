// 폰 앱(예약금·전화예약·미도착) 안에서 바로 로그인 (2026-12-23 사용자: 아이폰 홈 화면에 추가하니 예약관리가 켜짐)
// 아이폰은 홈 화면 앱마다 로그인 저장이 따로라 통합관리로 보내면 그쪽 화면에 머물게 됨 → 여기서 로그인. 자동 로그인 토큰만 저장, 비밀번호는 저장 안 함
function needLogin(){
  if(document.getElementById('lgF')) return;
  const f='display:block;width:100%;height:48px;margin:6px 0 12px;padding:0 12px;border:1px solid #c9d0db;border-radius:12px;background:#fff;color:#17202b;font-weight:600;font-size:16px;font-family:inherit';
  $('#main').innerHTML=`<form id="lgF" autocomplete="on" style="max-width:380px;margin:24px auto;padding:20px 16px;background:#fff;color:#17202b;border:1px solid #e3e7ee;border-radius:16px;font-size:15px">
    <b style="font-size:18px">로그인</b><p style="margin:6px 0 16px;color:#667085;line-height:1.5">통합관리와 같은 아이디예요. 한 번만 하면 다음부터 자동으로 들어와요.</p>
    <label>아이디<input id="lgId" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required style="${f}"></label>
    <label>비밀번호<input id="lgPw" name="password" type="password" autocomplete="current-password" required style="${f}"></label>
    <p id="lgE" role="alert" style="margin:0 0 10px;color:#b3261e;font-weight:700"></p>
    <button id="lgB" type="submit" style="width:100%;height:50px;border:0;border-radius:12px;background:#1f5fa8;color:#fff;font-weight:800;font-size:16px;font-family:inherit">로그인</button></form>`;
  const st=document.getElementById('st'); if(st) st.textContent='';
  document.getElementById('lgF').onsubmit=async e=>{ e.preventDefault(); const b=document.getElementById('lgB'), m=t=>{ document.getElementById('lgE').textContent=t; b.disabled=false; b.textContent='로그인'; };
    const id=document.getElementById('lgId').value.trim(), pw=document.getElementById('lgPw').value; if(!id||!pw) return;
    b.disabled=true; b.textContent='로그인 중…'; document.getElementById('lgE').textContent='';
    try{ const r=await fetch(SUPABASE_URL+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:SUPABASE_KEY,'Content-Type':'application/json'},body:JSON.stringify({email:id.includes('@')?id:id+'@ilpum.invalid',password:pw})});
      const j=await r.json().catch(()=>({}));
      if(!r.ok||!j.access_token) return m(r.status===429?'너무 여러 번 시도했어요. 잠시 뒤 다시 해 주세요':r.status>=500?'서버가 잠시 응답하지 않아요. 조금 뒤 다시 해 주세요':'아이디나 비밀번호가 맞지 않아요');
      const c=readConf(); c.ses=j; localStorage.setItem(CONF_KEY,JSON.stringify(c)); location.reload();
    }catch(x){ m('연결하지 못했어요. 인터넷을 확인해 주세요'); } };
}
