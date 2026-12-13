/** Browser half: register the skill-manager settings section. */

import { SkillManagerSection } from './SkillManagerSection.tsx'
import { copy, detectLocale } from './copy.ts'
import type { ClientContext } from './types.ts'

/** The slot service must exist before the section can be contributed. */
export const inject = ['slots']

/** Register the independent settings entry. */
export function apply(ctx: ClientContext): void {
  const t = copy[detectLocale()]
  ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section',
    id: 'skill-manager',
    order: 30,
    label: () => t.nav,
  }, SkillManagerSection))
}