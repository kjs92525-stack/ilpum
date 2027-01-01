/* 일품집 자동 백업 (구글 드라이브) — 매일 새벽 4~5시에 저절로 돌아요.
   처음 한 번만: 위쪽 [실행] 을 누르고 허용해 주세요. 이 코드에는 비밀 값이 들어 있으니 다른 사람에게 보내지 마세요. */
function start() {
  var r = backup_();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'daily') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('daily').timeBased().everyDays(1).atHour(4).inTimezone('Asia/Seoul').create();
  mail_('일품집 자동 백업이 시작됐어요', '첫 백업을 저장했어요. 앞으로 매일 새벽 4~5시에 저절로 백업해요.\n\n' + r.text + '\n\n구글 드라이브 폴더: ' + r.folder);
}
function daily() {
  try { var r = backup_(); if (r.warn) mail_('일품집 백업: 확인해 주세요', r.warn + '\n\n' + r.text); }
  catch (e) { try { call_('backup_done', { k: KEY, info: { ok: false, err: String(e.message || e).slice(0, 200) } }); } catch (x) {}
    mail_('일품집 백업이 안 됐어요', '오늘 백업에 실패했어요. 드라이브에 있던 지난 백업은 그대로 있어요.\n\n이유: ' + (e.message || e) + '\n\n하루 이틀 계속되면 통합관리 → 설정 → 자동 백업에서 코드를 다시 복사해 붙여넣어 주세요.'); }
}

var URL_ = '__URL__', ANON = '__ANON__', KEY = '__KEY__';
var FOLDER = '일품집 자동백업', FILE = '일품집_자동백업_최신.json', CHECK = '일품집_백업_확인필요.json', SHEET = '비상용 예약표 (앞으로 2주)';

