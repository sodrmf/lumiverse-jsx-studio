// src/shared/types.ts
var FORMAT_VERSION = 1;
var LIMITS = {
  maxCodeBytes: 1024 * 1024,
  // 컴포넌트당 JSX 코드 1MB
  maxTextBytes: 64 * 1024,
  // 지침/미리보기 각 64KB
  maxComponents: 200,
  maxTotalBytes: 24 * 1024 * 1024
};
var NAME_RE = /^[A-Z][A-Za-z0-9_]{0,63}$/;
function defaultSettings() {
  return {
    promptInjection: true,
    allowExternalMedia: true,
    allowActionsOnPastTurns: false,
    confirmBeforeSend: false,
    windowZIndex: 4e3,
    showLauncher: false,
    hideRawCalls: true
  };
}
function emptyState() {
  return { version: FORMAT_VERSION, components: [], windows: {}, settings: defaultSettings() };
}
function newId() {
  const r = () => Math.random().toString(36).slice(2, 8);
  return "c_" + Date.now().toString(36) + r();
}
function hashString(str2) {
  let h1 = 3735928559;
  let h2 = 1103547991;
  for (let i = 0; i < str2.length; i++) {
    const ch = str2.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ h1 >>> 16, 2246822507) ^ Math.imul(h2 ^ h2 >>> 13, 3266489909);
  h2 = Math.imul(h2 ^ h2 >>> 16, 2246822507) ^ Math.imul(h1 ^ h1 >>> 13, 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36) + "_" + str2.length.toString(36);
}
function utf8Length(s) {
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 128) n += 1;
    else if (c < 2048) n += 2;
    else if (c >= 55296 && c <= 56319 && i + 1 < s.length) {
      const d = s.charCodeAt(i + 1);
      if (d >= 56320 && d <= 57343) {
        n += 4;
        i++;
      } else n += 3;
    } else n += 3;
  }
  return n;
}
function formatBytes(b) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(2)} KB`;
  return `${(b / 1024 / 1024).toFixed(2)} MB`;
}
function validateName(name) {
  if (!name) return "\uC774\uB984\uC744 \uC785\uB825\uD558\uC138\uC694.";
  if (!NAME_RE.test(name))
    return "\uC774\uB984\uC740 \uB300\uBB38\uC790\uB85C \uC2DC\uC791\uD558\uB294 \uC601\uBB38/\uC22B\uC790/\uBC11\uC904(\uCD5C\uB300 64\uC790)\uC774\uC5B4\uC57C \uD569\uB2C8\uB2E4. \uC608: StatusPanel";
  return null;
}
function str(v, d = "") {
  return typeof v === "string" ? v : d;
}
function bool(v, d) {
  return typeof v === "boolean" ? v : d;
}
function num(v, d) {
  return typeof v === "number" && isFinite(v) ? v : d;
}
function sanitizeComponent(raw, forceUntrusted = false) {
  if (!raw || typeof raw !== "object") return null;
  const name = str(raw.name);
  if (validateName(name)) return null;
  const ins = raw.instructions || {};
  const st = raw.settings || {};
  const rm = st.renderMode === "window" || st.renderMode === "both" ? st.renderMode : "inline";
  const ip = st.inlinePosition === "top" || st.inlinePosition === "bottom" ? st.inlinePosition : "custom";
  const code = str(raw.code);
  const c = {
    id: str(raw.id) && /^[A-Za-z0-9_\-]{1,80}$/.test(raw.id) ? raw.id : newId(),
    name,
    enabled: bool(raw.enabled, true),
    characterIds: Array.isArray(raw.characterIds) ? raw.characterIds.filter((x) => typeof x === "string").slice(0, 500) : null,
    code,
    previewCode: str(raw.previewCode, `<${name} />`),
    instructions: {
      condition: str(ins.condition),
      data: str(ins.data),
      position: str(ins.position),
      injectExample: bool(ins.injectExample, false)
    },
    settings: {
      renderMode: rm,
      inlinePosition: ip,
      followLatest: bool(st.followLatest, true),
      injectPrompt: bool(st.injectPrompt, true),
      designWidth: Math.min(1200, Math.max(200, Math.round(num(st.designWidth, 420))))
    },
    trusted: forceUntrusted ? false : bool(raw.trusted, false),
    trustedHash: forceUntrusted ? null : typeof raw.trustedHash === "string" ? raw.trustedHash : null,
    createdAt: num(raw.createdAt, Date.now()),
    updatedAt: num(raw.updatedAt, Date.now())
  };
  return c;
}
function sanitizeWin(raw) {
  if (!raw || typeof raw !== "object") return null;
  const rect = (r) => r && typeof r === "object" ? { x: num(r.x, 20), y: num(r.y, 60), w: Math.max(120, num(r.w, 360)), h: Math.max(80, num(r.h, 420)) } : null;
  const base = rect(raw);
  return {
    ...base,
    open: bool(raw.open, false),
    minimized: bool(raw.minimized, false),
    maximized: bool(raw.maximized, false),
    prev: rect(raw.prev),
    followLatest: typeof raw.followLatest === "boolean" ? raw.followLatest : null,
    scale: bool(raw.scale, true)
  };
}
function sanitizeState(raw) {
  const warnings = [];
  const st = emptyState();
  if (!raw || typeof raw !== "object") return { state: st, warnings };
  const s = raw.settings || {};
  const d = defaultSettings();
  st.settings = {
    promptInjection: bool(s.promptInjection, d.promptInjection),
    allowExternalMedia: bool(s.allowExternalMedia, d.allowExternalMedia),
    allowActionsOnPastTurns: bool(s.allowActionsOnPastTurns, d.allowActionsOnPastTurns),
    confirmBeforeSend: bool(s.confirmBeforeSend, d.confirmBeforeSend),
    windowZIndex: Math.min(2147483e3, Math.max(1, Math.floor(num(s.windowZIndex, d.windowZIndex)))),
    showLauncher: bool(s.showLauncher, d.showLauncher),
    hideRawCalls: bool(s.hideRawCalls, d.hideRawCalls)
  };
  const names = /* @__PURE__ */ new Set();
  const ids = /* @__PURE__ */ new Set();
  for (const rc of Array.isArray(raw.components) ? raw.components : []) {
    const c = sanitizeComponent(rc);
    if (!c) {
      warnings.push("\uC720\uD6A8\uD558\uC9C0 \uC54A\uC740 \uCEF4\uD3EC\uB10C\uD2B8 \uD56D\uBAA9\uC744 \uAC74\uB108\uB6F0\uC5C8\uC2B5\uB2C8\uB2E4.");
      continue;
    }
    const key = c.name.toLowerCase();
    if (names.has(key) || ids.has(c.id)) {
      warnings.push(`\uC911\uBCF5\uB41C \uC774\uB984/ID(${c.name})\uB97C \uAC74\uB108\uB6F0\uC5C8\uC2B5\uB2C8\uB2E4.`);
      continue;
    }
    names.add(key);
    ids.add(c.id);
    st.components.push(c);
  }
  if (raw.windows && typeof raw.windows === "object") {
    for (const k of Object.keys(raw.windows)) {
      if (!ids.has(k)) continue;
      const w = sanitizeWin(raw.windows[k]);
      if (w) st.windows[k] = w;
    }
  }
  return { state: st, warnings };
}
function validateStateForSave(st) {
  const errs = [];
  if (st.components.length > LIMITS.maxComponents) errs.push(`\uCEF4\uD3EC\uB10C\uD2B8\uB294 \uCD5C\uB300 ${LIMITS.maxComponents}\uAC1C\uAE4C\uC9C0 \uC800\uC7A5\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.`);
  const names = /* @__PURE__ */ new Set();
  const ids = /* @__PURE__ */ new Set();
  let total = 0;
  for (const c of st.components) {
    const nameErr = validateName(c.name);
    if (nameErr) errs.push(`${c.name || "(\uC774\uB984 \uC5C6\uC74C)"}: ${nameErr}`);
    if (names.has(c.name.toLowerCase())) errs.push(`\uC774\uB984\uC774 \uC911\uBCF5\uB429\uB2C8\uB2E4: ${c.name}`);
    if (ids.has(c.id)) errs.push(`ID\uAC00 \uC911\uBCF5\uB429\uB2C8\uB2E4: ${c.id}`);
    names.add(c.name.toLowerCase());
    ids.add(c.id);
    const cb = utf8Length(c.code);
    total += cb + utf8Length(c.previewCode) + utf8Length(c.instructions.condition + c.instructions.data + c.instructions.position);
    if (cb > LIMITS.maxCodeBytes) errs.push(`${c.name}: JSX \uCF54\uB4DC\uAC00 ${formatBytes(LIMITS.maxCodeBytes)}\uB97C \uCD08\uACFC\uD569\uB2C8\uB2E4.`);
    for (const k of ["condition", "data", "position"]) {
      if (utf8Length(c.instructions[k]) > LIMITS.maxTextBytes) errs.push(`${c.name}: \uC9C0\uCE68(${k})\uC774 \uB108\uBB34 \uAE41\uB2C8\uB2E4.`);
    }
  }
  if (total > LIMITS.maxTotalBytes) errs.push("\uC804\uCCB4 \uB370\uC774\uD130\uAC00 \uB108\uBB34 \uD07D\uB2C8\uB2E4.");
  return errs;
}
var INJECTION_MARKER = "<jsx_studio>";
function appliesToCharacter(c, characterId) {
  if (!c.enabled) return false;
  if (c.characterIds === null) return true;
  if (!characterId) return false;
  return c.characterIds.includes(characterId);
}
function showsPositionInstruction(c) {
  return c.settings.renderMode !== "window" && c.settings.inlinePosition === "custom";
}
function buildComponentBlock(c) {
  const ins = c.instructions;
  const parts = [`<component name="${c.name}">`];
  parts.push(`<output_condition>
