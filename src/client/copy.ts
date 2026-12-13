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
  },
}