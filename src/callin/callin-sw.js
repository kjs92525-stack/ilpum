// 전화 예약 앱(callin.html) 설치용 서비스 워커 — 아무것도 저장하지 않고 그대로 통과(항상 최신 화면). 범위는 callin.html 만
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',()=>{});
