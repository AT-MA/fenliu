// 拼多多百亿补贴会员打卡 + 消费券点亮 · Egern 原生版
// 同步原版 ZenmoFeiShi/Qx pdddk.js v1.2.0（2026-12-21）。
// 登录信息只保存在 Egern 本机存储；请求只发往 m.pinduoduo.net。
const KEY = "pdd_checkin_v1";
const DIAG_KEY = "pdd_checkin_egern_diag_v1";
const HOST = "https://m.pinduoduo.net";
const API_BASE = HOST + "/proxy/api/api";
const PAGE = HOST + "/tandy_vase.html?__rp_name=xbrand_points_landing&_pdd_fs=1&_pdd_tc=ffffff&_pdd_sbs=1&access_from=home&anchor_module=point_sign_module";
const DEFAULT_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Model/iPhone15,3 phh_ios_version/8.35.0 phh_ios_build/202612071710 pversion/0";
const LOGIN_HINT = "请启用「拼多多-获取CK」模块（合并版则打开「获取 CK」开关），打开拼多多百亿补贴会员打卡页和消费券页各一次；成功后停用获取模块或关回开关。";
const LIGHT_INDEX = "/brand-sega/special-sale-coupon/index";
const LIGHT_START = "/brand-sega/light-up/start_task";
const LIGHT_END = "/brand-sega/light-up/end_task";
const LIGHT_MAX_WAIT = 55;
const LIGHT_STATUS_TEXT = {
  20: "可点亮", 21: "点亮中", 22: "今日已点亮", 23: "可点亮",
  24: "已达标待兑换", 25: "点亮失败", 26: "已兑换", 27: "已兑换",
  28: "需解锁", 29: "需解锁", 30: "版本不支持", 40: "待领券",
  41: "补券中", 99: "设备限制",
};

function log(text) {
  try { console.log("[拼多多打卡·Egern] " + text); } catch (_) {}
}
function notify(ctx, body) {
  log(body);
  try { ctx.notify({ title: "拼多多打卡", body }); } catch (_) {}
}
function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
function num(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}
function val(obj, keys) {
  if (!obj || typeof obj !== "object") return undefined;
  for (const key of keys) {
    if (obj[key] !== undefined && obj[key] !== null) return obj[key];
  }
  return undefined;
}
function today() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function readState(ctx) {
  try {
    const state = ctx.storage.getJSON(KEY) || {};
    // 兼容上一版 Egern 字段名。
    if (!state.antiToken && state.anti) state.antiToken = state.anti;
    if (!state.pageUrl && state.page) state.pageUrl = state.page;
    if (!state.cookies || typeof state.cookies !== "object") state.cookies = {};
    if (!state.apiCookies || typeof state.apiCookies !== "object") state.apiCookies = {};
    return state;
  } catch (_) {
    return { cookies: {}, apiCookies: {} };
  }
}
function saveState(ctx, state) {
  state.updatedAt = Date.now();
  ctx.storage.setJSON(KEY, state);
}
function readDiag(ctx) {
  try { return ctx.storage.getJSON(DIAG_KEY) || {}; } catch (_) { return {}; }
}
function shouldNotify(ctx, code, interval = 60000) {
  const now = Date.now();
  const diag = readDiag(ctx);
  if (diag.code === code && now - Number(diag.at || 0) < interval) return false;
  try { ctx.storage.setJSON(DIAG_KEY, { ...diag, code, at: now }); } catch (_) {}
  return true;
}

