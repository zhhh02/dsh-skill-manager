window.__ModuleLoader__.load({id:"dsh-skill-manager",factory:require=>{var module={exports:{}};var exports=module.exports;
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.ts
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(index_exports);

// src/client/SkillManagerSection.tsx
var import_react = require("react");

// src/shared/protocol.ts
var RPC_CLIENT_PATH = "api/skill-manager/rpc";
var MAX_RPC_BODY_BYTES = 64 * 1024;

// src/client/api.ts
async function listManagedSkills(signal) {
  const url = new URL(RPC_CLIENT_PATH, document.baseURI);
  const carrier = globalThis.__DSH_TRANSPORT__?.fetch ?? fetch;
  const response = await carrier(url.href, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: "list" }),
    ...signal === void 0 ? {} : { signal }
  });
  const text = await response.text();
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    throw new Error(`Unexpected response from the Host (HTTP ${response.status})`);
  }
  if (!payload.ok) throw new Error(payload.error.message);
  if (!response.ok) throw new Error(`The Host answered HTTP ${response.status}`);
  return payload.data;
}

// src/client/copy.ts
function detectLocale() {
  if (typeof navigator !== "undefined" && navigator.language.toLowerCase().startsWith("zh")) return "zh";
  return "en";
}
function localeTag(locale) {
  return locale === "zh" ? "zh-CN" : "en-US";
}
var copy = {
  zh: {
    nav: "\u6280\u80FD\u7BA1\u7406",
    title: "Skills.sh \u6280\u80FD",
    intro: "\u6D4F\u89C8\u5E76\u7EF4\u62A4\u672C\u673A\u7531\u672C\u63D2\u4EF6\u5B89\u88C5\u7684\u6280\u80FD\u3002\u5217\u8868\u6765\u81EA Host \u7684\u672C\u5730\u8BB0\u5F55\uFF0C\u4E0D\u9700\u8981\u7F51\u7EDC\u3002",
    loading: "\u6B63\u5728\u8BFB\u53D6\u53D7\u7BA1\u6280\u80FD\u2026",
    emptyTitle: "\u5C1A\u672A\u5B89\u88C5\u53D7\u7BA1\u6280\u80FD",
    emptyBody: "\u5728\u7EBF\u641C\u7D22\u4E0E\u5B89\u88C5\u5C06\u5728\u540E\u7EED\u7248\u672C\u63D0\u4F9B\u3002\u624B\u5DE5\u5B89\u88C5\u7684\u6280\u80FD\u4E0D\u4F1A\u51FA\u73B0\u5728\u8FD9\u91CC\u3002",
    errorTitle: "\u65E0\u6CD5\u8BFB\u53D6\u53D7\u7BA1\u6280\u80FD",
    retry: "\u91CD\u8BD5",
    managedCount: (count) => `\u5DF2\u5B89\u88C5 ${count} \u4E2A\u53D7\u7BA1\u6280\u80FD`,
    warnings: "\u90E8\u5206\u76EE\u5F55\u88AB\u8DF3\u8FC7",
    source: "\u6765\u6E90",
    installs: "\u5B89\u88C5\u91CF",
    installedAt: "\u5B89\u88C5\u65F6\u95F4",
    openPage: "\u6253\u5F00 Skills.sh \u9875\u9762",
    unknownInstalls: "\u672A\u77E5"
  },
  en: {
    nav: "Skills",
    title: "Skills.sh skills",
    intro: "Browse and maintain the skills this plugin installed on this machine. The list comes from local Host records and needs no network.",
    loading: "Reading managed skills\u2026",
    emptyTitle: "No managed skills installed",
    emptyBody: "Online search and installation arrive in a later milestone. Skills installed by hand never appear here.",
    errorTitle: "Could not read managed skills",
    retry: "Retry",
    managedCount: (count) => `${count} managed skill${count === 1 ? "" : "s"} installed`,
    warnings: "Some directories were skipped",
    source: "Source",
    installs: "Installs",
    installedAt: "Installed",
    openPage: "Open the Skills.sh page",
    unknownInstalls: "unknown"
  }
};

