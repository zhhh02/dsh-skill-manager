/** Settings section: Skills.sh search plus the offline managed-skill list. */

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'

import {
  MAX_SEARCH_QUERY_LENGTH,
  type ListPayload,
  type ManagedSkillSummary,
  type SearchPayload,
  type SearchResult,
} from '../shared/protocol.ts'
import { HostRequestError, listManagedSkills, searchSkills } from './api.ts'
import { copy, detectLocale, localeTag, type Copy, type Locale } from './copy.ts'

type ListState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly data: ListPayload }
  | { readonly kind: 'error'; readonly message: string }

type SearchState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'loading'; readonly query: string }
  | { readonly kind: 'ready'; readonly query: string; readonly data: SearchPayload }
  | { readonly kind: 'error'; readonly query: string; readonly code: string }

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

function searchErrorMessage(code: string, t: Copy): string {
  if (code === 'upstream-timeout') return t.searchTimeout
  if (code === 'invalid-query') return t.searchInvalid
  return t.searchErrorBody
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

function SearchCard({ skill, locale }: { readonly skill: SearchResult; readonly locale: Locale }): React.JSX.Element {
  const t = copy[locale]
  return (
    <li style={styles.card}>
      <div style={styles.cardHead}>
        <strong style={styles.skillName}>{skill.name}</strong>
        <span style={styles.source}>{t.source}: {skill.sourceRepo}</span>
      </div>
      <p style={styles.description}>{skill.description ?? t.searchDescriptionUnavailable}</p>
      <dl style={styles.meta}>
        <div style={styles.metaRow}>
          <dt style={styles.metaLabel}>{t.installs}</dt>
          <dd style={styles.metaValue}>{formatInstalls(skill.installs, locale, t.unknownInstalls)}</dd>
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
  const [listState, setListState] = useState<ListState>({ kind: 'loading' })
  const [reloadToken, setReloadToken] = useState(0)
  const [query, setQuery] = useState('')
  const [searchState, setSearchState] = useState<SearchState>({ kind: 'idle' })
  const searchAbort = useRef<AbortController | null>(null)
  const searchSequence = useRef(0)

  useEffect(() => {
    const controller = new AbortController()
    setListState({ kind: 'loading' })
    listManagedSkills(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setListState({ kind: 'ready', data })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setListState({ kind: 'error', message: error instanceof Error ? error.message : String(error) })
        }
      })
    return () => { controller.abort() }
  }, [reloadToken])

  useEffect(() => () => { searchAbort.current?.abort() }, [])

  function runSearch(raw: string): void {
    const trimmed = raw.trim()
    searchAbort.current?.abort()
    const sequence = searchSequence.current + 1
    searchSequence.current = sequence

    if (trimmed.length === 0 || trimmed.length > MAX_SEARCH_QUERY_LENGTH) {
      setSearchState({ kind: 'error', query: trimmed, code: 'invalid-query' })
      return
    }

    const controller = new AbortController()
    searchAbort.current = controller
    setSearchState({ kind: 'loading', query: trimmed })

    searchSkills(trimmed, controller.signal)
      .then((data) => {
        if (controller.signal.aborted || sequence !== searchSequence.current) return
        setSearchState({ kind: 'ready', query: trimmed, data })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || sequence !== searchSequence.current) return
        const code = error instanceof HostRequestError ? error.code : 'unknown'
        setSearchState({ kind: 'error', query: trimmed, code })
      })
  }

  function onSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    runSearch(query)
  }

  return (
    <section style={styles.page} aria-labelledby="dsh-skill-manager-title">
      <header style={styles.header}>
        <h2 id="dsh-skill-manager-title" style={styles.title}>{t.title}</h2>
        <p style={styles.intro}>{t.intro}</p>
      </header>

      <section style={styles.block} aria-labelledby="dsh-skill-manager-search-title">
        <h3 id="dsh-skill-manager-search-title" style={styles.sectionTitle}>{t.searchTitle}</h3>
        <p style={styles.sectionIntro}>{t.searchIntro}</p>
        <form style={styles.searchForm} onSubmit={onSubmit}>
          <input
            type="search"
            value={query}
            onChange={(event) => { setQuery(event.target.value) }}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchPlaceholder}
            maxLength={MAX_SEARCH_QUERY_LENGTH}
            style={styles.input}
          />
          <button type="submit" style={styles.button} disabled={searchState.kind === 'loading'}>
            {t.searchButton}
          </button>
        </form>

        {searchState.kind === 'loading' && (
          <div style={styles.notice} role="status">{t.searching}</div>
        )}

        {searchState.kind === 'error' && (
          <div style={styles.error} role="alert">
            <strong>{t.searchErrorTitle}</strong>
            <p style={styles.errorMessage}>{searchErrorMessage(searchState.code, t)}</p>
            <button type="button" style={styles.button} onClick={() => { runSearch(searchState.query) }}>
              {t.retry}
            </button>
          </div>
        )}

        {searchState.kind === 'ready' && (
          <div>
            {searchState.data.warnings.length > 0 && (
              <div style={styles.warning} role="status">
                <strong>{t.searchWarnings}</strong>
                <ul style={styles.warningList}>
                  {searchState.data.warnings.map(warning => <li key={warning}>{warning}</li>)}
                </ul>
              </div>
            )}
            {searchState.data.results.length === 0 ? (
              <div style={styles.empty}>
                <strong>{t.searchEmptyTitle}</strong>
                <p style={styles.emptyBody}>{t.searchEmptyBody}</p>
              </div>
            ) : (
              <>
                <p style={styles.count}>{t.searchResults(searchState.data.results.length)}</p>
                <ul style={styles.list}>
                  {searchState.data.results.map(skill => <SearchCard key={skill.sourceId} skill={skill} locale={locale} />)}
                </ul>
              </>
            )}
          </div>
        )}
      </section>

      <section style={styles.block} aria-labelledby="dsh-skill-manager-managed-title">
        <h3 id="dsh-skill-manager-managed-title" style={styles.sectionTitle}>{t.managedTitle}</h3>

        {listState.kind === 'loading' && (
          <div style={styles.notice} role="status">{t.loading}</div>
        )}

        {listState.kind === 'error' && (
          <div style={styles.error} role="alert">
            <strong>{t.errorTitle}</strong>
            <p style={styles.errorMessage}>{listState.message}</p>
            <button type="button" style={styles.button} onClick={() => { setReloadToken(token => token + 1) }}>
              {t.retry}
            </button>
          </div>
        )}

        {listState.kind === 'ready' && (
          <div>
            {listState.data.warnings.length > 0 && (
              <div style={styles.warning} role="status">
                <strong>{t.warnings}</strong>
                <ul style={styles.warningList}>
                  {listState.data.warnings.map(warning => <li key={warning}>{warning}</li>)}
                </ul>
              </div>
            )}
            {listState.data.skills.length === 0 ? (
              <div style={styles.empty}>
                <strong>{t.emptyTitle}</strong>
                <p style={styles.emptyBody}>{t.emptyBody}</p>
              </div>
            ) : (
              <>
                <p style={styles.count}>{t.managedCount(listState.data.skills.length)}</p>
                <ul style={styles.list}>
                  {listState.data.skills.map(skill => <SkillCard key={skill.name} skill={skill} locale={locale} />)}
                </ul>
              </>
            )}
          </div>
        )}
      </section>
    </section>
  )
}

const styles = {
  page: {
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
    maxWidth: '880px',
    padding: '4px 0 32px',
    color: 'inherit',
    fontSize: '14px',
    lineHeight: 1.5,
  },
  header: { display: 'flex', flexDirection: 'column', gap: '4px' },
  title: { margin: 0, fontSize: '20px', fontWeight: 650 },
  intro: { margin: 0, opacity: 0.72 },
  block: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    borderTop: '1px solid rgba(127, 127, 127, 0.18)',
    paddingTop: '16px',
  },
  sectionTitle: { margin: 0, fontSize: '16px', fontWeight: 600 },
  sectionIntro: { margin: 0, opacity: 0.72 },
  searchForm: { display: 'flex', gap: '8px', flexWrap: 'wrap' },
  input: {
    flex: '1 1 220px',
    minWidth: 0,
    padding: '6px 10px',
    borderRadius: '6px',
    border: '1px solid rgba(127, 127, 127, 0.4)',
    background: 'transparent',
    color: 'inherit',
    font: 'inherit',
  },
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