function headerValue(headers, name) {
  if (!headers) return "";
  try {
    const value = typeof headers.get === "function" ? headers.get(name) : headers[name];
    return Array.isArray(value) ? value.join(", ") : String(value || "");
  } catch (_) { return ""; }
}
function parseCookies(cookie) {
  const out = {};
  for (const entry of String(cookie || "").split(";")) {
    const i = entry.indexOf("=");
    if (i > 0) out[entry.slice(0, i).trim()] = entry.slice(i + 1).trim();
  }
  return out;
}
function mergeCookies(dst, src) {
  let changed = false;
  for (const [key, value] of Object.entries(src || {})) {
    if (!value) continue;
    if (String(dst[key] || "") !== String(value)) {
      dst[key] = String(value);
      changed = true;
    }
  }
  return changed;
}
function parseQuery(url) {
  const out = {};
  const s = String(url || "");
  const q = s.indexOf("?");
  if (q < 0) return out;
  let str = s.slice(q + 1);
  const h = str.indexOf("#");
  if (h >= 0) str = str.slice(0, h);
  for (const pair of str.split("&")) {
    const i = pair.indexOf("=");
    if (i <= 0) continue;
    let value = pair.slice(i + 1);
    try { value = decodeURIComponent(value.replace(/\+/g, "%20")); } catch (_) {}
    out[pair.slice(0, i)] = value;
  }
  return out;
}

function capture(ctx) {
  const enabled = String(ctx.env?.CAPTURE || "false").trim().toLowerCase() === "true";
  if (!enabled) {
    if (shouldNotify(ctx, "capture-off")) log("请求已匹配，但获取模块/开关未开启，未读取登录信息。");
    return;
  }

  const request = ctx.request;
  const url = String(request?.url || "");
  const headers = request?.headers;
  const isApiHost = /^https:\/\/api\.pinduoduo\.com\//i.test(url);
  const cookieMap = parseCookies(headerValue(headers, "cookie"));
  const uidFromUrl = (url.match(/[?&]pdduid=([1-9]\d*)/) || [])[1] || "";
  const uidCandidate = uidFromUrl || (cookieMap.pdd_user_id !== "0" ? cookieMap.pdd_user_id || "" : "");

  let state = readState(ctx);
  if (uidCandidate && state.uid && uidCandidate !== state.uid) {
    state = { cookies: {}, apiCookies: {} };
  }
  const oldToken = state.token || "";
  let dirty = false;

  const bucketName = isApiHost ? "apiCookies" : "cookies";
  if (Object.keys(cookieMap).length && mergeCookies(state[bucketName], cookieMap)) dirty = true;

  const etag = headerValue(headers, "etag").trim() || cookieMap.ETag || cookieMap.etag || "";
  if (etag && etag !== state.etag) { state.etag = etag; dirty = true; }

  const headerToken = headerValue(headers, "accesstoken").trim();
  if (headerToken) {
    if (headerToken !== oldToken) {
      state.token = headerToken;
      state.cookies.PDDAccessToken = headerToken;
      dirty = true;
    }
  } else if (!oldToken && state.cookies.PDDAccessToken) {
    state.token = state.cookies.PDDAccessToken;
    dirty = true;
  }

  if (uidCandidate && uidCandidate !== state.uid) { state.uid = uidCandidate; dirty = true; }
  if (state.cookies.pdd_user_uin && state.cookies.pdd_user_uin !== state.uin) {
    state.uin = state.cookies.pdd_user_uin;
    dirty = true;
  }

  const anti = headerValue(headers, "anti-token").trim();
  if (anti.length >= 20 && anti !== state.antiToken) { state.antiToken = anti; dirty = true; }

  const ua = headerValue(headers, "user-agent").trim();
  if (ua && !isApiHost && /iPhone|iPad|Android/i.test(ua) && ua !== state.ua) {
    state.ua = ua;
    dirty = true;
  }

  const referer = headerValue(headers, "referer").trim();
  if (referer && /xbrand_points_landing|tandy_vase/i.test(referer) && referer !== state.pageUrl) {
    state.pageUrl = referer;
    dirty = true;
  }

  const urlQuery = parseQuery(url);
  const refQuery = parseQuery(referer);
  if (urlQuery.access_from && urlQuery.access_from !== state.accessFrom) {
    state.accessFrom = urlQuery.access_from;
    dirty = true;
  }
  if (!isApiHost && /m\.pinduoduo\.net/i.test(url) &&
      /brand_activity_subsidy\.html/i.test(url) && /[?&]home_rec_goods=/i.test(url) &&
      url !== state.bsPageUrl) {
    state.bsPageUrl = url;
    dirty = true;
  }

  const lightByUrl = /(?:[?&]__rp_name=xbrand_special_sale(?:&|$)|xbrand_special_sale\.html)/i.test(url);
  const lightByRef = /(?:[?&]__rp_name=xbrand_special_sale(?:&|$)|xbrand_special_sale\.html)/i.test(referer);
  if (lightByUrl || lightByRef) {
    const encrypt = (lightByUrl && urlQuery.encrypt_access_from) ||
      (lightByRef && refQuery.encrypt_access_from) || "";
    if (encrypt && encrypt !== state.lightEncrypt) { state.lightEncrypt = encrypt; dirty = true; }
    const accessFrom = (lightByUrl && urlQuery.access_from) ||
      (lightByRef && refQuery.access_from) || "";
    if (accessFrom && accessFrom !== state.lightAccessFrom) {
      state.lightAccessFrom = accessFrom;
      dirty = true;
    }
    const now = Date.now();
    if (!state.lightPageSeenAt || now - state.lightPageSeenAt > 86400000) {
      state.lightPageSeenAt = now;
      dirty = true;
    }
  }

  log(`请求已匹配：uid=${state.uid ? "有" : "无"}，token=${state.token ? "有" : "无"}，ETag=${state.etag ? "有" : "无"}，消费券入口=${state.lightEncrypt || state.bsPageUrl ? "有" : "无"}`);
  if (dirty) saveState(ctx, state);

  if (!state.uid || !state.token) {
    if (shouldNotify(ctx, "partial")) {
      notify(ctx, "已触发获取，但登录信息还不完整。请停留在百亿补贴会员打卡页刷新一次。");
    }
    return;
  }
  if (state.token && state.token !== oldToken) {
    notify(ctx, `${oldToken ? "CK 已更新" : "CK 获取成功"}。再打开一次百亿补贴消费券页补入口参数，然后停用获取模块或关回开关。`);
  } else if (shouldNotify(ctx, "same")) {
    notify(ctx, "本机已有相同登录信息。确认消费券页也打开过后，停用获取模块或关回开关。");
  }
}

