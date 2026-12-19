import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ServedFiles } from '@/components/ServedFiles'
import {
  PREVIEW_MAX_BYTES,
  type DownloadMap,
  type FileActions,
} from '@/fileDownloads'
import { clearDownloadPreviewCache } from '@/previewCache'
import type { DownloadState, StoredFileRef, ToolCall } from '@/protocol'

const file: StoredFileRef = {
  id: 'file-1',
  toolCallId: 'call-1',
  name: 'backup.tar',
  mime: 'application/x-tar',
  size: 5 * 1024 * 1024 * 1024,
}

const toolCall: ToolCall = {
  id: 'call-1',
  name: 'serve_files',
  arguments: { paths: ['backup.tar'], caption: 'Nightly backup' },
  lineIndex: 0,
}

function download(overrides: Partial<DownloadState> = {}): DownloadState {
  return {
    id: 'file-1',
    toolCallId: 'call-1',
    name: 'backup.tar',
    mime: 'application/x-tar',
    size: file.size,
    bytes: 0,
    status: 'downloading',
    ...overrides,
  }
}

function render(
  overrides: {
    files?: StoredFileRef[]
    toolCalls?: ToolCall[]
    downloads?: DownloadMap
    actions?: FileActions
    renderDownloadNote?: (download: DownloadState) => React.ReactNode
  } = {},
): string {
  return renderToStaticMarkup(
    <ServedFiles
      files={overrides.files ?? [file]}
      toolCalls={overrides.toolCalls ?? [toolCall]}
      downloads={overrides.downloads ?? {}}
      actions={overrides.actions}
      renderDownloadNote={overrides.renderDownloadNote}
    />,
  )
}

function actions(): FileActions {
  return {
    download: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    cancel: vi.fn(),
    delete: vi.fn(),
    open: vi.fn(),
    saveAs: vi.fn(),
    preview: vi.fn().mockResolvedValue('AAAA'),
  }
}

const image: StoredFileRef = {
  id: 'file-image',
  toolCallId: 'call-image',
  name: 'photo.png',
  mime: 'image/png',
  size: 1024,
}

const previewB64 = '/9j/AA=='
const previewDataUrl = `data:image/jpeg;base64,${previewB64}`
const previewImage: StoredFileRef = {
  id: 'file-preview',
  toolCallId: 'call-preview',
  name: 'preview.png',
  mime: 'image/png',
  size: 2048,
  preview: previewB64,
}

function imageDownload(overrides: Partial<DownloadState> = {}): DownloadState {
  return download({
    id: image.id,
    toolCallId: image.toolCallId,
    name: image.name,
    mime: image.mime,
    size: image.size,
    bytes: image.size,
    status: 'complete',
    ...overrides,
  })
}

function previewDownload(overrides: Partial<DownloadState> = {}): DownloadState {
  return imageDownload({
    id: previewImage.id,
    toolCallId: previewImage.toolCallId,
    name: previewImage.name,
    mime: previewImage.mime,
    size: previewImage.size,
    bytes: previewImage.size,
    ...overrides,
  })
}

let mounts: Array<{ root: Root; container: HTMLDivElement }> = []

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  clearDownloadPreviewCache()
  mounts = []
})

afterEach(async () => {
  for (const { root, container } of mounts.splice(0)) {
    await act(async () => root.unmount())
    container.remove()
  }
})

