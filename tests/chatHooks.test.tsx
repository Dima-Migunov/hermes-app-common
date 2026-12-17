import { act, useReducer, useRef } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  chatReducer,
  type ChatAction,
  type ChatState,
} from '@/chatReducer'
import { downloadPreviewCache } from '@/previewCache'
import type { ConnectionStatus, PromptEvent } from '@/protocol'
import { SessionBookkeeping } from '@/sessionBookkeeping'
import { useDownloads } from '@/useDownloads'
import { useModelCatalog } from '@/useModelCatalog'
import { useNotices } from '@/useNotices'
import { useSessionLifecycle } from '@/useSessionLifecycle'
import {
  createStubPort,
  createTestState,
  type TestConfig,
  type TestDownload,
  type TestIdentity,
} from './support/controllerPort'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const session = {
  id: 'session-a',
  title: 'Session A',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:01.000Z',
}

const catalog = {
  providers: [],
  currentModel: 'hermes-test',
  currentProvider: 'test',
}

type TestChatState = ChatState<TestIdentity, TestConfig, TestDownload>

let api: ReturnType<typeof createStubPort>
let root: Root | null = null
let container: HTMLDivElement | null = null

let probe: Record<string, unknown> = {}
const noPrefetch = async (): Promise<void> => undefined

async function flush(): Promise<void> {
  await act(async () => {
    for (let index = 0; index < 10; index += 1) await Promise.resolve()
  })
}

async function mount(render: () => React.ReactNode): Promise<void> {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => {
    root?.render(render())
  })
  await flush()
}

function stateWith(overrides: Partial<TestChatState>): TestChatState {
  return { ...createTestState(), ...overrides }
}

const CONNECTED: ConnectionStatus = { state: 'connected' }

beforeEach(() => {
  api = createStubPort()
  probe = {}
  downloadPreviewCache.clear()
  api.getIdentity.mockResolvedValue({ address: 'client-address', publicKey: 'client-key' })
  api.getConfig.mockResolvedValue({ ticket: null })
  api.getConnectionStatus.mockResolvedValue(CONNECTED)
  api.listSessions.mockResolvedValue([session])
  api.getActiveSession.mockResolvedValue({ session, messages: [] })
  api.getNotices.mockResolvedValue([])
  api.listDownloads.mockResolvedValue([])
  api.modelsCatalog.mockResolvedValue(catalog)
  api.onConnectionStatus.mockReturnValue(() => undefined)
  api.onHistoryChanged.mockReturnValue(() => undefined)
  api.onNotice.mockReturnValue(() => undefined)
  api.onPromptEvent.mockReturnValue(() => undefined)
  api.onDownloadState.mockReturnValue(() => undefined)
  api.copyText.mockResolvedValue(undefined)
})

afterEach(async () => {
  await act(async () => {
    root?.unmount()
  })
  container?.remove()
  root = null
  container = null
  vi.useRealTimers()
})

describe('session lifecycle hook', () => {
  function Host(): null {
    const [state, dispatch] = useReducer<
      TestChatState,
      [ChatAction<TestIdentity, TestConfig, TestDownload>]
    >(chatReducer, createTestState())
    const stateRef = useRef(state)
    stateRef.current = state
    const bookkeeping = useRef(new SessionBookkeeping()).current
    const lifecycle = useSessionLifecycle(api, dispatch, stateRef, noPrefetch, bookkeeping)
    probe = { state, ...lifecycle }
    return null
  }

  it('bootstraps and creates a session through the port', async () => {
    await mount(() => <Host />)

    const bootstrapped = probe.state as TestChatState
    expect(bootstrapped.activeSessionId).toBe('session-a')
    expect(api.onPromptEvent).toHaveBeenCalledTimes(1)

    const created = { ...session, id: 'session-b', title: 'Session B' }
    api.createSession.mockResolvedValue(created)
    await act(async () => {
      await (probe.createSession as () => Promise<void>)()
    })
    await flush()

    expect(api.createSession).toHaveBeenCalledTimes(1)
    expect((probe.state as TestChatState).activeSessionId).toBe('session-b')
  })

  it('applies prompt events to sidebar previews and tracks sent prompts', async () => {
    let handler: ((event: PromptEvent) => void) | null = null
    api.onPromptEvent.mockImplementation((next) => {
      handler = next
      return () => undefined
    })
    await mount(() => <Host />)

    act(() => {
      ;(probe.trackPromptSend as (sessionId: string, text: string) => void)(
        'session-a',
        'How\nlong?',
      )
    })
    await flush()
    expect((probe.state as TestChatState).sessionPreviews['session-a']).toBe('How long?')

    await act(async () => {
      handler?.({ requestId: 'request-1', type: 'start', sessionId: 'session-a' })
      handler?.({ requestId: 'request-1', type: 'delta', content: 'Live answer' })
    })
    await flush()
    expect((probe.state as TestChatState).sessionPreviews['session-a']).toBe('Live answer')
  })

  it('preserves composer state for an existing session', async () => {
    await mount(() => <Host />)

    act(() => {
      ;(
        probe.preserveComposer as (
          sessionId: string,
          draft: string,
          attachments: never[],
          queued: never[],
        ) => void
      )('session-a', 'unsent draft', [], [])
    })
    await flush()

    expect((probe.state as TestChatState).composerPresence['session-a']?.draft).toBe(
      'unsent draft',
    )
  })
})

