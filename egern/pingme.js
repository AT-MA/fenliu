// PingMe 每日签到与视频奖励 · Egern 原生版
// 基于 ZenmoFeiShi/Qx pingme.js v1.0.1（2026-12-22）适配。
// 账号参数与请求头只保存在 Egern 本机存储；请求只发往 api.pingmeapp.net。
function MD5(string) {
  function RotateLeft(lValue, iShiftBits) { return (lValue << iShiftBits) | (lValue >>> (32 - iShiftBits)); }
  function AddUnsigned(lX, lY) {
    const lX4 = lX & 0x40000000, lY4 = lY & 0x40000000, lX8 = lX & 0x80000000, lY8 = lY & 0x80000000;
    const lResult = (lX & 0x3FFFFFFF) + (lY & 0x3FFFFFFF);
    if (lX4 & lY4) return lResult ^ 0x80000000 ^ lX8 ^ lY8;
    if (lX4 | lY4) return (lResult & 0x40000000) ? (lResult ^ 0xC0000000 ^ lX8 ^ lY8) : (lResult ^ 0x40000000 ^ lX8 ^ lY8);
    return lResult ^ lX8 ^ lY8;
  }
  function F(x, y, z) { return (x & y) | ((~x) & z); }
  function G(x, y, z) { return (x & z) | (y & (~z)); }
  function H(x, y, z) { return x ^ y ^ z; }
  function I(x, y, z) { return y ^ (x | (~z)); }
  function FF(a, b, c, d, x, s, ac) { a = AddUnsigned(a, AddUnsigned(AddUnsigned(F(b, c, d), x), ac)); return AddUnsigned(RotateLeft(a, s), b); }
  function GG(a, b, c, d, x, s, ac) { a = AddUnsigned(a, AddUnsigned(AddUnsigned(G(b, c, d), x), ac)); return AddUnsigned(RotateLeft(a, s), b); }
  function HH(a, b, c, d, x, s, ac) { a = AddUnsigned(a, AddUnsigned(AddUnsigned(H(b, c, d), x), ac)); return AddUnsigned(RotateLeft(a, s), b); }
  function II(a, b, c, d, x, s, ac) { a = AddUnsigned(a, AddUnsigned(AddUnsigned(I(b, c, d), x), ac)); return AddUnsigned(RotateLeft(a, s), b); }
  function ConvertToWordArray(str) {
    const lMessageLength = str.length;
    const lNumberOfWords_temp1 = lMessageLength + 8;
    const lNumberOfWords_temp2 = (lNumberOfWords_temp1 - (lNumberOfWords_temp1 % 64)) / 64;
    const lNumberOfWords = (lNumberOfWords_temp2 + 1) * 16;
    const lWordArray = Array(lNumberOfWords - 1).fill(0);
    let lBytePosition = 0, lByteCount = 0;
    while (lByteCount < lMessageLength) {
      const lWordCount = (lByteCount - (lByteCount % 4)) / 4;
      lBytePosition = (lByteCount % 4) * 8;
      lWordArray[lWordCount] |= str.charCodeAt(lByteCount) << lBytePosition;
      lByteCount++;
    }
    const lWordCount = (lByteCount - (lByteCount % 4)) / 4;
    lBytePosition = (lByteCount % 4) * 8;
    lWordArray[lWordCount] |= 0x80 << lBytePosition;
    lWordArray[lNumberOfWords - 2] = lMessageLength << 3;
    lWordArray[lNumberOfWords - 1] = lMessageLength >>> 29;
    return lWordArray;
  }
  function WordToHex(lValue) {
    let WordToHexValue = '';
    for (let lCount = 0; lCount <= 3; lCount++) {
      const lByte = (lValue >>> (lCount * 8)) & 255;
      const WordToHexValue_temp = '0' + lByte.toString(16);
      WordToHexValue += WordToHexValue_temp.substr(WordToHexValue_temp.length - 2, 2);
    }
    return WordToHexValue;
  }
  const x = ConvertToWordArray(string);
  let a = 0x67452301, b = 0xEFCDAB89, c = 0x98BADCFE, d = 0x10325476;
  const S11 = 7, S12 = 12, S13 = 17, S14 = 22, S21 = 5, S22 = 9, S23 = 14, S24 = 20;
  const S31 = 4, S32 = 11, S33 = 16, S34 = 23, S41 = 6, S42 = 10, S43 = 15, S44 = 21;
  for (let k = 0; k < x.length; k += 16) {
    const AA = a, BB = b, CC = c, DD = d;
    a = FF(a,b,c,d,x[k+0],S11,0xD76AA478); d = FF(d,a,b,c,x[k+1],S12,0xE8C7B756); c = FF(c,d,a,b,x[k+2],S13,0x242070DB); b = FF(b,c,d,a,x[k+3],S14,0xC1BDCEEE);
    a = FF(a,b,c,d,x[k+4],S11,0xF57C0FAF); d = FF(d,a,b,c,x[k+5],S12,0x4787C62A); c = FF(c,d,a,b,x[k+6],S13,0xA8304613); b = FF(b,c,d,a,x[k+7],S14,0xFD469501);
    a = FF(a,b,c,d,x[k+8],S11,0x698098D8); d = FF(d,a,b,c,x[k+9],S12,0x8B44F7AF); c = FF(c,d,a,b,x[k+10],S13,0xFFFF5BB1); b = FF(b,c,d,a,x[k+11],S14,0x895CD7BE);
    a = FF(a,b,c,d,x[k+12],S11,0x6B901122); d = FF(d,a,b,c,x[k+13],S12,0xFD987193); c = FF(c,d,a,b,x[k+14],S13,0xA679438E); b = FF(b,c,d,a,x[k+15],S14,0x49B40821);
    a = GG(a,b,c,d,x[k+1],S21,0xF61E2562); d = GG(d,a,b,c,x[k+6],S22,0xC040B340); c = GG(c,d,a,b,x[k+11],S23,0x265E5A51); b = GG(b,c,d,a,x[k+0],S24,0xE9B6C7AA);
    a = GG(a,b,c,d,x[k+5],S21,0xD62F105D); d = GG(d,a,b,c,x[k+10],S22,0x02441453); c = GG(c,d,a,b,x[k+15],S23,0xD8A1E681); b = GG(b,c,d,a,x[k+4],S24,0xE7D3FBC8);
    a = GG(a,b,c,d,x[k+9],S21,0x21E1CDE6); d = GG(d,a,b,c,x[k+14],S22,0xC33707D6); c = GG(c,d,a,b,x[k+3],S23,0xF4D50D87); b = GG(b,c,d,a,x[k+8],S24,0x455A14ED);
    a = GG(a,b,c,d,x[k+13],S21,0xA9E3E905); d = GG(d,a,b,c,x[k+2],S22,0xFCEFA3F8); c = GG(c,d,a,b,x[k+7],S23,0x676F02D9); b = GG(b,c,d,a,x[k+12],S24,0x8D2A4C8A);
    a = HH(a,b,c,d,x[k+5],S31,0xFFFA3942); d = HH(d,a,b,c,x[k+8],S32,0x8771F681); c = HH(c,d,a,b,x[k+11],S33,0x6D9D6122); b = HH(b,c,d,a,x[k+14],S34,0xFDE5380C);
    a = HH(a,b,c,d,x[k+1],S31,0xA4BEEA44); d = HH(d,a,b,c,x[k+4],S32,0x4BDECFA9); c = HH(c,d,a,b,x[k+7],S33,0xF6BB4B60); b = HH(b,c,d,a,x[k+10],S34,0xBEBFBC70);
    a = HH(a,b,c,d,x[k+13],S31,0x289B7EC6); d = HH(d,a,b,c,x[k+0],S32,0xEAA127FA); c = HH(c,d,a,b,x[k+3],S33,0xD4EF3085); b = HH(b,c,d,a,x[k+6],S34,0x04881D05);
    a = HH(a,b,c,d,x[k+9],S31,0xD9D4D039); d = HH(d,a,b,c,x[k+12],S32,0xE6DB99E5); c = HH(c,d,a,b,x[k+15],S33,0x1FA27CF8); b = HH(b,c,d,a,x[k+2],S34,0xC4AC5665);
    a = II(a,b,c,d,x[k+0],S41,0xF4292244); d = II(d,a,b,c,x[k+7],S42,0x432AFF97); c = II(c,d,a,b,x[k+14],S43,0xAB9423A7); b = II(b,c,d,a,x[k+5],S44,0xFC93A039);
    a = II(a,b,c,d,x[k+12],S41,0x655B59C3); d = II(d,a,b,c,x[k+3],S42,0x8F0CCC92); c = II(c,d,a,b,x[k+10],S43,0xFFEFF47D); b = II(b,c,d,a,x[k+1],S44,0x85845DD1);
    a = II(a,b,c,d,x[k+8],S41,0x6FA87E4F); d = II(d,a,b,c,x[k+15],S42,0xFE2CE6E0); c = II(c,d,a,b,x[k+6],S43,0xA3014314); b = II(b,c,d,a,x[k+13],S44,0x4E0811A1);
    a = II(a,b,c,d,x[k+4],S41,0xF7537E82); d = II(d,a,b,c,x[k+11],S42,0xBD3AF235); c = II(c,d,a,b,x[k+2],S43,0x2AD7D2BB); b = II(b,c,d,a,x[k+9],S44,0xEB86D391);
    a = AddUnsigned(a,AA); b = AddUnsigned(b,BB); c = AddUnsigned(c,CC); d = AddUnsigned(d,DD);
  }
  return (WordToHex(a) + WordToHex(b) + WordToHex(c) + WordToHex(d)).toLowerCase();
}



