import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ResponseMetadata } from '@/protocol'
import {
  ComposerMetadata,
  type ComposerModelControl,
} from '@/components/ComposerMetadata'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const fullMetadata: ResponseMetadata = {
  schema: 1,
  generated_at: '2026-11-21T12:00:00.000Z',
  latency_ms: 10000,
  model: 'Qwen/Qwen3.7-Flash',
  provider: 'commandcode',
  usage: { input_tokens: 1200, output_tokens: 1034, total_tokens: 2234 },
  session_usage: {
    input_tokens: 10200,
    output_tokens: 2400,
    total_tokens: 12600,
    api_calls: 8,
    estimated_cost_usd: 0,
    cost_status: 'estimated',
    cost_source: 'model_catalog',
    context_tokens: 217400,
    context_length: 1000000,
    context_percent: 22,
  },
  balance: {
    provider: 'nous',
    remaining_usd: 12.5,
    paid_access: true,
    as_of_ms: 1763726400000,
  },
}

function metadata(overrides: Partial<ResponseMetadata> = {}): ResponseMetadata {
  return {
    schema: 1,
    generated_at: '2026-11-21T12:00:00.000Z',
    latency_ms: 812,
    ...overrides,
  }
}

function renderMetadata(value?: ResponseMetadata): string {
  return renderToStaticMarkup(<ComposerMetadata metadata={value} />)
}

function textContent(html: string): string {
  return decodeHtml(html.replace(/<!--.*?-->/g, '').replace(/<[^>]*>/g, ''))
    .replace(/\s+/g, ' ')
    .trim()
}

function decodeHtml(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
}

let root: Root | null = null
let container: HTMLDivElement | null = null

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  root = null
  container = null
})

const multiModeControl: ComposerModelControl = {
  model: 'gpt-5.1',
  provider: 'openai',
  mode: 'thinking',
  modes: ['instant', 'thinking'],
  disabled: false,
  onOpen: () => undefined,
  onSelectMode: () => undefined,
}

async function mountMetadata(
  control: ComposerModelControl,
): Promise<ReturnType<typeof vi.fn>> {
  const onSelectMode = vi.fn()
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => {
    root?.render(
      <ComposerMetadata modelControl={{ ...control, onSelectMode }} />,
    )
  })
  return onSelectMode
}

function reasoningButton(): HTMLButtonElement {
  const button = container?.querySelector<HTMLButtonElement>(
    '.composer-reasoning-button',
  )
  if (!button) throw new Error('missing reasoning button')
  return button
}

function menuItems(): HTMLElement[] {
  return Array.from(
    container?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [],
  )
}

async function openMenu(): Promise<void> {
  await act(async () => {
    reasoningButton().click()
  })
}

function pressKey(target: Element, key: string): void {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
  )
}