function buildCookie(state) {
  const map = { ...(state.cookies || {}) };
  if (state.token) map.PDDAccessToken = state.token;
  if (state.uid) map.pdd_user_id = state.uid;
  if (state.uin) map.pdd_user_uin = state.uin;
  return Object.entries(map)
    .filter(([, value]) => value !== undefined && value !== "")
    .map(([key, value]) => key + "=" + value)
    .join("; ");
}
function etagOf(state) {
  return state.etag || state.cookies?.ETag || state.cookies?.etag || "";
}

async function post(ctx, state, path, payload) {
  const url = API_BASE + path + (path.includes("?") ? "&" : "?") +
    "pdduid=" + encodeURIComponent(state.uid || "0");
  const headers = {
    Accept: "application/json, text/plain, */*",
    "Accept-Language": "zh-CN,zh-Hans;q=0.9",
    "Content-Type": "application/json;charset=UTF-8",
    Origin: HOST,
    Referer: state.pageUrl || PAGE,
    "User-Agent": state.ua || DEFAULT_UA,
    Cookie: buildCookie(state),
    "p-mode": "1",
  };
  if (state.antiToken) headers["anti-token"] = state.antiToken;
  const etag = etagOf(state);
  if (etag) headers.ETag = etag;

  const response = await ctx.http.post(url, {
    headers,
    body: JSON.stringify(payload || {}),
    timeout: 20000,
    redirect: "manual",
    credentials: "omit",
  });
  const body = await response.text();
  let json = null;
  try { json = JSON.parse(body || ""); } catch (_) {}
  return { status: response.status, json, body };
}

function respCode(json) {
  if (!json || typeof json !== "object") return null;
  if (json.error_code !== undefined && json.error_code !== null) return num(json.error_code, null);
  if (json.errorCode !== undefined && json.errorCode !== null) return num(json.errorCode, null);
  return null;
}
function respMsg(json) {
  if (!json || typeof json !== "object") return "";
  return String(json.error_msg || json.errorMsg || json.message || json.toast || "");
}
function isAuthFail(json) { return [40001, 40003, 43058].includes(respCode(json)); }
function isRisk(json) {
  return [54001, 54002, 54003, 43042, 10018].includes(respCode(json)) ||
    /风控|验证|拦截|频繁|异常|anti/i.test(respMsg(json));
}

