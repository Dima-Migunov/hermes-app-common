import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToolProgressLine } from '@/components/ToolProgressLine'
import type { ToolCall } from '@/protocol'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

function call(overrides: Partial<ToolCall> = {}): ToolCall {
  return {
    id: 'call-1',
    name: 'search',
    arguments: { query: 'find the docs' },
    truncated: false,
    lineIndex: 1,
    ...overrides,
  }
}

let root: Root | null = null
let container: HTMLDivElement | null = null

function Host({ value }: { value: ToolCall }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="transcript-shell">
      <ToolProgressLine
        call={value}
        text="searching the docs"
        open={open}
        onOpen={() => setOpen(true)}
        onClose={() => setOpen(false)}
      />
    </div>
  )
}

function render(value = call()): void {
  if (!root) {
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
  }
  act(() => {
    root?.render(<Host value={value} />)
  })
}

function row(): HTMLButtonElement {
  return container!.querySelector<HTMLButtonElement>('.tool-progress__row')!
}

function tooltip(): HTMLElement | null {
  return container!.querySelector<HTMLElement>('.tool-progress__tooltip')
}

function pointerOver(target: Element, pointerType = 'mouse'): void {
  act(() => {
    target.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType }))
  })
}

function pointerOut(target: Element, pointerType = 'mouse'): void {
  act(() => {
    target.dispatchEvent(
      new PointerEvent('pointerout', {
        bubbles: true,
        pointerType,
        relatedTarget: document.body,
      }),
    )
  })
}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    },
  )
})

afterEach(async () => {
  await act(async () => {
    root?.unmount()
  })
  container?.remove()
  root = null
  container = null
  vi.unstubAllGlobals()
})

describe('ToolProgressLine', () => {
  it('shows the tool name and complete arguments on hover and hides on leave', () => {
    render()

    pointerOver(row())
    expect(tooltip()).not.toBeNull()
    expect(tooltip()?.textContent).toContain('search')
    expect(tooltip()?.textContent).toContain('find the docs')
    expect(tooltip()?.getAttribute('aria-hidden')).toBe('true')

    pointerOut(row())
    expect(tooltip()).toBeNull()
  })

  it('opens on keyboard focus and closes on blur', () => {
    render()

    act(() => {
      row().focus()
    })
    expect(tooltip()).not.toBeNull()

    act(() => {
      row().blur()
    })
    expect(tooltip()).toBeNull()
  })

  it('opens on touch activation without hover', () => {
    render()

    pointerOver(row(), 'touch')
    expect(tooltip()).toBeNull()

    act(() => {
      row().click()
    })
    expect(tooltip()).not.toBeNull()
  })

  it('dismisses on Escape and on transcript scroll', () => {
    render()

    act(() => {
      row().focus()
    })
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    })
    expect(tooltip()).toBeNull()

    act(() => {
      row().focus()
    })
    act(() => {
      container!
        .querySelector('.transcript-shell')!
        .dispatchEvent(new Event('scroll', { bubbles: false }))
    })
    expect(tooltip()).toBeNull()
  })

  it('exposes the tool name and full arguments as the accessible description', () => {
    render()

    const describedBy = row().getAttribute('aria-describedby')
    expect(describedBy).toBeTruthy()
    const description = container!.ownerDocument.getElementById(describedBy!)
    expect(description?.textContent).toContain('search')
    expect(description?.textContent).toContain('find the docs')
  })

  it('renders argument markup as literal text', () => {
    render(call({ arguments: { body: '<script>window.__pwned = true</script>' } }))

    act(() => {
      row().click()
    })

    expect(tooltip()?.textContent).toContain('<script>window.__pwned = true</script>')
    expect(container!.innerHTML).not.toContain('<script')
  })

  it('shows the truncation note only when the call is marked truncated', () => {
    render()
    act(() => {
      row().click()
    })
    expect(tooltip()?.textContent).not.toContain('truncated')
  })

  it('shows the truncation note for a truncated call', () => {
    render(call({ truncated: true }))
    act(() => {
      row().click()
    })
    expect(tooltip()?.textContent).toContain('The server truncated these arguments.')
  })
})
