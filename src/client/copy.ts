/** Small bilingual dictionary for the settings section. */

export type Locale = 'zh' | 'en'

/** Pick Chinese for Chinese browser locales, English otherwise. */
export function detectLocale(): Locale {
  if (typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('zh')) return 'zh'
  return 'en'
}

/** BCP 47 tag used for number and date formatting. */
export function localeTag(locale: Locale): string {
  return locale === 'zh' ? 'zh-CN' : 'en-US'
}

export interface Copy {
  readonly nav: string
  readonly title: string
  readonly intro: string
  readonly managedTitle: string
  readonly loading: string
  readonly emptyTitle: string
  readonly emptyBody: string
  readonly errorTitle: string
  readonly retry: string
  readonly managedCount: (count: number) => string
  readonly warnings: string
  readonly source: string
  readonly installs: string
  readonly installedAt: string
  readonly openPage: string
  readonly unknownInstalls: string
  readonly searchTitle: string
  readonly searchIntro: string
  readonly searchPlaceholder: string
  readonly searchButton: string
  readonly searching: string
  readonly searchEmptyTitle: string
  readonly searchEmptyBody: string
  readonly searchErrorTitle: string
  readonly searchErrorBody: string
  readonly searchTimeout: string
  readonly searchInvalid: string
  readonly searchResults: (count: number) => string
  readonly searchDescriptionUnavailable: string
  readonly searchWarnings: string
  readonly searchTab: string
  readonly managedTab: string
  readonly expand: string
  readonly collapse: string
  readonly install: string
  readonly installing: string
  readonly installed: (name: string) => string
  readonly alreadyInstalled: (name: string) => string
  readonly checkUpdate: string
  readonly checkingUpdate: (name: string) => string
  readonly upToDate: (name: string) => string
  readonly updating: (name: string) => string
  readonly updated: (name: string) => string
  readonly uninstall: string
  readonly uninstalling: (name: string) => string
  readonly removed: (name: string) => string
  readonly localModifiedBadge: string
  readonly localModifiedMessage: string
  readonly notManagedMessage: string
  readonly stateChangedMessage: string
  readonly sourceUnavailableMessage: string
  readonly invalidSnapshotMessage: string
  readonly operationFailed: string
  readonly confirm: string
  readonly cancel: string
  readonly confirmInstallTitle: (name: string) => string
  readonly confirmUpdateTitle: (name: string) => string
  readonly confirmUninstallTitle: (name: string) => string
  readonly confirmReplaceBody: (detail: string) => string
  readonly confirmUninstallBody: (name: string) => string
  readonly contentDetail: (files: number, size: string) => string
}