function analyzeIndex(json) {
  const root = (json && (json.result || json.data)) || {};
  const signIn = root.signIn || root.sign_in || {};
  const rawList = signIn.sevenSignItemList || signIn.seven_sign_item_list || [];
  const list = Array.isArray(rawList) ? rawList : [];
  const btn = signIn.signBtnStatus !== undefined
    ? num(signIn.signBtnStatus, -1)
    : num(signIn.sign_btn_status, -1);
  let todayItem = list.find((item) => item && (item.todayItem === true || item.today_item === true));
  if (!todayItem) {
    todayItem = list.find((item) => item && [0, 3].includes(num(item.status, -1)));
  }
  const status = todayItem ? num(todayItem.status, -1) : -1;
  const isDraw = Boolean(todayItem && (todayItem.isDraw === true || todayItem.is_draw === true));
  let state = "unknown";
  if (isDraw) state = "draw";
  else if (todayItem && status === 0) state = "can";
  else if (todayItem && [1, 3].includes(status)) state = "signed";
  else if (!todayItem && btn === 0) state = "can";
  else if (!todayItem && btn > 0) state = "signed";
  else if (status === 4) state = "notSign";

  const daysRaw = signIn.signInStatus !== undefined ? signIn.signInStatus : signIn.sign_in_status;
  const pointRaw = root.point !== undefined ? root.point : root.userPoint;
  return {
    state, status, btn, isDraw,
    days: daysRaw !== undefined && daysRaw !== null && daysRaw !== "" && Number.isFinite(Number(daysRaw))
      ? Number(daysRaw) : null,
    point: pointRaw !== undefined && pointRaw !== null && pointRaw !== "" && Number.isFinite(Number(pointRaw))
      ? Number(pointRaw) : null,
    hasSignModule: Boolean(root.signIn || root.sign_in),
  };
}
function summary(info) {
  const parts = [];
  if (info?.point !== null && info?.point !== undefined) parts.push("积分：" + info.point);
  if (info?.days !== null && info?.days !== undefined) parts.push("连续打卡：" + info.days + " 天");
  return parts.join("\n");
}