describe('model catalog hook', () => {
  function Host({ initial }: { initial?: TestChatState }): null {
    const [state, dispatch] = useReducer<
      TestChatState,
      [ChatAction<TestIdentity, TestConfig, TestDownload>]
    >(chatReducer, initial ?? createTestState())
    const stateRef = useRef(state)
    stateRef.current = state
    const bookkeeping = useRef(new SessionBookkeeping()).current
    const model = useModelCatalog(
      api,
      dispatch,
      stateRef,
      state.activeSessionId,
      state.connection.state,
      bookkeeping,
    )
    probe = { state, ...model }
    return null
  }

  it('loads the active catalog and the picker through the port', async () => {
    await mount(() => (
      <Host initial={stateWith({ connection: CONNECTED, activeSessionId: 'session-a' })} />
    ))

    expect(api.modelsCatalog).toHaveBeenCalledWith('session-a')
    expect((probe.state as TestChatState).modelCatalogs['session-a']).toEqual(catalog)

    await act(async () => {
      await (probe.openModelPicker as (id: string) => Promise<void>)('session-a')
    })
    await flush()

    const after = probe.state as TestChatState
    expect(after.modelPicker.sessionId).toBe('session-a')
    expect(after.modelPicker.loading).toBe(false)
    expect(api.modelsCatalog).toHaveBeenCalledTimes(2)
  })

  it('joins concurrent catalog requests for the same session', async () => {
    let resolveCatalog!: (value: typeof catalog) => void
    api.modelsCatalog.mockReturnValue(
      new Promise((resolve) => {
        resolveCatalog = resolve
      }),
    )
    await mount(() => <Host initial={stateWith({ connection: CONNECTED, activeSessionId: 'session-a' })} />)

    const prefetch = probe.prefetchCatalog as (sessionId: string) => Promise<void>
    let first: Promise<void> = Promise.resolve()
    let second: Promise<void> = Promise.resolve()
    await act(async () => {
      first = prefetch('session-a')
      second = prefetch('session-a')
      await Promise.resolve()
    })

    expect(api.modelsCatalog).toHaveBeenCalledTimes(1)
    await act(async () => {
      resolveCatalog(catalog)
      await Promise.all([first, second])
    })
    await flush()
    expect((probe.state as TestChatState).modelCatalogs['session-a']).toEqual(catalog)
  })

  it('retries a cold-route catalog failure with bounded backoff', async () => {
    vi.useFakeTimers()
    api.modelsCatalog
      .mockRejectedValueOnce(new Error('cold route'))
      .mockResolvedValueOnce(catalog)
    await mount(() => (
      <Host initial={stateWith({ connection: CONNECTED, activeSessionId: 'session-a' })} />
    ))

    expect(api.modelsCatalog).toHaveBeenCalledTimes(1)
    await act(async () => {
      vi.advanceTimersByTime(1999)
    })
    expect(api.modelsCatalog).toHaveBeenCalledTimes(1)

    await act(async () => {
      vi.advanceTimersByTime(1)
    })
    await flush()
    expect(api.modelsCatalog).toHaveBeenCalledTimes(2)
    expect((probe.state as TestChatState).modelCatalogs['session-a']).toEqual(catalog)
  })
})

describe('downloads hook', () => {
  function Host(): null {
    const [state, dispatch] = useReducer<
      TestChatState,
      [ChatAction<TestIdentity, TestConfig, TestDownload>]
    >(chatReducer, createTestState())
    probe = { state, ...useDownloads(api, dispatch) }
    return null
  }

  const download = {
    id: 'file-1',
    toolCallId: 'serve',
    name: 'backup.tar',
    mime: 'application/x-tar',
    size: 1024,
    bytes: 0,
    status: 'offered' as const,
  }

  it('applies the command result and clears the preview cache on delete', async () => {
    await mount(() => <Host />)

    api.startDownload.mockResolvedValue(download)
    await act(async () => {
      await (probe.startDownload as (id: string) => Promise<void>)('file-1')
    })
    await flush()
    expect((probe.state as TestChatState).downloads['file-1']).toEqual(download)

    downloadPreviewCache.set('file-1', 'data:image/jpeg;base64,AA==')
    api.deleteDownload.mockResolvedValue({ ...download, status: 'deleted' })
    await act(async () => {
      await (probe.deleteDownload as (id: string) => Promise<void>)('file-1')
    })
    await flush()

    expect(api.deleteDownload).toHaveBeenCalledWith('file-1')
    expect(downloadPreviewCache.get('file-1')).toBeUndefined()
    expect((probe.state as TestChatState).downloads['file-1']?.status).toBe('deleted')
  })
})

describe('notices hook', () => {
  function Host(): null {
    const [state, dispatch] = useReducer<
      TestChatState,
      [ChatAction<TestIdentity, TestConfig, TestDownload>]
    >(chatReducer, createTestState())
    probe = { state, ...useNotices(api, dispatch, state.notices) }
    return null
  }

  it('turns a clipboard failure into a dismissal-proof warning and dismisses it', async () => {
    await mount(() => <Host />)

    api.copyText.mockRejectedValue(new Error('clipboard unavailable'))
    await act(async () => {
      await (probe.copyText as (text: string) => Promise<void>)('answer')
    })
    await flush()

    const notices = (probe.state as TestChatState).notices
    expect(notices.map((notice) => notice.message)).toEqual(['clipboard unavailable'])

    act(() => {
      ;(probe.dismissNotice as (id: string) => void)(notices[0]!.id)
    })
    await flush()
    expect((probe.state as TestChatState).notices).toEqual([])
  })
})