export const copy: Record<Locale, Copy> = {
  zh: {
    nav: '技能管理',
    title: 'Skills.sh 技能',
    intro: '搜索 Skills.sh，并维护本机由本插件安装的技能。受管列表来自 Host 的本地记录，不需要网络。',
    managedTitle: '本机受管技能',
    loading: '正在读取受管技能…',
    emptyTitle: '尚未安装受管技能',
    emptyBody: '手工安装的技能不会出现在这里。',
    errorTitle: '无法读取受管技能',
    retry: '重试',
    managedCount: count => `已安装 ${count} 个受管技能`,
    warnings: '部分目录被跳过',
    source: '来源',
    installs: '安装量',
    installedAt: '安装时间',
    openPage: '打开 Skills.sh 页面',
    unknownInstalls: '未知',
    searchTitle: '搜索 Skills.sh',
    searchIntro: '按关键词查找技能。简介来自 Skills.sh 当前托管的快照。',
    searchPlaceholder: '例如 find-skills',
    searchButton: '搜索',
    searching: '正在搜索 Skills.sh…',
    searchEmptyTitle: '未找到匹配的技能',
    searchEmptyBody: '换个关键词再试。',
    searchErrorTitle: '搜索失败',
    searchErrorBody: '无法连接 Skills.sh，请检查网络后重试。',
    searchTimeout: 'Skills.sh 响应超时，请重试。',
    searchInvalid: '请输入 1–100 个字符的关键词。',
    searchResults: count => `找到 ${count} 个技能`,
    searchDescriptionUnavailable: '简介暂不可用',
    searchWarnings: '部分结果不完整',
    searchTab: '搜索 Skills.sh',
    managedTab: '本机技能',
    expand: '展开',
    collapse: '收起',
    install: '安装',
    installing: '正在安装技能…',
    installed: name => `已安装 ${name}`,
    alreadyInstalled: name => `${name} 已是最新安装`,
    checkUpdate: '检查更新',
    checkingUpdate: name => `正在检查 ${name} 的更新…`,
    upToDate: name => `${name} 已是最新`,
    updating: name => `正在更新 ${name}…`,
    updated: name => `已更新 ${name}`,
    uninstall: '卸载',
    uninstalling: name => `正在卸载 ${name}…`,
    removed: name => `已卸载 ${name}`,
    localModifiedBadge: '本地已修改',
    localModifiedMessage: '该技能有本地修改，已保留原文件。请先手动处理本地修改。',
    notManagedMessage: '该技能不是由本插件安装，无法执行此操作。',
    stateChangedMessage: '技能或快照已变化，请重新检查后再确认。',
    sourceUnavailableMessage: 'Skills.sh 没有提供该技能的可用快照。',
    invalidSnapshotMessage: 'Skills.sh 返回的快照未通过安全校验，未写入任何文件。',
    operationFailed: '操作失败',
    confirm: '确认',
    cancel: '取消',
    confirmInstallTitle: name => `替换已安装的 ${name}？`,
    confirmUpdateTitle: name => `更新 ${name}？`,
    confirmUninstallTitle: name => `卸载 ${name}？`,
    confirmReplaceBody: detail => `将替换当前受管目录。新快照：${detail}。确认后会先备份旧目录，失败时恢复。`,
    confirmUninstallBody: name => `将从 DSH 技能目录移除 ${name}。手工技能和其他目录不会受影响。`,
    contentDetail: (files, size) => `${files} 个文件，共 ${size}`,
  },
  en: {
    nav: 'Skills',
    title: 'Skills.sh skills',
    intro: 'Search Skills.sh and maintain the skills this plugin installed on this machine. The managed list comes from local Host records and needs no network.',
    managedTitle: 'Managed on this machine',
    loading: 'Reading managed skills…',
    emptyTitle: 'No managed skills installed',
    emptyBody: 'Skills installed by hand never appear here.',
    errorTitle: 'Could not read managed skills',
    retry: 'Retry',
    managedCount: count => `${count} managed skill${count === 1 ? '' : 's'} installed`,
    warnings: 'Some directories were skipped',
    source: 'Source',
    installs: 'Installs',
    installedAt: 'Installed',
    openPage: 'Open the Skills.sh page',
    unknownInstalls: 'unknown',
    searchTitle: 'Search Skills.sh',
    searchIntro: 'Find skills by keyword. Descriptions come from the snapshot Skills.sh currently hosts.',
    searchPlaceholder: 'e.g. find-skills',
    searchButton: 'Search',
    searching: 'Searching Skills.sh…',
    searchEmptyTitle: 'No matching skills',
    searchEmptyBody: 'Try a different keyword.',
    searchErrorTitle: 'Search failed',
    searchErrorBody: 'Could not reach Skills.sh. Check the network and try again.',
    searchTimeout: 'Skills.sh took too long to respond. Try again.',
    searchInvalid: 'Enter a keyword between 1 and 100 characters.',
    searchResults: count => `${count} skill${count === 1 ? '' : 's'} found`,
    searchDescriptionUnavailable: 'Description unavailable',
    searchWarnings: 'Some results are incomplete',
    searchTab: 'Search Skills.sh',
    managedTab: 'Managed',
    expand: 'Expand',
    collapse: 'Collapse',
    install: 'Install',
    installing: 'Installing skill…',
    installed: name => `Installed ${name}`,
    alreadyInstalled: name => `${name} is already installed`,
    checkUpdate: 'Check for update',
    checkingUpdate: name => `Checking ${name} for updates…`,
    upToDate: name => `${name} is up to date`,
    updating: name => `Updating ${name}…`,
    updated: name => `Updated ${name}`,
    uninstall: 'Uninstall',
    uninstalling: name => `Uninstalling ${name}…`,
    removed: name => `Uninstalled ${name}`,
    localModifiedBadge: 'Locally modified',
    localModifiedMessage: 'This skill has local changes, so its files were kept. Resolve those changes manually first.',
    notManagedMessage: 'This skill was not installed by this plugin, so the operation was refused.',
    stateChangedMessage: 'The skill or snapshot changed while you were deciding. Check again before confirming.',
    sourceUnavailableMessage: 'Skills.sh does not provide a usable snapshot for this skill.',
    invalidSnapshotMessage: 'The Skills.sh snapshot failed safety validation, so nothing was written.',
    operationFailed: 'Operation failed',
    confirm: 'Confirm',
    cancel: 'Cancel',
    confirmInstallTitle: name => `Replace the installed ${name}?`,
    confirmUpdateTitle: name => `Update ${name}?`,
    confirmUninstallTitle: name => `Uninstall ${name}?`,
    confirmReplaceBody: detail => `The managed directory will be replaced. New snapshot: ${detail}. The old directory is backed up first and restored if the swap fails.`,
    confirmUninstallBody: name => `Remove ${name} from the DSH skill directory. Hand-made skills and other directories are not touched.`,
    contentDetail: (files, size) => `${files} file${files === 1 ? '' : 's'}, ${size}`,
  },
}
