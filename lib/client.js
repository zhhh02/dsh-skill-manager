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
function installSkill(sourceId, confirmation, signal) {
  return callRpc({
    action: "install",
    sourceId,
    ...confirmation === void 0 ? {} : { confirm: true, expectedCurrentHash: confirmation.currentHash, expectedIncomingHash: confirmation.incomingHash }
  }, signal);
}
function checkSkillUpdate(name, signal) {
  return callRpc({ action: "update-check", name }, signal);
}
function updateSkill(name, confirmation, signal) {
  return callRpc({
    action: "update",
    name,
    ...confirmation === void 0 ? {} : { confirm: true, expectedCurrentHash: confirmation.currentHash, expectedIncomingHash: confirmation.incomingHash }
  }, signal);
}
function uninstallSkill(name, confirmation, signal) {
  return callRpc({
    action: "uninstall",
    name,
    ...confirmation === void 0 ? {} : { confirm: true, expectedCurrentHash: confirmation.currentHash }
  }, signal);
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
    searchWarnings: "\u90E8\u5206\u7ED3\u679C\u4E0D\u5B8C\u6574",
    searchTab: "\u641C\u7D22 Skills.sh",
    managedTab: "\u672C\u673A\u6280\u80FD",
    expand: "\u5C55\u5F00",
    collapse: "\u6536\u8D77",
    install: "\u5B89\u88C5",
    installing: "\u6B63\u5728\u5B89\u88C5\u6280\u80FD\u2026",
    installed: (name) => `\u5DF2\u5B89\u88C5 ${name}`,
    alreadyInstalled: (name) => `${name} \u5DF2\u662F\u6700\u65B0\u5B89\u88C5`,
    checkUpdate: "\u68C0\u67E5\u66F4\u65B0",
    checkingUpdate: (name) => `\u6B63\u5728\u68C0\u67E5 ${name} \u7684\u66F4\u65B0\u2026`,
    upToDate: (name) => `${name} \u5DF2\u662F\u6700\u65B0`,
    updating: (name) => `\u6B63\u5728\u66F4\u65B0 ${name}\u2026`,
    updated: (name) => `\u5DF2\u66F4\u65B0 ${name}`,
    uninstall: "\u5378\u8F7D",
    uninstalling: (name) => `\u6B63\u5728\u5378\u8F7D ${name}\u2026`,
    removed: (name) => `\u5DF2\u5378\u8F7D ${name}`,
    localModifiedBadge: "\u672C\u5730\u5DF2\u4FEE\u6539",
    localModifiedMessage: "\u8BE5\u6280\u80FD\u6709\u672C\u5730\u4FEE\u6539\uFF0C\u5DF2\u4FDD\u7559\u539F\u6587\u4EF6\u3002\u8BF7\u5148\u624B\u52A8\u5904\u7406\u672C\u5730\u4FEE\u6539\u3002",
    notManagedMessage: "\u8BE5\u6280\u80FD\u4E0D\u662F\u7531\u672C\u63D2\u4EF6\u5B89\u88C5\uFF0C\u65E0\u6CD5\u6267\u884C\u6B64\u64CD\u4F5C\u3002",
    stateChangedMessage: "\u6280\u80FD\u6216\u5FEB\u7167\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u68C0\u67E5\u540E\u518D\u786E\u8BA4\u3002",
    sourceUnavailableMessage: "Skills.sh \u6CA1\u6709\u63D0\u4F9B\u8BE5\u6280\u80FD\u7684\u53EF\u7528\u5FEB\u7167\u3002",
    invalidSnapshotMessage: "Skills.sh \u8FD4\u56DE\u7684\u5FEB\u7167\u672A\u901A\u8FC7\u5B89\u5168\u6821\u9A8C\uFF0C\u672A\u5199\u5165\u4EFB\u4F55\u6587\u4EF6\u3002",
    operationFailed: "\u64CD\u4F5C\u5931\u8D25",
    confirm: "\u786E\u8BA4",
    cancel: "\u53D6\u6D88",
    confirmInstallTitle: (name) => `\u66FF\u6362\u5DF2\u5B89\u88C5\u7684 ${name}\uFF1F`,
    confirmUpdateTitle: (name) => `\u66F4\u65B0 ${name}\uFF1F`,
    confirmUninstallTitle: (name) => `\u5378\u8F7D ${name}\uFF1F`,
    confirmReplaceBody: (detail) => `\u5C06\u66FF\u6362\u5F53\u524D\u53D7\u7BA1\u76EE\u5F55\u3002\u65B0\u5FEB\u7167\uFF1A${detail}\u3002\u786E\u8BA4\u540E\u4F1A\u5148\u5907\u4EFD\u65E7\u76EE\u5F55\uFF0C\u5931\u8D25\u65F6\u6062\u590D\u3002`,
    confirmUninstallBody: (name) => `\u5C06\u4ECE DSH \u6280\u80FD\u76EE\u5F55\u79FB\u9664 ${name}\u3002\u624B\u5DE5\u6280\u80FD\u548C\u5176\u4ED6\u76EE\u5F55\u4E0D\u4F1A\u53D7\u5F71\u54CD\u3002`,
    contentDetail: (files, size) => `${files} \u4E2A\u6587\u4EF6\uFF0C\u5171 ${size}`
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
    searchWarnings: "Some results are incomplete",
    searchTab: "Search Skills.sh",
    managedTab: "Managed",
    expand: "Expand",
    collapse: "Collapse",
    install: "Install",
    installing: "Installing skill\u2026",
    installed: (name) => `Installed ${name}`,
    alreadyInstalled: (name) => `${name} is already installed`,
    checkUpdate: "Check for update",
    checkingUpdate: (name) => `Checking ${name} for updates\u2026`,
    upToDate: (name) => `${name} is up to date`,
    updating: (name) => `Updating ${name}\u2026`,
    updated: (name) => `Updated ${name}`,
    uninstall: "Uninstall",
    uninstalling: (name) => `Uninstalling ${name}\u2026`,
    removed: (name) => `Uninstalled ${name}`,
    localModifiedBadge: "Locally modified",
    localModifiedMessage: "This skill has local changes, so its files were kept. Resolve those changes manually first.",
    notManagedMessage: "This skill was not installed by this plugin, so the operation was refused.",
    stateChangedMessage: "The skill or snapshot changed while you were deciding. Check again before confirming.",
    sourceUnavailableMessage: "Skills.sh does not provide a usable snapshot for this skill.",
    invalidSnapshotMessage: "The Skills.sh snapshot failed safety validation, so nothing was written.",
    operationFailed: "Operation failed",
    confirm: "Confirm",
    cancel: "Cancel",
    confirmInstallTitle: (name) => `Replace the installed ${name}?`,
    confirmUpdateTitle: (name) => `Update ${name}?`,
    confirmUninstallTitle: (name) => `Uninstall ${name}?`,
    confirmReplaceBody: (detail) => `The managed directory will be replaced. New snapshot: ${detail}. The old directory is backed up first and restored if the swap fails.`,
    confirmUninstallBody: (name) => `Remove ${name} from the DSH skill directory. Hand-made skills and other directories are not touched.`,
    contentDetail: (files, size) => `${files} file${files === 1 ? "" : "s"}, ${size}`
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
function operationErrorMessage(error, t) {
  if (!(error instanceof HostRequestError)) return error instanceof Error ? error.message : String(error);
  if (error.code === "local-modified") return t.localModifiedMessage;
  if (error.code === "not-managed") return t.notManagedMessage;
  if (error.code === "state-changed") return t.stateChangedMessage;
  if (error.code === "source-unavailable") return t.sourceUnavailableMessage;
  if (error.code === "invalid-snapshot") return t.invalidSnapshotMessage;
  if (error.code === "upstream-timeout") return t.searchTimeout;
  if (error.code === "upstream-error" || error.code === "upstream-too-large") return t.searchErrorBody;
  return error.message;
}
function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
function contentDetail(skill, t) {
  return t.contentDetail(skill.files.length, formatBytes(skill.totalBytes));
}
function DescriptionText({
  text,
  fallback,
  t
}) {
  const [expanded, setExpanded] = (0, import_react.useState)(false);
  const value = text ?? fallback ?? "";
  if (value.length === 0) return null;
  const canCollapse = value.length > 180;
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.descriptionWrap, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { style: { ...styles.description, ...canCollapse && !expanded ? styles.clamped : {} }, children: value }),
    canCollapse && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", style: styles.inlineButton, onClick: () => {
      setExpanded((current) => !current);
    }, children: expanded ? t.collapse : t.expand })
  ] });
}
function SkillCard({
  skill,
  locale,
  busy,
  onCheckUpdate,
  onUninstall
}) {
  const t = copy[locale];
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", { style: styles.card, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.cardTop, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.cardHead, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { style: styles.skillName, children: skill.name }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { style: styles.source, children: [
          t.source,
          ": ",
          sourceLabel(skill.sourceId)
        ] }),
        skill.modified && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: styles.badge, children: t.localModifiedBadge })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.actions, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", style: styles.button, disabled: busy, onClick: () => {
          onCheckUpdate(skill.name);
        }, children: t.checkUpdate }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", style: styles.button, disabled: busy, onClick: () => {
          onUninstall(skill.name);
        }, children: t.uninstall })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DescriptionText, { text: skill.description, t }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.cardFoot, children: [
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
    ] })
  ] });
}
function SearchCard({
  skill,
  locale,
  busy,
  onInstall
}) {
  const t = copy[locale];
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", { style: styles.card, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.cardTop, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.cardHead, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { style: styles.skillName, children: skill.name }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { style: styles.source, children: [
          t.source,
          ": ",
          skill.sourceRepo
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: styles.actions, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", style: styles.button, disabled: busy, onClick: () => {
        onInstall(skill.sourceId);
      }, children: t.install }) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DescriptionText, { text: skill.description, fallback: t.searchDescriptionUnavailable, t }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.cardFoot, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dl", { style: styles.meta, children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.metaRow, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", { style: styles.metaLabel, children: t.installs }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", { style: styles.metaValue, children: formatInstalls(skill.installs, locale, t.unknownInstalls) })
      ] }) }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", { style: styles.link, href: skill.pageUrl, target: "_blank", rel: "noreferrer noopener", children: t.openPage })
    ] })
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
  const [operation, setOperation] = (0, import_react.useState)({ kind: "idle" });
  const [pending, setPending] = (0, import_react.useState)(null);
  const [activeTab, setActiveTab] = (0, import_react.useState)("search");
  const actionAbort = (0, import_react.useRef)(null);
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
  (0, import_react.useEffect)(() => () => {
    actionAbort.current?.abort();
  }, []);
  function refreshList() {
    setReloadToken((token) => token + 1);
  }
  function startAction() {
    actionAbort.current?.abort();
    const controller = new AbortController();
    actionAbort.current = controller;
    return controller;
  }
  async function runInstall(sourceId, confirmation) {
    const controller = startAction();
    setOperation({ kind: "busy", message: t.installing });
    try {
      const result = await installSkill(sourceId, confirmation, controller.signal);
      if (controller.signal.aborted) return;
      if (result.status === "installed") {
        setPending(null);
        setOperation({ kind: "success", message: t.installed(result.skill.name) });
        setActiveTab("managed");
        refreshList();
      } else if (result.status === "already-installed") {
        setPending(null);
        setOperation({ kind: "success", message: t.alreadyInstalled(result.skill.name) });
        setActiveTab("managed");
      } else if (result.status === "confirmation-required") {
        setPending({
          kind: "install",
          sourceId,
          name: result.incoming.name,
          currentHash: result.current.contentHash,
          incomingHash: result.incoming.contentHash,
          incoming: result.incoming
        });
        setOperation({ kind: "idle" });
      } else {
        setPending(null);
        setOperation({ kind: "error", message: result.message });
      }
    } catch (error) {
      if (!controller.signal.aborted) setOperation({ kind: "error", message: operationErrorMessage(error, t) });
    }
  }
  async function runUpdate(name, confirmation) {
    const controller = startAction();
    setOperation({ kind: "busy", message: t.updating(name) });
    try {
      const result = await updateSkill(name, confirmation, controller.signal);
      if (controller.signal.aborted) return;
      if (result.status === "updated") {
        setPending(null);
        setOperation({ kind: "success", message: t.updated(result.skill.name) });
        refreshList();
      } else if (result.status === "up-to-date") {
        setPending(null);
        setOperation({ kind: "success", message: t.upToDate(result.skill.name) });
      } else if (result.status === "confirmation-required") {
        setPending({
          kind: "update",
          name,
          currentHash: result.current.contentHash,
          incomingHash: result.incoming.contentHash,
          incoming: result.incoming
        });
        setOperation({ kind: "idle" });
      } else {
        setPending(null);
        setOperation({ kind: "error", message: t.localModifiedMessage });
      }
    } catch (error) {
      if (!controller.signal.aborted) setOperation({ kind: "error", message: operationErrorMessage(error, t) });
    }
  }
  async function runUninstall(name, confirmation) {
    const controller = startAction();
    setOperation({ kind: "busy", message: t.uninstalling(name) });
    try {
      const result = await uninstallSkill(name, confirmation, controller.signal);
      if (controller.signal.aborted) return;
      if (result.status === "removed") {
        setPending(null);
        setOperation({ kind: "success", message: t.removed(result.name) });
        refreshList();
      } else if (result.status === "confirmation-required") {
        setPending({ kind: "uninstall", name, currentHash: result.skill.contentHash });
        setOperation({ kind: "idle" });
      } else {
        setPending(null);
        setOperation({ kind: "error", message: t.localModifiedMessage });
      }
    } catch (error) {
      if (!controller.signal.aborted) setOperation({ kind: "error", message: operationErrorMessage(error, t) });
    }
  }
  async function handleCheckUpdate(name) {
    const controller = startAction();
    setOperation({ kind: "busy", message: t.checkingUpdate(name) });
    try {
      const result = await checkSkillUpdate(name, controller.signal);
      if (controller.signal.aborted) return;
      if (result.status === "up-to-date") {
        setOperation({ kind: "success", message: t.upToDate(name) });
      } else if (result.status === "update-available") {
        setPending({
          kind: "update",
          name,
          currentHash: result.skill.contentHash,
          incomingHash: result.incoming.contentHash,
          incoming: result.incoming
        });
        setOperation({ kind: "idle" });
      } else {
        setOperation({ kind: "error", message: t.localModifiedMessage });
      }
    } catch (error) {
      if (!controller.signal.aborted) setOperation({ kind: "error", message: operationErrorMessage(error, t) });
    }
  }
  function handleConfirm() {
    if (pending === null) return;
    if (pending.kind === "install") {
      void runInstall(pending.sourceId, { currentHash: pending.currentHash, incomingHash: pending.incomingHash });
    } else if (pending.kind === "update") {
      void runUpdate(pending.name, { currentHash: pending.currentHash, incomingHash: pending.incomingHash });
    } else {
      void runUninstall(pending.name, { currentHash: pending.currentHash });
    }
  }
  function cancelPending() {
    setPending(null);
    setOperation({ kind: "idle" });
  }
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
    setActiveTab("search");
    runSearch(query);
  }
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { style: styles.page, "aria-labelledby": "dsh-skill-manager-title", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", { style: styles.header, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", { id: "dsh-skill-manager-title", style: styles.title, children: t.title }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { style: styles.intro, children: t.intro })
    ] }),
    operation.kind === "busy" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: styles.notice, role: "status", children: operation.message }),
    operation.kind === "success" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { style: styles.success, role: "status", children: operation.message }),
    operation.kind === "error" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.error, role: "alert", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: t.operationFailed }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { style: styles.errorMessage, children: operation.message })
    ] }),
    pending !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.confirm, role: "alertdialog", "aria-label": t.confirm, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: pending.kind === "install" ? t.confirmInstallTitle(pending.name) : pending.kind === "update" ? t.confirmUpdateTitle(pending.name) : t.confirmUninstallTitle(pending.name) }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { style: styles.errorMessage, children: pending.kind === "uninstall" ? t.confirmUninstallBody(pending.name) : t.confirmReplaceBody(contentDetail(pending.incoming, t)) }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.actions, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", style: styles.button, onClick: handleConfirm, children: t.confirm }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", style: styles.button, onClick: cancelPending, children: t.cancel })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: styles.tabs, role: "tablist", "aria-label": t.title, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
        "button",
        {
          type: "button",
          role: "tab",
          "aria-selected": activeTab === "search",
          style: { ...styles.tab, ...activeTab === "search" ? styles.tabActive : {} },
          onClick: () => {
            setActiveTab("search");
          },
          children: t.searchTab
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
        "button",
        {
          type: "button",
          role: "tab",
          "aria-selected": activeTab === "managed",
          style: { ...styles.tab, ...activeTab === "managed" ? styles.tabActive : {} },
          onClick: () => {
            setActiveTab("managed");
          },
          children: [
            t.managedTab,
            listState.kind === "ready" ? ` (${listState.data.skills.length})` : ""
          ]
        }
      )
    ] }),
    activeTab === "search" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { style: styles.block, "aria-labelledby": "dsh-skill-manager-search-title", children: [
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
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", { style: styles.list, children: searchState.data.results.map((skill) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
            SearchCard,
            {
              skill,
              locale,
              busy: operation.kind === "busy",
              onInstall: (sourceId) => {
                void runInstall(sourceId);
              }
            },
            skill.sourceId
          )) })
        ] })
      ] })
    ] }),
    activeTab === "managed" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { style: styles.block, "aria-labelledby": "dsh-skill-manager-managed-title", children: [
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
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", { style: styles.list, children: listState.data.skills.map((skill) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
            SkillCard,
            {
              skill,
              locale,
              busy: operation.kind === "busy",
              onCheckUpdate: (name) => {
                void handleCheckUpdate(name);
              },
              onUninstall: (name) => {
                void runUninstall(name);
              }
            },
            skill.name
          )) })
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
    paddingTop: "12px"
  },
  tabs: {
    display: "flex",
    gap: "4px",
    borderBottom: "1px solid rgba(127, 127, 127, 0.24)"
  },
  tab: {
    background: "transparent",
    color: "inherit",
    border: "none",
    borderBottom: "2px solid transparent",
    padding: "6px 10px",
    cursor: "pointer",
    font: "inherit",
    opacity: 0.68
  },
  tabActive: {
    borderBottomColor: "currentColor",
    opacity: 1,
    fontWeight: 600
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
  success: {
    border: "1px solid rgba(60, 160, 90, 0.5)",
    borderRadius: "8px",
    padding: "12px 14px"
  },
  confirm: {
    border: "1px solid rgba(210, 160, 60, 0.65)",
    borderRadius: "8px",
    padding: "12px 14px",
    display: "flex",
    flexDirection: "column",
    gap: "8px"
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
  list: { listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "8px" },
  card: {
    border: "1px solid rgba(127, 127, 127, 0.28)",
    borderRadius: "8px",
    padding: "10px 12px",
    display: "flex",
    flexDirection: "column",
    gap: "6px"
  },
  cardTop: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px", flexWrap: "wrap" },
  cardFoot: { display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "8px", flexWrap: "wrap" },
  cardHead: { display: "flex", flexWrap: "wrap", gap: "8px 14px", alignItems: "baseline" },
  skillName: { fontSize: "15px" },
  source: { opacity: 0.68, fontSize: "12px" },
  descriptionWrap: { display: "flex", flexDirection: "column", gap: "2px", alignItems: "flex-start" },
  description: { margin: 0, fontSize: "13px", lineHeight: 1.45 },
  clamped: {
    display: "-webkit-box",
    WebkitBoxOrient: "vertical",
    WebkitLineClamp: 3,
    overflow: "hidden"
  },
  inlineButton: {
    background: "transparent",
    color: "inherit",
    border: "none",
    padding: 0,
    cursor: "pointer",
    font: "inherit",
    fontSize: "12px",
    opacity: 0.72,
    textDecoration: "underline"
  },
  badge: {
    border: "1px solid rgba(210, 160, 60, 0.65)",
    borderRadius: "999px",
    padding: "0 8px",
    fontSize: "11px"
  },
  actions: { display: "flex", flexWrap: "wrap", gap: "8px" },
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
    padding: "3px 10px",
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
