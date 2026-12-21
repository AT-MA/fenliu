// 拼多多百亿补贴会员打卡 · Egern 原生版
// 基于 Patato-H / TG@ZenMoFiShi 的 Surge 模块逻辑改写。
// 登录信息只保存在 Egern 本机存储；打卡请求只发往 m.pinduoduo.net。
const KEY = "pdd_checkin_v1";
const DIAG_KEY = "pdd_checkin_egern_diag_v1";
const HOST = "https://m.pinduoduo.net";
const BASE = HOST + "/proxy/api/api/brand-burberry/bybt_point/";
const PAGE = HOST + "/tandy_vase.html?__rp_name=xbrand_points_landing&access_from=home&anchor_module=point_sign_module";
const LOGIN_HINT = "请在模块设置里把「获取 CK」打开，再打开拼多多百亿补贴会员打卡页；收到成功通知后关回。";

function log(text) {
  try { console.log("[拼多多打卡·Egern] " + text); } catch (_) {}
}

function notify(ctx, body) {
  log(body);
  try { ctx.notify({ title: "拼多多打卡", body }); } catch (_) {}
}

function readLogin(ctx) {
  try { return ctx.storage.getJSON(KEY) || null; } catch (_) { return null; }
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
  } catch (_) {
    return "";
  }
}

function parseCookies(cookie) {
  const out = Object.create(null);
  for (const entry of String(cookie || "").split(";")) {
    const i = entry.indexOf("=");
    if (i > 0) out[entry.slice(0, i).trim()] = entry.slice(i + 1).trim();
  }
  return out;
}

