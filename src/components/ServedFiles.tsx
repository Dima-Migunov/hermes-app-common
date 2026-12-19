import { useEffect, useState, type ReactNode } from 'react'
import { Maximize2Icon, Minimize2Icon } from 'lucide-react'
import { formatAttachmentSize } from '../attachments.js'
import {
  isValidFilePreview,
  PREVIEW_MAX_BYTES,
  downloadPercent,
  previewMime,
  servedFileCaption,
  type FileActions,
} from '../fileDownloads.js'
import { downloadPreviewCache } from '../previewCache.js'
import type { DownloadState, StoredFileRef, ToolCall } from '../protocol.js'
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog.js'

function serverPreviewUrl(file: StoredFileRef): string | null {
  return isValidFilePreview(file.preview)
    ? `data:image/jpeg;base64,${file.preview}`
    : null
}

function downloadStatusLabel(
  file: StoredFileRef,
  download: DownloadState | undefined,
): string {
  switch (download?.status) {
    case undefined:
      return 'Available'
    case 'offered':
      return 'Available'
    case 'queued':
      return 'Queued'
    case 'downloading':
      return `Downloading ${downloadPercent(file, download)}%`
    case 'paused':
      return 'Paused'
    case 'interrupted':
      return 'Interrupted'
    case 'complete':
      return 'Downloaded'
    case 'failed':
      return download.error ?? 'Download failed'
    case 'cancelled':
      return 'Download cancelled'
    case 'deleted':
      return 'Deleted'
    case 'expired':
      return download.error ?? 'Offer expired'
  }
}

function useDownloadThumbnail<TDownload extends DownloadState>(
  fileId: string,
  download: TDownload | undefined,
  actions: FileActions | undefined,
  skip: boolean,
): string | null {
  const mime = download ? previewMime(download.mime) : null
  const previewable =
    !skip &&
    actions !== undefined &&
    download?.status === 'complete' &&
    mime !== null &&
    download.size <= PREVIEW_MAX_BYTES
  const [src, setSrc] = useState<string | null>(() =>
    previewable ? (downloadPreviewCache.get(fileId) ?? null) : null,
  )

  useEffect(() => {
    if (!previewable || !mime || !actions) {
      if (download?.status === 'deleted') downloadPreviewCache.delete(fileId)
      return
    }
    const cached = downloadPreviewCache.get(fileId)
    if (cached !== undefined) {
      setSrc(cached)
      return
    }

    let active = true
    void actions
      .preview(fileId)
      .then((data) => {
        if (!active) return
        const url = `data:${mime};base64,${data}`
        downloadPreviewCache.set(fileId, url)
        setSrc(url)
      })
      .catch(() => {
        // A failed read is not cached: the next mount retries it.
      })
    return () => {
      active = false
    }
  }, [actions, fileId, mime, previewable, download?.status])

  return previewable ? src : null
}

