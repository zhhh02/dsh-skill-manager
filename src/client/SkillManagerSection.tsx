/** Settings section: Skills.sh search plus the offline managed-skill list. */

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'

import {
  MAX_SEARCH_QUERY_LENGTH,
  type ListPayload,
  type ManagedSkillSummary,
  type SearchPayload,
  type SearchResult,
  type SkillContentSummary,
} from '../shared/protocol.ts'
import {
  HostRequestError,
  checkSkillUpdate,
  installSkill,
  listManagedSkills,
  searchSkills,
  uninstallSkill,
  updateSkill,
} from './api.ts'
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

type PendingAction =
  | {
    readonly kind: 'install'
    readonly sourceId: string
    readonly name: string
    readonly currentHash: string
    readonly incomingHash: string
    readonly incoming: SkillContentSummary
  }
  | {
    readonly kind: 'update'
    readonly name: string
    readonly currentHash: string
    readonly incomingHash: string
    readonly incoming: SkillContentSummary
  }
  | { readonly kind: 'uninstall'; readonly name: string; readonly currentHash: string }

type OperationState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'busy'; readonly message: string }
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'success'; readonly message: string }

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

function operationErrorMessage(error: unknown, t: Copy): string {
  if (!(error instanceof HostRequestError)) return error instanceof Error ? error.message : String(error)
  if (error.code === 'local-modified') return t.localModifiedMessage
  if (error.code === 'not-managed') return t.notManagedMessage
  if (error.code === 'state-changed') return t.stateChangedMessage
  if (error.code === 'source-unavailable') return t.sourceUnavailableMessage
  if (error.code === 'invalid-snapshot') return t.invalidSnapshotMessage
  if (error.code === 'upstream-timeout') return t.searchTimeout
  if (error.code === 'upstream-error' || error.code === 'upstream-too-large') return t.searchErrorBody
  return error.message
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function contentDetail(skill: SkillContentSummary, t: Copy): string {
  return t.contentDetail(skill.files.length, formatBytes(skill.totalBytes))
}

function DescriptionText({
  text,
  fallback,
  t,
}: {
  readonly text: string | null
  readonly fallback?: string
  readonly t: Copy
}): React.JSX.Element | null {
  const [expanded, setExpanded] = useState(false)
  const value = text ?? fallback ?? ''
  if (value.length === 0) return null
  const canCollapse = value.length > 180
  return (
    <div style={styles.descriptionWrap}>
      <p style={{ ...styles.description, ...(canCollapse && !expanded ? styles.clamped : {}) }}>{value}</p>
      {canCollapse && (
        <button type="button" style={styles.inlineButton} onClick={() => { setExpanded(current => !current) }}>
          {expanded ? t.collapse : t.expand}
        </button>
      )}
    </div>
  )
}

function SkillCard({
  skill,
  locale,
  busy,
  onCheckUpdate,
  onUninstall,
}: {
  readonly skill: ManagedSkillSummary
  readonly locale: Locale
  readonly busy: boolean
  readonly onCheckUpdate: (name: string) => void
  readonly onUninstall: (name: string) => void
}): React.JSX.Element {
  const t = copy[locale]
  return (
    <li style={styles.card}>
      <div style={styles.cardTop}>
        <div style={styles.cardHead}>
          <strong style={styles.skillName}>{skill.name}</strong>
          <span style={styles.source}>{t.source}: {sourceLabel(skill.sourceId)}</span>
          {skill.modified && <span style={styles.badge}>{t.localModifiedBadge}</span>}
        </div>
        <div style={styles.actions}>
          <button type="button" style={styles.button} disabled={busy} onClick={() => { onCheckUpdate(skill.name) }}>
            {t.checkUpdate}
          </button>
          <button type="button" style={styles.button} disabled={busy} onClick={() => { onUninstall(skill.name) }}>
            {t.uninstall}
          </button>
        </div>
      </div>
      <DescriptionText text={skill.description} t={t} />
      <div style={styles.cardFoot}>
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
      </div>
    </li>
  )
}

function SearchCard({
  skill,
  locale,
  busy,
  onInstall,
}: {
  readonly skill: SearchResult
  readonly locale: Locale
  readonly busy: boolean
  readonly onInstall: (sourceId: string) => void
}): React.JSX.Element {
  const t = copy[locale]
  return (
    <li style={styles.card}>
      <div style={styles.cardTop}>
        <div style={styles.cardHead}>
          <strong style={styles.skillName}>{skill.name}</strong>
          <span style={styles.source}>{t.source}: {skill.sourceRepo}</span>
        </div>
        <div style={styles.actions}>
          <button type="button" style={styles.button} disabled={busy} onClick={() => { onInstall(skill.sourceId) }}>
            {t.install}
          </button>
        </div>
      </div>
      <DescriptionText text={skill.description} fallback={t.searchDescriptionUnavailable} t={t} />
      <div style={styles.cardFoot}>
        <dl style={styles.meta}>
          <div style={styles.metaRow}>
            <dt style={styles.metaLabel}>{t.installs}</dt>
            <dd style={styles.metaValue}>{formatInstalls(skill.installs, locale, t.unknownInstalls)}</dd>
          </div>
        </dl>
        <a style={styles.link} href={skill.pageUrl} target="_blank" rel="noreferrer noopener">
          {t.openPage}
        </a>
      </div>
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
  const [operation, setOperation] = useState<OperationState>({ kind: 'idle' })
  const [pending, setPending] = useState<PendingAction | null>(null)
  const [activeTab, setActiveTab] = useState<'search' | 'managed'>('search')
  const actionAbort = useRef<AbortController | null>(null)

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
  useEffect(() => () => { actionAbort.current?.abort() }, [])

  function refreshList(): void {
    setReloadToken(token => token + 1)
  }

  function startAction(): AbortController {
    actionAbort.current?.abort()
    const controller = new AbortController()
    actionAbort.current = controller
    return controller
  }

  async function runInstall(
    sourceId: string,
    confirmation?: { readonly currentHash: string; readonly incomingHash: string },
  ): Promise<void> {
    const controller = startAction()
    setOperation({ kind: 'busy', message: t.installing })
    try {
      const result = await installSkill(sourceId, confirmation, controller.signal)
      if (controller.signal.aborted) return
      if (result.status === 'installed') {
        setPending(null)
        setOperation({ kind: 'success', message: t.installed(result.skill.name) })
        setActiveTab('managed')
        refreshList()
      } else if (result.status === 'already-installed') {
        setPending(null)
        setOperation({ kind: 'success', message: t.alreadyInstalled(result.skill.name) })
        setActiveTab('managed')
      } else if (result.status === 'confirmation-required') {
        setPending({
          kind: 'install',
          sourceId,
          name: result.incoming.name,
          currentHash: result.current.contentHash,
          incomingHash: result.incoming.contentHash,
          incoming: result.incoming,
        })
        setOperation({ kind: 'idle' })
      } else {
        setPending(null)
        setOperation({ kind: 'error', message: result.message })
      }
    } catch (error) {
      if (!controller.signal.aborted) setOperation({ kind: 'error', message: operationErrorMessage(error, t) })
    }
  }

  async function runUpdate(
    name: string,
    confirmation?: { readonly currentHash: string; readonly incomingHash: string },
  ): Promise<void> {
    const controller = startAction()
    setOperation({ kind: 'busy', message: t.updating(name) })
    try {
      const result = await updateSkill(name, confirmation, controller.signal)
      if (controller.signal.aborted) return
      if (result.status === 'updated') {
        setPending(null)
        setOperation({ kind: 'success', message: t.updated(result.skill.name) })
        refreshList()
      } else if (result.status === 'up-to-date') {
        setPending(null)
        setOperation({ kind: 'success', message: t.upToDate(result.skill.name) })
      } else if (result.status === 'confirmation-required') {
        setPending({
          kind: 'update',
          name,
          currentHash: result.current.contentHash,
          incomingHash: result.incoming.contentHash,
          incoming: result.incoming,
        })
        setOperation({ kind: 'idle' })
      } else {
        setPending(null)
        setOperation({ kind: 'error', message: t.localModifiedMessage })
      }
    } catch (error) {
      if (!controller.signal.aborted) setOperation({ kind: 'error', message: operationErrorMessage(error, t) })
    }
  }

  async function runUninstall(
    name: string,
    confirmation?: { readonly currentHash: string },
  ): Promise<void> {
    const controller = startAction()
    setOperation({ kind: 'busy', message: t.uninstalling(name) })
    try {
      const result = await uninstallSkill(name, confirmation, controller.signal)
      if (controller.signal.aborted) return
      if (result.status === 'removed') {
        setPending(null)
        setOperation({ kind: 'success', message: t.removed(result.name) })
        refreshList()
      } else if (result.status === 'confirmation-required') {
        setPending({ kind: 'uninstall', name, currentHash: result.skill.contentHash })
        setOperation({ kind: 'idle' })
      } else {
        setPending(null)
        setOperation({ kind: 'error', message: t.localModifiedMessage })
      }
    } catch (error) {
      if (!controller.signal.aborted) setOperation({ kind: 'error', message: operationErrorMessage(error, t) })
    }
  }

  async function handleCheckUpdate(name: string): Promise<void> {
    const controller = startAction()
    setOperation({ kind: 'busy', message: t.checkingUpdate(name) })
    try {
      const result = await checkSkillUpdate(name, controller.signal)
      if (controller.signal.aborted) return
      if (result.status === 'up-to-date') {
        setOperation({ kind: 'success', message: t.upToDate(name) })
      } else if (result.status === 'update-available') {
        setPending({
          kind: 'update',
          name,
          currentHash: result.skill.contentHash,
          incomingHash: result.incoming.contentHash,
          incoming: result.incoming,
        })
        setOperation({ kind: 'idle' })
      } else {
        setOperation({ kind: 'error', message: t.localModifiedMessage })
      }
    } catch (error) {
      if (!controller.signal.aborted) setOperation({ kind: 'error', message: operationErrorMessage(error, t) })
    }
  }

  function handleConfirm(): void {
    if (pending === null) return
    if (pending.kind === 'install') {
      void runInstall(pending.sourceId, { currentHash: pending.currentHash, incomingHash: pending.incomingHash })
    } else if (pending.kind === 'update') {
      void runUpdate(pending.name, { currentHash: pending.currentHash, incomingHash: pending.incomingHash })
    } else {
      void runUninstall(pending.name, { currentHash: pending.currentHash })
    }
  }

  function cancelPending(): void {
    setPending(null)
    setOperation({ kind: 'idle' })
  }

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
    setActiveTab('search')
    runSearch(query)
  }

  return (
    <section style={styles.page} aria-labelledby="dsh-skill-manager-title">
      <header style={styles.header}>
        <h2 id="dsh-skill-manager-title" style={styles.title}>{t.title}</h2>
        <p style={styles.intro}>{t.intro}</p>
      </header>

      {operation.kind === 'busy' && (
        <div style={styles.notice} role="status">{operation.message}</div>
      )}

      {operation.kind === 'success' && (
        <div style={styles.success} role="status">{operation.message}</div>
      )}

      {operation.kind === 'error' && (
        <div style={styles.error} role="alert">
          <strong>{t.operationFailed}</strong>
          <p style={styles.errorMessage}>{operation.message}</p>
        </div>
      )}

      {pending !== null && (
        <div style={styles.confirm} role="alertdialog" aria-label={t.confirm}>
          <strong>
            {pending.kind === 'install'
              ? t.confirmInstallTitle(pending.name)
              : pending.kind === 'update'
                ? t.confirmUpdateTitle(pending.name)
                : t.confirmUninstallTitle(pending.name)}
          </strong>
          <p style={styles.errorMessage}>
            {pending.kind === 'uninstall'
              ? t.confirmUninstallBody(pending.name)
              : t.confirmReplaceBody(contentDetail(pending.incoming, t))}
          </p>
          <div style={styles.actions}>
            <button type="button" style={styles.button} onClick={handleConfirm}>{t.confirm}</button>
            <button type="button" style={styles.button} onClick={cancelPending}>{t.cancel}</button>
          </div>
        </div>
      )}

      <div style={styles.tabs} role="tablist" aria-label={t.title}>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'search'}
          style={{ ...styles.tab, ...(activeTab === 'search' ? styles.tabActive : {}) }}
          onClick={() => { setActiveTab('search') }}
        >
          {t.searchTab}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'managed'}
          style={{ ...styles.tab, ...(activeTab === 'managed' ? styles.tabActive : {}) }}
          onClick={() => { setActiveTab('managed') }}
        >
          {t.managedTab}{listState.kind === 'ready' ? ` (${listState.data.skills.length})` : ''}
        </button>
      </div>

      {activeTab === 'search' && (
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
                  {searchState.data.results.map(skill => (
                    <SearchCard
                      key={skill.sourceId}
                      skill={skill}
                      locale={locale}
                      busy={operation.kind === 'busy'}
                      onInstall={(sourceId) => { void runInstall(sourceId) }}
                    />
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </section>
      )}

      {activeTab === 'managed' && (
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
                  {listState.data.skills.map(skill => (
                    <SkillCard
                      key={skill.name}
                      skill={skill}
                      locale={locale}
                      busy={operation.kind === 'busy'}
                      onCheckUpdate={(name) => { void handleCheckUpdate(name) }}
                      onUninstall={(name) => { void runUninstall(name) }}
                    />
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </section>
      )}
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
    paddingTop: '12px',
  },
  tabs: {
    display: 'flex',
    gap: '4px',
    borderBottom: '1px solid rgba(127, 127, 127, 0.24)',
  },
  tab: {
    background: 'transparent',
    color: 'inherit',
    border: 'none',
    borderBottom: '2px solid transparent',
    padding: '6px 10px',
    cursor: 'pointer',
    font: 'inherit',
    opacity: 0.68,
  },
  tabActive: {
    borderBottomColor: 'currentColor',
    opacity: 1,
    fontWeight: 600,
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
  success: {
    border: '1px solid rgba(60, 160, 90, 0.5)',
    borderRadius: '8px',
    padding: '12px 14px',
  },
  confirm: {
    border: '1px solid rgba(210, 160, 60, 0.65)',
    borderRadius: '8px',
    padding: '12px 14px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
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
  list: { listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '8px' },
  card: {
    border: '1px solid rgba(127, 127, 127, 0.28)',
    borderRadius: '8px',
    padding: '10px 12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  cardTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', flexWrap: 'wrap' },
  cardFoot: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap' },
  cardHead: { display: 'flex', flexWrap: 'wrap', gap: '8px 14px', alignItems: 'baseline' },
  skillName: { fontSize: '15px' },
  source: { opacity: 0.68, fontSize: '12px' },
  descriptionWrap: { display: 'flex', flexDirection: 'column', gap: '2px', alignItems: 'flex-start' },
  description: { margin: 0, fontSize: '13px', lineHeight: 1.45 },
  clamped: {
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: 3,
    overflow: 'hidden',
  } as CSSProperties,
  inlineButton: {
    background: 'transparent',
    color: 'inherit',
    border: 'none',
    padding: 0,
    cursor: 'pointer',
    font: 'inherit',
    fontSize: '12px',
    opacity: 0.72,
    textDecoration: 'underline',
  },
  badge: {
    border: '1px solid rgba(210, 160, 60, 0.65)',
    borderRadius: '999px',
    padding: '0 8px',
    fontSize: '11px',
  },
  actions: { display: 'flex', flexWrap: 'wrap', gap: '8px' },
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
    padding: '3px 10px',
    cursor: 'pointer',
    font: 'inherit',
  },
} satisfies Record<string, CSSProperties>
