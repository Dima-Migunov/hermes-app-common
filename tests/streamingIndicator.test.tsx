import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { StreamingIndicator } from '@/components/StreamingIndicator'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

let root: Root | null = null
let container: HTMLDivElement | null = null

function renderIndicator(): void {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  act(() => root?.render(<StreamingIndicator />))
}

function phraseText(): string {
  const text = container?.querySelector('.streaming-indicator-text')?.textContent
  if (!text) throw new Error('Missing streaming indicator phrase')
  return text
}

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  root = null
  container = null
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('StreamingIndicator', () => {
  it('renders the star, first phrase, and stable status', () => {
    renderIndicator()

    expect(container?.querySelector('.streaming-indicator-star')).not.toBeNull()
    expect(phraseText()).toBe('Consulting the idea hat…')
    const status = container?.querySelector('[role="status"]')
    expect(status?.textContent?.trim()).toBe('Assistant is responding…')
  })

  it('advances the phrase every 3000 ms and wraps back to the first', () => {
    vi.useFakeTimers()
    renderIndicator()

    const first = phraseText()
    act(() => vi.advanceTimersByTime(3000))
    expect(phraseText()).not.toBe(first)

    act(() => vi.advanceTimersByTime(3000 * 9))
    expect(phraseText()).toBe(first)
  })

  it('freezes the first phrase under reduced motion', () => {
    vi.useFakeTimers()
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      })),
    )
    renderIndicator()

    const first = phraseText()
    act(() => vi.advanceTimersByTime(3000 * 5))
    expect(phraseText()).toBe(first)
  })

  it('hides the changing phrase from assistive technology', () => {
    renderIndicator()

    expect(container?.querySelector('.streaming-indicator-text')?.getAttribute('aria-hidden')).toBe(
      'true',
    )
    expect(container?.querySelector('.streaming-indicator-star')?.getAttribute('aria-hidden')).toBe(
      'true',
    )
  })
})
