import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MessageAttachments } from '@/components/MessageAttachments'
import { clearAttachmentPreviewCache } from '@/previewCache'
import type { StoredAttachment } from '@/protocol'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const image: StoredAttachment = {
  id: 'image-1',
  kind: 'image',
  name: 'photo.png',
  mime: 'image/png',
  size: 4096,
}

const file: StoredAttachment = {
  id: 'file-1',
  kind: 'file',
  name: 'notes.txt',
  mime: 'text/plain',
  size: 5,
}

let root: Root | null = null
let container: HTMLDivElement | null = null
const wait = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 10))

beforeEach(() => {
  clearAttachmentPreviewCache()
})

afterEach(async () => {
  await act(async () => root?.unmount())
  container?.remove()
  root = null
  container = null
})

async function mount(
  attachments: StoredAttachment[],
  read?: (sessionId: string, attachmentId: string) => Promise<string>,
): Promise<HTMLDivElement> {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => {
    root?.render(
      <MessageAttachments
        attachments={attachments}
        sessionId="session-a"
        attachmentRead={read}
      />,
    )
    await wait()
  })
  return container
}

describe('MessageAttachments', () => {
  it('renders an image placeholder and loads its thumbnail through the injected reader', async () => {
    const read = vi.fn(async () => 'AQIDBA==')
    const element = await mount([image], read)

    expect(read).toHaveBeenCalledWith('session-a', 'image-1')
    const rendered = element.querySelector('img')
    expect(rendered?.getAttribute('src')).toBe('data:image/png;base64,AQIDBA==')
    expect(rendered?.getAttribute('alt')).toBe('photo.png')
    expect(element.querySelector('.message-attachment-name')?.textContent).toBe('photo.png')
    expect(element.querySelector('.message-attachment-size')?.textContent).toBe('4.0 KiB')
  })

  it('keeps a placeholder without an error banner when the read fails', async () => {
    const read = vi.fn(async () => {
      throw new Error('missing attachment')
    })
    const element = await mount([image], read)

    expect(element.querySelector('img')).toBeNull()
    expect(element.querySelector('.message-attachment-thumbnail')).not.toBeNull()
    expect(element.querySelector('[role="alert"]')).toBeNull()
  })

  it('reuses a cached preview on a later mount', async () => {
    const read = vi.fn(async () => 'AQIDBA==')
    await mount([image], read)
    await act(async () => root?.unmount())
    root = null
    container?.remove()
    container = null

    const second = await mount([image], read)
    expect(read).toHaveBeenCalledTimes(1)
    expect(second.querySelector('img')?.getAttribute('src')).toBe(
      'data:image/png;base64,AQIDBA==',
    )
  })

  it('renders a file as a chip with its name and formatted size', () => {
    const html = renderToStaticMarkup(
      <MessageAttachments attachments={[file]} sessionId="session-a" />,
    )

    expect(html).toContain('message-attachment--file')
    expect(html).toContain('message-attachment-chip')
    expect(html).toContain('notes.txt')
    expect(html).toContain('5 B')
    expect(html).not.toContain('message-attachment-thumbnail')
  })

  it('renders a placeholder when no reader is supplied', () => {
    const html = renderToStaticMarkup(
      <MessageAttachments attachments={[image]} sessionId="session-a" />,
    )

    expect(html).toContain('message-attachment-thumbnail')
    expect(html).not.toContain('<img')
  })
})