${ins.condition.trim() || "(none specified \u2014 output whenever it fits the scene)"}
</output_condition>`);
  parts.push(`<data_rules>
${ins.data.trim() || "(none specified)"}
</data_rules>`);
  if (showsPositionInstruction(c) && ins.position.trim()) {
    parts.push(`<placement>
${ins.position.trim()}
</placement>`);
  }
  if (ins.injectExample && c.previewCode.trim()) {
    parts.push(`<call_format_example>
${c.previewCode.trim()}
</call_format_example>`);
  }
  parts.push("</component>");
  return parts.join("\n");
}
var HEADER = [
  INJECTION_MARKER,
  "Rich UI components can be embedded in a reply as JSX-style tags. Process every component below strictly in this order:",
  "1) Decide whether its <output_condition> is met. If it is NOT met, do not output that component at all \u2014 a <placement> rule never overrides this.",
  "2) If it is met, generate the data and check it against <data_rules> (types, structure, value ranges, consistency with earlier turns).",
  "3) Only then write the tag at the position given by <placement> (if no placement is given, put it where it reads most naturally).",
  'Tag syntax: <Name text="..." count={3} flag={true} nothing={null} obj={{ key: "value", list: [1, 2] }} />. Use literal values only (strings, numbers, true/false/null, objects, arrays). Never use functions, variables, expressions, spreads or comments inside a tag. Write each tag exactly once per output, self-closing, and never inside a code block.'
].join("\n");
function buildInjectionText(components, globalOn = true) {
  if (!globalOn) return null;
  const seen = /* @__PURE__ */ new Set();
  const blocks = [];
  for (const c of components) {
    if (!c.enabled || !c.settings.injectPrompt) continue;
    const ins = c.instructions;
    if (!ins.condition.trim() && !ins.data.trim() && !(showsPositionInstruction(c) && ins.position.trim())) continue;
    const b = buildComponentBlock(c);
    const key = hashString(b);
    if (seen.has(key)) continue;
    seen.add(key);
    blocks.push(b);
  }
  if (!blocks.length) return null;
  return `${HEADER}

