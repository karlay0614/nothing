/**
 * AI 安全防護監測系統 Apps Script Web App
 *
 * 必要的指令碼屬性
 *   Gemini_API_Key  Gemini API 金鑰
 *
 * 可選的指令碼屬性
 *   GEMINI_MODEL    預設 gemini-3.5-flash-lite
 *   SHEET_ID        要寫入事件的試算表 ID
 *   SHEET_NAME      事件工作表名稱,預設「事件紀錄」
 *   FACE_SHEET_ID   人臉資料試算表 ID
 *   FACE_SHEET_NAME 人臉資料工作表名稱,預設「人臉資料」
 */

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_EVENT_SHEET = '事件紀錄';
const DEFAULT_FACE_SHEET = '人臉資料';

function doGet(e) {
  const action = e && e.parameter ? e.parameter.action : '';
  if (action === 'list_faces') return jsonOutput_(listFaces_());
  return jsonOutput_({ status: 'ok', service: 'AI安全防護監測系統' });
}

function doPost(e) {
  try {
    const body = parseBody_(e);
    if (body.action === 'analyze') return jsonOutput_(analyzeImage_(body));
    if (body.type === 'face_register') return jsonOutput_(saveFace_(body));
    return jsonOutput_(saveEvent_(body));
  } catch (err) {
    console.error(err && err.stack ? err.stack : err);
    return jsonOutput_({ status: 'error', message: safeErrorMessage_(err) });
  }
}

function parseBody_(e) {
  const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
  return JSON.parse(raw);
}

function jsonOutput_(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}

function analyzeImage_(body) {
  if (!body.image || !/^[A-Za-z0-9+/=]+$/.test(body.image)) {
    return { status: 'error', message: '缺少有效的 JPEG 影像資料' };
  }

  const key = PropertiesService.getScriptProperties().getProperty('Gemini_API_Key');
  if (!key) return { status: 'error', message: '尚未設定指令碼屬性 Gemini_API_Key' };

  const model = PropertiesService.getScriptProperties().getProperty('GEMINI_MODEL') || DEFAULT_GEMINI_MODEL;
  const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(key);
  const prompt = [
    '你是居家安全監測系統的視覺分析器。請只分析這張攝影機畫面，不要猜測畫面外的事情。',
    '請判斷是否有以下情況。',
    '1. fall: 人員是否疑似跌倒或倒在地面。',
    '2. fire: 是否有火焰、明顯失火或電線走火。若有, fire_type 只能是「失火」、「瓦斯爐起火」、「電線走火」或「無」。',
    '3. distress: 是否疑似身體不適,尤其是老人手按胸口或心臟區域,同時表情痛苦、皺眉、喘息或明顯不舒服。只有看到足夠視覺證據才判定為 true。',
    '每個 confidence 都是 0 到 1 的數字。請只回傳 JSON,不要 Markdown、不要 ```。',
    '{"fall":false,"fall_confidence":0,"fire":false,"fire_confidence":0,"fire_type":"無","distress":false,"distress_confidence":0,"summary":"簡短描述畫面依據"}',
    body.hint ? '目前初步提示: ' + String(body.hint).slice(0, 120) : '',
    body.person ? '目前辨識到的人員: ' + String(body.person).slice(0, 40) : ''
  ].filter(Boolean).join('\n');

  const request = {
    contents: [{
      role: 'user',
      parts: [
        { text: prompt },
        { inline_data: { mime_type: 'image/jpeg', data: body.image } }
      ]
    }],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: 'application/json'
    }
  };

  const response = UrlFetchApp.fetch(endpoint, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(request),
    muteHttpExceptions: true
  });
  const code = response.getResponseCode();
  const raw = response.getContentText();
  if (code < 200 || code >= 300) {
    let detail = 'Gemini API HTTP ' + code;
    try {
      const apiError = JSON.parse(raw);
      if (apiError.error && apiError.error.message) detail += ': ' + apiError.error.message;
    } catch (ignore) {}
    if (/reported as leaked|reported leaked|leaked/i.test(raw)) {
      detail = 'Gemini API 金鑰已被 Google 標記為外洩,請在 Google AI Studio 建立新金鑰,再更新 Apps Script 指令碼屬性 Gemini_API_Key';
    }
    return { status: 'error', message: detail.slice(0, 500) };
  }

  let apiResult;
  try { apiResult = JSON.parse(raw); } catch (err) {
    return { status: 'error', message: 'Gemini 回應不是有效 JSON' };
  }
  const text = (((apiResult.candidates || [])[0] || {}).content || {}).parts || [];
  const answer = text.map(function(part) { return part.text || ''; }).join('').trim();
  const result = normalizeGeminiResult_(extractJson_(answer));
  return { status: 'ok', result: result };
}

function extractJson_(text) {
  try { return JSON.parse(text); } catch (ignore) {}
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced) {
    try { return JSON.parse(fenced[1]); } catch (ignore) {}
  }
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try { return JSON.parse(text.slice(start, end + 1)); } catch (ignore) {}
  }
  throw new Error('Gemini 回應缺少 JSON');
}

function normalizeGeminiResult_(value) {
  value = value || {};
  const bool = function(v) { return v === true || String(v).toLowerCase() === 'true'; };
  const confidence = function(v) {
    const n = Number(v);
    return isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
  };
  const fireType = ['失火', '瓦斯爐起火', '電線走火'].indexOf(String(value.fire_type)) >= 0
    ? String(value.fire_type) : '無';
  return {
    fall: bool(value.fall),
    fall_confidence: confidence(value.fall_confidence),
    fire: bool(value.fire),
    fire_confidence: confidence(value.fire_confidence),
    fire_type: fireType,
    distress: bool(value.distress),
    distress_confidence: confidence(value.distress_confidence),
    summary: String(value.summary || '').slice(0, 500)
  };
}

