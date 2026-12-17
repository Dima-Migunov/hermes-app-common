import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Markdown } from '@/markdown'

function render(text: string, plain = false): string {
  return renderToStaticMarkup(<Markdown text={text} plain={plain} />)
}

describe('Markdown rendering', () => {
  it('renders fenced code with syntax highlighting classes', () => {
    const html = render('```ts\nconst value: number = 1\n```')
    const text = html.replace(/<[^>]+>/g, '')

    expect(html).toContain('<pre class="markdown-code-block">')
    expect(html).toContain('<code')
    expect(html).toMatch(/hljs/)
    expect(html).toContain('language-ts')
    expect(text).toContain('const value: number = 1')
  })

  it.each([false, true])(
    'does not emit executable markup for embedded HTML in plain=%s mode',
    (plain) => {
      const html = render(
        'before\n\n<script>window.__pwned = true</script>\n\n[link](javascript:alert(1))\n\nafter',
        plain,
      )

      expect(html).not.toContain('<script')
      expect(html.toLowerCase()).not.toContain('javascript:')
      expect(html).toContain('before')
      expect(html).toContain('after')
    },
  )

  it('renders Markdown formatting', () => {
    const html = render('**bold** and `code`')

    expect(html).toContain('<strong>bold</strong>')
    expect(html).toContain('<code>code</code>')
    expect(html).not.toContain('**bold**')
  })

  it('preserves single line breaks', () => {
    const html = render('first line\nsecond line')

    expect(html).toMatch(/first line<br\/?>\s*second line/)
  })

  it('wraps Markdown tables in a dedicated horizontal overflow container', () => {
    const html = render('| Name | Value |\n| --- | --- |\n| row | data |')

    expect(html).toContain('<div class="markdown-table-wrap"><table>')
    expect(html).toContain('Name')
    expect(html).toContain('row')
  })

  it('spreads extra wrapper attributes and renders children', () => {
    const html = renderToStaticMarkup(
      <Markdown text="hello" attributes={{ 'data-aui': 'markdown' }}>
        <span>extra</span>
      </Markdown>,
    )

    expect(html).toContain('<div class="markdown" data-aui="markdown">')
    expect(html).toContain('<span>extra</span>')
  })

  it('uses caller-supplied components and keeps sanitization active', () => {
    const html = renderToStaticMarkup(
      <Markdown
        text={'<script>alert(1)</script>\n\n**bold**'}
        components={{
          strong: ({ children }) => <em className="custom-strong">{children}</em>,
        }}
      />,
    )

    expect(html).toContain('<em class="custom-strong">bold</em>')
    expect(html).not.toContain('<script')
  })

  it('plain mode keeps the plugin pipeline and sanitization while dropping wrappers', () => {
    const html = render('```ts\nconst a = 1\n```\n\n| a |\n| - |\n| 1 |', true)

    expect(html).toMatch(/hljs/)
    expect(html).not.toContain('markdown-code-block')
    expect(html).not.toContain('markdown-table-wrap')
    expect(html).toContain('<pre>')
  })
})
