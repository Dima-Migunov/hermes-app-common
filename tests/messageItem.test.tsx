import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { answerMessageSummary } from '@/answerMessage'
import { MessageItem } from '@/components/MessageItem'
import type { DownloadState, StoredAttachment, StoredMessage } from '@/protocol'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const noop = async (): Promise<void> => undefined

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

function message(overrides: Partial<StoredMessage> = {}): StoredMessage {
  return {
    id: 'message-1',
    role: 'assistant',
    content: 'The answer',
    createdAt: '2026-01-01T00:00:00.000Z',
    status: 'complete',
    ...overrides,
  }
}

function render(value: StoredMessage, onCopy = noop): string {
  return renderToStaticMarkup(<MessageItem message={value} onCopy={onCopy} />)
}

describe('answer messages', () => {
  function renderAnswer(content: string): string {
    return render(message({ id: 'answer-1', role: 'user', content }))
  }

  it('shows a readable button answer instead of the marker and JSON', () => {
    const html = renderAnswer('⟨answer⟩{"tool":"present","id":"present-1","value":"continue"}')

    expect(html).toContain('Answered: continue')
    expect(html).not.toContain('⟨answer⟩')
    expect(html).not.toContain('present-1')
    expect(html).not.toContain('{&quot;tool&quot;')
  })

  it('shows every field in a readable form answer', () => {
    const html = renderAnswer(
      '⟨answer⟩{"tool":"present","id":"present-2","value":{"city":"Paris","seats":2,"updates":true}}',
    )

    expect(html).toContain('Answered: city: Paris · seats: 2 · updates: true')
    expect(html).not.toContain('⟨answer⟩')
    expect(html).not.toContain('present-2')
  })

  it('leaves ordinary user messages unchanged', () => {
    expect(answerMessageSummary('hello')).toBeUndefined()
    expect(answerMessageSummary('⟨answer⟩not-json')).toBeUndefined()
  })
})

describe('MessageItem attachments', () => {
  it('renders an image as a bounded thumbnail with its name and size', () => {
    const html = render(message({ role: 'user', content: '', attachments: [image] }))

    expect(html).toContain('message-attachments')
    expect(html).toContain('message-attachment--image')
    expect(html).toContain('message-attachment-thumbnail')
    expect(html).toContain('photo.png')
    expect(html).toContain('4.0 KiB')
  })

  it('renders a file as a chip with its name and size and no thumbnail', () => {
    const html = render(message({ role: 'user', content: '', attachments: [file] }))

    expect(html).toContain('message-attachment--file')
    expect(html).toContain('message-attachment-chip')
    expect(html).toContain('notes.txt')
    expect(html).toContain('5 B')
    expect(html).not.toContain('message-attachment-thumbnail')
  })

  it('does not render an empty Markdown body for an attachment-only message', () => {
    const html = render(message({ role: 'user', content: '', attachments: [image, file] }))

    expect(html).toContain('message-attachments')
    expect(html).not.toContain('class="markdown"')
  })

  it('renders both Markdown and attachments when the message has text', () => {
    const html = render(message({ role: 'user', content: 'Look at this', attachments: [image] }))

    expect(html).toContain('class="markdown"')
    expect(html).toContain('Look at this')
    expect(html).toContain('message-attachment--image')
  })

  it('renders no attachment list when the message has none', () => {
    expect(render(message({ role: 'user', content: 'Hello' }))).not.toContain('message-attachments')
  })
})

describe('MessageItem markdown rendering', () => {
  function renderContent(content: string, overrides: Partial<StoredMessage> = {}): string {
    return render(message({ content, ...overrides }))
  }

  it('renders fenced code with syntax highlighting classes', () => {
    const html = renderContent('```ts\nconst value: number = 1\n```')
    const text = html.replace(/<[^>]+>/g, '')

    expect(html).toContain('<pre class="markdown-code-block">')
    expect(html).toContain('<code')
    expect(html).toMatch(/hljs/)
    expect(html).toContain('language-ts')
    expect(text).toContain('const value: number = 1')
  })

  it.each(['assistant', 'user'] as const)(
    'does not emit executable markup for embedded HTML in %s messages',
    (role) => {
      const html = renderContent(
        'before\n\n<script>window.__pwned = true</script>\n\n[link](javascript:alert(1))\n\nafter',
        { role },
      )

      expect(html).not.toContain('<script')
      expect(html.toLowerCase()).not.toContain('javascript:')
      expect(html).toContain('before')
      expect(html).toContain('after')
    },
  )

  it('renders Markdown in user messages', () => {
    const html = renderContent('**bold** and `code`', { role: 'user' })

    expect(html).toContain('<strong>bold</strong>')
    expect(html).toContain('<code>code</code>')
    expect(html).not.toContain('**bold**')
  })

  it.each(['user', 'assistant'] as const)(
    'preserves single line breaks in %s messages',
    (role) => {
      const html = renderContent('first line\nsecond line', { role })

      expect(html).toMatch(/first line<br\/?>\s*second line/)
    },
  )

  it('offers answer copying only for completed assistant messages', () => {
    expect(renderContent('done')).toContain('Copy answer')
    expect(renderContent('partial', { status: 'streaming' })).not.toContain('Copy answer')
    expect(renderContent('failed', { status: 'failed' })).not.toContain('Copy answer')
  })

  it('preserves long unbroken content for local wrapping instead of truncating it', () => {
    const token = `unbroken-${'x'.repeat(512)}`
    const html = renderContent(token, { role: 'user' })

    expect(html).toContain(token)
    expect(html).not.toContain('…')
  })

  it('wraps Markdown tables in a dedicated horizontal overflow container', () => {
    const host = document.createElement('div')
    host.innerHTML = renderContent('| Name | Value |\n| --- | --- |\n| row | data |')

    const table = host.querySelector('.markdown-table-wrap > table')
    expect(table).not.toBeNull()
    expect(table?.textContent).toContain('Name')
    expect(table?.textContent).toContain('row')
  })

  it('copies the original Markdown rather than rendered or truncated text', async () => {
    const content = `**bold** and \`inline\`\n\n| Name | Value |\n| --- | --- |\n| row | ${'x'.repeat(128)} |`
    const onCopy = vi.fn(async (_text: string): Promise<void> => undefined)
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)

    try {
      await act(async () => {
        root.render(<MessageItem message={message({ id: 'message-raw-copy', content })} onCopy={onCopy} />)
      })
      const button = container.querySelector<HTMLButtonElement>('.copy-button')
      expect(button?.textContent).toBe('Copy answer')
      await act(async () => {
        button?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        await Promise.resolve()
      })

      expect(onCopy).toHaveBeenCalledExactlyOnceWith(content)
      expect(button?.textContent).toBe('Copied')
    } finally {
      await act(async () => root.unmount())
      container.remove()
    }
  })
})