const NAME = "PingMe";
const STORE_KEY = "pingme_egern_accounts_v1";
const INVITER_KEY = "pingme_egern_inviter";
const SECRET = "0fOiukQq7jXZV2GRi9LGlO";
const HOST = "https://api.pingmeapp.net/app/";
const VIDEO_COUNT = 5;
const VIDEO_GAP_MS = 30000;

function log(text) {
  try { console.log("[PingMe·Egern] " + text); } catch (_) {}
}
function notify(ctx, subtitle, body) {
  log((subtitle ? subtitle + "：" : "") + (body || ""));
  try { ctx.notify({ title: NAME, subtitle, body: body || "" }); } catch (_) {}
}
function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
function decode(value) {
  try { return decodeURIComponent(String(value || "")); } catch (_) { return String(value || ""); }
}
function parseParams(text) {
  const result = {};
  for (const pair of String(text || "").split("&")) {
    if (!pair) continue;
    const i = pair.indexOf("=");
    if (i > 0) result[pair.slice(0, i)] = pair.slice(i + 1);
  }
  return result;
}
function loadStore(ctx) {
  try { return ctx.storage.getJSON(STORE_KEY) || {}; } catch (_) { return {}; }
}
function saveStore(ctx, store) { ctx.storage.setJSON(STORE_KEY, store); }
function accountId(raw) {
  return MD5((raw.callpin || "") + "|" + (raw.uniquedeviceid || "")).slice(0, 12);
}
function errorText(error) {
  return (error && (error.error || error.message)) || String(error || "未知错误");
}