function ServedFileRow<TDownload extends DownloadState>({
  file,
  caption,
  download,
  actions,
  renderDownloadNote,
}: {
  file: StoredFileRef
  caption: string | undefined
  download: TDownload | undefined
  actions?: FileActions
  renderDownloadNote?: (download: TDownload) => ReactNode
}) {
  const status = download?.status
  const percent = downloadPercent(file, download)
  const downloadable = status === undefined || status === 'offered'
  const busy = status === 'queued' || status === 'downloading'
  const resumable = status === 'paused' || status === 'interrupted' || status === 'failed'
  const showProgress =
    status === 'queued' ||
    status === 'downloading' ||
    status === 'paused' ||
    status === 'interrupted' ||
    status === 'failed'
  const previewUrl = serverPreviewUrl(file)
  const thumbnail = useDownloadThumbnail(
    file.id,
    download,
    actions,
    previewUrl !== null,
  )
  const openThumbnail = previewUrl ?? thumbnail
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [previewExpanded, setPreviewExpanded] = useState(false)

  useEffect(() => {
    if (status !== 'complete') setConfirmingDelete(false)
  }, [status])

  return (
    <li
      className={`served-file served-file--${status ?? 'pending'}`}
      data-file-id={file.id}
      data-download-status={status ?? 'pending'}
    >
      <div className="served-file-header">
        <span className="served-file-name" title={file.name}>
          {file.name}
        </span>
        <span className="served-file-size">{formatAttachmentSize(file.size)}</span>
      </div>
      {caption ? <p className="served-file-caption">{caption}</p> : null}
      {previewUrl && status !== 'deleted' && !(status === 'complete' && actions) ? (
        <Dialog
          onOpenChange={(open) => {
            if (!open) setPreviewExpanded(false)
          }}
        >
          <DialogTrigger
            className="served-file-preview-trigger"
            aria-label={`Enlarge preview of ${file.name}`}
          >
            <img className="served-file-preview" src={previewUrl} alt="" />
          </DialogTrigger>
          <DialogContent
            className={`served-preview-dialog${previewExpanded ? ' served-preview-dialog--expanded' : ''}`}
            aria-modal="true"
          >
            <DialogTitle className="served-preview-title">
              Preview of {file.name}
            </DialogTitle>
            <button
              type="button"
              className="served-preview-expand"
              aria-label={
                previewExpanded
                  ? `Restore preview of ${file.name}`
                  : `Expand preview of ${file.name}`
              }
              onClick={() => setPreviewExpanded((current) => !current)}
            >
              {previewExpanded ? (
                <Minimize2Icon size={16} aria-hidden="true" />
              ) : (
                <Maximize2Icon size={16} aria-hidden="true" />
              )}
            </button>
            <img className="served-preview-image" src={previewUrl} alt={file.name} />
          </DialogContent>
        </Dialog>
      ) : null}
      {showProgress ? (
        <div
          className="served-file-progress"
          role="progressbar"
          aria-label={`Download progress for ${file.name}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <span style={{ width: `${percent}%` }} />
        </div>
      ) : null}
      <div className="served-file-meta">
        <span className="served-file-mime">{file.mime}</span>
        <span>{downloadStatusLabel(file, download)}</span>
        {download && renderDownloadNote ? renderDownloadNote(download) : null}
        {download && showProgress ? (
          <span>
            {formatAttachmentSize(download.bytes)} of {formatAttachmentSize(file.size)}
          </span>
        ) : null}
      </div>
      {actions ? (
        confirmingDelete ? (
          <div
            className="served-file-delete-confirm"
            role="group"
            aria-label={`Delete ${file.name}`}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return
              event.preventDefault()
              setConfirmingDelete(false)
            }}
          >
            <span className="served-file-delete-question">Delete this file?</span>
            <div className="served-file-delete-controls">
              <button
                type="button"
                className="served-file-action"
                autoFocus
                onClick={() => setConfirmingDelete(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="served-file-action served-file-action--danger"
                onClick={() => {
                  setConfirmingDelete(false)
                  actions.delete(file.id)
                }}
              >
                Confirm delete
              </button>
            </div>
          </div>
        ) : (
          <div className="served-file-actions">
            {downloadable ? (
              <button
                type="button"
                className="served-file-action"
                onClick={() => actions.download(file.id)}
              >
                Download
              </button>
            ) : null}
            {busy ? (
              <button
                type="button"
                className="served-file-action"
                onClick={() => actions.pause(file.id)}
              >
                Pause
              </button>
            ) : null}
            {resumable ? (
              <button
                type="button"
                className="served-file-action"
                onClick={() => actions.resume(file.id)}
              >
                Resume
              </button>
            ) : null}
            {busy || resumable ? (
              <button
                type="button"
                className="served-file-action"
                onClick={() => actions.cancel(file.id)}
              >
                Cancel
              </button>
            ) : null}
            {status === 'complete' ? (
              <>
                {openThumbnail ? (
                  <button
                    type="button"
                    className="served-file-thumbnail"
                    aria-label={`Open ${file.name}`}
                    onClick={() => actions.open(file.id)}
                  >
                    <img
                      className={previewUrl ? 'served-file-preview' : undefined}
                      src={openThumbnail}
                      alt=""
                    />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="served-file-action"
                    onClick={() => actions.open(file.id)}
                  >
                    Open
                  </button>
                )}
                <button
                  type="button"
                  className="served-file-action"
                  onClick={() => actions.saveAs(file.id)}
                >
                  Save As
                </button>
                <button
                  type="button"
                  className="served-file-action served-file-action--danger"
                  onClick={() => setConfirmingDelete(true)}
                >
                  Delete
                </button>
              </>
            ) : null}
          </div>
        )
      ) : null}
    </li>
  )
}

export function ServedFiles<TDownload extends DownloadState = DownloadState>({
  files,
  toolCalls,
  downloads,
  actions,
  renderDownloadNote,
}: {
  files: StoredFileRef[]
  toolCalls: ToolCall[] | undefined
  downloads: Record<string, TDownload>
  actions?: FileActions
  renderDownloadNote?: (download: TDownload) => ReactNode
}) {
  return (
    <ul className="served-files">
      {files.map((file) => (
        <ServedFileRow
          key={file.id}
          file={file}
          caption={servedFileCaption(toolCalls, file.toolCallId)}
          download={downloads[file.id]}
          actions={actions}
          renderDownloadNote={renderDownloadNote}
        />
      ))}
    </ul>
  )
}
