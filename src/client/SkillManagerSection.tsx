/** Settings section: offline list of skills installed by this plugin. */

import { useEffect, useState, type CSSProperties } from 'react'

import type { ListPayload, ManagedSkillSummary } from '../shared/protocol.ts'
import { listManagedSkills } from './api.ts'
import { copy, detectLocale, localeTag, type Locale } from './copy.ts'

type State =
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly data: ListPayload }
  | { readonly kind: 'error'; readonly message: string }

function formatInstalls(value: number | null, locale: Locale, unknown: string): string {
  if (value === null) return unknown
  return new Intl.NumberFormat(localeTag(locale)).format(value)
}

function formatDate(value: string, locale: Locale): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString(localeTag(locale))
}

function sourceLabel(sourceId: string): string {
  const segments = sourceId.split('/')
  return segments.length >= 2 ? segments.slice(0, 2).join('/') : sourceId
}

function SkillCard({ skill, locale }: { readonly skill: ManagedSkillSummary; readonly locale: Locale }): React.JSX.Element {
  const t = copy[locale]
  return (
    <li style={styles.card}>
      <div style={styles.cardHead}>
        <strong style={styles.skillName}>{skill.name}</strong>
        <span style={styles.source}>{t.source}: {sourceLabel(skill.sourceId)}</span>
      </div>
      <p style={styles.description}>{skill.description}</p>
      <dl style={styles.meta}>
        <div style={styles.metaRow}>
          <dt style={styles.metaLabel}>{t.installs}</dt>
          <dd style={styles.metaValue}>{formatInstalls(skill.installs, locale, t.unknownInstalls)}</dd>
        </div>
        <div style={styles.metaRow}>
          <dt style={styles.metaLabel}>{t.installedAt}</dt>
          <dd style={styles.metaValue}>{formatDate(skill.installedAt, locale)}</dd>
        </div>
      </dl>
      <a style={styles.link} href={skill.pageUrl} target="_blank" rel="noreferrer noopener">
        {t.openPage}
      </a>
    </li>
  )
}

/** The section the settings shell renders for the `skill-manager` entry. */
export function SkillManagerSection(): React.JSX.Element {
  const locale = detectLocale()
  const t = copy[locale]
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setState({ kind: 'loading' })
    listManagedSkills(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ kind: 'ready', data })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState({ kind: 'error', message: error instanceof Error ? error.message : String(error) })
        }
      })
    return () => { controller.abort() }
  }, [reloadToken])

  return (
    <section style={styles.page} aria-labelledby="dsh-skill-manager-title">
      <header style={styles.header}>
        <h2 id="dsh-skill-manager-title" style={styles.title}>{t.title}</h2>
        <p style={styles.intro}>{t.intro}</p>
      </header>

      {state.kind === 'loading' && (
        <div style={styles.notice} role="status">{t.loading}</div>
      )}

      {state.kind === 'error' && (
        <div style={styles.error} role="alert">
          <strong>{t.errorTitle}</strong>
          <p style={styles.errorMessage}>{state.message}</p>
          <button type="button" style={styles.button} onClick={() => { setReloadToken(token => token + 1) }}>
            {t.retry}
          </button>
        </div>
      )}

      {state.kind === 'ready' && (
        <div>
          {state.data.warnings.length > 0 && (
            <div style={styles.warning} role="status">
              <strong>{t.warnings}</strong>
              <ul style={styles.warningList}>
                {state.data.warnings.map(warning => <li key={warning}>{warning}</li>)}
              </ul>
            </div>
          )}
          {state.data.skills.length === 0 ? (
            <div style={styles.empty}>
              <strong>{t.emptyTitle}</strong>
              <p style={styles.emptyBody}>{t.emptyBody}</p>
            </div>
          ) : (
            <>
              <p style={styles.count}>{t.managedCount(state.data.skills.length)}</p>
              <ul style={styles.list}>
                {state.data.skills.map(skill => <SkillCard key={skill.name} skill={skill} locale={locale} />)}
              </ul>
            </>
          )}
        </div>
      )}
    </section>
  )
}

const styles = {
  page: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    maxWidth: '880px',
    padding: '4px 0 32px',
    color: 'inherit',
    fontSize: '14px',
    lineHeight: 1.5,
  },
  header: { display: 'flex', flexDirection: 'column', gap: '4px' },
  title: { margin: 0, fontSize: '20px', fontWeight: 650 },
  intro: { margin: 0, opacity: 0.72 },
  notice: {
    border: '1px solid rgba(127, 127, 127, 0.28)',
    borderRadius: '8px',
    padding: '12px 14px',
    opacity: 0.8,
  },
  error: {
    border: '1px solid rgba(220, 80, 80, 0.55)',
    borderRadius: '8px',
    padding: '12px 14px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    alignItems: 'flex-start',
  },
  errorMessage: { margin: 0, opacity: 0.8 },
  warning: {
    border: '1px solid rgba(210, 160, 60, 0.5)',
    borderRadius: '8px',
    padding: '10px 14px',
    marginBottom: '12px',
  },
  warningList: { margin: '6px 0 0', paddingLeft: '20px', opacity: 0.8 },
  empty: {
    border: '1px dashed rgba(127, 127, 127, 0.4)',
    borderRadius: '10px',
    padding: '22px 18px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  emptyBody: { margin: 0, opacity: 0.72 },
  count: { margin: '0 0 10px', opacity: 0.72 },
  list: { listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '10px' },
  card: {
    border: '1px solid rgba(127, 127, 127, 0.28)',
    borderRadius: '10px',
    padding: '12px 14px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  cardHead: { display: 'flex', flexWrap: 'wrap', gap: '8px 14px', alignItems: 'baseline' },
  skillName: { fontSize: '15px' },
  source: { opacity: 0.68, fontSize: '12px' },
  description: { margin: 0 },
  meta: { display: 'flex', flexWrap: 'wrap', gap: '6px 20px', margin: 0 },
  metaRow: { display: 'flex', gap: '6px', alignItems: 'baseline' },
  metaLabel: { margin: 0, opacity: 0.6, fontSize: '12px' },
  metaValue: { margin: 0, fontSize: '12px' },
  link: { color: 'inherit', fontSize: '12px' },
  button: {
    background: 'transparent',
    color: 'inherit',
    border: '1px solid currentColor',
    borderRadius: '6px',
    padding: '4px 12px',
    cursor: 'pointer',
    font: 'inherit',
  },
} satisfies Record<string, CSSProperties>