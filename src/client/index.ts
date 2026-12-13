/** Browser half: register the skill-manager settings section. */

import { SkillManagerSection } from './SkillManagerSection.tsx'
import { detectLocale } from './copy.ts'
import type { ClientContext } from './types.ts'

/** The slot service must exist before the section can be contributed. */
export const inject = ['slots']

/** Register the independent settings entry. */
export function apply(ctx: ClientContext): void {
  const locale = detectLocale()
  ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section',
    id: 'skill-manager',
    order: 30,
    label: () => locale === 'zh' ? '技能管理' : 'Skills',
  }, SkillManagerSection))
}