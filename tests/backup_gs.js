// 구글 드라이브 자동 백업 코드(src/schedule/backup.gs)를 가짜 구글로 돌려 봄: 최신 파일 1개만, 확 줄면 안 덮어씀, 실패해도 지난 백업 그대로 (2027-01-01)
const fs=require('fs'),vm=require('vm'); let ok=true; const ck=(n,g,x)=>{ ok=ok&&!!g; console.log(g?'OK  ':'FAIL',n,g?'':JSON.stringify(x)); };
function world(){ const W={files:[],folders:{},mails:[],props:{},trig:[],calls:[],sheets:{},now:0,mode:'ok',data:null,corrupt:false,sleep:[]}; let seq=0;
  const mkFile=(name,text,folder)=>{ const f={id:'f'+(++seq),name,text,folder,trash:false,setTrashed(v){f.trash=v;},isTrashed:()=>f.trash,setDescription(d){f.desc=d;},getSize:()=>Buffer.byteLength(f.text),getBlob:()=>({getDataAsString:()=>W.corrupt?f.text.slice(0,-5):f.text}),moveTo(x){f.folder=x.id;},getId:()=>f.id}; W.files.push(f); return f; };
  const mkFolder=name=>{ const d={id:'d'+(++seq),name,trash:false,isTrashed:()=>d.trash,getId:()=>d.id,getUrl:()=>'https://drive/'+d.id,createFile:b=>mkFile(b.name,b.text,d.id),getFilesByName:n=>{ const a=W.files.filter(f=>f.folder===d.id&&f.name===n); let i=0; return {hasNext:()=>i<a.length,next:()=>a[i++]}; }}; W.folders[d.id]=d; return d; };
  const mkSS=name=>{ const file=mkFile(name,'',''); const tabs=[]; const tab=n=>{ const s={n,rows:[],max:1000,getName:()=>n,clearContents(){s.rows=[];},getMaxRows:()=>s.max,insertRowsAfter(a,k){s.max+=k;},setFrozenRows(){},getRange:(r,c,h,w)=>{ if(r+h-1>s.max) throw new Error('범위 밖'); const o={setNumberFormat:()=>o,setFontWeight:()=>o,setValues(v){ if(v.length!==h||v.some(x=>x.length!==w)) throw new Error('크기'); s.rows=v; return o; }}; return o; }}; tabs.push(s); return s; }; tab('시트1');
    const ss={getId:()=>file.id,getSheetByName:n=>tabs.find(t=>t.n===n)||null,insertSheet:tab,getSheets:()=>tabs.slice(),deleteSheet:s=>tabs.splice(tabs.indexOf(s),1),tabs}; W.sheets[file.id]=ss; return ss; };
  const ctx={console,JSON,Date,Math,String,Error,Utilities:{formatDate:(d,z,f)=>{ const k=new Date(d.getTime()+9*36e5).toISOString(); return f.length>10?k.slice(0,10)+' '+k.slice(11,16):k.slice(0,10); },sleep:ms=>W.sleep.push(ms),newBlob:(t,ty,name)=>({name,text:t,setDataFromString(s){this.text=s; return this;}})},
    LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},PropertiesService:{getScriptProperties:()=>({getProperty:k=>W.props[k]??null,setProperty:(k,v)=>{W.props[k]=String(v);}})},
    DriveApp:{createFolder:mkFolder,getFolderById:i=>{ if(!W.folders[i]) throw new Error('없음'); return W.folders[i]; },getFileById:i=>{ const f=W.files.find(x=>x.id===i); if(!f) throw new Error('없음'); return f; }},
    SpreadsheetApp:{create:mkSS,openById:i=>W.sheets[i]},MailApp:{sendEmail:(to,t,b)=>W.mails.push([to,t,b])},Session:{getEffectiveUser:()=>({getEmail:()=>'me@example.com'})},
    ScriptApp:{getProjectTriggers:()=>W.trig.slice(),deleteTrigger:t=>W.trig.splice(W.trig.indexOf(t),1),newTrigger:fn=>{ const t={fn,getHandlerFunction:()=>fn}; const b={timeBased:()=>b,everyDays:n=>(t.d=n,b),atHour:h=>(t.h=h,b),inTimezone:z=>(t.z=z,b),create:()=>W.trig.push(t)}; return b; }},
    UrlFetchApp:{fetch:(u,o)=>{ const fn=u.split('/').pop(), b=JSON.parse(o.payload); W.calls.push([fn,b,o.headers]); if(W.mode==='down') return {getResponseCode:()=>503,getContentText:()=>''}; const out=fn==='backup_done'?'ok':W.mode==='key'?{error:'key'}:W.mode==='empty'?{app:'ilpum',tables:{res_days:[],sch_items:[]}}:W.data; return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(out)}; }}};
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(__dirname+'/../src/schedule/backup.gs','utf8').replace('__URL__','https://s.example').replace('__ANON__','eyTEST').replace('__KEY__','k'.repeat(64)),ctx); W.ctx=ctx;
  W.live=n=>W.files.filter(f=>!f.trash&&(!n||f.name===n)); return W; }
