import { useReducer, useRef } from 'react'
import {
  chatReducer,
  createInitialChatState,
  type ChatAction,
  type ChatState,
} from './chatReducer.js'
import type { ChatControllerPort } from './chatControllerPort.js'
import type { DownloadState } from './protocol.js'
import { SessionBookkeeping } from './sessionBookkeeping.js'
import { useDownloads, type Downloads } from './useDownloads.js'
import { useModelCatalog, type ModelCatalogController } from './useModelCatalog.js'
import { useNotices, type Notices } from './useNotices.js'
import { useSessionLifecycle, type SessionLifecycle } from './useSessionLifecycle.js'

export interface ChatController<
  TIdentity,
  TConfig,
  TDownload extends DownloadState = DownloadState,
> extends SessionLifecycle<TConfig>, ModelCatalogController, Downloads, Notices {
  state: ChatState<TIdentity, TConfig, TDownload>
}

/** One reducer, one hook per concern; each hook owns its own sequencing refs. */
export function useChatController<
  TIdentity,
  TConfig,
  TDownload extends DownloadState = DownloadState,
>(
  api: ChatControllerPort<TIdentity, TConfig, TDownload>,
): ChatController<TIdentity, TConfig, TDownload> {
  const [state, dispatch] = useReducer<
    ChatState<TIdentity, TConfig, TDownload>,
    [ChatAction<TIdentity, TConfig, TDownload>]
  >(chatReducer, createInitialChatState<TIdentity, TConfig, TDownload>())
  const stateRef = useRef(state)
  stateRef.current = state
  // One instance for both hooks: a deleted session must leave no fetch, route, or
  // bootstrap entry behind in either of them.
  const bookkeeping = useRef(new SessionBookkeeping())

  const catalog = useModelCatalog(
    api,
    dispatch,
    stateRef,
    state.activeSessionId,
    state.connection.state,
    bookkeeping.current,
  )
  const session = useSessionLifecycle(
    api,
    dispatch,
    stateRef,
    catalog.prefetchCatalog,
    bookkeeping.current,
  )
  const downloads = useDownloads(api, dispatch)
  const notices = useNotices(api, dispatch, state.notices)

  return { state, ...session, ...catalog, ...downloads, ...notices }
}