async function signCron(ctx, state) {
  if (!state.token && !state.uid) {
    return { authFailed: false, message: "未获取到 CK。\n" + LOGIN_HINT };
  }
  if (!state.token || !state.uid) {
    return {
      authFailed: false,
      message: `CK 不完整，缺少 ${!state.token ? "PDDAccessToken" : "pdd_user_id"}。\n${LOGIN_HINT}`,
    };
  }

  let indexRes;
  try {
    indexRes = await post(ctx, state, "/brand-burberry/bybt_point/index",
      { access_from: "home", isPostRisk: true });
  } catch (error) {
    return { authFailed: false, message: "打卡失败：网络请求失败：" + error.message };
  }
  log("index HTTP=" + indexRes.status);
  if (isAuthFail(indexRes.json)) {
    return { authFailed: true, message: "拼多多 CK 已失效。\n" + LOGIN_HINT };
  }
  if (!indexRes.json || indexRes.json.success === false) {
    const code = respCode(indexRes.json);
    return {
      authFailed: false,
      message: `${isRisk(indexRes.json) ? "打卡被风控" : "打卡失败"}${code !== null ? "，错误码：" + code : ""}\n${respMsg(indexRes.json) || "HTTP " + indexRes.status}`,
    };
  }

  const before = analyzeIndex(indexRes.json);
  log(`状态=${before.state}，btn=${before.btn}，今日status=${before.status}，积分=${before.point}，连续=${before.days}`);

  if (before.state === "signed") {
    state.lastRunDate = today(); state.lastResult = "signed"; saveState(ctx, state);
    return { authFailed: false, message: ["今日已打卡", summary(before) || "明日可继续打卡"].join("\n") };
  }
  if (before.state === "draw") {
    state.lastRunDate = today(); state.lastResult = "draw"; saveState(ctx, state);
    return { authFailed: false, message: ["今日为打卡抽奖日，已跳过，不自动抽奖", summary(before)].filter(Boolean).join("\n") };
  }
  if (before.state !== "can") {
    state.lastRunDate = today(); state.lastResult = "unknown"; saveState(ctx, state);
    return {
      authFailed: false,
      message: ["今日暂不可打卡", before.hasSignModule ? "未找到可打卡状态" : "页面未返回打卡模块", summary(before)]
        .filter(Boolean).join("\n"),
    };
  }

  let signRes;
  try {
    signRes = await post(ctx, state, "/brand-burberry/bybt_point/manual_sign",
      { is_draw: false, isPostRisk: true });
  } catch (error) {
    return { authFailed: false, message: "打卡失败：签到请求失败：" + error.message };
  }
  log("manual_sign HTTP=" + signRes.status);
  if (isAuthFail(signRes.json)) {
    return { authFailed: true, message: "拼多多 CK 已失效。\n" + LOGIN_HINT };
  }
  if (!signRes.json || signRes.json.success === false) {
    const message = respMsg(signRes.json) || "HTTP " + signRes.status;
    if (/已打卡|已签到|已签|重复/.test(message)) {
      return { authFailed: false, message: ["今日已打卡", summary(before), message].filter(Boolean).join("\n") };
    }
    const code = respCode(signRes.json);
    return {
      authFailed: false,
      message: `${isRisk(signRes.json) ? "打卡被风控" : "打卡失败"}${code !== null ? "，错误码：" + code : ""}\n${message}`,
    };
  }

  const toast = String(signRes.json?.result?.toast || signRes.json?.toast || "").trim();
  await sleep(1000);
  let after = before;
  try {
    const again = await post(ctx, state, "/brand-burberry/bybt_point/index",
      { access_from: "home", isPostRisk: true });
    if (again.json && again.json.success !== false && !isAuthFail(again.json)) {
      after = analyzeIndex(again.json);
    }
  } catch (error) {
    log("复查失败：" + error.message);
  }

  const lines = ["拼多多打卡成功"];
  if (toast) lines.push(toast);
  if (after.point !== null && before.point !== null && after.point !== before.point) {
    lines.push(`积分：${before.point} → ${after.point}（+${after.point - before.point}）`);
  } else if (after.point !== null) {
    lines.push("积分：" + after.point);
  }
  if (after.days !== null && after.days !== undefined) lines.push("连续打卡：" + after.days + " 天");
  state.lastRunDate = today(); state.lastResult = "signed"; saveState(ctx, state);
  return { authFailed: false, message: lines.join("\n") };
}

function lightEncryptOf(state) { return state.lightEncrypt || state.encryptAccessFrom || ""; }
function lightPayload(state, extra, enc) {
  const body = { isPostRisk: true };
  const accessFrom = state.lightAccessFrom || state.accessFrom;
  if (accessFrom) body.access_from = accessFrom;
  const encrypt = enc !== undefined ? enc : lightEncryptOf(state);
  if (encrypt) body.encrypt_access_from = encrypt;
  return Object.assign(body, extra || {});
}

