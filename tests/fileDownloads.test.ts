import { describe, expect, it } from 'vitest'
import type { DownloadState, StoredFileRef, ToolCall } from '@/protocol'
import {
  EMPTY_DOWNLOADS,
  EMPTY_PENDING_UI_IDS,
  downloadPercent,
  previewMime,
  servedFileCaption,
} from '@/fileDownloads'

const file: StoredFileRef = {
  id: 'file-1',
  toolCallId: 'call-1',
  name: 'backup.tar',
  mime: 'application/x-tar',
  size: 1000,
}

function download(overrides: Partial<DownloadState> = {}): DownloadState {
  return {
    id: 'file-1',
    toolCallId: 'call-1',
    name: 'backup.tar',
    mime: 'application/x-tar',
    size: 1000,
    bytes: 0,
    status: 'downloading',
    ...overrides,
  }
}

const toolCalls: ToolCall[] = [
  {
    id: 'call-1',
    name: 'serve_files',
    arguments: { caption: '  Nightly backup  ' },
    lineIndex: 0,
  },
  {
    id: 'call-2',
    name: 'serve_files',
    arguments: { caption: '   ' },
    lineIndex: 1,
  },
]

describe('download helpers', () => {
  it('maps supported preview MIME values to canonical image types', () => {
    expect(previewMime('image/png')).toBe('image/png')
    expect(previewMime('IMAGE/JPEG; charset=binary')).toBe('image/jpeg')
    expect(previewMime('image/gif')).toBe('image/gif')
    expect(previewMime('image/webp; q=0.9')).toBe('image/webp')
    expect(previewMime('image/svg+xml')).toBeNull()
    expect(previewMime('application/octet-stream')).toBeNull()
  })

  it('derives the trimmed caption from the matching tool call, with or without an id', () => {
    expect(servedFileCaption(toolCalls, 'call-1')).toBe('Nightly backup')
    expect(servedFileCaption(toolCalls, 'call-2')).toBeUndefined()
    expect(servedFileCaption(toolCalls)).toBeUndefined()
    expect(servedFileCaption(undefined, 'call-1')).toBeUndefined()
  })

  it('derives progress from the offer and download state', () => {
    expect(downloadPercent(file)).toBe(0)
    expect(downloadPercent(file, download({ bytes: 499 }))).toBe(49)
    expect(downloadPercent(file, download({ bytes: 1000 }))).toBe(100)
    expect(downloadPercent(file, download({ status: 'complete', bytes: 100 }))).toBe(100)
    expect(downloadPercent({ ...file, size: 0 }, download({ bytes: 10 }))).toBe(0)
  })

  it('exposes stable empty constants', () => {
    expect(EMPTY_PENDING_UI_IDS.size).toBe(0)
    expect(EMPTY_DOWNLOADS).toEqual({})
  })
})