function captureHeaders(headers) {
  const out = {};
  const add = (name, value) => {
    if (!name || value === undefined || value === null || value === "") return;
    out[String(name)] = Array.isArray(value) ? value.join(", ") : String(value);
  };
  try {
    if (headers && typeof headers.entries === "function") {
      for (const [name, value] of headers.entries()) add(name, value);
    }
  } catch (_) {}
  try {
    if (!Object.keys(out).length && headers && typeof headers.forEach === "function") {
      headers.forEach((value, name) => add(name, value));
    }
  } catch (_) {}
  try {
    if (!Object.keys(out).length && headers && typeof headers.keys === "function") {
      for (const name of headers.keys()) add(name, headers.get(name));
    }
  } catch (_) {}
  if (!Object.keys(out).length && headers && typeof headers === "object") {
    for (const name of Object.keys(headers)) add(name, headers[name]);
  }
  // Headers 对象不保证可枚举，至少补齐常见请求头。
  for (const name of [
    "User-Agent", "Accept", "Accept-Language", "Accept-Encoding",
    "Content-Type", "Connection", "Referer", "Origin",
  ]) {
    if (!Object.keys(out).some((key) => key.toLowerCase() === name.toLowerCase())) {
      try { add(name, headers?.get?.(name)); } catch (_) {}
    }
  }
  return out;
}