${blocks.join("\n\n")}
</jsx_studio>`;
}

// src/backend/index.ts
var STATE_PATH = "state.json";
var BACKUP_PATH = "state.backup.json";
var memory = /* @__PURE__ */ new Map();
var cache = /* @__PURE__ */ new Map();
var log = (level, ...a) => {
  try {
    const l = spindle && spindle.log;
    if (l && typeof l[level] === "function") l[level](...a);
  } catch {
  }
};
var errMsg = (e) => e && e.message ? String(e.message) : String(e);
var errCode = (e) => /permission|denied|not granted/i.test(errMsg(e)) ? "PERMISSION_DENIED" : e && e.code || "ERROR";
var preferred = /* @__PURE__ */ new Map();
function available() {
  const k = [];
  if (spindle && spindle.userStorage) k.push("user");
  if (spindle && spindle.storage) k.push("extension");
  return k;
}
function withTimeout(p, ms = 6e3) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("\uC800\uC7A5\uC18C \uC751\uB2F5 \uC2DC\uAC04 \uCD08\uACFC")), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      }
    );
  });
}
function getJsonFrom(kind, path, userId) {
  return kind === "user" ? spindle.userStorage.getJson(path, { fallback: null, userId }) : spindle.storage.getJson(path, { fallback: null });
}
function setJsonTo(kind, path, value, userId) {
  return kind === "user" ? spindle.userStorage.setJson(path, value, { indent: 0, userId }) : spindle.storage.setJson(path, value, { indent: 0 });
}
async function readDoc(userId) {
  const warnings = [];
  for (const kind of available()) {
    let raw = null;
    try {
      raw = await withTimeout(getJsonFrom(kind, STATE_PATH, userId));
    } catch (e) {
      warnings.push(`${kind === "user" ? "\uC0AC\uC6A9\uC790" : "\uD655\uC7A5 \uACF5\uC6A9"} \uC800\uC7A5\uC18C \uC77D\uAE30 \uC2E4\uD328: ${errMsg(e)}`);
      try {
        raw = await withTimeout(getJsonFrom(kind, BACKUP_PATH, userId));
        if (raw) warnings.push("\uBC31\uC5C5 \uD30C\uC77C\uC5D0\uC11C \uBCF5\uAD6C\uD588\uC2B5\uB2C8\uB2E4.");
      } catch {
        raw = null;
      }
    }
    if (raw && typeof raw === "object") {
      const { state, warnings: w2 } = sanitizeState(raw.state);
      warnings.push(...w2);
      preferred.set(userId, kind);
      return { doc: { rev: Number.isFinite(raw.rev) ? raw.rev : 1, state }, warnings, kind };
    }
  }
  const m = memory.get(userId);
  if (m) return { doc: m, warnings, kind: "memory" };
  return { doc: null, warnings, kind: preferred.get(userId) || available()[0] || "memory" };
}
async function writeDoc(userId, doc, prev) {
  const order = available();
  const pref = preferred.get(userId);
  if (pref && order.includes(pref)) order.sort((a, b) => a === pref ? -1 : b === pref ? 1 : 0);
  let lastErr = null;
  for (const kind of order) {
    try {
      if (prev) {
        try {
          await withTimeout(setJsonTo(kind, BACKUP_PATH, { format: FORMAT_VERSION, rev: prev.rev, state: prev.state }, userId));
        } catch (e) {
          log("warn", "\uBC31\uC5C5 \uC800\uC7A5 \uC2E4\uD328(\uACC4\uC18D \uC9C4\uD589):", errMsg(e));
        }
      }
      await withTimeout(setJsonTo(kind, STATE_PATH, { format: FORMAT_VERSION, rev: doc.rev, state: doc.state }, userId));
      preferred.set(userId, kind);
      return kind;
    } catch (e) {
      lastErr = e;
      log("warn", `${kind} \uC800\uC7A5\uC18C \uC4F0\uAE30 \uC2E4\uD328:`, errMsg(e));
    }
  }
  if (order.length) throw lastErr || new Error("\uC800\uC7A5\uC18C\uC5D0 \uC4F0\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4.");
  memory.set(userId, doc);
  return "memory";
}
async function getDoc(userId, fresh = false) {
  const c = cache.get(userId);
  if (!fresh && c && Date.now() - c.at < 2500) return c.doc;
  const { doc } = await readDoc(userId);
  const d = doc || { rev: 0, state: emptyState() };
  cache.set(userId, { doc: d, at: Date.now() });
  return d;
}
function send(userId, sessionId, msg) {
  try {
    void sessionId;
    spindle.sendToFrontend(msg, userId);
  } catch (e) {
    log("warn", "sendToFrontend \uC2E4\uD328", errMsg(e));
  }
}
async function chatCharacter(chatId, userId) {
  try {
    const chat = chatId ? await spindle.chats.get(chatId, userId) : await spindle.chats.getActive(userId);
    if (!chat) return { chatId: chatId || null, characterId: null, chatName: null };
    return { chatId: chat.id, characterId: chat.character_id || null, chatName: chat.name || null };
  } catch (e) {
    if (errCode(e) === "PERMISSION_DENIED") throw e;
    return { chatId: chatId || null, characterId: null, chatName: null };
  }
}
async function handle(payload, userId, sessionId) {
  if (!payload || typeof payload !== "object" || typeof payload.type !== "string") return;
  const reqId = typeof payload.reqId === "string" ? payload.reqId : void 0;
  const reply = (m) => send(userId, sessionId, { ...m, reqId });
  const fail = (e, code) => reply({ type: "error", code: code || errCode(e), message: errMsg(e) });
  const req = payload;
  try {
    switch (req.type) {
      case "hello": {
        const { doc, warnings, kind: _k } = await readDoc(userId);
        const d = doc || { rev: 0, state: emptyState() };
        cache.set(userId, { doc: d, at: Date.now() });
        const kind = _k;
        if (kind === "extension") warnings.push("\uC0AC\uC6A9\uC790\uBCC4 \uC800\uC7A5\uC18C\uB97C \uC4F8 \uC218 \uC5C6\uC5B4 \uD655\uC7A5 \uACF5\uC6A9 \uC800\uC7A5\uC18C\uB97C \uC0AC\uC6A9\uD569\uB2C8\uB2E4.");
        else if (kind === "memory") warnings.push("\uC11C\uBC84 \uC800\uC7A5\uC18C\uB97C \uC4F8 \uC218 \uC5C6\uC5B4 \uBA54\uBAA8\uB9AC\uC5D0\uB9CC \uBCF4\uAD00\uD569\uB2C8\uB2E4(\uC11C\uBC84 \uC7AC\uC2DC\uC791 \uC2DC \uC0AC\uB77C\uC9D0).");
        return reply({ type: "state", state: d.state, rev: d.rev, warnings, storage: kind });
      }
      case "save": {
        const { state, warnings } = sanitizeState(req.state);
        const errs = validateStateForSave(state);
        if (errs.length) return fail(new Error(errs[0]), "INVALID");
        const size = JSON.stringify(state).length;
        if (size > LIMITS.maxTotalBytes) return fail(new Error("\uC800\uC7A5 \uC6A9\uB7C9 \uD55C\uB3C4\uB97C \uB118\uC5C8\uC2B5\uB2C8\uB2E4."), "TOO_LARGE");
        const cur = await getDoc(userId, true);
        if (cur.rev > 0 && req.baseRev !== cur.rev) return reply({ type: "conflict", state: cur.state, rev: cur.rev });
        const next = { rev: cur.rev + 1, state };
        await writeDoc(userId, next, cur.rev > 0 ? cur : null);
        cache.set(userId, { doc: next, at: Date.now() });
        void warnings;
        return reply({ type: "saved", rev: next.rev });
      }
      case "get_chat": {
        const r = await chatCharacter(typeof req.chatId === "string" ? req.chatId : null, userId);
        return reply({ type: "chat_info", ...r });
      }
      case "get_messages": {
        const names = Array.isArray(req.names) ? req.names.filter((n) => typeof n === "string").slice(0, 300) : [];
        const tail = Math.max(1, Math.min(1e3, Math.floor(Number(req.tail) || 200)));
        const list = await spindle.chat.getMessages(req.chatId, { tail, light: true, includeExtra: false });
        const out = list.map((m, i) => {
          const role = m.role || (m.is_user ? "user" : "assistant");
          const swipes = Array.isArray(m.swipes) ? m.swipes.length : 1;
          const text = typeof m.content === "string" ? m.content : "";
          const lite = {
            id: String(m.id),
            role,
            index: Number.isInteger(m.index_in_chat) ? m.index_in_chat : i,
            swipeId: Number.isInteger(m.swipe_id) ? m.swipe_id : 0,
            swipeCount: Math.max(1, swipes),
            hidden: !!m.hidden
          };
          if (role !== "user" && text && names.some((n) => text.includes("<" + n))) lite.content = text;
          return lite;
        });
        return reply({ type: "messages", chatId: req.chatId, messages: out });
      }
      case "list_characters": {
        const items = [];
        try {
          for (let off = 0; off < 2e3; off += 200) {
            const r = await spindle.characters.list({ limit: 200, offset: off, userId });
            for (const c of r.data || []) items.push({ id: c.id, name: c.name });
            if (!r.data || r.data.length < 200 || items.length >= (r.total || 0)) break;
          }
        } catch (e) {
          if (errCode(e) === "PERMISSION_DENIED") return reply({ type: "characters", items: [], available: false });
          throw e;
        }
        return reply({ type: "characters", items, available: true });
      }
      case "perms": {
        try {
          const granted = await spindle.permissions.getGranted();
          return reply({ type: "perms", granted, known: true });
        } catch {
          return reply({ type: "perms", granted: [], known: false });
        }
      }
      default:
        return fail(new Error("\uC54C \uC218 \uC5C6\uB294 \uC694\uCCAD: " + String(req.type)), "BAD_REQUEST");
    }
  } catch (e) {
    log("warn", "\uC694\uCCAD \uCC98\uB9AC \uC2E4\uD328", req.type, errMsg(e));
    fail(e);
  }
}
var hasMarker = (messages) => messages.some((m) => {
  const c = m && m.content;
  if (typeof c === "string") return c.includes(INJECTION_MARKER);
  if (Array.isArray(c)) return c.some((p) => p && typeof p.text === "string" && p.text.includes(INJECTION_MARKER));
  return false;
});
async function intercept(messages, context) {
  try {
    const gt = context && context.generationType;
    if (gt === "quiet" || gt === "impersonate" || context && context.isDryRun === true) return messages;
    if (!Array.isArray(messages) || hasMarker(messages)) return messages;
    const userId = context && context.userId || "";
    const doc = await getDoc(userId);
    if (!doc.state.settings.promptInjection || !doc.state.components.length) return messages;
    let characterId = context && context.characterId || null;
    if (!characterId && context && context.chatId) {
      try {
        const chat = await spindle.chats.get(context.chatId, userId);
        characterId = chat && chat.character_id ? chat.character_id : null;
      } catch {
        characterId = null;
      }
    }
    const comps = doc.state.components.filter((c) => appliesToCharacter(c, characterId));
    const text = buildInjectionText(comps, true);
    if (!text) return messages;
    const inject = { role: "system", content: text };
    let at = -1;
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i] && messages[i].role === "user") {
        at = i;
        break;
      }
    }
    const out = messages.slice();
    if (at < 0) out.push(inject);
    else out.splice(at, 0, inject);
    return out;
  } catch (e) {
    log("warn", "\uD504\uB86C\uD504\uD2B8 \uC0BD\uC785 \uC2E4\uD328(\uC6D0\uBCF8 \uC720\uC9C0):", errMsg(e));
    return messages;
  }
}
spindle.onFrontendMessage((payload, userId, frontendSessionId) => {
  void handle(payload, userId, frontendSessionId);
});
try {
  if (spindle.frontendCapabilities && typeof spindle.frontendCapabilities.declare === "function") spindle.frontendCapabilities.declare("message_tag_interceptor");
} catch (e) {
  log("warn", "frontendCapabilities.declare \uC2E4\uD328(\uACC4\uC18D \uC9C4\uD589):", errMsg(e));
}
try {
  spindle.registerInterceptor(intercept, 90);
} catch (e) {
  log("warn", "\uC778\uD130\uC149\uD130\uB97C \uB4F1\uB85D\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4(interceptor \uAD8C\uD55C\uC774 \uD544\uC694\uD569\uB2C8\uB2E4). \uD504\uB86C\uD504\uD2B8 \uC790\uB3D9 \uC0BD\uC785\uC740 \uAEBC\uC9C4 \uC0C1\uD0DC\uB85C \uB3D9\uC791\uD569\uB2C8\uB2E4:", errMsg(e));
}
log("info", "JSX Studio \uBC31\uC5D4\uB4DC \uC2DC\uC791");
