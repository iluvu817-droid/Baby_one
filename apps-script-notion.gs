/**
 * ─────────────────────────────────────────────────────────────
 *  띠아네 육아기록 → 노션(Notion) 동기화 · Google Apps Script
 * ─────────────────────────────────────────────────────────────
 *  웹앱(downloads/baby_one)이 보내는 기록을 노션 데이터베이스에 한 줄씩 쌓습니다.
 *  같은 날짜를 다시 보내도 이미 있는 줄은 건너뜁니다(중복 방지).
 *
 *  ■ 준비 (3분)
 *   1. 노션에서 데이터베이스를 하나 만들고 아래 열을 만듭니다.
 *        이름(제목) · 날짜(날짜) · 아이(선택) · 유형(선택)
 *        · 시각(텍스트) · 수면(분)(숫자) · 수유(ml)(숫자) · 체온(°C)(숫자) · 메모(텍스트)
 *      (열 이름이 다르면 아래 COL 에서 이름만 바꾸면 됩니다)
 *   2. https://www.notion.so/my-integrations 에서 Integration 을 만들고 시크릿 키를 복사
 *   3. 그 데이터베이스 페이지 → ⋯ → 연결 → 만든 Integration 추가
 *   4. 이 스크립트의 NOTION_TOKEN / DATABASE_ID 를 채우거나,
 *      프로젝트 설정 → 스크립트 속성에 NOTION_TOKEN, NOTION_DATABASE 로 저장
 *   5. 배포 → 새 배포 → 웹 앱 / 실행: 나 / 액세스: 모든 사용자 → 배포
 *      나온 https://script.google.com/macros/s/…/exec 주소를 웹앱 [설정·연동]에 붙여넣기
 *
 *  ■ 확인
 *   - 브라우저에서 그 /exec 주소를 열면 {"ok":true,...} 가 보이면 정상입니다.
 *   - checkSetup() 을 한 번 실행해 데이터베이스에 접근되는지 확인할 수 있습니다.
 * ─────────────────────────────────────────────────────────────
 */

var CONFIG = {
  NOTION_TOKEN: '',   // 'secret_...' 또는 'ntn_...'  (비워두면 스크립트 속성 사용)
  DATABASE_ID: '',    // 노션 데이터베이스 ID (URL의 32자리)
  // (선택) 구글시트에도 같이 쌓고 싶으면 스프레드시트 ID를 넣으세요. 비우면 사용 안 함.
  SHEET_ID: '',
  SHEET_NAME: '육아기록'
};

/* 노션 데이터베이스의 열 이름과 타입 */
var COL = {
  title:    '이름',        // title
  date:     '날짜',        // date
  child:    '아이',        // select
  type:     '유형',        // select
  time:     '시각',        // rich_text
  sleepMin: '수면(분)',    // number
  ml:       '수유(ml)',    // number
  temp:     '체온(°C)',    // number
  memo:     '메모'         // rich_text
};

var MED_LABEL = {
  acet: '아세트아미노펜',
  ibu: '이부프로펜',
  rx: '처방약'
};

/* ───────────── 웹훅 ───────────── */
function doGet(e) {
  return out({ ok: true, service: 'baby_one → notion', time: new Date().toISOString() });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);

    var body = {};
    if (e && e.postData && e.postData.contents) {
      try { body = JSON.parse(e.postData.contents); }
      catch (err) { return out({ ok: false, error: 'JSON 파싱 실패', raw: String(e.postData.contents).slice(0, 300) }); }
    }

    var token = prop('NOTION_TOKEN') || CONFIG.NOTION_TOKEN;
    var dbId = normalizeId(prop('NOTION_DATABASE') || CONFIG.DATABASE_ID);
    if (!token || !dbId) return out({ ok: false, error: 'NOTION_TOKEN / DATABASE_ID 가 설정되지 않았습니다.' });

    var payloads = body.records_all || [body];
    var created = 0, skipped = 0, errors = [], rows = [];

    payloads.forEach(function (p) {
      if (!p || !p.date) return;
      var existing = existingNames(token, dbId, p.date);
      (p.records || []).forEach(function (r) {
        var name = buildName(p, r);
        if (existing[name]) { skipped++; return; }
        try {
          createPage(token, dbId, buildProps(p, r, name));
          existing[name] = true;
          created++;
          rows.push([p.date, p.child, r.label, r.time, r.minutes || '', r.amount || '', r.value || '', memoText(r), new Date()]);
        } catch (err) {
          errors.push(r.time + ' ' + r.label + ' → ' + String(err).slice(0, 160));
        }
        Utilities.sleep(340); // 노션 API 초당 3회 제한
      });
    });

    if (CONFIG.SHEET_ID && rows.length) {
      try { appendToSheet(rows); } catch (err) { errors.push('시트 기록 실패: ' + err); }
    }

    return out({ ok: errors.length === 0, created: created, skipped: skipped, errors: errors });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}