async function requestParams(ctx) {
  const url = String(ctx.request?.url || "");
  const query = url.includes("?") ? url.split("?")[1].split("#")[0] : "";
  const raw = parseParams(query);
  let bodyText = null;
  if ((!raw.callpin || !raw.uniquedeviceid || !raw.email) && ctx.request?.body) {
    try {
      bodyText = await ctx.request.text();
      Object.assign(raw, parseParams(bodyText));
    } catch (error) {
      log("读取请求体失败：" + errorText(error));
    }
  }
  return { raw, bodyText };
}

async function captureRequest(ctx) {
  const { raw, bodyText } = await requestParams(ctx);
  try {
    if (!raw.callpin || !raw.uniquedeviceid || !raw.email) {
      throw new Error("缺少账号、设备或邮箱参数");
    }
    const headers = captureHeaders(ctx.request.headers);
    const ua = Object.entries(headers)
      .find(([name]) => name.toLowerCase() === "user-agent")?.[1] || "";
    const store = loadStore(ctx);
    const id = accountId(raw);
    const previous = store[id];
    const stableRaw = { ...raw };
    delete stableRaw.sign;
    delete stableRaw.signDate;
    const signature = MD5(JSON.stringify({ raw: stableRaw, headers }));
    const changed = !previous || previous.signature !== signature;

    store[id] = {
      ...(previous || {}),
      raw,
      headers,
      ua,
      label: decode(raw.email),
      signature,
      updatedAt: Date.now(),
    };
    saveStore(ctx, store);
    if (changed) {
      notify(ctx, previous ? "CK 已更新" : "CK 已获取",
        `${store[id].label}\n账号数：${Object.keys(store).length}`);
    } else {
      log("CK 无变化，已静默更新时间");
    }
  } catch (error) {
    notify(ctx, "CK 获取失败", errorText(error) + "\n请打开 PingMe「我的」页，等待余额加载完成");
  }
  // 读过请求体时原样回填，避免影响 App 原请求。
  return bodyText === null ? undefined : { body: bodyText };
}

async function captureResponse(ctx) {
  let bodyText = null;
  try {
    bodyText = await ctx.response.text();
    const obj = JSON.parse(bodyText || "{}");
    const code = obj?.result?.inviteCode;
    if (code) {
      const { raw } = await requestParams(ctx);
      if (raw.callpin && raw.uniquedeviceid) {
        const store = loadStore(ctx);
        const id = accountId(raw);
        if (store[id] && store[id].inviteCode !== code) {
          store[id].inviteCode = code;
          saveStore(ctx, store);
        }
      }
      if (ctx.storage.get(INVITER_KEY) !== code) {
        ctx.storage.set(INVITER_KEY, code);
        notify(ctx, "邀请码已保存", "允许绑定邀请人的账号会在任务中自动回填");
      }
    }
  } catch (error) {
    log("邀请码解析失败：" + errorText(error));
  }
  return bodyText === null ? undefined : { body: bodyText };
}