function saveEvent_(body) {
  const sheet = getEventSheet_();
  let photoUrl = '';
  let lineResult = { sent: false };
  if (body.photo) {
    photoUrl = savePhoto_(body.photo, body.type || 'event');
  }
  if (['fall_detected', 'fire_detected', 'health_detected'].indexOf(body.type) !== -1) {
    lineResult = sendLineEvent_(body, body.photo || '');
  }
  if (sheet) {
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(['時間', '事件', '類型', '人員', '火災類型', '身體不適類型', 'Gemini 說明', '照片網址']);
    }
    sheet.appendRow([
      body.time || new Date(), body.event || '', body.type || 'info', body.person || '',
      body.fireType || '', body.healthType || '', body.reason || '', photoUrl
    ]);
  }
  return { status: 'ok', line: lineResult.sent ? 'sent' : 'not_configured' };
}

function sendLineEvent_(body, imageBase64) {
  const props = PropertiesService.getScriptProperties();
  const token = props.getProperty('token');
  const targetId = props.getProperty('targetId');
  if (!token || !targetId) return { sent: false };

  let imageUrl = '';
  if (imageBase64) imageUrl = uploadImageForLine_(imageBase64, props.getProperty('IMGBB_API_KEY'));
  const reason = body.reason ? '\nGemini: ' + String(body.reason).slice(0, 800) : '';
  const text = String(body.event || 'AI 安全防護監測事件').slice(0, 4000) + reason;
  const messages = [{ type: 'text', text: text }];
  if (imageUrl) {
    messages.push({ type: 'image', originalContentUrl: imageUrl, previewImageUrl: imageUrl });
  }
  const response = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/push', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify({ to: targetId, messages: messages }),
    muteHttpExceptions: true
  });
  if (response.getResponseCode() < 200 || response.getResponseCode() >= 300) {
    console.warn('LINE 推播失敗: ' + response.getContentText().slice(0, 300));
    return { sent: false };
  }
  return { sent: true };
}

function uploadImageForLine_(base64, imgbbKey) {
  if (!imgbbKey) return '';
  try {
    const response = UrlFetchApp.fetch('https://api.imgbb.com/1/upload', {
      method: 'post',
      payload: { key: imgbbKey, image: base64, name: 'ai_safety_' + Date.now() },
      muteHttpExceptions: true
    });
    const json = JSON.parse(response.getContentText());
    return json && json.success && json.data ? (json.data.display_url || json.data.url || '') : '';
  } catch (err) {
    console.warn('LINE 圖片上傳失敗: ' + err);
    return '';
  }
}

function savePhoto_(base64, label) {
  const folderId = PropertiesService.getScriptProperties().getProperty('FOLDER_ID');
  if (!folderId) return '';
  try {
    const bytes = Utilities.base64Decode(base64);
    const blob = Utilities.newBlob(bytes, 'image/jpeg', label + '_' + Date.now() + '.jpg');
    return DriveApp.getFolderById(folderId).createFile(blob).getUrl();
  } catch (err) {
    console.warn('儲存照片失敗: ' + err);
    return '';
  }
}

function saveFace_(body) {
  if (!body.name || !Array.isArray(body.descriptors)) return { status: 'error', message: '人臉資料格式錯誤' };
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('FACE_SHEET_ID') || props.getProperty('SHEET_ID');
  const ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) return { status: 'error', message: '尚未設定 FACE_SHEET_ID 或 SHEET_ID' };
  const sheet = ss.getSheetByName(props.getProperty('FACE_SHEET_NAME') || DEFAULT_FACE_SHEET) ||
    ss.insertSheet(props.getProperty('FACE_SHEET_NAME') || DEFAULT_FACE_SHEET);
  if (sheet.getLastRow() === 0) sheet.appendRow(['姓名', '特徵資料', '更新時間']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(body.name)) {
      sheet.getRange(i + 1, 2, 1, 2).setValues([[JSON.stringify(body.descriptors), body.time || new Date()]]);
      return { status: 'ok' };
    }
  }
  sheet.appendRow([body.name, JSON.stringify(body.descriptors), body.time || new Date()]);
  return { status: 'ok' };
}

function listFaces_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('FACE_SHEET_ID') || props.getProperty('SHEET_ID');
  const ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) return { status: 'ok', users: [] };
  const sheet = ss.getSheetByName(props.getProperty('FACE_SHEET_NAME') || DEFAULT_FACE_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return { status: 'ok', users: [] };
  const rows = sheet.getDataRange().getValues();
  const users = [];
  for (let i = 1; i < rows.length; i++) {
    try {
      const descriptors = JSON.parse(rows[i][1]);
      if (rows[i][0] && Array.isArray(descriptors)) users.push({ name: String(rows[i][0]), descriptors: descriptors });
    } catch (ignore) {}
  }
  return { status: 'ok', users: users };
}

function getEventSheet_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('SHEET_ID');
  const ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) return null;
  return ss.getSheetByName(props.getProperty('SHEET_NAME') || DEFAULT_EVENT_SHEET) ||
    ss.insertSheet(props.getProperty('SHEET_NAME') || DEFAULT_EVENT_SHEET);
}

function safeErrorMessage_(err) {
  return String(err && err.message ? err.message : err).replace(/AIza[0-9A-Za-z_-]+/g, '[redacted]').slice(0, 500);
}

