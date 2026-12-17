import { useCallback, useEffect, useRef, type Dispatch } from 'react'
import type { ChatAction, ChatState } from './chatReducer.js'
import type { ChatControllerPort } from './chatControllerPort.js'
import { messageOf } from './errors.js'
import type { ConnectionState, DownloadState } from './protocol.js'
import type { SessionBookkeeping } from './sessionBookkeeping.js'

type StateRef<TIdentity, TConfig, TDownload extends DownloadState> = {
  readonly current: ChatState<TIdentity, TConfig, TDownload>
}

export interface ModelCatalogController {
  /** Prefetch the catalog once startup knows the active session is connected. */
  prefetchCatalog(sessionId: string): Promise<void>
  openModelPicker(sessionId: string): Promise<void>
  closeModelPicker(): void
  selectModel(sessionId: string, model: string, provider: string, mode?: string): Promise<void>
}

// A cold route can fail the first catalog request; retry while connected.
const MODEL_CATALOG_RETRY_DELAYS_MS = [2_000, 4_000, 8_000]

/**
 * Model-catalog fetching and the picker. A fetch opens two gateway streams, so concurrent
 * callers join the request already in flight.
 */
export function useModelCatalog<
  TIdentity,
  TConfig,
  TDownload extends DownloadState = DownloadState,
>(
  api: ChatControllerPort<TIdentity, TConfig, TDownload>,
  dispatch: Dispatch<ChatAction<TIdentity, TConfig, TDownload>>,
  stateRef: StateRef<TIdentity, TConfig, TDownload>,
  activeSessionId: string | null,
  connection: ConnectionState,
  bookkeeping: SessionBookkeeping,
): ModelCatalogController {
  const pickerSeq = useRef(0)
  const modelSwitchSeq = useRef<Record<string, number>>({})
  const inFlightSwitches = useRef(new Set<string>())

  const refreshModelCatalog = useCallback(
    async (sessionId: string): Promise<void> => {
      // Only called after the connection is live; a request before that can wedge the Android
      // IPC path. Each fetch opens two gateway streams, so join one already in flight.
      if (stateRef.current.modelCatalogs[sessionId]) return
      const pending = bookkeeping.requestFor(sessionId)
      if (pending) return pending
      const sequence = bookkeeping.nextFetch(sessionId)
      const request = (async () => {
        for (let attempt = 0; ; attempt += 1) {
          try {
            const catalog = await api.modelsCatalog(sessionId)
            if (sequence !== bookkeeping.fetchSequence(sessionId)) return
            dispatch({ type: 'model/catalog-loaded', sessionId, catalog })
            return
          } catch (error) {
            if (sequence !== bookkeeping.fetchSequence(sessionId)) return
            if (
              error instanceof Error &&
              (error as Error & { code?: string }).code === 'not-found'
            ) {
              dispatch({ type: 'model/catalog-unsupported', sessionId })
              return
            }
            const delay = MODEL_CATALOG_RETRY_DELAYS_MS[attempt]
            if (delay === undefined || stateRef.current.connection.state !== 'connected') return
            await new Promise((resolve) => setTimeout(resolve, delay))
          }
        }
      })()
      bookkeeping.trackRequest(sessionId, request)
      try {
        await request
      } finally {
        bookkeeping.releaseRequest(sessionId, request)
      }
    },
    [api, bookkeeping, dispatch, stateRef],
  )

  useEffect(() => {
    if (connection !== 'connected' || !activeSessionId) return
    void refreshModelCatalog(activeSessionId)
  }, [activeSessionId, connection, refreshModelCatalog])

  const openModelPicker = useCallback(
    async (sessionId: string): Promise<void> => {
      const sequence = ++pickerSeq.current
      dispatch({ type: 'model/picker-open', sessionId })
      if (stateRef.current.connection.state !== 'connected') {
        dispatch({
          type: 'model/picker-error',
          sessionId,
          message: 'Connect to the server to choose a model.',
        })
        return
      }
      try {
        const catalog = await api.modelsCatalog(sessionId)
        if (sequence !== pickerSeq.current) return
        dispatch({ type: 'model/picker-loaded', sessionId, catalog })
      } catch (error) {
        if (sequence !== pickerSeq.current) return
        if (
          error instanceof Error &&
          (error as Error & { code?: string }).code === 'not-found'
        ) {
          dispatch({ type: 'model/catalog-unsupported', sessionId })
          return
        }
        dispatch({
          type: 'model/picker-error',
          sessionId,
          message: messageOf(error),
        })
      }
    },
    [api, dispatch, stateRef],
  )

  const closeModelPicker = useCallback((): void => {
    pickerSeq.current += 1
    dispatch({ type: 'model/picker-close' })
  }, [dispatch])

  const selectModel = useCallback(
    async (sessionId: string, model: string, provider: string, mode?: string): Promise<void> => {
      const picker = stateRef.current.modelPicker
      const pickerForSession = picker.sessionId === sessionId
      if (
        inFlightSwitches.current.has(sessionId) ||
        stateRef.current.modelSwitching[sessionId] ||
        (picker.sessionId !== null && !pickerForSession) ||
        (pickerForSession && picker.selecting)
      ) {
        return
      }
      inFlightSwitches.current.add(sessionId)
      // A picker close must not cancel a confirmed switch. Only a newer switch
      // for the same session supersedes this one.
      const sequence = (modelSwitchSeq.current[sessionId] ?? 0) + 1
      modelSwitchSeq.current[sessionId] = sequence
      dispatch({ type: 'model/switching', sessionId, switching: true })
      if (pickerForSession) dispatch({ type: 'model/selecting', selecting: true })
      try {
        const reply =
          mode === undefined
            ? await api.selectModel(sessionId, model, provider)
            : await api.selectModel(sessionId, model, provider, mode)
        if (sequence !== modelSwitchSeq.current[sessionId]) return
        const catalog = await api.modelsCatalog(sessionId)
        if (sequence !== modelSwitchSeq.current[sessionId]) return
        const providerMatches =
          provider.length === 0 ||
          catalog.currentProvider.length === 0 ||
          catalog.currentProvider === provider
        const modeMatches =
          mode === undefined ||
          catalog.currentMode === undefined ||
          catalog.currentMode === mode
        if (catalog.currentModel !== model || !providerMatches || !modeMatches) {
          const message = reply.trim() || 'The gateway did not switch models.'
          dispatch({ type: 'model/picker-error', sessionId, message })
          dispatch({ type: 'notice/add', notice: { level: 'warning', message } })
          return
        }
        dispatch({ type: 'model/selected', sessionId, catalog })
      } catch (error) {
        if (sequence !== modelSwitchSeq.current[sessionId]) return
        const message = messageOf(error)
        dispatch({
          type: 'model/picker-error',
          sessionId,
          message,
        })
        dispatch({ type: 'notice/add', notice: { level: 'warning', message } })
      } finally {
        if (sequence === modelSwitchSeq.current[sessionId]) {
          inFlightSwitches.current.delete(sessionId)
          dispatch({ type: 'model/switching', sessionId, switching: false })
        }
      }
    },
    [api, dispatch, stateRef],
  )

  return { prefetchCatalog: refreshModelCatalog, openModelPicker, closeModelPicker, selectModel }
}