function capture(ctx) {
  const enabled = String(ctx.env?.CAPTURE || "false").trim().toLowerCase() === "true";
  if (!enabled) {
    if (shouldNotify(ctx, "capture-off")) {
      log("请求已匹配，但「获取 CK」未开启，未读取登录信息。");
    }
    return;
  }

  const request = ctx.request;
  const url = String(request?.url || "");
  const api = /^https:\/\/api\.pinduoduo\.com\/api\//.test(url);
  if (!api && !/^https:\/\/(?:m\.pinduoduo\.net|mobile\.yangkeduo\.com)\//.test(url)) return;

  const headers = request.headers;
  const cookies = parseCookies(headerValue(headers, "cookie"));
  const idFromUrl = (url.match(/[?&]pdduid=([1-9]\d*)(?:[&#]|$)/) || [])[1];
  const uid = /^[1-9]\d*$/.test(idFromUrl || cookies.pdd_user_id || "")
    ? (idFromUrl || cookies.pdd_user_id)
    : "";
  const token = headerValue(headers, "accesstoken").trim() || (!api ? cookies.PDDAccessToken || "" : "");
  const ua = headerValue(headers, "user-agent");
  const anti = headerValue(headers, "anti-token").trim();
  const referer = headerValue(headers, "referer");

  log(`请求已匹配：uid=${uid ? "有" : "无"}，token=${token ? "有" : "无"}`);

  const old = readLogin(ctx) || {};
  const changedAccount = Boolean(uid && old.uid && uid !== old.uid);
  const next = changedAccount ? {} : { ...old };
  if (uid) next.uid = uid;
  if (token) next.token = token;
  if (!api && cookies.pdd_user_uin) next.uin = cookies.pdd_user_uin;
  if (!api && /iPhone|iPad|Android/i.test(ua)) next.ua = ua;
  if (anti.length >= 20) next.anti = anti;
  if (referer.startsWith(HOST + "/") && /xbrand_points_landing|tandy_vase/.test(referer)) next.page = referer;

  if (JSON.stringify(old) !== JSON.stringify(next)) {
    next.updatedAt = Date.now();
    ctx.storage.setJSON(KEY, next);
  }

  if (!next.uid || !next.token) {
    if (shouldNotify(ctx, "partial")) {
      notify(ctx, "已触发获取，但登录信息还不完整。请停留在百亿补贴会员打卡页刷新一次。");
    }
    return;
  }

  if (!old.uid || !old.token || changedAccount || old.token !== next.token) {
    try {
      const diag = readDiag(ctx);
      ctx.storage.setJSON(DIAG_KEY, { ...diag, code: "saved", at: Date.now(), confirmedAt: Date.now() });
    } catch (_) {}
    notify(ctx, `${old.token && !changedAccount ? "CK 已更新" : "CK 获取成功"}。请把模块设置里的「获取 CK」关回。`);
    return;
  }

  if (shouldNotify(ctx, "same")) {
    notify(ctx, "本机已有相同登录信息，无需重复获取。请把「获取 CK」关回。");
  }
}

async function post(ctx, login, name, phase) {
  const headers = {
    "Content-Type": "application/json",
    Cookie: "PDDAccessToken=" + login.token + "; pdd_user_id=" + login.uid +
      (login.uin ? "; pdd_user_uin=" + login.uin : ""),
    Origin: HOST,
    Referer: login.page || PAGE,
    "p-mode": "1",
  };
  if (login.ua) headers["User-Agent"] = login.ua;
  if (login.anti) headers["anti-token"] = login.anti;

  const body = name === "index" ? { access_from: "home" } : { is_draw: false };
  body.isPostRisk = true;

  let response;
  try {
    response = await ctx.http.post(BASE + name + "?pdduid=" + encodeURIComponent(login.uid), {
      headers,
      body: JSON.stringify(body),
      timeout: 18000,
      redirect: "manual",
      credentials: "omit",
    });
  } catch (_) {
    throw new Error("网络请求失败");
  }

  log(`${phase} HTTP ${response.status}`);
  const raw = await response.text();
  let json;
  try { json = JSON.parse(raw); } catch (_) {}
  const code = Number(json?.error_code ?? json?.errorCode ?? 0);

  if (response.status === 401 || [40001, 40003, 43058].includes(code)) {
    try {
      if (readLogin(ctx)?.token === login.token) ctx.storage.delete(KEY);
    } catch (_) {}
    throw new Error("登录已失效。" + LOGIN_HINT);
  }
  if ([54001, 54002, 54003, 43042, 10018].includes(code)) {
    throw new Error("请在拼多多内完成验证");
  }
  if (!json && response.status === 200) {
    throw new Error("未收到有效的 JSON 响应，请在拼多多内确认");
  }
  if (!json || response.status !== 200 || json.success === false || code) {
    const message = json?.error_msg || json?.errorMsg || json?.message || "";
    if (/已打卡|已签到/.test(message)) throw new Error("今日已打卡");
    throw new Error("请在拼多多内查看，错误码 " + (code || response.status));
  }
  return json.result || json.data || {};
}

function checkinState(result) {
  const sign = result.signIn || result.sign_in || {};
  const items = sign.sevenSignItemList || sign.seven_sign_item_list || [];
  const today = items.find((item) => item.todayItem || item.today_item) ||
    items.find((item) => [0, 3].includes(Number(item.status)));
  if (today?.isDraw || today?.is_draw) return "抽奖日，已跳过";
  const value = Number(today ? (today.status ?? -1) : (sign.signBtnStatus ?? sign.sign_btn_status ?? -1));
  if (value === 0) return "可打卡";
  if (today ? [1, 3].includes(value) : value > 0) return "今日已打卡";
  return "暂未确认打卡状态";
}

function summary(result) {
  const sign = result.signIn || result.sign_in || {};
  const number = (value) => /^\d{1,12}$/.test(String(value)) ? Number(value) : null;
  const points = number(result.point ?? result.userPoint);
  const days = number(sign.signInStatus ?? sign.sign_in_status);
  return [
    points != null ? "积分 " + points : "",
    days != null ? "连续打卡 " + days + " 天" : "",
  ].filter(Boolean).join("\n");
}

async function runCheckin(ctx) {
  const login = readLogin(ctx);
  if (!login?.uid || !login?.token) {
    return "登录信息不完整，未发起打卡请求。\n" + LOGIN_HINT;
  }

  let phase = "查询打卡状态";
  try {
    const first = await post(ctx, login, "index", phase);
    const status = checkinState(first);
    if (status !== "可打卡") return [status, summary(first)].filter(Boolean).join("\n");

    const current = readLogin(ctx);
    if (current?.uid !== login.uid || current?.token !== login.token) return "账号已更换，已停止";

    phase = "提交打卡";
    await post(ctx, login, "manual_sign", phase);

    phase = "复查打卡状态";
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const last = await post(ctx, login, "index", phase);
    if (checkinState(last) !== "今日已打卡") return "已提交，请在拼多多内确认";
    return ["打卡成功", summary(last)].filter(Boolean).join("\n");
  } catch (error) {
    const reason = error instanceof Error ? error.message : "脚本执行异常";
    const hint = phase === "复查打卡状态" ? "\n打卡已提交，请在拼多多内确认。" : "";
    return `${phase} · ${reason}${hint}`;
  }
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
    const login = readLogin(ctx);
    const captureOn = String(ctx.env?.CAPTURE || "false").trim().toLowerCase() === "true";
    const body = [
      `获取 CK：${captureOn ? "开启" : "关闭"}`,
      `本机登录信息：${login?.uid && login?.token ? "完整" : "不完整"}`,
      login?.updatedAt ? `更新时间：${new Date(login.updatedAt).toLocaleString("zh-CN", { hour12: false })}` : "",
    ].filter(Boolean).join("\n");
    log(body);
    return widget(body);
  }

  const body = await runCheckin(ctx);
  notify(ctx, body);
  if (mode === "manual") return widget(body);
}
