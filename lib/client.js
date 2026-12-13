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
var MAX_SEARCH_QUERY_LENGTH = 100;

// src/client/api.ts
var HostRequestError = class extends Error {
  code;
  constructor(code, message) {
    super(message);
    this.name = "HostRequestError";
    this.code = code;
  }
};
async function callRpc(body, signal) {
  const url = new URL(RPC_CLIENT_PATH, document.baseURI);
  const carrier = globalThis.__DSH_TRANSPORT__?.fetch ?? fetch;
  const response = await carrier(url.href, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    ...signal === void 0 ? {} : { signal }
  });
  const text = await response.text();
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    throw new HostRequestError("invalid-response", `Unexpected response from the Host (HTTP ${response.status})`);
  }
  if (!payload.ok) throw new HostRequestError(payload.error.code, payload.error.message);
  if (!response.ok) throw new HostRequestError(`http-${response.status}`, `The Host answered HTTP ${response.status}`);
  return payload.data;
}
function listManagedSkills(signal) {
  return callRpc({ action: "list" }, signal);
}
function searchSkills(query, signal) {
  return callRpc({ action: "search", query }, signal);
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
    intro: "\u641C\u7D22 Skills.sh\uFF0C\u5E76\u7EF4\u62A4\u672C\u673A\u7531\u672C\u63D2\u4EF6\u5B89\u88C5\u7684\u6280\u80FD\u3002\u53D7\u7BA1\u5217\u8868\u6765\u81EA Host \u7684\u672C\u5730\u8BB0\u5F55\uFF0C\u4E0D\u9700\u8981\u7F51\u7EDC\u3002",
    managedTitle: "\u672C\u673A\u53D7\u7BA1\u6280\u80FD",
    loading: "\u6B63\u5728\u8BFB\u53D6\u53D7\u7BA1\u6280\u80FD\u2026",
    emptyTitle: "\u5C1A\u672A\u5B89\u88C5\u53D7\u7BA1\u6280\u80FD",
    emptyBody: "\u624B\u5DE5\u5B89\u88C5\u7684\u6280\u80FD\u4E0D\u4F1A\u51FA\u73B0\u5728\u8FD9\u91CC\u3002",
    errorTitle: "\u65E0\u6CD5\u8BFB\u53D6\u53D7\u7BA1\u6280\u80FD",
    retry: "\u91CD\u8BD5",
    managedCount: (count) => `\u5DF2\u5B89\u88C5 ${count} \u4E2A\u53D7\u7BA1\u6280\u80FD`,
    warnings: "\u90E8\u5206\u76EE\u5F55\u88AB\u8DF3\u8FC7",
    source: "\u6765\u6E90",
    installs: "\u5B89\u88C5\u91CF",
    installedAt: "\u5B89\u88C5\u65F6\u95F4",
    openPage: "\u6253\u5F00 Skills.sh \u9875\u9762",
    unknownInstalls: "\u672A\u77E5",
    searchTitle: "\u641C\u7D22 Skills.sh",
    searchIntro: "\u6309\u5173\u952E\u8BCD\u67E5\u627E\u6280\u80FD\u3002\u7B80\u4ECB\u6765\u81EA Skills.sh \u5F53\u524D\u6258\u7BA1\u7684\u5FEB\u7167\u3002",
    searchPlaceholder: "\u4F8B\u5982 find-skills",
    searchButton: "\u641C\u7D22",
    searching: "\u6B63\u5728\u641C\u7D22 Skills.sh\u2026",
    searchEmptyTitle: "\u672A\u627E\u5230\u5339\u914D\u7684\u6280\u80FD",
    searchEmptyBody: "\u6362\u4E2A\u5173\u952E\u8BCD\u518D\u8BD5\u3002",
    searchErrorTitle: "\u641C\u7D22\u5931\u8D25",
    searchErrorBody: "\u65E0\u6CD5\u8FDE\u63A5 Skills.sh\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u540E\u91CD\u8BD5\u3002",
    searchTimeout: "Skills.sh \u54CD\u5E94\u8D85\u65F6\uFF0C\u8BF7\u91CD\u8BD5\u3002",
    searchInvalid: "\u8BF7\u8F93\u5165 1\u2013100 \u4E2A\u5B57\u7B26\u7684\u5173\u952E\u8BCD\u3002",
    searchResults: (count) => `\u627E\u5230 ${count} \u4E2A\u6280\u80FD`,
    searchDescriptionUnavailable: "\u7B80\u4ECB\u6682\u4E0D\u53EF\u7528",
    searchWarnings: "\u90E8\u5206\u7ED3\u679C\u4E0D\u5B8C\u6574"
  },
  en: {
    nav: "Skills",
    title: "Skills.sh skills",
    intro: "Search Skills.sh and maintain the skills this plugin installed on this machine. The managed list comes from local Host records and needs no network.",
    managedTitle: "Managed on this machine",
    loading: "Reading managed skills\u2026",
    emptyTitle: "No managed skills installed",
    emptyBody: "Skills installed by hand never appear here.",
    errorTitle: "Could not read managed skills",
    retry: "Retry",
    managedCount: (count) => `${count} managed skill${count === 1 ? "" : "s"} installed`,
    warnings: "Some directories were skipped",
    source: "Source",
    installs: "Installs",
    installedAt: "Installed",
    openPage: "Open the Skills.sh page",
    unknownInstalls: "unknown",
    searchTitle: "Search Skills.sh",
    searchIntro: "Find skills by keyword. Descriptions come from the snapshot Skills.sh currently hosts.",
    searchPlaceholder: "e.g. find-skills",
    searchButton: "Search",
    searching: "Searching Skills.sh\u2026",
    searchEmptyTitle: "No matching skills",
    searchEmptyBody: "Try a different keyword.",
    searchErrorTitle: "Search failed",
    searchErrorBody: "Could not reach Skills.sh. Check the network and try again.",
    searchTimeout: "Skills.sh took too long to respond. Try again.",
    searchInvalid: "Enter a keyword between 1 and 100 characters.",
    searchResults: (count) => `${count} skill${count === 1 ? "" : "s"} found`,
    searchDescriptionUnavailable: "Description unavailable",
    searchWarnings: "Some results are incomplete"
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
function searchErrorMessage(code, t) {
  if (code === "upstream-timeout") return t.searchTimeout;
  if (code === "invalid-query") return t.searchInvalid;
  return t.searchErrorBody;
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
function SearchCard({ skill, locale }) {
  const t = copy[locale];
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", { style: styles.card, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.cardHead, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { style: styles.skillName, children: skill.name }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { style: styles.source, children: [
        t.source,
        ": ",
        skill.sourceRepo
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { style: styles.description, children: skill.description ?? t.searchDescriptionUnavailable }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dl", { style: styles.meta, children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.metaRow, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", { style: styles.metaLabel, children: t.installs }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", { style: styles.metaValue, children: formatInstalls(skill.installs, locale, t.unknownInstalls) })
    ] }) }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", { style: styles.link, href: skill.pageUrl, target: "_blank", rel: "noreferrer noopener", children: t.openPage })
  ] });
}
function SkillManagerSection() {
  const locale = detectLocale();
  const t = copy[locale];
  const [listState, setListState] = (0, import_react.useState)({ kind: "loading" });
  const [reloadToken, setReloadToken] = (0, import_react.useState)(0);
  const [query, setQuery] = (0, import_react.useState)("");
  const [searchState, setSearchState] = (0, import_react.useState)({ kind: "idle" });
  const searchAbort = (0, import_react.useRef)(null);
  const searchSequence = (0, import_react.useRef)(0);
  (0, import_react.useEffect)(() => {
    const controller = new AbortController();
    setListState({ kind: "loading" });
    listManagedSkills(controller.signal).then((data) => {
      if (!controller.signal.aborted) setListState({ kind: "ready", data });
    }).catch((error) => {
      if (!controller.signal.aborted) {
        setListState({ kind: "error", message: error instanceof Error ? error.message : String(error) });
      }
    });
    return () => {
      controller.abort();
    };
  }, [reloadToken]);
  (0, import_react.useEffect)(() => () => {
    searchAbort.current?.abort();
  }, []);
  function runSearch(raw) {
    const trimmed = raw.trim();
    searchAbort.current?.abort();
    const sequence = searchSequence.current + 1;
    searchSequence.current = sequence;
    if (trimmed.length === 0 || trimmed.length > MAX_SEARCH_QUERY_LENGTH) {
      setSearchState({ kind: "error", query: trimmed, code: "invalid-query" });
      return;
    }
    const controller = new AbortController();
    searchAbort.current = controller;
    setSearchState({ kind: "loading", query: trimmed });
    searchSkills(trimmed, controller.signal).then((data) => {
      if (controller.signal.aborted || sequence !== searchSequence.current) return;
      setSearchState({ kind: "ready", query: trimmed, data });
    }).catch((error) => {
      if (controller.signal.aborted || sequence !== searchSequence.current) return;
      const code = error instanceof HostRequestError ? error.code : "unknown";
      setSearchState({ kind: "error", query: trimmed, code });
    });
  }
  function onSubmit(event) {
    event.preventDefault();
    runSearch(query);
  }
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { style: styles.page, "aria-labelledby": "dsh-skill-manager-title", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", { style: styles.header, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", { id: "dsh-skill-manager-title", style: styles.title, children: t.title }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { style: styles.intro, children: t.intro })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { style: styles.block, "aria-labelledby": "dsh-skill-manager-search-title", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", { id: "dsh-skill-manager-search-title", style: styles.sectionTitle, children: t.searchTitle }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { style: styles.sectionIntro, children: t.searchIntro }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", { style: styles.searchForm, onSubmit, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
          "input",
          {
            type: "search",
            value: query,
            onChange: (event) => {
              setQuery(event.target.value);
            },
            placeholder: t.searchPlaceholder,
            "aria-label": t.searchPlaceholder,
            maxLength: MAX_SEARCH_QUERY_LENGTH,
            style: styles.input
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "submit", style: styles.button, disabled: searchState.kind === "loading", children: t.searchButton })
      ] }),
      searchState.kind === "loading" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: styles.notice, role: "status", children: t.searching }),
      searchState.kind === "error" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.error, role: "alert", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: t.searchErrorTitle }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { style: styles.errorMessage, children: searchErrorMessage(searchState.code, t) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", style: styles.button, onClick: () => {
          runSearch(searchState.query);
        }, children: t.retry })
      ] }),
      searchState.kind === "ready" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
        searchState.data.warnings.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.warning, role: "status", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: t.searchWarnings }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", { style: styles.warningList, children: searchState.data.warnings.map((warning) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: warning }, warning)) })
        ] }),
        searchState.data.results.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.empty, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: t.searchEmptyTitle }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { style: styles.emptyBody, children: t.searchEmptyBody })
        ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { style: styles.count, children: t.searchResults(searchState.data.results.length) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", { style: styles.list, children: searchState.data.results.map((skill) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SearchCard, { skill, locale }, skill.sourceId)) })
        ] })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { style: styles.block, "aria-labelledby": "dsh-skill-manager-managed-title", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", { id: "dsh-skill-manager-managed-title", style: styles.sectionTitle, children: t.managedTitle }),
      listState.kind === "loading" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: styles.notice, role: "status", children: t.loading }),
      listState.kind === "error" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.error, role: "alert", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: t.errorTitle }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { style: styles.errorMessage, children: listState.message }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", style: styles.button, onClick: () => {
          setReloadToken((token) => token + 1);
        }, children: t.retry })
      ] }),
      listState.kind === "ready" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
        listState.data.warnings.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.warning, role: "status", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: t.warnings }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", { style: styles.warningList, children: listState.data.warnings.map((warning) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: warning }, warning)) })
        ] }),
        listState.data.skills.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.empty, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: t.emptyTitle }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { style: styles.emptyBody, children: t.emptyBody })
        ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { style: styles.count, children: t.managedCount(listState.data.skills.length) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", { style: styles.list, children: listState.data.skills.map((skill) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SkillCard, { skill, locale }, skill.name)) })
        ] })
      ] })
    ] })
  ] });
}
var styles = {
  page: {
    display: "flex",
    flexDirection: "column",
    gap: "18px",
    maxWidth: "880px",
    padding: "4px 0 32px",
    color: "inherit",
    fontSize: "14px",
    lineHeight: 1.5
  },
  header: { display: "flex", flexDirection: "column", gap: "4px" },
  title: { margin: 0, fontSize: "20px", fontWeight: 650 },
  intro: { margin: 0, opacity: 0.72 },
  block: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    borderTop: "1px solid rgba(127, 127, 127, 0.18)",
    paddingTop: "16px"
  },
  sectionTitle: { margin: 0, fontSize: "16px", fontWeight: 600 },
  sectionIntro: { margin: 0, opacity: 0.72 },
  searchForm: { display: "flex", gap: "8px", flexWrap: "wrap" },
  input: {
    flex: "1 1 220px",
    minWidth: 0,
    padding: "6px 10px",
    borderRadius: "6px",
    border: "1px solid rgba(127, 127, 127, 0.4)",
    background: "transparent",
    color: "inherit",
    font: "inherit"
  },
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