const dk=n=>new Date(Date.now()+9*36e5+n*864e5).toISOString().slice(0,10);
const data=(nr,np=30)=>({app:'ilpum',version:1,skippedPay:0,stores:[{id:'A',name:'본점',is_hq:true},{id:'B',name:'직영점'}],tables:{
  res_days:[{store_id:'A',id:dk(0),data:{items:[...Array.from({length:nr},(_,i)=>({name:'손님'+i,time:'18:'+String(i%60).padStart(2,'0'),pp:'4',tables:['13'],tnote:'',phone:'010-0000-0000',req:i?'':'=1+1'})),{name:'취소손님',time:'12:00',tnote:'네이버취소',tables:[]},{name:'지운손님',deleted:true}]}},{store_id:'B',id:dk(3),data:{items:[{name:'룸손님',time:'17:00',pp:'8',tables:['R1','R2-1'],tnote:'',phone:'',req:'아기의자'}]}},{store_id:'A',id:dk(20),data:{items:[{name:'먼손님',time:'17:00'}]}}],
  sch_items:[...Array.from({length:50},(_,i)=>({store_id:'A',kind:'dc',id:''+i,data:{},deleted:false})),...Array.from({length:np},(_,i)=>({store_id:'A',kind:'pay',id:''+i,data:{},deleted:false}))],wh_items:[],wh_orders:[],board_notices:[],board_msgs:[]}});
const MAIN='일품집_자동백업_최신.json',CH='일품집_백업_확인필요.json';
const w=world(); w.data=data(100); w.ctx.start();
ck('처음 실행: 파일 1개 + 예약표, 시작 메일', w.live(MAIN).length===1&&w.live().length===2&&w.mails.length===1&&/시작/.test(w.mails[0][1]),[w.live().map(f=>f.name),w.mails]);
ck('매일 새벽 4시(한국 시간) 예약 하나', w.trig.length===1&&w.trig[0].fn==='daily'&&w.trig[0].d===1&&w.trig[0].h===4&&w.trig[0].z==='Asia/Seoul',w.trig); w.ctx.start(); ck('다시 실행해도 예약은 하나',w.trig.length===1);
ck('파일 내용 = 서버 자료 그대로(급여 포함)', w.live(MAIN)[0].text===JSON.stringify(w.data));
const ss=Object.values(w.sheets)[0], a=ss.tabs.find(t=>t.n==='본점'), b=ss.tabs.find(t=>t.n==='직영점');
ck('예약표: 매장별, 취소·지운 것·2주 뒤 빼고, 시간순', ss.tabs.length===2&&a.rows.length===102&&a.rows[2][1]==='18:00'&&!a.rows.some(r=>/취소손님|지운|먼/.test(r[2])),[ss.tabs.length,a.rows.length]);
ck('예약표: 룸 표기, 수식처럼 쓴 글은 글자로', b.rows[2][4]==='룸1 룸2-1'&&b.rows[2][6]==='아기의자'&&a.rows.some(r=>r[6]===' =1+1'),b.rows);
const first=w.live(MAIN)[0]; w.data=data(103); w.mails.length=0; for(let i=0;i<3;i++) w.ctx.daily();
ck('다음 날들: 그래도 파일 1개, 예전 것은 휴지통, 메일 없음', w.live(MAIN).length===1&&first.trash&&w.live().length===2&&!w.mails.length&&w.live(MAIN)[0].text===JSON.stringify(w.data)&&Object.keys(w.folders).length===1,w.live().length);
const good=w.live(MAIN)[0]; w.data=data(40); w.ctx.daily(); w.ctx.daily();
ck('예약이 확 줄면 좋은 백업은 그대로, 따로 1개 + 메일', !good.trash&&w.live(MAIN).length===1&&w.live(CH).length===1&&w.mails.length===2&&/예약가 |예약/.test(w.mails[0][2])&&w.calls.filter(c=>c[0]==='backup_done').pop()[1].info.ok===false,w.mails);
good.trash=true; w.ctx.daily(); ck('예전 파일을 지우면 새로 시작, 확인필요도 정리', w.live(MAIN).length===1&&!w.live(CH).length&&w.live(MAIN)[0].text===JSON.stringify(w.data));
w.data=data(41,5); w.mails.length=0; w.ctx.daily(); ck('급여만 확 줄어도 막음',/급여/.test((w.mails[0]||[])[2]||''),w.mails);
for(const [m,re,n] of [['down',/서버 응답 503/,2],['key',/다시 복사/,0],['empty',/비어/,2]]){ const keep=w.live(MAIN)[0]; w.mode=m; w.mails.length=0; w.sleep.length=0; w.ctx.daily(); ck('실패('+m+'): 지난 백업 그대로 + 메일, 재시도 '+n+'번 점점 느리게', w.live(MAIN)[0]===keep&&w.mails.length===1&&re.test(w.mails[0][2])&&w.sleep.length===n&&(n<2||w.sleep[1]>w.sleep[0]),[w.mails,w.sleep]); }
w.mode='ok'; w.data=data(103); const keep=w.live(MAIN)[0]; w.corrupt=true; w.mails.length=0; w.ctx.daily(); ck('저장이 깨지면 새 파일을 버리고 지난 백업 유지',w.live(MAIN).length===1&&w.live(MAIN)[0]===keep&&w.mails.length===1,w.live().length);
w.corrupt=false; w.data=data(2000); w.ctx.daily(); ck('예약 1000줄 넘어도 예약표 됨',a.rows.length===2002,a.rows.length);
ck('비밀 값은 주소에 안 들어감',w.calls.every(c=>!/k{20}/.test(c[0])));
console.log(ok?'전체 OK':'실패 있음');