async function fetchPage(ctx, url, state) {
  const headers = {
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "zh-CN,zh-Hans;q=0.9",
    Referer: HOST + "/index.html",
    "User-Agent": state.ua || DEFAULT_UA,
    Cookie: buildCookie(state),
  };
  const etag = etagOf(state);
  if (etag) headers.ETag = etag;
  const response = await ctx.http.get(url, {
    headers, timeout: 20000, redirect: "follow", credentials: "omit",
  });
  return { status: response.status, body: await response.text() };
}
function extractLightEncrypt(html) {
  const text = String(html || "");
  const match = text.match(/"encrypt_access_from"\s*:\s*"([^"]+)"/);
  if (match) return match[1];
  const match2 = text.match(/encrypt_access_from(?:=|%3D)([^&"'\\]+)/i);
  if (match2) {
    try { return decodeURIComponent(match2[1]); } catch (_) { return match2[1]; }
  }
  return "";
}
async function refreshLightEncrypt(ctx, state) {
  if (!state.bsPageUrl) return "";
  const response = await fetchPage(ctx, state.bsPageUrl, state);
  if (!response || response.status !== 200) return "";
  const encrypt = extractLightEncrypt(response.body);
  if (!encrypt) return "";
  if (encrypt !== state.lightEncrypt) {
    state.lightEncrypt = encrypt;
    saveState(ctx, state);
  }
  return encrypt;
}
function lightUnwrap(json) {
  const root = (json && (json.result || json.data)) || {};
  if (root && typeof root === "object" && root.data && typeof root.data === "object") {
    return { outer: root, data: root.data };
  }
  return { outer: root || {}, data: root || {} };
}
async function lightIndex(ctx, state, enc) {
  const res = await post(ctx, state, LIGHT_INDEX,
    lightPayload(state, { access_from: state.lightAccessFrom || state.accessFrom || "home" }, enc));
  const root = (res.json && (res.json.result || res.json.data)) || {};
  const module = val(root, ["light_up_module", "lightUpModule"]) || {};
  return {
    res, json: res.json,
    ok: Boolean(res.json && res.json.success !== false && !isAuthFail(res.json)),
    auth: isAuthFail(res.json),
    status: num(val(module, ["activity_status", "activityStatus"]), -1),
    cur: num(val(module, ["current_num", "currentNum"]), -1),
    target: num(val(module, ["target_num", "targetNum"]), -1),
    text: String(val(module, ["narrow_style_text", "narrowStyleText"]) || ""),
  };
}
async function lightStart(ctx, state) {
  const res = await post(ctx, state, LIGHT_START, lightPayload(state));
  const unwrapped = lightUnwrap(res.json);
  return {
    res, json: res.json, auth: isAuthFail(res.json),
    code: num(val(unwrapped.outer, ["code"]), null),
    msg: String(val(unwrapped.outer, ["msg"]) || respMsg(res.json) || ""),
    status: num(val(unwrapped.data, ["status"]), -1),
    toast: String(val(unwrapped.data, ["toast"]) || ""),
    taskId: val(unwrapped.data, ["taskId", "task_id"]),
    duration: num(val(unwrapped.data, ["taskDuration", "task_duration"]), NaN),
  };
}
async function lightEnd(ctx, state, taskId) {
  const res = await post(ctx, state, LIGHT_END, lightPayload(state, { task_id: taskId }));
  const unwrapped = lightUnwrap(res.json);
  return {
    res, json: res.json, auth: isAuthFail(res.json),
    code: num(val(unwrapped.outer, ["code"]), null),
    msg: String(val(unwrapped.outer, ["msg"]) || respMsg(res.json) || ""),
    status: num(val(unwrapped.data, ["status"]), -1),
    toast: String(val(unwrapped.data, ["toast"]) || ""),
    allSuccess: val(unwrapped.data, ["allSuccess", "all_success"]) === true,
    failCode: val(unwrapped.data, ["failCode", "fail_code"]),
  };
}
function lightProgress(index) {
  return index && index.cur >= 0 && index.target > 0
    ? `点亮进度：${index.cur}/${index.target}` : "";
}

async function lightUpCron(ctx, state, verbose) {
  if (!state.token || !state.uid) return { authFailed: false, message: "" };
  let encrypt = lightEncryptOf(state);
  let encryptSource = state.lightEncrypt ? "页面" : (state.encryptAccessFrom ? "旧缓存" : "无");

  if (!state.lightEncrypt && state.bsPageUrl) {
    try {
      const fetched = await refreshLightEncrypt(ctx, state);
      if (fetched) { encrypt = fetched; encryptSource = "自动获取"; }
    } catch (error) {
      log("点亮：获取入口参数失败：" + error.message);
    }
  }

  let index;
  try {
    index = await lightIndex(ctx, state, encrypt);
  } catch (error) {
    return { authFailed: false, message: "消费券点亮失败：查询状态失败：" + error.message };
  }

  if (index.ok && [99, 28, -1].includes(index.status) && state.bsPageUrl) {
    let fresh = "";
    try { fresh = await refreshLightEncrypt(ctx, state); }
    catch (error) { log("点亮：刷新入口参数失败：" + error.message); }
    if (fresh && fresh !== encrypt) {
      encrypt = fresh;
      encryptSource = "自动刷新";
      try { index = await lightIndex(ctx, state, encrypt); }
      catch (error) {
        return { authFailed: false, message: "消费券点亮失败：查询状态失败：" + error.message };
      }
    }
  }

  for (let attempt = 1; attempt <= 2; attempt++) {
    if (!(index.ok && index.status === 99 && encrypt)) break;
    log(`点亮：设备限制（99），4 秒后重试（${attempt}/2）`);
    await sleep(4000);
    try { index = await lightIndex(ctx, state, encrypt); }
    catch (error) {
      return { authFailed: false, message: "消费券点亮失败：查询状态失败：" + error.message };
    }
  }

  log(`点亮状态=${index.status}（${LIGHT_STATUS_TEXT[index.status] || "未知"}），进度=${index.cur}/${index.target}，encrypt=${encrypt ? "有" : "无"}，来源=${encryptSource}`);
  if (index.auth) return { authFailed: true, message: "" };
  if (!index.ok) {
    const code = respCode(index.json);
    return {
      authFailed: false,
      message: `消费券查询失败${code !== null ? "，错误码：" + code : ""}\n${respMsg(index.json) || "HTTP " + index.res.status}`,
    };
  }
  if (index.status === 22) {
    return { authFailed: false, message: verbose ? ["消费券：今日已点亮", lightProgress(index)].filter(Boolean).join("\n") : "" };
  }
  if (index.status < 0) {
    return {
      authFailed: false,
      message: encrypt
        ? "消费券点亮不可用：接口未返回点亮模块，账号可能未参与该活动"
        : "消费券点亮不可用：未获取到点亮活动，请打开拼多多 → 百亿补贴 → 消费券页一次再运行",
    };
  }
  if (index.status === 99) {
    return {
      authFailed: false,
      message: encrypt
        ? "消费券点亮未完成：设备限制（99），同一设备仅限一个账号，或接口临时限流，请稍后再试"
        : "消费券点亮缺少入口参数：请打开拼多多 → 百亿补贴 → 消费券页一次，再运行任务",
    };
  }
  if ([28, 29].includes(index.status) && !encrypt) {
    return { authFailed: false, message: "消费券点亮缺少入口参数：请打开拼多多 → 百亿补贴 → 消费券页一次，再运行任务" };
  }
  if (![20, 23].includes(index.status)) {
    const done = [24, 26, 27, 40, 41].includes(index.status) &&
      index.target > 0 && index.cur >= index.target;
    return {
      authFailed: false,
      message: verbose
        ? [`消费券：${done ? "已集满" : "当前不可点亮"}（${index.status} ${LIGHT_STATUS_TEXT[index.status] || "未知"}）`, lightProgress(index)]
          .filter(Boolean).join("\n")
        : "",
    };
  }
  if (index.target > 0 && index.cur >= index.target) {
    return { authFailed: false, message: verbose ? "消费券：已集满\n" + lightProgress(index) : "" };
  }

  let start;
  try { start = await lightStart(ctx, state); }
  catch (error) {
    return { authFailed: false, message: "消费券点亮失败：开始任务失败：" + error.message };
  }
  log(`start_task status=${start.status} code=${start.code} duration=${start.duration} toast=${start.toast} msg=${start.msg}`);
  if (start.auth) return { authFailed: true, message: "" };
  if (start.status !== 0 || !start.taskId) {
    return {
      authFailed: false,
      message: `消费券点亮失败：开始任务未成功${start.code !== null && start.code !== undefined ? "（" + start.code + "）" : ""}\n${start.toast || start.msg || "status=" + start.status}`,
    };
  }

  let seconds = Number.isFinite(start.duration) && start.duration > 0 ? Math.ceil(start.duration) : 0;
  if (seconds > LIGHT_MAX_WAIT) {
    log(`点亮：任务时长 ${seconds} 秒超过上限 ${LIGHT_MAX_WAIT} 秒，按上限等待`);
    seconds = LIGHT_MAX_WAIT;
  }
  if (seconds > 0) {
    log(`点亮：浏览任务开始，等待 ${seconds} 秒后完成`);
    await sleep((seconds + 1) * 1000);
  } else {
    await sleep(300);
  }

  let end = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      end = await lightEnd(ctx, state, String(start.taskId));
    } catch (error) {
      log(`end_task 第 ${attempt} 次请求异常：${error.message}`);
      if (attempt < 3) { await sleep(2000); continue; }
      return { authFailed: false, message: "消费券点亮失败：完成任务失败：" + error.message };
    }
    log(`end_task 第 ${attempt} 次：status=${end.status} code=${end.code} allSuccess=${end.allSuccess} toast=${end.toast} msg=${end.msg}`);
    if (end.auth) return { authFailed: true, message: "" };
    if (end.status === 0) break;
    if (attempt < 3) await sleep(2000);
  }

  await sleep(800);
  let after = null;
  try { after = await lightIndex(ctx, state); }
  catch (error) { log("点亮复查失败：" + error.message); }

  if (end && end.status === 0) {
    const lines = ["消费券点亮成功"];
    if (end.toast) lines.push(end.toast);
    lines.push("本次浏览：" + seconds + " 秒");
    const progress = lightProgress(after);
    if (progress) lines.push(progress);
    if (end.allSuccess || (after && after.target > 0 && after.cur >= after.target)) {
      lines.push("已集满，可到消费券页兑换");
    }
    return { authFailed: false, message: lines.join("\n") };
  }

  const lines = ["消费券点亮失败"];
  if (end?.code !== null && end?.code !== undefined) lines.push("错误码：" + end.code);
  if (end?.toast || end?.msg) lines.push(end.toast || end.msg);
  const progress = lightProgress(after);
  if (progress) lines.push(progress);
  return { authFailed: false, message: lines.join("\n") };
}

