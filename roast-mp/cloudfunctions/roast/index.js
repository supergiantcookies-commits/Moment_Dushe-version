// 毒舌朋友圈 · 微信云开发云函数 roast
// 小程序 → 这个云函数 → 千问 / 智谱。和阿里云中转（proxy/aliyun-fc-index.mjs）做的事一样，区别是：
// 1. 走微信云开发，不需要自己的域名和 ICP 备案，真机也不用开“开发调试”；
// 2. 按微信用户（openid）每天计次，存在云数据库 usage 集合里，不再按 IP；
// 3. AI 写出来的文字先过一遍微信内容安全（msgSecCheck），没通过就不返回。
// 密钥只放在云函数的环境变量里（云开发控制台 → 云函数 → roast → 函数配置 → 环境变量），不写进代码：
//   DASHSCOPE_API_KEY  千问（必填）
//   ZHIPU_API_KEY      智谱（选填，千问出错时备用）
//   FREE_PER_DAY       每人每天可以解读几次（选填，默认 30，内测用；正式收费后改成 2 到 3）
const cloud = require("wx-server-sdk");
const https = require("https");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

const PROVIDERS = [
  { name: "qwen3.5-flash", url: "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
    keyEnv: "DASHSCOPE_API_KEY", extra: { enable_thinking: false } },
  { name: "glm-4.6v-flash", url: "https://open.bigmodel.cn/api/paas/v4/chat/completions",
    keyEnv: "ZHIPU_API_KEY", extra: { thinking: { type: "disabled" } } },
  { name: "glm-4.6v-flashx", url: "https://open.bigmodel.cn/api/paas/v4/chat/completions",
    keyEnv: "ZHIPU_API_KEY", extra: { thinking: { type: "disabled" } } },
];
const DEADLINE_MS = 50 * 1000; // 云函数超时在 config.json 里设成 60 秒
// 翻译、自动重写不算用户的次数，单独给一个宽一点的防刷上限
const LIMITS = { roast: () => Number(process.env.FREE_PER_DAY) || 30, extra: () => 100 };

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();
  // 自动重写 AI 腔（rewrite）和翻译一样，不占用户的解读次数，算在宽松的 extra 额度里
  const kind = event.kind === "translate" || event.kind === "rewrite" ? "extra" : "roast";
  const payload = event.payload;
  if (!OPENID) return fail(401, { type: "no_user", message: "请在微信里打开" });
  if (!payload || !Array.isArray(payload.messages)) return fail(400, { type: "bad_request", message: "bad json" });

  const left = await useQuota(OPENID, kind);
  if (left < 0) return fail(429, { type: "daily_limit", message: "今天的次数用完了" });

  // 截图先由小程序传到云存储，这里换回 base64 再发给模型
  if (event.imageFileID) {
    let dataUrl;
    try {
      const file = await cloud.downloadFile({ fileID: event.imageFileID });
      dataUrl = "data:image/jpeg;base64," + file.fileContent.toString("base64");
    } catch (e) {
      console.log("download failed", e.message);
      return fail(400, { type: "image_missing", message: "截图没传上来，再试一次" });
    }
    for (const m of payload.messages) {
      if (!Array.isArray(m.content)) continue;
      for (const part of m.content) if (part.type === "image_url" && part.image_url && part.image_url.url === "cloud-image") part.image_url.url = dataUrl;
    }
  }

  const res = await callModels(payload);
  if (res.statusCode !== 200) { await refund(OPENID, kind); return res; } // AI 没答出来，不扣次数

  // AI 输出过一遍微信文字安全审核（以前只靠模型平台自带的审核）
  const text = contentOf(res.data);
  if (text && !(await textIsSafe(OPENID, text))) {
    return fail(422, { type: "content_filtered", message: "这条解读没通过内容安全审核" });
  }
  return { statusCode: 200, data: res.data, left };
};

