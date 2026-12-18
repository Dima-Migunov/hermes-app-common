import type { DownloadState, StoredFileRef, ToolCall } from './protocol.js'

export type DownloadMap = Record<string, DownloadState>

/** Shared stable empties, so a re-render does not see a fresh object identity. */
export const EMPTY_PENDING_UI_IDS: ReadonlySet<string> = new Set()
export const EMPTY_DOWNLOADS: DownloadMap = {}

export const PREVIEW_MAX_BYTES = 16 * 1024 * 1024
export const MAX_FILE_PREVIEW_CHARS = 32768

export function isValidFilePreview(value: unknown): value is string {
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.length > MAX_FILE_PREVIEW_CHARS ||
    value.length % 4 !== 0
  ) {
    return false
  }
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) {
    return false
  }
  try {
    return atob(value).length > 0
  } catch {
    return false
  }
}

const PREVIEW_MIMES: Record<string, string> = {
  'image/png': 'image/png',
  'image/jpeg': 'image/jpeg',
  'image/gif': 'image/gif',
  'image/webp': 'image/webp',
}

/** Maps a served MIME value to a canonical raster type the card can show. */
export function previewMime(mime: string): string | null {
  const base = mime.split(';')[0]?.trim().toLowerCase() ?? ''
  return PREVIEW_MIMES[base] ?? null
}

export interface FileActions {
  download(fileId: string): void
  pause(fileId: string): void
  resume(fileId: string): void
  cancel(fileId: string): void
  delete(fileId: string): void
  open(fileId: string): void
  saveAs(fileId: string): void
  preview(fileId: string): Promise<string>
}

export function servedFileCaption(
  toolCalls: ToolCall[] | undefined,
  toolCallId?: string,
): string | undefined {
  if (!toolCallId) return undefined
  const call = toolCalls?.find((entry) => entry.id === toolCallId)
  const caption = call?.arguments?.caption
  if (typeof caption !== 'string') return undefined
  const trimmed = caption.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

export function downloadPercent(file: StoredFileRef, download?: DownloadState): number {
  if (download?.status === 'complete') return 100
  if (!download || file.size <= 0) return 0
  return Math.min(100, Math.floor((download.bytes / file.size) * 100))
}