async function runAll(ctx, verbose) {
  const state = readState(ctx);
  const sign = await signCron(ctx, state);
  const messages = sign.message ? [sign.message] : [];
  if (sign.authFailed) return messages;
  try {
    const light = await lightUpCron(ctx, readState(ctx), verbose);
    if (light.message) messages.push(light.message);
    if (light.authFailed) messages.push("拼多多 CK 已失效。\n" + LOGIN_HINT);
  } catch (error) {
    messages.push("消费券点亮异常：" + error.message);
  }
  return messages;
}

function widget(body) {
  return {
    type: "widget",
    children: [
      { type: "text", text: "拼多多打卡", font: { size: "headline", weight: "semibold" } },
      { type: "text", text: body, font: { size: "body" } },
    ],
  };
}

export default async function(ctx) {
  if (ctx.request) {
    capture(ctx);
    return;
  }

  const mode = String(ctx.env?.MODE || (ctx.cron ? "schedule" : "manual")).toLowerCase();
  if (mode === "status") {
    const state = readState(ctx);
    const captureEnv = String(ctx.env?.CAPTURE || "").trim().toLowerCase();
    const body = [
      captureEnv ? `获取 CK：${captureEnv === "true" ? "开启" : "关闭"}` : "",
      `本机登录信息：${state.uid && state.token ? "完整" : "不完整"}`,
      `Cookie：${Object.keys(state.cookies || {}).length} 项，ETag：${etagOf(state) ? "有" : "无"}，anti-token：${state.antiToken ? "有" : "无"}`,
      `消费券入口：${state.lightEncrypt ? "已捕获" : (state.bsPageUrl ? "有百亿补贴页，可自动获取" : "未捕获")}`,
      state.lastResult ? `上次打卡：${state.lastRunDate || ""} ${state.lastResult}` : "",
      state.updatedAt ? `更新时间：${new Date(state.updatedAt).toLocaleString("zh-CN", { hour12: false })}` : "",
    ].filter(Boolean).join("\n");
    log(body);
    return widget(body);
  }

  const messages = await runAll(ctx, mode === "manual");
  const body = messages.join("\n\n") || "没有需要处理的结果";
  notify(ctx, body);
  if (mode === "manual") return widget(body);
}