async function mountDom(
  fileRef: StoredFileRef,
  downloads: Record<string, DownloadState>,
  fileActions?: FileActions,
): Promise<HTMLDivElement> {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  mounts.push({ root, container })
  await act(async () => {
    root.render(
      <ServedFiles
        files={[fileRef]}
        toolCalls={[]}
        downloads={downloads}
        actions={fileActions}
      />,
    )
  })
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
  return container
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

function previewTrigger(container: ParentNode): HTMLButtonElement {
  const trigger = container.querySelector<HTMLButtonElement>(
    'button.served-file-preview-trigger',
  )
  expect(trigger).not.toBeNull()
  return trigger!
}

function openDialog(): HTMLElement | null {
  return document.body.querySelector<HTMLElement>('[role="dialog"]')
}

describe('ServedFiles', () => {
  it('renders the file, size, caption and live progress', () => {
    const html = render({ downloads: { 'file-1': download({ bytes: 2.5 * 1024 ** 3 }) } })

    expect(html).toContain('served-file')
    expect(html).toContain('backup.tar')
    expect(html).toContain('5.0 GiB')
    expect(html).toContain('Nightly backup')
    expect(html).toContain('application/x-tar')
    expect(html).toContain('Downloading 50%')
    expect(html).toContain('aria-valuenow="50"')
    expect(html).toContain('2.5 GiB of 5.0 GiB')
  })

  it('offers Open and Save As only after completion', () => {
    const html = render({
      downloads: { 'file-1': download({ status: 'complete', bytes: file.size }) },
      actions: actions(),
    })

    expect(html).toContain('Downloaded')
    expect(html).toContain('>Open<')
    expect(html).toContain('>Save As<')
    expect(html).toContain('>Delete<')
    expect(html).not.toContain('Pause')
    expect(html).not.toContain('>Cancel<')
    expect(html).not.toContain('progressbar')
  })

  it('shows Pause and Cancel while downloading', () => {
    const html = render({ downloads: { 'file-1': download() }, actions: actions() })

    expect(html).toContain('>Pause<')
    expect(html).toContain('>Cancel<')
    expect(html).not.toContain('>Open<')
  })

  it.each([
    ['undefined', undefined, 'Available'],
    ['offered', 'offered', 'Available'],
    ['queued', 'queued', 'Queued'],
    ['paused', 'paused', 'Paused'],
    ['interrupted', 'interrupted', 'Interrupted'],
    ['complete', 'complete', 'Downloaded'],
    ['cancelled', 'cancelled', 'Download cancelled'],
    ['deleted', 'deleted', 'Deleted'],
  ] as const)('labels the %s status', (_name, status, label) => {
    const downloads: DownloadMap =
      status === undefined
        ? {}
        : { 'file-1': download({ status, bytes: status === 'complete' ? file.size : 0 }) }
    const html = render({ downloads })

    expect(html).toContain(label)
  })

  it('shows the backend error and a Resume action for a failed transfer', () => {
    const html = render({
      downloads: {
        'file-1': download({
          status: 'failed',
          error: 'The file transfer failed. Check the connection and try again.',
        }),
      },
      actions: actions(),
    })

    expect(html).toContain('The file transfer failed. Check the connection and try again.')
    expect(html).toContain('>Resume<')
  })

  it('shows progress for queued, paused, interrupted, and failed downloads', () => {
    for (const status of ['queued', 'downloading', 'paused', 'interrupted', 'failed'] as const) {
      const html = render({
        downloads: { 'file-1': download({ status, bytes: 500 }) },
      })

      expect(html, status).toContain('role="progressbar"')
      expect(html, status).toContain('aria-valuenow="0"')
    }
  })

  it('renders a stored reference before download state arrives as available', () => {
    const html = render()

    expect(html).toContain('backup.tar')
    expect(html).toContain('Available')
    expect(html).not.toContain('Preparing download')
    expect(html).toContain('served-file--pending')
  })

  it('offers a Download action until the user starts the transfer', () => {
    const html = render({
      downloads: { 'file-1': download({ status: 'offered' }) },
      actions: actions(),
    })

    expect(html).toContain('Available')
    expect(html).toContain('>Download<')
    expect(html).not.toContain('>Pause<')
    expect(html).not.toContain('>Cancel<')
    expect(html).not.toContain('progressbar')
  })

  it('shows an expired offer without download actions', () => {
    const html = render({
      downloads: {
        'file-1': download({
          status: 'expired',
          error: 'This offer expired. Ask the assistant to send the file again.',
        }),
      },
      actions: actions(),
    })

    expect(html).toContain('This offer expired.')
    expect(html).not.toContain('>Download<')
    expect(html).not.toContain('>Resume<')
  })

  it('renders no rows without served files', () => {
    expect(render({ files: [] })).not.toContain('<li')
  })

  it('renders read-only rows without actions when none are supplied', () => {
    const html = render({ downloads: { 'file-1': download({ status: 'complete', bytes: file.size }) } })

    expect(html).toContain('backup.tar')
    expect(html).toContain('Downloaded')
    expect(html).not.toContain('<button')
  })

  it('shows an optional app-supplied transport note and omits it when absent', () => {
    const note = (value: DownloadState): React.ReactNode => (
      <span className="custom-note">{value.status === 'complete' ? 'Relay' : 'Direct'}</span>
    )
    const withNote = render({
      downloads: { 'file-1': download() },
      renderDownloadNote: note,
    })
    const withoutNote = render({ downloads: { 'file-1': download() } })

    expect(withNote).toContain('<span class="custom-note">Direct</span>')
    expect(withoutNote).not.toContain('custom-note')
  })

  it('shows no thumbnail before completion', () => {
    const html = render({
      files: [image],
      toolCalls: [],
      downloads: { [image.id]: imageDownload({ status: 'downloading', bytes: 512 }) },
      actions: actions(),
    })

    expect(html).not.toContain('served-file-thumbnail')
    expect(html).not.toContain('served-file-preview-trigger')
    expect(html).not.toContain('<img')
  })

  it('keeps Open for non-image and oversized completed downloads', () => {
    const tar = render({
      downloads: { 'file-1': download({ status: 'complete', bytes: file.size }) },
      actions: actions(),
    })
    expect(tar).toContain('>Open<')
    expect(tar).not.toContain('served-file-thumbnail')

    const oversized = render({
      files: [image],
      toolCalls: [],
      downloads: { [image.id]: imageDownload({ size: PREVIEW_MAX_BYTES + 1 }) },
      actions: actions(),
    })
    expect(oversized).toContain('>Open<')
    expect(oversized).not.toContain('served-file-thumbnail')
  })

  it('replaces Open with the completed image thumbnail using the download MIME', async () => {
    const fileActions = actions()
    const container = await mountDom(
      image,
      { [image.id]: imageDownload() },
      fileActions,
    )

    const thumbnail = container.querySelector('button.served-file-thumbnail')
    expect(thumbnail?.getAttribute('aria-label')).toBe('Open photo.png')
    const rendered = thumbnail?.querySelector('img')
    expect(rendered?.getAttribute('src')).toBe('data:image/png;base64,AAAA')
    expect(rendered?.getAttribute('alt')).toBe('')
    expect(container.textContent).toContain('Save As')
    expect(container.querySelectorAll('button.served-file-action')).toHaveLength(2)

    act(() => {
      thumbnail?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(fileActions.open).toHaveBeenCalledWith(image.id)
    expect(fileActions.preview).toHaveBeenCalledTimes(1)
  })

  it('previews an 11 MiB image below the raised limit', async () => {
    const fileActions = actions()
    const container = await mountDom(
      image,
      { [image.id]: imageDownload({ size: 11 * 1024 * 1024 }) },
      fileActions,
    )

    expect(container.querySelector('.served-file-thumbnail')).not.toBeNull()
    expect(fileActions.preview).toHaveBeenCalledWith(image.id)
  })

  it('does not request a preview for an oversized image', async () => {
    const fileActions = actions()
    const container = await mountDom(
      image,
      { [image.id]: imageDownload({ size: PREVIEW_MAX_BYTES + 1 }) },
      fileActions,
    )

    expect(container.querySelector('.served-file-thumbnail')).toBeNull()
    expect(container.textContent).toContain('Open')
    expect(fileActions.preview).not.toHaveBeenCalled()
  })

  it('falls back to Open when the preview read fails', async () => {
    const fileActions = actions()
    vi.mocked(fileActions.preview).mockRejectedValueOnce(new Error('unreadable'))
    const container = await mountDom(image, { [image.id]: imageDownload() }, fileActions)

    expect(container.querySelector('.served-file-thumbnail')).toBeNull()
    expect(container.textContent).toContain('Open')
    expect(container.textContent).toContain('Save As')
    expect(container.textContent).not.toContain('unreadable')
  })

  it('exposes a focused thumbnail button for keyboard activation', async () => {
    const fileActions = actions()
    const container = await mountDom(image, { [image.id]: imageDownload() }, fileActions)
    const thumbnail = container.querySelector(
      'button.served-file-thumbnail',
    ) as HTMLButtonElement

    act(() => thumbnail.focus())
    expect(document.activeElement).toBe(thumbnail)
    // A native button maps Enter/Space to a click.
    act(() => {
      thumbnail.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(fileActions.open).toHaveBeenCalledWith(image.id)
  })

  it('requests each preview once and reuses the cached data URL', async () => {
    const fileActions = actions()
    await mountDom(image, { [image.id]: imageDownload() }, fileActions)
    await mountDom(image, { [image.id]: imageDownload() }, fileActions)

    expect(fileActions.preview).toHaveBeenCalledTimes(1)
  })

  it('drops the cached preview when the download is deleted', async () => {
    const first = actions()
    await mountDom(image, { [image.id]: imageDownload() }, first)
    await mountDom(
      image,
      { [image.id]: imageDownload({ status: 'deleted' }) },
      actions(),
    )

    const second = actions()
    await mountDom(image, { [image.id]: imageDownload() }, second)
    expect(second.preview).toHaveBeenCalledTimes(1)
  })

  it('confirms before deleting a completed download', async () => {
    const fileActions = actions()
    const container = await mountDom(image, { [image.id]: imageDownload() }, fileActions)
    const button = Array.from(container.querySelectorAll('button')).find(
      (entry) => entry.textContent === 'Delete',
    )

    act(() => {
      button?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(fileActions.delete).not.toHaveBeenCalled()
    expect(container.textContent).toContain('Delete this file?')

    const confirm = Array.from(container.querySelectorAll('button')).find(
      (entry) => entry.textContent === 'Confirm delete',
    )
    act(() => {
      confirm?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(fileActions.delete).toHaveBeenCalledWith(image.id)

    const deleted = render({
      files: [image],
      toolCalls: [],
      downloads: { [image.id]: imageDownload({ status: 'deleted' }) },
      actions: actions(),
    })
    expect(deleted).toContain('Deleted')
    expect(deleted).not.toContain('>Open<')
    expect(deleted).not.toContain('Save As')
    expect(deleted).not.toContain('>Delete<')
  })

  it('cancels a deletion without removing the file', async () => {
    const fileActions = actions()
    const container = await mountDom(image, { [image.id]: imageDownload() }, fileActions)
    const click = (text: string): void => {
      const button = Array.from(container.querySelectorAll('button')).find(
        (entry) => entry.textContent === text,
      )
      act(() => {
        button?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      })
    }

    click('Delete')
    click('Cancel')
    expect(fileActions.delete).not.toHaveBeenCalled()
    expect(container.textContent).not.toContain('Delete this file?')

    click('Delete')
    const confirm = Array.from(container.querySelectorAll('button')).find(
      (entry) => entry.textContent === 'Confirm delete',
    )
    act(() => {
      confirm?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      )
    })
    expect(container.textContent).not.toContain('Delete this file?')
    expect(fileActions.delete).not.toHaveBeenCalled()
  })

  it('shows a server preview immediately without starting a download or preview', async () => {
    const fileActions = actions()
    const container = await mountDom(previewImage, {}, fileActions)

    const preview = container.querySelector('img.served-file-preview')
    expect(preview?.getAttribute('src')).toBe(previewDataUrl)
    expect(preview?.getAttribute('alt')).toBe('')
    expect(container.querySelector('button.served-file-thumbnail')).toBeNull()
    expect(container.textContent).toContain('Download')
    expect(fileActions.download).not.toHaveBeenCalled()
    expect(fileActions.preview).not.toHaveBeenCalled()
    expect(fileActions.open).not.toHaveBeenCalled()
  })

  it('keeps the server preview across non-completed states with their actions', () => {
    const cases: Array<[DownloadState['status'], string[]]> = [
      ['offered', ['>Download<']],
      ['queued', ['>Pause<', '>Cancel<']],
      ['downloading', ['>Pause<', '>Cancel<', 'progressbar']],
      ['paused', ['>Resume<', '>Cancel<']],
      ['interrupted', ['>Resume<', '>Cancel<']],
      ['failed', ['>Resume<', '>Cancel<']],
    ]

    for (const [status, expected] of cases) {
      const html = render({
        files: [previewImage],
        toolCalls: [],
        downloads: {
          [previewImage.id]: previewDownload({
            status,
            bytes: 512,
            error: status === 'failed' ? 'broken' : undefined,
          }),
        },
        actions: actions(),
      })

      expect(html, status).toContain('class="served-file-preview"')
      expect(html, status).toContain(previewDataUrl)
      expect(html, status).not.toContain('served-file-thumbnail')
      for (const snippet of expected) {
        expect(html, `${status}: ${snippet}`).toContain(snippet)
      }
    }
  })

  it('hides a server preview and all download actions when deleted', () => {
    const html = render({
      files: [previewImage],
      toolCalls: [],
      downloads: { [previewImage.id]: previewDownload({ status: 'deleted' }) },
      actions: actions(),
    })

    expect(html).not.toContain('served-file-preview')
    expect(html).not.toContain('served-file-preview-trigger')
    expect(html).not.toContain('<img')
    expect(html).not.toContain('>Download<')
    expect(html).not.toContain('>Open<')
    expect(html).not.toContain('Save As')
    expect(html).not.toContain('>Delete<')
  })

  it('ignores an invalid server preview and keeps the existing card', async () => {
    const invalid = { ...previewImage, preview: 'not base64!' }
    const offered = render({
      files: [invalid],
      toolCalls: [],
      downloads: {},
      actions: actions(),
    })
    expect(offered).not.toContain('served-file-preview')
    expect(offered).not.toContain('served-file-preview-trigger')
    expect(offered).toContain('>Download<')

    const fileActions = actions()
    const container = await mountDom(
      invalid,
      { [invalid.id]: previewDownload({ status: 'complete' }) },
      fileActions,
    )
    const rendered = container.querySelector('button.served-file-thumbnail img')
    expect(rendered?.getAttribute('src')).toBe('data:image/png;base64,AAAA')
    expect(fileActions.preview).toHaveBeenCalledWith(invalid.id)
  })

  it('uses a completed server preview as the accessible open control', async () => {
    const fileActions = actions()
    const container = await mountDom(
      previewImage,
      { [previewImage.id]: previewDownload({ status: 'complete' }) },
      fileActions,
    )

    const thumbnail = container.querySelector('button.served-file-thumbnail')
    expect(thumbnail?.getAttribute('aria-label')).toBe('Open preview.png')
    const rendered = thumbnail?.querySelector('img.served-file-preview')
    expect(rendered?.getAttribute('src')).toBe(previewDataUrl)
    expect(rendered?.getAttribute('alt')).toBe('')
    expect(container.querySelectorAll('img.served-file-preview')).toHaveLength(1)
    expect(fileActions.preview).not.toHaveBeenCalled()
    expect(container.textContent).toContain('Save As')

    expect(container.querySelector('button.served-file-preview-trigger')).toBeNull()
    act(() => {
      thumbnail?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    await flush()
    expect(fileActions.open).toHaveBeenCalledWith(previewImage.id)
    expect(fileActions.preview).not.toHaveBeenCalled()
    expect(openDialog()).toBeNull()
  })

  it('focuses and keyboard-activates a completed server preview', async () => {
    const fileActions = actions()
    const container = await mountDom(
      previewImage,
      { [previewImage.id]: previewDownload({ status: 'complete' }) },
      fileActions,
    )
    const thumbnail = container.querySelector(
      'button.served-file-thumbnail',
    ) as HTMLButtonElement

    act(() => thumbnail.focus())
    expect(document.activeElement).toBe(thumbnail)
    expect(thumbnail.disabled).toBe(false)
    // A native button maps Enter/Space to a click.
    act(() => {
      thumbnail.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(fileActions.open).toHaveBeenCalledWith(previewImage.id)
    expect(fileActions.preview).not.toHaveBeenCalled()
  })

  it('opens an enlarged preview from an offered static preview without file actions', async () => {
    const fileActions = actions()
    const container = await mountDom(
      previewImage,
      { [previewImage.id]: previewDownload({ status: 'offered' }) },
      fileActions,
    )
    const trigger = previewTrigger(container)

    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('aria-label')).toBe('Enlarge preview of preview.png')
    expect(trigger.querySelector('img.served-file-preview')?.getAttribute('src')).toBe(
      previewDataUrl,
    )
    expect(fileActions.download).not.toHaveBeenCalled()

    act(() => trigger.click())
    await flush()

    const dialog = openDialog()
    expect(dialog).not.toBeNull()
    expect(dialog?.getAttribute('aria-modal')).toBe('true')
    const labelledBy = dialog?.getAttribute('aria-labelledby')
    expect(labelledBy).toBeTruthy()
    expect(document.getElementById(labelledBy ?? '')?.textContent).toBe(
      'Preview of preview.png',
    )
    expect(dialog?.textContent).toContain('preview.png')
    const enlarged = dialog?.querySelector('img.served-preview-image')
    expect(enlarged?.getAttribute('src')).toBe(previewDataUrl)
    for (const action of Object.values(fileActions)) {
      expect(action).not.toHaveBeenCalled()
    }
  })

  it('expands and restores the enlarged preview without closing or invoking file actions', async () => {
    const fileActions = actions()
    const container = await mountDom(
      previewImage,
      { [previewImage.id]: previewDownload({ status: 'offered' }) },
      fileActions,
    )
    const trigger = previewTrigger(container)
    act(() => trigger.click())
    await flush()

    let dialog = openDialog()
    expect(dialog?.classList.contains('served-preview-dialog--expanded')).toBe(false)
    let expand = dialog?.querySelector<HTMLButtonElement>('button.served-preview-expand')
    expect(expand?.getAttribute('aria-label')).toBe('Expand preview of preview.png')

    act(() => expand?.click())
    await flush()

    dialog = openDialog()
    expect(dialog).not.toBeNull()
    expect(dialog?.classList.contains('served-preview-dialog--expanded')).toBe(true)
    expand = dialog?.querySelector<HTMLButtonElement>('button.served-preview-expand')
    expect(expand?.getAttribute('aria-label')).toBe('Restore preview of preview.png')
    expect(dialog?.querySelector('img.served-preview-image')?.getAttribute('src')).toBe(
      previewDataUrl,
    )

    act(() => expand?.click())
    await flush()

    dialog = openDialog()
    expect(dialog).not.toBeNull()
    expect(dialog?.classList.contains('served-preview-dialog--expanded')).toBe(false)
    expect(
      dialog?.querySelector('button.served-preview-expand')?.getAttribute('aria-label'),
    ).toBe('Expand preview of preview.png')
    for (const action of Object.values(fileActions)) {
      expect(action).not.toHaveBeenCalled()
    }
  })

  it.each(['close', 'escape', 'backdrop'] as const)(
    'resets the expanded preview size when the dialog closes via %s and reopens',
    async (dismiss) => {
      const container = await mountDom(
        previewImage,
        { [previewImage.id]: previewDownload({ status: 'offered' }) },
      )
      const trigger = previewTrigger(container)
      act(() => trigger.click())
      await flush()
      act(() =>
        openDialog()
          ?.querySelector<HTMLButtonElement>('button.served-preview-expand')
          ?.click(),
      )
      await flush()
      expect(openDialog()?.classList.contains('served-preview-dialog--expanded')).toBe(
        true,
      )

      if (dismiss === 'close') {
        act(() =>
          openDialog()
            ?.querySelector<HTMLButtonElement>('[data-slot="dialog-close"]')
            ?.click(),
        )
        await flush()
      } else if (dismiss === 'backdrop') {
        act(() =>
          document.body
            .querySelector<HTMLElement>('[data-slot="dialog-overlay"]')
            ?.click(),
        )
        await flush()
      } else {
        await act(async () => {
          document.activeElement?.dispatchEvent(
            new KeyboardEvent('keydown', {
              key: 'Escape',
              bubbles: true,
              cancelable: true,
            }),
          )
          await Promise.resolve()
        })
        await flush()
      }
      expect(openDialog()).toBeNull()

      act(() => trigger.click())
      await flush()
      const reopened = openDialog()
      expect(reopened).not.toBeNull()
      expect(reopened?.classList.contains('served-preview-dialog--expanded')).toBe(
        false,
      )
      expect(
        reopened
          ?.querySelector('button.served-preview-expand')
          ?.getAttribute('aria-label'),
      ).toBe('Expand preview of preview.png')
    },
  )

  it('focuses and activates the enlarged preview trigger from the keyboard', async () => {
    const fileActions = actions()
    const container = await mountDom(previewImage, {}, fileActions)
    const trigger = previewTrigger(container)

    act(() => trigger.focus())
    expect(document.activeElement).toBe(trigger)
    expect(trigger.disabled).toBe(false)
    // A native button maps Enter/Space to a click.
    act(() => {
      trigger.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    await flush()

    expect(openDialog()).not.toBeNull()
    expect(fileActions.download).not.toHaveBeenCalled()
    expect(fileActions.open).not.toHaveBeenCalled()
  })

  it.each([
    ['offered', ['Download']],
    ['queued', ['Pause', 'Cancel']],
    ['downloading', ['Pause', 'Cancel']],
    ['paused', ['Resume', 'Cancel']],
    ['interrupted', ['Resume', 'Cancel']],
    ['failed', ['Resume', 'Cancel']],
  ] as const)(
    'keeps %s row actions after opening and closing the enlarged preview',
    async (status, labels) => {
      const fileActions = actions()
      const container = await mountDom(
        previewImage,
        { [previewImage.id]: previewDownload({ status, bytes: 512 }) },
        fileActions,
      )
      const trigger = previewTrigger(container)
      expect(trigger.querySelector('img.served-file-preview')?.getAttribute('src')).toBe(
        previewDataUrl,
      )

      act(() => trigger.click())
      await flush()
      const dialog = openDialog()
      expect(dialog).not.toBeNull()
      const titleId = dialog?.getAttribute('aria-labelledby') ?? ''
      expect(document.getElementById(titleId)?.textContent).toBe('Preview of preview.png')

      await act(async () => {
        document.activeElement?.dispatchEvent(
          new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
          }),
        )
        await Promise.resolve()
      })
      await flush()

      expect(openDialog()).toBeNull()
      const actionLabels = [...container.querySelectorAll('button.served-file-action')].map(
        (button) => button.textContent,
      )
      for (const label of labels) expect(actionLabels).toContain(label)
      for (const action of Object.values(fileActions)) {
        expect(action).not.toHaveBeenCalled()
      }
    },
  )

  it('enlarges a static preview on a read-only row without file actions', async () => {
    for (const downloads of [
      {},
      { [previewImage.id]: previewDownload({ status: 'complete' }) },
    ]) {
      const container = await mountDom(previewImage, downloads)
      const trigger = previewTrigger(container)
      expect(container.querySelectorAll('button')).toHaveLength(1)
      expect(trigger.getAttribute('aria-label')).toBe('Enlarge preview of preview.png')

      act(() => trigger.click())
      await flush()
      expect(openDialog()).not.toBeNull()
    }
  })

  it('dismisses the enlarged preview from the close control and restores focus', async () => {
    const fileActions = actions()
    const container = await mountDom(previewImage, {}, fileActions)
    const trigger = previewTrigger(container)

    act(() => trigger.focus())
    act(() => trigger.click())
    await flush()
    const dialog = openDialog()
    expect(dialog).not.toBeNull()
    const close = dialog?.querySelector<HTMLButtonElement>('[data-slot="dialog-close"]')
    expect(close).not.toBeNull()

    act(() => close?.click())
    await flush()

    expect(openDialog()).toBeNull()
    expect(document.activeElement).toBe(trigger)
    for (const action of Object.values(fileActions)) {
      expect(action).not.toHaveBeenCalled()
    }
  })

  it('dismisses the enlarged preview on Escape and restores focus', async () => {
    const fileActions = actions()
    const container = await mountDom(previewImage, {}, fileActions)
    const trigger = previewTrigger(container)

    act(() => trigger.focus())
    act(() => trigger.click())
    await flush()
    expect(openDialog()).not.toBeNull()

    await act(async () => {
      document.activeElement?.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Escape',
          bubbles: true,
          cancelable: true,
        }),
      )
      await Promise.resolve()
    })
    await flush()

    expect(openDialog()).toBeNull()
    expect(document.activeElement).toBe(trigger)
    for (const action of Object.values(fileActions)) {
      expect(action).not.toHaveBeenCalled()
    }
  })

  it('dismisses the enlarged preview from the backdrop and restores focus', async () => {
    const fileActions = actions()
    const container = await mountDom(previewImage, {}, fileActions)
    const trigger = previewTrigger(container)

    act(() => trigger.focus())
    act(() => trigger.click())
    await flush()
    const overlay = document.body.querySelector<HTMLElement>(
      '[data-slot="dialog-overlay"]',
    )
    expect(overlay).not.toBeNull()

    act(() => overlay?.click())
    await flush()

    expect(openDialog()).toBeNull()
    expect(document.activeElement).toBe(trigger)
    for (const action of Object.values(fileActions)) {
      expect(action).not.toHaveBeenCalled()
    }
  })

  it('renders the caption only when the tool call has one', () => {
    const withoutCaption = render({
      toolCalls: [{ ...toolCall, arguments: { caption: '   ' } }],
    })
    expect(withoutCaption).not.toContain('served-file-caption')
    const noToolCallId = render({
      files: [{ ...file, toolCallId: undefined }],
      toolCalls: [toolCall],
    })
    expect(noToolCallId).not.toContain('served-file-caption')
  })
})
