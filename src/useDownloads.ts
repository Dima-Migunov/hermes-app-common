import { useCallback, type Dispatch } from 'react'
import type { ChatAction } from './chatReducer.js'
import type { ChatControllerPort } from './chatControllerPort.js'
import { messageOf } from './errors.js'
import { clearDownloadPreviewCache } from './previewCache.js'
import type { DownloadState } from './protocol.js'

export interface Downloads {
  startDownload(fileId: string): Promise<void>
  pauseDownload(fileId: string): Promise<void>
  resumeDownload(fileId: string): Promise<void>
  cancelDownload(fileId: string): Promise<void>
  deleteDownload(fileId: string): Promise<void>
  openDownload(fileId: string): Promise<void>
  saveDownloadAs(fileId: string): Promise<void>
}

/** One command per download action; failures become a notice, state comes from events. */
export function useDownloads<
  TIdentity,
  TConfig,
  TDownload extends DownloadState = DownloadState,
>(
  api: ChatControllerPort<TIdentity, TConfig, TDownload>,
  dispatch: Dispatch<ChatAction<TIdentity, TConfig, TDownload>>,
): Downloads {
  const applyDownloadState = useCallback(
    async (work: Promise<TDownload>): Promise<void> => {
      try {
        const download = await work
        dispatch({ type: 'download/state', download })
      } catch (error) {
        dispatch({ type: 'notice/add', notice: { level: 'warning', message: messageOf(error) } })
      }
    },
    [dispatch],
  )

  const startDownload = useCallback(
    (fileId: string) => applyDownloadState(api.startDownload(fileId)),
    [api, applyDownloadState],
  )
  const pauseDownload = useCallback(
    (fileId: string) => applyDownloadState(api.pauseDownload(fileId)),
    [api, applyDownloadState],
  )
  const resumeDownload = useCallback(
    (fileId: string) => applyDownloadState(api.resumeDownload(fileId)),
    [api, applyDownloadState],
  )
  const cancelDownload = useCallback(
    (fileId: string) => applyDownloadState(api.cancelDownload(fileId)),
    [api, applyDownloadState],
  )
  const deleteDownload = useCallback(
    (fileId: string) => {
      clearDownloadPreviewCache(fileId)
      return applyDownloadState(api.deleteDownload(fileId))
    },
    [api, applyDownloadState],
  )
  const openDownload = useCallback(
    async (fileId: string): Promise<void> => {
      try {
        await api.openDownload(fileId)
      } catch (error) {
        dispatch({ type: 'notice/add', notice: { level: 'warning', message: messageOf(error) } })
      }
    },
    [api, dispatch],
  )
  const saveDownloadAs = useCallback(
    async (fileId: string): Promise<void> => {
      try {
        await api.saveDownloadAs(fileId)
      } catch (error) {
        dispatch({ type: 'notice/add', notice: { level: 'warning', message: messageOf(error) } })
      }
    },
    [api, dispatch],
  )

  return {
    startDownload,
    pauseDownload,
    resumeDownload,
    cancelDownload,
    deleteDownload,
    openDownload,
    saveDownloadAs,
  }
}