describe('ComposerMetadata', () => {
  it('shows the model, throughput, compact context, and cost separated by middle dots', () => {
    expect(textContent(renderMetadata(fullMetadata))).toBe(
      'Qwen/Qwen3.7-Flash · 103.4 tok/s · 217.4K / 1M (22%) · $0.00',
    )
  })

  it('replaces the turn model with the selector and keeps provider and details', () => {
    const html = renderToStaticMarkup(
      <ComposerMetadata
        metadata={fullMetadata}
        modelControl={{
          model: 'hy4-flash',
          provider: 'opencode-go',
          disabled: false,
          onOpen: () => undefined,
        }}
      />,
    )

    expect(textContent(html)).toBe(
      'hy4-flash opencode-go · 103.4 tok/s · 217.4K / 1M (22%) · $0.00',
    )
    expect(html).toContain('composer-model-button')
    expect(textContent(html)).not.toContain('Qwen/Qwen3.7-Flash')
  })

  it('renders the selector before any turn metadata exists', () => {
    const html = renderToStaticMarkup(
      <ComposerMetadata
        modelControl={{
          model: 'hy4-flash',
          provider: 'opencode-go',
          disabled: false,
          onOpen: () => undefined,
        }}
      />,
    )

    expect(textContent(html)).toBe('hy4-flash opencode-go')
    expect(html).toContain('composer-model-button')
  })

  it('marks the model selector disabled', () => {
    const html = renderToStaticMarkup(
      <ComposerMetadata
        modelControl={{
          model: 'hy4-flash',
          provider: 'opencode-go',
          disabled: true,
          onOpen: () => undefined,
        }}
      />,
    )

    expect(html).toContain('disabled')
  })

  it('shows a provided mode next to the model name and names it in the label', () => {
    const html = renderToStaticMarkup(
      <ComposerMetadata
        modelControl={{
          model: 'gpt-5.1',
          provider: 'openai',
          mode: 'thinking',
          disabled: false,
          onOpen: () => undefined,
        }}
      />,
    )

    expect(textContent(html)).toBe('gpt-5.1 thinking openai')
    expect(html).toContain('composer-model-mode')
    expect(decodeHtml(html)).toContain(
      'Select model, current gpt-5.1 (thinking) from openai',
    )
  })

  it('renders the selector without a mode exactly as before', () => {
    const html = renderToStaticMarkup(
      <ComposerMetadata
        modelControl={{
          model: 'hy4-flash',
          provider: 'opencode-go',
          disabled: false,
          onOpen: () => undefined,
        }}
      />,
    )

    expect(textContent(html)).toBe('hy4-flash opencode-go')
    expect(html).not.toContain('composer-model-mode')
  })

  it('renders a reasoning selector beside the model control when multiple modes exist', () => {
    const html = renderToStaticMarkup(
      <ComposerMetadata modelControl={multiModeControl} />,
    )

    expect(textContent(html)).toBe('gpt-5.1 openai thinking')
    expect(html).toContain('composer-reasoning-button')
    expect(html).not.toContain('composer-model-mode')
    expect(decodeHtml(html)).toContain('Select reasoning mode, current thinking')
    expect(decodeHtml(html)).toContain('Reasoning mode · thinking')
    expect(decodeHtml(html)).toContain('Select model, current gpt-5.1 from openai')
    expect(html.indexOf('composer-reasoning-button')).toBeGreaterThan(
      html.indexOf('composer-model-button'),
    )
  })

  it('shows the neutral Reasoning label when no current mode is reported', () => {
    const html = renderToStaticMarkup(
      <ComposerMetadata
        modelControl={{ ...multiModeControl, mode: undefined }}
      />,
    )

    expect(textContent(html)).toBe('gpt-5.1 openai Reasoning')
    expect(decodeHtml(html)).toContain('Select reasoning mode, current Reasoning')
    expect(decodeHtml(html)).toContain('Reasoning mode · Reasoning')
  })

  it('keeps the static mode label for a single-mode model', () => {
    const html = renderToStaticMarkup(
      <ComposerMetadata
        modelControl={{ ...multiModeControl, modes: ['thinking'] }}
      />,
    )

    expect(html).not.toContain('composer-reasoning-button')
    expect(textContent(html)).toBe('gpt-5.1 thinking openai')
    expect(html).toContain('composer-model-mode')
    expect(decodeHtml(html)).toContain('Select model, current gpt-5.1 (thinking)')
  })

  it('marks the reasoning selector disabled while switching', () => {
    const html = renderToStaticMarkup(
      <ComposerMetadata
        modelControl={{ ...multiModeControl, switching: true }}
      />,
    )
    const start = html.indexOf('composer-reasoning-button')
    const button = html.slice(html.lastIndexOf('<button', start), html.indexOf('</button>', start))

    expect(button).toContain('disabled')
  })

  it('lists modes in catalog order with the current mode marked', async () => {
    await mountMetadata(multiModeControl)
    await openMenu()

    const items = menuItems()
    expect(items.map((item) => item.textContent)).toEqual(['instant', 'thinking'])
    expect(items[0]?.getAttribute('aria-checked')).toBe('false')
    expect(items[1]?.getAttribute('aria-checked')).toBe('true')
    expect(document.activeElement).toBe(items[1])
  })

  it('reports a chosen mode, closes the menu, and returns focus', async () => {
    const onSelectMode = await mountMetadata(multiModeControl)
    await openMenu()

    const instant = menuItems()[0]
    await act(async () => {
      instant?.click()
    })

    expect(onSelectMode).toHaveBeenCalledWith('instant')
    expect(container?.querySelector('[role="menu"]')).toBeNull()
    expect(document.activeElement).toBe(reasoningButton())
  })

  it('navigates modes with the arrow keys and chooses with Enter', async () => {
    const onSelectMode = await mountMetadata({
      ...multiModeControl,
      mode: 'instant',
    })
    await openMenu()
    expect(document.activeElement).toBe(menuItems()[0])

    await act(async () => {
      pressKey(document.activeElement ?? reasoningButton(), 'ArrowDown')
    })
    expect(document.activeElement).toBe(menuItems()[1])

    await act(async () => {
      pressKey(document.activeElement ?? reasoningButton(), 'ArrowUp')
    })
    expect(document.activeElement).toBe(menuItems()[0])

    await act(async () => {
      pressKey(document.activeElement ?? reasoningButton(), 'ArrowDown')
    })
    await act(async () => {
      pressKey(document.activeElement ?? reasoningButton(), 'Enter')
    })

    expect(onSelectMode).toHaveBeenCalledWith('thinking')
    expect(container?.querySelector('[role="menu"]')).toBeNull()
    expect(document.activeElement).toBe(reasoningButton())
  })

  it('closes on Escape and returns focus to the selector', async () => {
    const onSelectMode = await mountMetadata(multiModeControl)
    await openMenu()

    await act(async () => {
      pressKey(document.activeElement ?? reasoningButton(), 'Escape')
    })

    expect(container?.querySelector('[role="menu"]')).toBeNull()
    expect(document.activeElement).toBe(reasoningButton())
    expect(onSelectMode).not.toHaveBeenCalled()
  })

  it('does not open the menu while switching', async () => {
    await mountMetadata({ ...multiModeControl, switching: true })

    expect(reasoningButton().disabled).toBe(true)
    await openMenu()

    expect(container?.querySelector('[role="menu"]')).toBeNull()
  })

  it('derives throughput from output tokens and turn latency', () => {
    expect(
      textContent(
        renderMetadata(
          metadata({
            model: 'Qwen/Qwen3.7-Flash',
            usage: { output_tokens: 1034 },
            latency_ms: 10000,
            session_usage: {
              context_tokens: 217400,
              context_length: 1000000,
              context_percent: 22,
              estimated_cost_usd: 0,
            },
          }),
        ),
      ),
    ).toBe('Qwen/Qwen3.7-Flash · 103.4 tok/s · 217.4K / 1M (22%) · $0.00')
  })

  it('does not add reasoning tokens to throughput', () => {
    expect(
      textContent(
        renderMetadata(
          metadata({
            model: 'Qwen/Qwen3.7-Flash',
            usage: { output_tokens: 1000, reasoning_tokens: 100 },
            latency_ms: 10000,
          }),
        ),
      ),
    ).toBe('Qwen/Qwen3.7-Flash · 100.0 tok/s')
  })

  it('omits throughput when latency is zero', () => {
    expect(
      textContent(
        renderMetadata(
          metadata({
            model: 'Qwen/Qwen3.7-Flash',
            usage: { output_tokens: 300 },
            latency_ms: 0,
            session_usage: { estimated_cost_usd: 0 },
          }),
        ),
      ),
    ).toBe('Qwen/Qwen3.7-Flash · $0.00')
  })

  it('shows zero output tokens as zero throughput', () => {
    expect(
      textContent(
        renderMetadata(
          metadata({
            model: 'Qwen/Qwen3.7-Flash',
            usage: { output_tokens: 0 },
            latency_ms: 10000,
          }),
        ),
      ),
    ).toBe('Qwen/Qwen3.7-Flash · 0.0 tok/s')
  })

  it('omits throughput when the model or output tokens are absent', () => {
    expect(
      textContent(
        renderMetadata(
          metadata({
            usage: { output_tokens: 300 },
            latency_ms: 10000,
            session_usage: { estimated_cost_usd: 0 },
          }),
        ),
      ),
    ).toBe('$0.00')

    expect(
      textContent(
        renderMetadata(
          metadata({ model: 'Qwen/Qwen3.7-Flash', usage: {}, latency_ms: 10000 }),
        ),
      ),
    ).toBe('Qwen/Qwen3.7-Flash')
  })

  it('leaves no empty separators when middle values are absent', () => {
    expect(
      textContent(
        renderMetadata(
          metadata({
            model: 'Qwen/Qwen3.7-Flash',
            session_usage: { estimated_cost_usd: 0 },
          }),
        ),
      ),
    ).toBe('Qwen/Qwen3.7-Flash · $0.00')
  })

  it('uses compact token counts and keeps a fractional percentage', () => {
    const text = textContent(
      renderMetadata(
        metadata({
          session_usage: {
            context_tokens: 8400,
            context_length: 128000,
            context_percent: 6.6,
            estimated_cost_usd: 0.42,
          },
        }),
      ),
    )

    expect(text).toBe('8.4K / 128K (6.6%) · $0.42')
  })

  it('shows the cost even when it is zero', () => {
    const text = textContent(
      renderMetadata(metadata({ session_usage: { estimated_cost_usd: 0 } })),
    )

    expect(text).toBe('$0.00')
  })

  it('omits absent values without labels or placeholders', () => {
    expect(textContent(renderMetadata(metadata({ model: 'gpt-5.1' })))).toBe('gpt-5.1')

    const html = renderMetadata(metadata({ latency_ms: 10 }))
    expect(html).toBe('')
  })

  it('omits the percentage and length when they are absent', () => {
    expect(
      textContent(
        renderMetadata(metadata({ session_usage: { context_tokens: 8400, context_length: 128000 } })),
      ),
    ).toBe('8.4K / 128K')

    expect(
      textContent(renderMetadata(metadata({ session_usage: { context_percent: 4.2 } }))),
    ).toBe('4.2%')
  })

  it('does not show the provider, latency, turn usage, or balance', () => {
    const text = textContent(renderMetadata(fullMetadata))

    expect(text).not.toContain('commandcode')
    expect(text).not.toContain('10000')
    expect(text).not.toContain('Session')
    expect(text).not.toContain('Balance')
    expect(text).not.toContain('Input')
    expect(text).not.toContain('Output')
    expect(text).not.toContain('$12.50')
  })

  it('renders metadata strings as text instead of markup', () => {
    const html = renderMetadata(
      metadata({
        model: '<img src=x onerror="alert(1)">',
        session_usage: { estimated_cost_usd: 0.42 },
      }),
    )

    expect(html).not.toContain('<img')
    expect(textContent(html)).toContain('<img src=x onerror="alert(1)">')
  })
})