/* ───────────── 노션 ───────────── */
function buildName(p, r) {
  return [p.date, r.time, p.child, r.label].filter(Boolean).join(' ').slice(0, 1900);
}

function memoText(r) {
  var bits = [];
  if (r.value != null && r.value !== '') bits.push('체온 ' + Number(r.value).toFixed(1) + '°C');
  if (r.med) bits.push(MED_LABEL[r.med] || '해열제');
  if (r.direct) bits.push('직수');
  if (r.probiotic) bits.push('유산균');
  if (r.status) bits.push(r.status);
  if (r.memo) bits.push(r.memo);
  return bits.join(' · ');
}

function buildProps(p, r, name) {
  var props = {};
  props[COL.title] = { title: [{ text: { content: name } }] };
  props[COL.date] = { date: { start: p.date } };
  if (p.child) props[COL.child] = { select: { name: String(p.child) } };
  if (r.label) props[COL.type] = { select: { name: String(r.label) } };
  props[COL.time] = { rich_text: [{ text: { content: String(r.time || '') } }] };

  if (r.minutes != null && r.minutes !== '') props[COL.sleepMin] = { number: Number(r.minutes) };
  if (r.amount != null && r.amount !== '') props[COL.ml] = { number: Number(r.amount) };
  if (r.value != null && r.value !== '') props[COL.temp] = { number: Number(r.value) };

  var memo = memoText(r);
  props[COL.memo] = { rich_text: memo ? [{ text: { content: memo.slice(0, 1900) } }] : [] };
  return props;
}

function existingNames(token, dbId, date) {
  var map = {};
  var body = {
    filter: { property: COL.date, date: { equals: date } },
    page_size: 100
  };
  var res = notion(token, 'post', '/v1/databases/' + dbId + '/query', body);
  (res.results || []).forEach(function (page) {
    var t = (page.properties || {})[COL.title];
    if (!t || !t.title || !t.title.length) return;
    map[t.title.map(function (x) { return x.plain_text; }).join('')] = true;
  });
  return map;
}

function createPage(token, dbId, properties) {
  return notion(token, 'post', '/v1/pages', { parent: { database_id: dbId }, properties: properties });
}

function notion(token, method, path, payload) {
  var url = 'https://api.notion.com' + path;
  var params = {
    method: method,
    headers: {
      'Authorization': 'Bearer ' + token,
      'Notion-Version': '2022-06-28',
      'Content-Type': 'application/json'
    },
    muteHttpExceptions: true
  };
  if (payload) params.payload = JSON.stringify(payload);
  var res = UrlFetchApp.fetch(url, params);
  var code = res.getResponseCode();
  var text = res.getContentText();
  if (code < 200 || code >= 300) throw new Error('Notion ' + code + ' ' + text.slice(0, 220));
  return JSON.parse(text);
}

/* ───────────── 구글시트(선택) ───────────── */
function appendToSheet(rows) {
  var ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  var sh = ss.getSheetByName(CONFIG.SHEET_NAME) || ss.insertSheet(CONFIG.SHEET_NAME);
  if (sh.getLastRow() === 0) {
    sh.appendRow(['날짜', '아이', '유형', '시각', '수면(분)', '수유(ml)', '체온(°C)', '메모', '기록시각']);
  }
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
}

/* ───────────── 도우미 ───────────── */
function prop(k) {
  try { return PropertiesService.getScriptProperties().getProperty(k) || ''; } catch (e) { return ''; }
}
function normalizeId(v) {
  if (!v) return '';
  return String(v).replace(/^.*?([0-9a-fA-F]{32}).*$/, '$1');
}
function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** 배포 전에 한 번 실행해서 노션 접근을 확인해 보세요. */
function checkSetup() {
  var token = prop('NOTION_TOKEN') || CONFIG.NOTION_TOKEN;
  var dbId = normalizeId(prop('NOTION_DATABASE') || CONFIG.DATABASE_ID);
  if (!token || !dbId) throw new Error('NOTION_TOKEN / DATABASE_ID 를 먼저 채워주세요.');
  var res = notion(token, 'get', '/v1/databases/' + dbId, null);
  Logger.log('연결됨: ' + (res.title && res.title[0] ? res.title[0].plain_text : dbId));
  Logger.log('열: ' + Object.keys(res.properties || {}).join(', '));
  return res;
}