function call_(fn, body) {
  var h = { apikey: ANON }; if (ANON.slice(0, 2) === 'ey') h.Authorization = 'Bearer ' + ANON;
  var r = UrlFetchApp.fetch(URL_ + '/rest/v1/rpc/' + fn, { method: 'post', contentType: 'application/json', headers: h, payload: JSON.stringify(body), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('서버 응답 ' + r.getResponseCode());
  return JSON.parse(r.getContentText('UTF-8'));
}
function pull_() {
  for (var i = 0; ; i++) {
    try { var o = call_('backup_pull', { k: KEY });
      if (o.error === 'key') { var x = new Error('연결이 끊겼어요. 통합관리 설정에서 코드를 다시 복사해 주세요'); x.stop = true; throw x; }
      if (o.app !== 'ilpum' || !o.tables || !o.tables.res_days || !o.tables.res_days.length || !o.tables.sch_items || !o.tables.sch_items.length) throw new Error('받은 자료가 비어 있어요');
      return o; }
    catch (e) { if (e.stop || i >= 2) throw e; Utilities.sleep([20000, 60000][i]); }
  }
}
// 예약 팀 수·근무표·급여 줄 수 (지운 것은 빼고)
function count_(o) {
  var c = { res: 0, sch: 0, pay: 0 };
  o.tables.res_days.forEach(function (d) { ((d.data || {}).items || []).forEach(function (x) { if (!x.deleted) c.res++; }); });
  o.tables.sch_items.forEach(function (x) { if (!x.deleted) c[x.kind === 'pay' ? 'pay' : 'sch']++; });
  return c;
}
function backup_() {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(60000)) throw new Error('다른 백업이 돌고 있어요');
  try {
    var P = PropertiesService.getScriptProperties(), o = pull_(), c = count_(o), folder = folder_(P), text = JSON.stringify(o), day = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
    var old = list_(folder, FILE), prev = JSON.parse(P.getProperty('last') || 'null'), warn = '';
    // 갑자기 30% 넘게 줄었으면 좋은 백업을 덮어쓰지 않음
    if (old.length && prev) ['res', 'sch', 'pay'].forEach(function (k) { if (prev[k] >= 20 && c[k] < prev[k] * 0.7) warn += { res: '예약', sch: '근무표', pay: '급여' }[k] + '가 ' + prev[k] + '건에서 ' + c[k] + '건으로 확 줄었어요. '; });
    var name = warn ? CHECK : FILE, before = warn ? list_(folder, CHECK) : old.concat(list_(folder, CHECK));
    // 새 파일을 먼저 만들고, 다시 읽어 똑같은지 본 뒤에만 예전 파일을 휴지통으로 (드라이브 휴지통에 30일 남음)
    var f = folder.createFile(Utilities.newBlob('', 'application/json', name).setDataFromString(text, 'UTF-8'));
    if (f.getBlob().getDataAsString('UTF-8') !== text) { f.setTrashed(true); throw new Error('저장한 파일이 원래 자료와 달라요'); }
    f.setDescription(day + ' 백업');
    before.forEach(function (x) { x.setTrashed(true); });
    if (!warn) P.setProperty('last', JSON.stringify(c));
    var sheetErr = ''; try { sheet_(o, folder, P, day); } catch (e) { sheetErr = '비상용 예약표는 못 만들었어요: ' + (e.message || e); }
    var kb = Math.round(f.getSize() / 1024);
    try { call_('backup_done', { k: KEY, info: { ok: !warn, kb: kb, res: c.res, sch: c.sch, pay: c.pay, skip: o.skippedPay || 0, err: (warn || sheetErr).slice(0, 200) } }); } catch (e) {}   // 파일은 이미 저장됨 — 화면 표시만 늦어짐
    if (warn) warn += '\n지난 백업은 안전하게 그대로 두고, 오늘 자료는 "' + CHECK + '" 로 따로 저장했어요.\n직접 지우신 거라 괜찮으면 드라이브에서 "' + FILE + '" 을 지워 주세요. 다음 날부터 새로 백업해요.';
    return { text: day + ' · 예약 ' + c.res + '팀, 근무표 ' + c.sch + '건, 급여 ' + c.pay + '건 (' + kb + 'KB)' + (o.skippedPay ? '\n개인 가맹점 급여 ' + o.skippedPay + '건은 담지 않았어요.' : ''), folder: folder.getUrl(), warn: warn || sheetErr };
  } finally { lock.releaseLock(); }
}
function list_(folder, name) { var a = [], it = folder.getFilesByName(name); while (it.hasNext()) { var f = it.next(); if (!f.isTrashed()) a.push(f); } return a; }
function folder_(P) {
  var id = P.getProperty('folder'); if (id) try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {}
  var n = DriveApp.createFolder(FOLDER); P.setProperty('folder', n.getId()); return n;
}
function table_(ts) {
  return (ts || []).map(function (t) { return String(t).replace(/^R/, '룸'); }).join(' ');
}
// 서버가 멈춘 날 폰으로 볼 예약표: 매장마다 시트 한 장, 매일 같은 파일을 새로 씀
function sheet_(o, folder, P, day) {
  var ss = null, id = P.getProperty('sheet');
  if (id) try { if (!DriveApp.getFileById(id).isTrashed()) ss = SpreadsheetApp.openById(id); } catch (e) {}
  if (!ss) { ss = SpreadsheetApp.create(SHEET); DriveApp.getFileById(ss.getId()).moveTo(folder); P.setProperty('sheet', ss.getId()); }
  var from = day.slice(0, 10), to = Utilities.formatDate(new Date(Date.now() + 14 * 864e5), 'Asia/Seoul', 'yyyy-MM-dd'), W = '일월화수목금토', keep = [];
  var safe = function (v) { v = String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); return /^[=+\-@]/.test(v) ? ' ' + v : v; };
  o.stores.forEach(function (s) {
    var rows = [];
    o.tables.res_days.filter(function (d) { return d.store_id === s.id && d.id >= from && d.id <= to; }).sort(function (a, b) { return a.id < b.id ? -1 : 1; }).forEach(function (d) {
      var p = d.id.split('-'), lb = +p[1] + '/' + +p[2] + ' (' + W[new Date(Date.UTC(+p[0], p[1] - 1, +p[2])).getUTCDay()] + ')';
      ((d.data || {}).items || []).filter(function (x) { return !x.deleted && !/취소|노쇼/.test(x.tnote || ''); }).sort(function (a, b) { return String(a.time) < String(b.time) ? -1 : 1; })
        .forEach(function (x) { rows.push([lb, x.time, x.name, x.pp, table_(x.tables) + (x.tnote ? ' ' + x.tnote : ''), x.phone, x.req].map(safe)); });
    });
    var name = safe(s.name).slice(0, 80) || '매장', sh = ss.getSheetByName(name) || ss.insertSheet(name); keep.push(name); sh.clearContents();
    var all = [[day + ' 기준 · 예약 ' + rows.length + '팀', '', '', '', '', '', ''], ['날짜', '시간', '이름', '인원', '테이블', '연락처', '요청사항']].concat(rows);
    if (sh.getMaxRows() < all.length) sh.insertRowsAfter(sh.getMaxRows(), all.length - sh.getMaxRows());
    sh.getRange(1, 1, all.length, 7).setNumberFormat('@').setValues(all); sh.getRange(2, 1, 1, 7).setFontWeight('bold'); sh.setFrozenRows(2);
  });
  ss.getSheets().forEach(function (sh) { if (keep.indexOf(sh.getName()) < 0 && ss.getSheets().length > 1) ss.deleteSheet(sh); });
}
function mail_(title, body) { MailApp.sendEmail(Session.getEffectiveUser().getEmail(), title, body); }