describe('MessageItem memoization contract', () => {
  it('is a memo component so an unchanged message keeps its identity', () => {
    expect((MessageItem as unknown as { $$typeof: symbol }).$$typeof).toBe(Symbol.for('react.memo'))
  })

  it('renders identical markup across repeated renders of one message', () => {
    const value = message({ content: '**bold** and `code`' })

    expect(render(value)).toBe(render(value))
  })

  it('renders a changed message differently', () => {
    const first = render(message({ content: 'first' }))
    const second = render(message({ content: 'second' }))

    expect(first).not.toBe(second)
  })

  it('keeps the markdown plugin arrays stable across renders', () => {
    const value = message({ content: '```ts\nconst a = 1\n```' })

    expect(render(value)).toContain('hljs')
    expect(render(value)).toContain('language-ts')
  })
})

describe('Streaming indicator', () => {
  function indicatorCount(html: string): number {
    return html.match(/class="streaming-indicator"/g)?.length ?? 0
  }

  it('renders one indicator for a streaming message with partial content and no caret', () => {
    const html = render(message({ status: 'streaming', content: 'Partial an' }))

    expect(html).toContain('streaming-indicator')
    expect(html).toContain('streaming-indicator-star')
    expect(html).toContain('streaming-indicator-text')
    expect(html).not.toContain('streaming-caret')
  })

  it('renders exactly one indicator for an empty stream without the old placeholder', () => {
    const html = render(message({ status: 'streaming', content: '' }))

    expect(indicatorCount(html)).toBe(1)
    expect(html).not.toContain('class="thinking"')
    expect(html).not.toContain('streaming-caret')
  })

  it('disappears once the outcome is terminal', () => {
    expect(render(message({ status: 'complete' }))).not.toContain('streaming-indicator')
    expect(render(message({ status: 'interrupted' }))).not.toContain('streaming-indicator')
    expect(
      render(message({ status: 'failed', error: { code: 'network', message: 'x' } })),
    ).not.toContain('streaming-indicator')
  })

  it('exposes the stable Assistant is responding… status while streaming', () => {
    const html = render(message({ status: 'streaming', content: 'Partial an' }))

    expect(html).toContain('role="status"')
    expect(html).toContain('>Assistant is responding…<')
  })
})

describe('MessageItem status messages', () => {
  it('shows failed and interrupted notices', () => {
    const failed = render(
      message({ status: 'failed', error: { code: 'network', message: 'gone' } }),
    )
    expect(failed).toContain('role="alert"')
    expect(failed).toContain('Failed: gone')

    const interrupted = render(message({ status: 'interrupted' }))
    expect(interrupted).toContain('Response interrupted before completion.')
  })

  it('passes an optional download note renderer with generic downloads', () => {
    interface PathDownload extends DownloadState {
      path?: 'direct' | 'relay'
    }
    const download: PathDownload = {
      id: 'file-1',
      toolCallId: 'call-1',
      name: 'backup.tar',
      mime: 'application/x-tar',
      size: 4096,
      bytes: 4096,
      status: 'complete',
      path: 'relay',
    }
    const value = message({
      files: [{ id: 'file-1', toolCallId: 'call-1', name: 'backup.tar', mime: 'application/x-tar', size: 4096 }],
      toolCalls: [],
    })
    const html = renderToStaticMarkup(
      <MessageItem
        message={value}
        downloads={{ 'file-1': download }}
        renderDownloadNote={(entry) =>
          entry.path ? <span className="transport-note">{entry.path}</span> : null
        }
        onCopy={noop}
      />,
    )

    expect(html).toContain('<span class="transport-note">relay</span>')
  })

  it('renders no served-file list for a message without files', () => {
    expect(render(message({ files: undefined }))).not.toContain('served-files')
  })
})
