/**
 * 道合运动数据同步服务（relay）
 * 令牌只放在托管平台的环境变量里，不要写入仓库或网站页面。
 *
 * 环境变量：
 *   GITHUB_TOKEN  具有 daohe-sports-data 读写权限
 *   GITHUB_REPO   默认 michaellefennel693-bit/daohe-sports-data
 *   TEAM_KEY      可选。若设置，请求需带头 X-Team-Key
 *
 * 接口：
 *   GET  /health
 *   GET  /api/state   读取全部共享数据
 *   PUT  /api/state   写入并提交到私有仓库（一次提交）
 */
const DEFAULT_REPO = "michaellefennel693-bit/daohe-sports-data";
const FILE_MAP = {
  team: "data/team.json",
  members: "data/members.json",
  games: "data/activities.json",
  signups: "data/signups.json",
  visits: "data/visits.json",
  invitations: "data/invitations.json",
  records: "data/ledger.json",
  fineRules: "data/fine-rules.json"
};

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,PUT,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Team-Key",
  "Access-Control-Max-Age": "86400"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS }
  });
}

function unauthorized() { return json({ error: "unauthorized" }, 401); }

function checkKey(req, env) {
  const need = (env.TEAM_KEY || "").trim();
  if (!need) return true;
  return req.headers.get("X-Team-Key") === need;
}

function ghHeaders(token) {
  return {
    Authorization: "Bearer " + token,
    Accept: "application/vnd.github+json",
    "User-Agent": "daohe-sports-relay",
    "X-GitHub-Api-Version": "2022-11-28"
  };
}

async function gh(token, path, opts = {}) {
  const res = await fetch("https://api.github.com" + path, {
    ...opts,
    headers: { ...ghHeaders(token), ...(opts.headers || {}) }
  });
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = { raw: text }; }
  if (!res.ok) {
    const err = new Error("github " + res.status);
    err.status = res.status;
    err.body = body;
    throw err;
  }
  return body;
}

function encodeUtf8Base64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin);
}

function checkinsFromSignups(signups) {
  return (signups || [])
    .filter((s) => s.kind === "game" && (s.checked || s.attend || s.leave))
    .map((s) => ({
      id: s.id,
      targetId: s.targetId,
      userId: s.userId,
      name: s.name,
      attend: s.attend || "",
      checked: !!s.checked,
      leave: !!s.leave,
      checkedAt: s.checkedAt || "",
      lateMin: s.lateMin || 0,
      dist: s.dist || 0
    }));
}

function finesFromRecords(records) {
  return (records || []).filter((r) => r.category === "罚款");
}

async function readState(env) {
  const repo = env.GITHUB_REPO || DEFAULT_REPO;
  const token = env.GITHUB_TOKEN;
  const out = {
    team: null,
    members: [],
    games: [],
    signups: [],
    visits: [],
    invitations: [],
    records: [],
    fineRules: null,
    lastPpt: null
  };
  await Promise.all(Object.entries(FILE_MAP).map(async ([key, path]) => {
    try {
      const file = await gh(token, `/repos/${repo}/contents/${path}`);
      const bin = atob(String(file.content || "").replace(/\n/g, ""));
      const jsonText = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
      out[key] = JSON.parse(jsonText);
    } catch (e) {
      if (e.status !== 404) throw e;
    }
  }));
  return out;
}

async function writeState(env, state) {
  const repo = env.GITHUB_REPO || DEFAULT_REPO;
  const token = env.GITHUB_TOKEN;
  const ref = await gh(token, `/repos/${repo}/git/ref/heads/main`);
  const parent = ref.object.sha;
  const commit = await gh(token, `/repos/${repo}/git/commits/${parent}`);
  const payload = {
    team: state.team || null,
    members: state.members || [],
    games: state.games || [],
    signups: state.signups || [],
    visits: state.visits || [],
    invitations: state.invitations || [],
    records: state.records || [],
    fineRules: state.fineRules || null
  };
  const extras = {
    "data/checkins.json": checkinsFromSignups(payload.signups),
    "data/fines.json": finesFromRecords(payload.records)
  };
  const blobs = [];
  for (const [key, path] of Object.entries(FILE_MAP)) {
    blobs.push({ path, content: JSON.stringify(payload[key] ?? (key === "team" || key === "fineRules" ? null : []), null, 2) + "\n" });
  }
  for (const [path, content] of Object.entries(extras)) {
    blobs.push({ path, content: JSON.stringify(content, null, 2) + "\n" });
  }
  const treeItems = [];
  for (const b of blobs) {
    const blob = await gh(token, `/repos/${repo}/git/blobs`, {
      method: "POST",
      body: JSON.stringify({ content: encodeUtf8Base64(b.content), encoding: "base64" })
    });
    treeItems.push({ path: b.path, mode: "100644", type: "blob", sha: blob.sha });
  }
  const tree = await gh(token, `/repos/${repo}/git/trees`, {
    method: "POST",
    body: JSON.stringify({ base_tree: commit.tree.sha, tree: treeItems })
  });
  const created = await gh(token, `/repos/${repo}/git/commits`, {
    method: "POST",
    body: JSON.stringify({
      message: "chore: sync 道合运动 site data",
      tree: tree.sha,
      parents: [parent]
    })
  });
  await gh(token, `/repos/${repo}/git/refs/heads/main`, {
    method: "PATCH",
    body: JSON.stringify({ sha: created.sha })
  });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (url.pathname === "/health") return json({ ok: true });
    if (!env.GITHUB_TOKEN) return json({ error: "server not configured" }, 500);
    if (!checkKey(req, env)) return unauthorized();
    try {
      if (req.method === "GET" && url.pathname === "/api/state") {
        return json(await readState(env));
      }
      if (req.method === "PUT" && url.pathname === "/api/state") {
        const state = await req.json();
        await writeState(env, state || {});
        return json({ ok: true });
      }
      return json({ error: "not found" }, 404);
    } catch (e) {
      return json({ error: "upstream failed", status: e.status || 500 }, 502);
    }
  }
};