// src/client/SkillManagerSection.tsx
var import_jsx_runtime = require("react/jsx-runtime");
function formatInstalls(value, locale, unknown) {
  if (value === null) return unknown;
  return new Intl.NumberFormat(localeTag(locale)).format(value);
}
function formatDate(value, locale) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(localeTag(locale));
}
function sourceLabel(sourceId) {
  const segments = sourceId.split("/");
  return segments.length >= 2 ? segments.slice(0, 2).join("/") : sourceId;
}
function SkillCard({ skill, locale }) {
  const t = copy[locale];
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", { style: styles.card, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.cardHead, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { style: styles.skillName, children: skill.name }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { style: styles.source, children: [
        t.source,
        ": ",
        sourceLabel(skill.sourceId)
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { style: styles.description, children: skill.description }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dl", { style: styles.meta, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.metaRow, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", { style: styles.metaLabel, children: t.installs }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", { style: styles.metaValue, children: formatInstalls(skill.installs, locale, t.unknownInstalls) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.metaRow, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", { style: styles.metaLabel, children: t.installedAt }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", { style: styles.metaValue, children: formatDate(skill.installedAt, locale) })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", { style: styles.link, href: skill.pageUrl, target: "_blank", rel: "noreferrer noopener", children: t.openPage })
  ] });
}
function SkillManagerSection() {
  const locale = detectLocale();
  const t = copy[locale];
  const [state, setState] = (0, import_react.useState)({ kind: "loading" });
  const [reloadToken, setReloadToken] = (0, import_react.useState)(0);
  (0, import_react.useEffect)(() => {
    const controller = new AbortController();
    setState({ kind: "loading" });
    listManagedSkills(controller.signal).then((data) => {
      if (!controller.signal.aborted) setState({ kind: "ready", data });
    }).catch((error) => {
      if (!controller.signal.aborted) {
        setState({ kind: "error", message: error instanceof Error ? error.message : String(error) });
      }
    });
    return () => {
      controller.abort();
    };
  }, [reloadToken]);
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { style: styles.page, "aria-labelledby": "dsh-skill-manager-title", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", { style: styles.header, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", { id: "dsh-skill-manager-title", style: styles.title, children: t.title }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { style: styles.intro, children: t.intro })
    ] }),
    state.kind === "loading" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: styles.notice, role: "status", children: t.loading }),
    state.kind === "error" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.error, role: "alert", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: t.errorTitle }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { style: styles.errorMessage, children: state.message }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", style: styles.button, onClick: () => {
        setReloadToken((token) => token + 1);
      }, children: t.retry })
    ] }),
    state.kind === "ready" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
      state.data.warnings.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.warning, role: "status", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: t.warnings }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", { style: styles.warningList, children: state.data.warnings.map((warning) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: warning }, warning)) })
      ] }),
      state.data.skills.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.empty, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: t.emptyTitle }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { style: styles.emptyBody, children: t.emptyBody })
      ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { style: styles.count, children: t.managedCount(state.data.skills.length) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", { style: styles.list, children: state.data.skills.map((skill) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SkillCard, { skill, locale }, skill.name)) })
      ] })
    ] })
  ] });
}
var styles = {
  page: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
    maxWidth: "880px",
    padding: "4px 0 32px",
    color: "inherit",
    fontSize: "14px",
    lineHeight: 1.5
  },
  header: { display: "flex", flexDirection: "column", gap: "4px" },
  title: { margin: 0, fontSize: "20px", fontWeight: 650 },
  intro: { margin: 0, opacity: 0.72 },
  notice: {
    border: "1px solid rgba(127, 127, 127, 0.28)",
    borderRadius: "8px",
    padding: "12px 14px",
    opacity: 0.8
  },
  error: {
    border: "1px solid rgba(220, 80, 80, 0.55)",
    borderRadius: "8px",
    padding: "12px 14px",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    alignItems: "flex-start"
  },
  errorMessage: { margin: 0, opacity: 0.8 },
  warning: {
    border: "1px solid rgba(210, 160, 60, 0.5)",
    borderRadius: "8px",
    padding: "10px 14px",
    marginBottom: "12px"
  },
  warningList: { margin: "6px 0 0", paddingLeft: "20px", opacity: 0.8 },
  empty: {
    border: "1px dashed rgba(127, 127, 127, 0.4)",
    borderRadius: "10px",
    padding: "22px 18px",
    display: "flex",
    flexDirection: "column",
    gap: "6px"
  },
  emptyBody: { margin: 0, opacity: 0.72 },
  count: { margin: "0 0 10px", opacity: 0.72 },
  list: { listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "10px" },
  card: {
    border: "1px solid rgba(127, 127, 127, 0.28)",
    borderRadius: "10px",
    padding: "12px 14px",
    display: "flex",
    flexDirection: "column",
    gap: "8px"
  },
  cardHead: { display: "flex", flexWrap: "wrap", gap: "8px 14px", alignItems: "baseline" },
  skillName: { fontSize: "15px" },
  source: { opacity: 0.68, fontSize: "12px" },
  description: { margin: 0 },
  meta: { display: "flex", flexWrap: "wrap", gap: "6px 20px", margin: 0 },
  metaRow: { display: "flex", gap: "6px", alignItems: "baseline" },
  metaLabel: { margin: 0, opacity: 0.6, fontSize: "12px" },
  metaValue: { margin: 0, fontSize: "12px" },
  link: { color: "inherit", fontSize: "12px" },
  button: {
    background: "transparent",
    color: "inherit",
    border: "1px solid currentColor",
    borderRadius: "6px",
    padding: "4px 12px",
    cursor: "pointer",
    font: "inherit"
  }
};

// src/client/index.ts
var inject = ["slots"];
function apply(ctx) {
  const t = copy[detectLocale()];
  ctx.slots.inject("settings.section", () => ctx.slots.register({
    name: "settings.section",
    id: "skill-manager",
    order: 30,
    label: () => t.nav
  }, SkillManagerSection));
}

return module.exports}});
