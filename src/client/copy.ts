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
}

export const copy: Record<Locale, Copy> = {
  zh: {
    nav: '技能管理',
    title: 'Skills.sh 技能',
    intro: '浏览并维护本机由本插件安装的技能。列表来自 Host 的本地记录，不需要网络。',
    loading: '正在读取受管技能…',
    emptyTitle: '尚未安装受管技能',
    emptyBody: '在线搜索与安装将在后续版本提供。手工安装的技能不会出现在这里。',
    errorTitle: '无法读取受管技能',
    retry: '重试',
    managedCount: count => `已安装 ${count} 个受管技能`,
    warnings: '部分目录被跳过',
    source: '来源',
    installs: '安装量',
    installedAt: '安装时间',
    openPage: '打开 Skills.sh 页面',
    unknownInstalls: '未知',
  },
  en: {
    nav: 'Skills',
    title: 'Skills.sh skills',
    intro: 'Browse and maintain the skills this plugin installed on this machine. The list comes from local Host records and needs no network.',
    loading: 'Reading managed skills…',
    emptyTitle: 'No managed skills installed',
    emptyBody: 'Online search and installation arrive in a later milestone. Skills installed by hand never appear here.',
    errorTitle: 'Could not read managed skills',
    retry: 'Retry',
    managedCount: count => `${count} managed skill${count === 1 ? '' : 's'} installed`,
    warnings: 'Some directories were skipped',
    source: 'Source',
    installs: 'Installs',
    installedAt: 'Installed',
    openPage: 'Open the Skills.sh page',
    unknownInstalls: 'unknown',
  },
}