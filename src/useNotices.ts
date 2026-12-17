import { useCallback, useEffect, useRef, type Dispatch } from 'react'
import type { ChatAction, NoticeEntry } from './chatReducer.js'
import type { ChatControllerPort } from './chatControllerPort.js'
import { messageOf } from './errors.js'
import type { DownloadState } from './protocol.js'

export interface Notices {
  copyText(text: string): Promise<void>
  dismissNotice(id: string): void
}

/** Clipboard writes and the notice list's auto-dismiss timers. */
export function useNotices<
  TIdentity,
  TConfig,
  TDownload extends DownloadState = DownloadState,
>(
  api: ChatControllerPort<TIdentity, TConfig, TDownload>,
  dispatch: Dispatch<ChatAction<TIdentity, TConfig, TDownload>>,
  notices: NoticeEntry[],
): Notices {
  const noticeTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>())

  useEffect(() => {
    const timers = noticeTimers.current
    const live = new Set(notices.map((notice) => notice.id))
    for (const [id, timer] of timers) {
      if (live.has(id)) continue
      clearTimeout(timer)
      timers.delete(id)
    }
    for (const notice of notices) {
      if (notice.autoDismissMs === undefined || timers.has(notice.id)) continue
      timers.set(
        notice.id,
        setTimeout(() => {
          timers.delete(notice.id)
          dispatch({ type: 'notice/dismiss', id: notice.id })
        }, notice.autoDismissMs),
      )
    }
  }, [dispatch, notices])

  useEffect(() => {
    const timers = noticeTimers.current
    return () => {
      for (const timer of timers.values()) clearTimeout(timer)
      timers.clear()
    }
  }, [])

  const copyText = useCallback(
    async (text: string): Promise<void> => {
      try {
        await api.copyText(text)
      } catch (error) {
        dispatch({ type: 'notice/add', notice: { level: 'warning', message: messageOf(error) } })
      }
    },
    [api, dispatch],
  )

  const dismissNotice = useCallback(
    (id: string) => dispatch({ type: 'notice/dismiss', id }),
    [dispatch],
  )

  return { copyText, dismissNotice }
}