function signDate() {
  const d = new Date();
  const z = (n) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${z(d.getUTCMonth() + 1)}-${z(d.getUTCDate())} ` +
    `${z(d.getUTCHours())}:${z(d.getUTCMinutes())}:${z(d.getUTCSeconds())}`;
}
function signedParams(account, extra) {
  const params = {};
  for (const [key, value] of Object.entries(account.raw || {})) {
    if (key !== "sign" && key !== "signDate") params[key] = decode(value);
  }
  Object.assign(params, extra || {});
  params.signDate = signDate();
  const plain = Object.keys(params).sort().map((key) => `${key}=${params[key]}`).join("&");
  params.sign = MD5(plain + SECRET);
  return params;
}
function requestHeaders(account) {
  const headers = {};
  for (const [name, value] of Object.entries(account.headers || {})) {
    const lower = name.toLowerCase();
    if (!["content-length", "host", ":authority", ":method", ":path", ":scheme", "cookie"].includes(lower)) {
      headers[name] = value;
    }
  }
  headers.Host = "api.pingmeapp.net";
  headers.Accept = "application/json";
  if (!Object.keys(headers).some((name) => name.toLowerCase() === "user-agent")) {
    headers["User-Agent"] = account.ua || "PingMe/1.9.4 Alamofire/5.11.2";
  }
  return headers;
}

async function apiRequest(ctx, account, path, extra) {
  const params = signedParams(account, extra);
  const query = Object.entries(params)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join("&");
  const options = {
    headers: requestHeaders(account),
    timeout: 20000,
    redirect: "follow",
    credentials: "omit",
  };
  const policy = account.policy === "direct"
    ? "DIRECT"
    : String(ctx.env?.PROXY_POLICY || "").trim();
  if (policy) options.policy = policy;

  const response = await ctx.http.get(HOST + path + "?" + query, options);
  const body = await response.text();
  let obj;
  try { obj = JSON.parse(body || "{}"); }
  catch (_) { throw new Error(`HTTP ${response.status}，响应不是 JSON`); }
  if (response.status !== 200) throw new Error(`HTTP ${response.status}`);
  if (obj.retcode !== undefined && obj.retcode !== 0) {
    const error = new Error(obj.retmsg || "业务请求失败");
    error.code = obj.retcode;
    throw error;
  }
  return obj.result !== undefined ? obj.result : obj;
}

async function balance(ctx, id, account, store) {
  try {
    return await apiRequest(ctx, account, "queryBalanceAndBonus");
  } catch (error) {
    if (error.code !== 100008 || account.policy === "direct") throw error;
    account.policy = "direct";
    store[id].policy = "direct";
    saveStore(ctx, store);
    return apiRequest(ctx, account, "queryBalanceAndBonus");
  }
}
function amount(result, fallback) {
  if (result?.bonus !== undefined) return result.bonus;
  if (result?.checkinbonus !== undefined) return result.checkinbonus;
  if (result?.videobonus !== undefined) return result.videobonus;
  return fallback;
}

async function executeAccount(ctx, id, account, store) {
  const label = account.label || id;
  const messages = [];
  const before = await balance(ctx, id, account, store);
  messages.push(`出口：${account.policy === "direct" ? "直连" : (ctx.env?.PROXY_POLICY ? "代理策略 " + ctx.env.PROXY_POLICY : "按分流规则")}`);
  messages.push(`余额：${before.balance} Coins`);

  if (before.isallowcheckin) {
    try {
      const result = await apiRequest(ctx, account, "checkIn");
      messages.push(`签到：成功，+${amount(result, before.checkinbonus)} Coins`);
    } catch (error) {
      messages.push(`签到：${errorText(error)}`);
    }
  } else {
    messages.push(`签到：${before.notallowcheckinreason || "今日已完成"}`);
  }

  let videoOK = 0;
  let videoCoins = 0;
  if (before.isallowvideobonus === false) {
    messages.push(`视频：${before.notallowvideobonusreason || "当前不可领取，跳过无效请求"}`);
  } else {
    for (let i = 1; i <= VIDEO_COUNT; i++) {
      try {
        const result = await apiRequest(ctx, account, "videoBonus");
        const value = Number(amount(result, before.videobonus)) || 0;
        videoOK++;
        videoCoins += value;
        messages.push(`视频 ${i}/${VIDEO_COUNT}：+${value} Coins`);
      } catch (error) {
        messages.push(`视频 ${i}/${VIDEO_COUNT}：${errorText(error)}`);
        break;
      }
      if (i < VIDEO_COUNT) await sleep(VIDEO_GAP_MS);
    }
  }
  messages.push(`视频合计：成功 ${videoOK}/${VIDEO_COUNT}，+${videoCoins.toFixed(4)} Coins`);

  const inviter = ctx.storage.get(INVITER_KEY) || "";
  if (before.canSetInviter && inviter && inviter !== account.inviteCode) {
    try {
      await apiRequest(ctx, account, "setInviter", { inviteCode: inviter });
      messages.push("邀请码：回填成功");
    } catch (error) {
      messages.push(`邀请码：${errorText(error)}`);
    }
  }

  try {
    const after = await apiRequest(ctx, account, "queryBalanceAndBonus");
    const delta = Number(after.balance) - Number(before.balance);
    messages.push(`最新余额：${after.balance} Coins（${delta >= 0 ? "+" : ""}${delta.toFixed(4)}）`);
  } catch (error) {
    messages.push(`最新余额：查询失败（${errorText(error)}）`);
  }
  return `${label}\n${messages.join("\n")}`;
}

async function runTask(ctx) {
  const store = loadStore(ctx);
  const ids = Object.keys(store);
  if (!ids.length) {
    return "需要重新获取 CK\n打开 PingMe「我的」页，等待余额加载完成";
  }
  const output = [];
  for (let i = 0; i < ids.length; i++) {
    const account = store[ids[i]];
    try {
      output.push(await executeAccount(ctx, ids[i], account, store));
    } catch (error) {
      const exit = account.policy === "direct" ? "直连" : (ctx.env?.PROXY_POLICY ? "代理策略 " + ctx.env.PROXY_POLICY : "按分流规则");
      const reason = error && error.code
        ? `请求失败（retcode ${error.code}）：${errorText(error)}`
        : `网络请求失败：${errorText(error)}（检查 Egern 运行状态与节点/策略，非 CK 失效）`;
      output.push(`${account.label || ids[i]}\n出口：${exit}\n${reason}`);
    }
    if (i + 1 < ids.length) await sleep(3000);
  }
  return output.join("\n——————\n");
}

function widget(body) {
  return {
    type: "widget",
    children: [
      { type: "text", text: "PingMe 签到+视频奖励", font: { size: "headline", weight: "semibold" } },
      { type: "text", text: body, font: { size: "body" } },
    ],
  };
}
function maskEmail(label) {
  const text = String(label || "");
  const at = text.indexOf("@");
  if (at <= 1) return text;
  return text.slice(0, 1) + "***" + text.slice(at);
}

export default async function(ctx) {
  const mode = String(ctx.env?.MODE || "").toLowerCase();
  if (mode === "capture" || (ctx.request && !ctx.response)) return captureRequest(ctx);
  if (mode === "response" || ctx.response) return captureResponse(ctx);

  if (mode === "status") {
    const store = loadStore(ctx);
    const accounts = Object.values(store);
    const body = accounts.length
      ? [
          `已保存账号：${accounts.length} 个`,
          ...accounts.map((account) =>
            `${maskEmail(account.label)} · ${account.policy === "direct" ? "直连" : "按规则/代理"} · ` +
            `${account.updatedAt ? new Date(account.updatedAt).toLocaleString("zh-CN", { hour12: false }) : "时间未知"}`),
          `邀请码：${ctx.storage.get(INVITER_KEY) ? "已保存" : "未保存"}`,
        ].join("\n")
      : "还没有 CK。打开 PingMe「我的」页，等待余额加载完成。";
    log(body);
    return widget(body);
  }

  const body = await runTask(ctx);
  notify(ctx, mode === "manual" ? "手动执行完成" : "执行完成", body);
  if (mode === "manual") return widget(body);
}