// 每人每天的次数：usage 集合里一条记录一个人一天，_id = openid_日期_类型
const quotaId = (openid, kind) => `${openid}_${new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10)}_${kind}`; // 北京时间的日期
async function refund(openid, kind) {
  try { await db.collection("usage").doc(quotaId(openid, kind)).update({ data: { n: db.command.inc(-1) } }); } catch (e) {}
}
async function useQuota(openid, kind) {
  const id = quotaId(openid, kind), day = id.split("_").slice(-2)[0];
  const col = db.collection("usage");
  const _ = db.command;
  const limit = LIMITS[kind]();
  for (let i = 0; i < 2; i++) {
    try {
      const r = await col.doc(id).update({ data: { n: _.inc(1), t: db.serverDate() } });
      if (r.stats.updated === 0) {
        await col.add({ data: { _id: id, openid, day, kind, n: 1, t: db.serverDate() } });
        return limit - 1;
      }
      const doc = await col.doc(id).get();
      return limit - doc.data.n;
    } catch (e) {
      // 集合还没建：自动建一个再试（也可以在云开发控制台手动建 usage 集合）
      if (/not exist|-502005/i.test(String(e.errCode || "") + e.message) && i === 0) {
        try { await db.createCollection("usage"); } catch (e2) {}
        continue;
      }
      // 同一秒两次请求都去 add 会撞 _id，按已存在处理
      if (/duplicate|-502001/i.test(String(e.errCode || "") + e.message) && i === 0) continue;
      console.log("quota error", e.errCode, e.message);
      return limit; // 计数出错时不拦用户
    }
  }
  return limit;
}

async function textIsSafe(openid, text) {
  try {
    const r = await cloud.openapi.security.msgSecCheck({ openid, scene: 2, version: 2, content: text.slice(0, 2500) });
    return !(r.result && r.result.suggest === "risky");
  } catch (e) {
    console.log("msgSecCheck error", e.errCode, e.message);
    return true; // 审核接口自己出错时放行，不影响正常使用；日志里能看到
  }
}

async function callModels(payload) {
  delete payload.stream; delete payload.thinking;
  const started = Date.now();
  const available = PROVIDERS.filter(p => process.env[p.keyEnv]);
  const attempts = [];
  let last = "";
  for (const p of available) {
    const remaining = DEADLINE_MS - (Date.now() - started);
    if (remaining < 3000) break;
    const body = { ...payload, model: p.name, ...p.extra };
    try {
      const r = await postJson(p.url, process.env[p.keyEnv], body, Math.max(5000, remaining));
      if (r.status >= 200 && r.status < 300) return { statusCode: 200, data: r.text, model: p.name };
      last = r.text;
      const code = extractCode(r.text);
      console.log(`model ${p.name} -> ${r.status} ${r.text.slice(0, 300)}`);
      attempts.push({ model: p.name, status: r.status, code });
      if (isContentFiltered(code, r.text)) return fail(422, { type: "content_filtered", message: "这张截图没通过内容审核", attempts });
    } catch (e) {
      attempts.push({ model: p.name, status: 504, code: e.code || e.name });
      console.log(`model ${p.name} -> ${e.code || e.name} ${e.message}`);
    }
  }
  const isQuota = x => /^(1113|AllocationQuota|Arrearage)/.test(String(x.code)) || x.status === 402;
  const busy = attempts.some(x => x.status === 429 && !isQuota(x));
  const quota = attempts.some(x => isQuota(x) || x.status === 403);
  const type = !available.length ? "no_key" : busy ? "busy" : quota ? "quota" : "upstream_error";
  return fail(busy ? 429 : 502, { type, message: last.slice(0, 300), attempts });
}

function postJson(url, key, body, timeoutMs) {
  return new Promise((resolve, reject) => {
    const data = Buffer.from(JSON.stringify(body));
    const req = https.request(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Content-Length": data.length, "Authorization": "Bearer " + key },
      timeout: timeoutMs,
    }, res => {
      const chunks = [];
      res.on("data", c => chunks.push(c));
      res.on("end", () => resolve({ status: res.statusCode, text: Buffer.concat(chunks).toString("utf8") }));
    });
    req.on("timeout", () => req.destroy(Object.assign(new Error("timeout"), { code: "Timeout" })));
    req.on("error", reject);
    req.end(data);
  });
}

function fail(statusCode, error) { return { statusCode, data: JSON.stringify({ error }) }; }
function contentOf(text) {
  try { const c = JSON.parse(text).choices[0].message.content; return typeof c === "string" ? c : JSON.stringify(c); } catch (e) { return ""; }
}
function extractCode(text) {
  try { const j = JSON.parse(text); return String((j.error && j.error.code) || j.code || ""); } catch (e) { return ""; }
}
function isContentFiltered(code, text) {
  return /data_inspection|DataInspection|^1301$/i.test(code) || /data_inspection_failed|contentFilter|敏感|不安全|inappropriate/i.test(text);
}
