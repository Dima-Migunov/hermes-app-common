import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = join(import.meta.dirname, '..')
const css = readFileSync(join(root, 'styles/hermes-app-common.css'), 'utf8')

function cssRule(selector: string) {
  const start = css.indexOf(`${selector} {`)
  expect(start, `missing CSS rule for ${selector}`).toBeGreaterThan(-1)
  return css.slice(start, css.indexOf('}', start))
}

function reducedMotionBlock() {
  const start = css.indexOf('@media (prefers-reduced-motion: reduce)')
  expect(start).toBeGreaterThan(-1)
  return css.slice(start)
}

function compactBlock() {
  const start = css.indexOf('@media (max-width: 720px)')
  expect(start).toBeGreaterThan(-1)
  const end = css.indexOf('@media (prefers-reduced-motion: reduce)', start)
  expect(end).toBeGreaterThan(start)
  return css.slice(start, end)
}

describe('compact touch targets', () => {
  it('gives primary compact controls at least 44 px hit areas', () => {
    const block = compactBlock()

    for (const selector of [
      '.sidebar-toggle',
      '.panel-toggle',
      '.settings-action',
      '.new-chat-button',
      '.session-actions-trigger',
      '.composer-send-button',
      '.pending-attachment-remove',
      '.copy-button',
      '.notice-dismiss',
    ]) {
      expect(block, `${selector} is missing from the compact rules`).toContain(selector)
    }

    expect(block).toMatch(/min-width:\s*44px/)
    expect(block).toMatch(/min-height:\s*44px/)
  })

  it('keeps compact text inputs at or above the 16 px iOS zoom threshold', () => {
    expect(compactBlock()).toMatch(/font-size:\s*16px/)
  })
})

describe('composer command menu', () => {
  it('scrolls internally and keeps compact rows touch-sized', () => {
    const menu = cssRule('.composer-command-menu')

    expect(menu).toMatch(/max-height:\s*280px/)
    expect(menu).toMatch(/overflow-y:\s*auto/)
    expect(compactBlock()).toMatch(
      /\.app--compact \.composer-command-option\s*\{[^}]*min-height:\s*44px/,
    )
  })

  it('keeps name, argument hint, and description on one horizontally scrolling line', () => {
    const menu = cssRule('.composer-command-menu')
    expect(menu).toMatch(/overflow-x:\s*auto/)

    const option = cssRule('.composer-command-option')
    expect(option).toMatch(/display:\s*flex/)
    expect(option).not.toContain('grid')

    const description = cssRule('.composer-command-description')
    expect(description).toMatch(/flex:\s*1 1 auto/)
    expect(description).toMatch(/white-space:\s*nowrap/)
    expect(description).not.toMatch(/text-overflow|overflow-wrap|overflow:\s*hidden/)
  })
})

describe('model picker', () => {
  it('styles the composer model control and picker states', () => {
    const button = cssRule('.composer-model-button')
    expect(button).toMatch(/border:\s*0/)
    expect(button).toMatch(/background:\s*transparent/)
    expect(button).toMatch(/font:\s*inherit/)

    const dialog = cssRule('.model-picker-dialog')
    expect(dialog).toMatch(/max-width:\s*min\(560px/)

    expect(cssRule('.model-picker-error')).toMatch(/var\(--danger\)/)
    expect(cssRule('.model-picker-empty')).toMatch(/color:\s*var\(--text-muted\)/)
  })

  it('uses a full-surface compact picker with touch-sized rows', () => {
    const block = compactBlock()

    expect(block).toMatch(
      /\.model-picker-dialog\s*\{[^}]*width:\s*100%;[^}]*height:\s*100%/,
    )
    expect(block).toMatch(
      /\.model-picker-dialog\s*\{[^}]*translate:\s*none/,
    )
    expect(block).toMatch(
      /\.model-picker-dialog\s*\{[^}]*padding-top:\s*8px/,
    )
    expect(block).toMatch(
      /\.model-picker-dialog\s*\{[^}]*padding-bottom:\s*8px/,
    )
    expect(block).toMatch(
      /\.model-picker-dialog \[data-slot='dialog-close'\]\s*\{\s*display:\s*none/,
    )
    expect(block).toMatch(/\.model-picker-header\s*\{[^}]*display:\s*flex/)
    expect(block).toMatch(
      /\.model-picker-clear\s*\{[^}]*position:\s*absolute;[^}]*top:\s*4px/,
    )
    expect(block).toMatch(
      /\.model-picker-dialog \[data-slot='command-input'\]\s*\{[^}]*padding-right:\s*32px/,
    )
    expect(block).toMatch(/\.model-picker-hint\s*\{\s*display:\s*none/)
    expect(block).toMatch(
      /\.model-picker-dialog \[data-slot='command-item'\]\s*\{[^}]*min-height:\s*44px/,
    )
    expect(block).toMatch(
      /\.app--compact \.composer-model-button\s*\{[^}]*min-height:\s*44px/,
    )
  })
})

describe('composer reasoning selector', () => {
  it('styles the selector, inline menu, current option, and disabled state', () => {
    const button = cssRule('.composer-reasoning-button')
    expect(button).toMatch(/border:\s*0/)
    expect(button).toMatch(/background:\s*transparent/)
    expect(button).toMatch(/font:\s*inherit/)

    expect(cssRule('.composer-reasoning-button:disabled')).toMatch(/opacity:\s*0\.55/)

    const menu = cssRule('.composer-reasoning-menu')
    expect(menu).toMatch(/position:\s*absolute/)
    expect(menu).toMatch(/flex-direction:\s*column/)

    expect(cssRule('.composer-reasoning-option--active')).toMatch(
      /background:\s*var\(--accent-soft\)/,
    )
    expect(cssRule(".composer-reasoning-option[aria-checked='true']")).toMatch(
      /color:\s*var\(--accent\)/,
    )
  })

  it('keeps compact reasoning controls at 44 x 44 CSS px', () => {
    const block = compactBlock()

    expect(block).toMatch(
      /\.app--compact \.composer-reasoning-button\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px/,
    )
    expect(block).toMatch(
      /\.app--compact \.composer-reasoning-option\s*\{[^}]*min-height:\s*44px/,
    )
  })
})

describe('compact session rows', () => {
  it('reserves enough room for two touch-sized row actions', () => {
    const block = compactBlock()

    expect(block).toMatch(
      /\.app--compact \.session-actions\s*\{[^}]*width:\s*96px;[^}]*height:\s*44px/,
    )
    expect(block).toMatch(
      /\.app--compact \.session-button\s*\{[^}]*padding-right:\s*108px/,
    )
  })

  it('keeps row action and inline editor controls touch-sized', () => {
    const block = compactBlock()

    expect(block).toMatch(
      /\.app--compact \.session-icon-button\s*\{[^}]*width:\s*44px;[^}]*height:\s*44px/,
    )
    expect(block).toMatch(
      /\.app--compact \.session-rename-input\s*\{[^}]*min-height:\s*44px/,
    )
  })
})

describe('text control focus', () => {
  it('does not draw a frame around focused text controls', () => {
    expect(css).not.toContain('.composer-field:focus-within')
    expect(css).not.toContain('.settings-form input:focus-visible')
    expect(css).not.toContain('.session-rename-input:focus-visible')
  })
})

describe('compact composer, settings, and notices', () => {
  it('keeps composer metadata values atomic and hides the hint row', () => {
    const block = compactBlock()

    expect(css).toMatch(/\.composer-metadata-item\s*\{[^}]*white-space:\s*nowrap/)
    expect(block).toMatch(
      /\.app--compact \.composer-hint,\s*\.app--compact \.composer-metadata\s*\{[^}]*min-width:\s*0;[^}]*max-width:\s*100%/,
    )
    expect(block).not.toMatch(
      /\.app--compact \.composer-metadata\s*\{[^}]*overflow-wrap:\s*anywhere/,
    )
    expect(block).toMatch(
      /\.app--compact \.composer-metadata\s*\{[^}]*text-align:\s*right/,
    )
    expect(block).toMatch(
      /\.app--compact \.composer-actions\s*\{[^}]*display:\s*none/,
    )
    expect(block).toMatch(
      /\.app--compact \.composer-field-footer\s*\{[^}]*padding-right:\s*60px/,
    )
    expect(block).toMatch(
      /\.app--compact \.composer-attach-button\s*\{[^}]*width:\s*44px;[^}]*height:\s*44px/,
    )
  })

  it('hides the model provider label on compact screens', () => {
    const block = compactBlock()

    expect(block).toMatch(
      /\.app--compact \.composer-model-provider\s*\{[^}]*display:\s*none/,
    )
    expect(cssRule('.composer-model-provider')).not.toMatch(/display:\s*none/)
  })

  it('allows settings content and inputs to shrink without page overflow', () => {
    const block = compactBlock()

    expect(block).toMatch(
      /\.app--compact \.settings-page-content,\s*\.app--compact \.identity,\s*\.app--compact \.settings-form\s*\{[^}]*min-width:\s*0;[^}]*max-width:\s*100%/,
    )
    expect(block).toMatch(
      /\.app--compact \.settings-form input\s*\{[^}]*min-width:\s*0/,
    )
  })

  it('wraps long notices while keeping dismissal controls anchored', () => {
    const block = compactBlock()

    expect(block).toMatch(
      /\.app--compact \.notice,\s*\.app--compact \.error-banner\s*\{[^}]*align-items:\s*flex-start;[^}]*gap:\s*8px/,
    )
    expect(block).toMatch(
      /\.app--compact \.notice > span,\s*\.app--compact \.error-banner > span\s*\{[^}]*min-width:\s*0;[^}]*overflow-wrap:\s*anywhere/,
    )
    expect(block).toMatch(
      /\.app--compact \.notice-dismiss,\s*\.app--compact \.error-banner \.secondary-button\s*\{[^}]*flex:\s*none/,
    )
  })
})

describe('viewport resilience', () => {
  it('keeps the compact drawer on the dynamic viewport with a legacy fallback', () => {
    const drawer = cssRule('.sidebar--compact.sidebar--expanded')

    expect(drawer).toMatch(/height:\s*100vh/)
    expect(drawer).toMatch(/height:\s*100dvh/)
  })

  it('keeps notices and settings clear of display cutouts', () => {
    const block = compactBlock()

    expect(block).toMatch(
      /\.app--compact \.notice,\s*\.app--compact \.error-banner\s*\{[^}]*padding-left:\s*16px;[^}]*padding-right:\s*16px/,
    )
    expect(block).toMatch(
      /\.app--compact \.settings-page\s*\{[^}]*padding-top:\s*20px;[^}]*padding-bottom:\s*32px/,
    )
  })

  it('pins the composer while letting the transcript absorb keyboard height', () => {
    expect(cssRule('.composer')).toMatch(/flex:\s*none/)
    expect(cssRule('.transcript-shell')).toMatch(/flex:\s*1/)
    expect(cssRule('.transcript-shell')).toMatch(/min-height:\s*0/)
  })

  it('bounds stacked banners so the composer stays on screen', () => {
    for (const selector of ['.notices', '.error-banner']) {
      const rule = cssRule(selector)

      expect(rule).toMatch(/flex:\s*none/)
      expect(rule).toMatch(/max-height:\s*30vh/)
      expect(rule).toMatch(/max-height:\s*30dvh/)
      expect(rule).toMatch(/overflow-y:\s*auto/)
    }
  })

  it('compacts composer chrome on short landscape viewports', () => {
    const start = css.indexOf('@media (max-height: 520px)')
    expect(start).toBeGreaterThan(-1)

    const block = css.slice(start, css.indexOf('@media (max-width: 720px)', start))
    expect(block).toMatch(
      /\.composer\s*\{[^}]*gap:\s*6px;[^}]*padding-top:\s*8px;[^}]*padding-bottom:\s*8px/,
    )
    expect(block).toMatch(
      /\.composer textarea\s*\{[^}]*min-height:\s*44px/,
    )
  })
})

describe('bounded message overflow', () => {
  it('lets message layout children shrink and wraps long inline content', () => {
    expect(cssRule('.message')).toMatch(/min-width:\s*0/)
    expect(cssRule('.message-body')).toMatch(/min-width:\s*0/)
    expect(cssRule('.markdown')).toMatch(/min-width:\s*0/)
    expect(cssRule('.markdown')).toMatch(/max-width:\s*100%/)
    expect(cssRule('.markdown')).toMatch(/overflow-wrap:\s*anywhere/)
  })

  it('keeps fenced code in a horizontal-only local scroller', () => {
    const rule = cssRule('.markdown-code-block')

    expect(rule).toMatch(/max-width:\s*100%/)
    expect(rule).toMatch(/overflow-x:\s*auto/)
    expect(rule).toMatch(/overflow-y:\s*hidden/)
    expect(cssRule('.markdown pre code')).toMatch(/overflow:\s*visible/)
  })

  it('wraps tables in a bounded horizontal scroller', () => {
    const wrapper = cssRule('.markdown-table-wrap')

    expect(wrapper).toMatch(/max-width:\s*100%/)
    expect(wrapper).toMatch(/overflow-x:\s*auto/)
    expect(wrapper).toMatch(/overflow-y:\s*hidden/)
    expect(cssRule('.markdown-table-wrap table')).toMatch(/min-width:\s*max-content/)
  })

  it('bounds long Settings identity and input values', () => {
    expect(cssRule('.identity')).toMatch(/min-width:\s*0/)
    expect(cssRule('.identity-value')).toMatch(/max-width:\s*100%/)
    expect(cssRule('.settings-form input')).toMatch(/min-width:\s*0/)
  })

  it('wraps long inline message errors inside the transcript', () => {
    const rule = cssRule('.message-status')

    expect(rule).toMatch(/min-width:\s*0/)
    expect(rule).toMatch(/overflow-wrap:\s*anywhere/)
  })
})

describe('attachment styling', () => {
  it('bounds wide-layout attachment rows and long names', () => {
    const list = cssRule('.message-attachments')

    expect(list).toMatch(/max-width:\s*100%/)
    expect(list).toMatch(/flex-wrap:\s*wrap/)

    const thumbnail = cssRule('.message-attachment-thumbnail')
    expect(thumbnail).toMatch(/width:\s*min\(100%,\s*320px\)/)
    expect(thumbnail).toMatch(/max-height:\s*240px/)
    expect(thumbnail).toMatch(/object-fit:\s*contain/)

    const name = cssRule('.message-attachment-name')
    expect(name).toMatch(/min-width:\s*0/)
    expect(name).toMatch(/text-overflow:\s*ellipsis/)
    expect(name).toMatch(/white-space:\s*nowrap/)
  })

  it('removes the trailing gap on attachment-only messages', () => {
    expect(cssRule('.message--user .message-attachments:last-child')).toMatch(
      /margin-bottom:\s*0/,
    )
  })

  it('keeps compact attachments inside the message column', () => {
    const block = compactBlock()

    expect(block).toMatch(
      /\.app--compact \.message-attachment--image\s*\{[^}]*width:\s*100%/,
    )
    expect(block).toMatch(
      /\.app--compact \.message-attachment-thumbnail\s*\{[^}]*width:\s*100%;[^}]*height:\s*120px/,
    )
    expect(block).toMatch(
      /\.app--compact \.message-attachment-name\s*\{[^}]*overflow-wrap:\s*anywhere/,
    )
    expect(block).toMatch(
      /\.app--compact \.pending-attachment-name\s*\{[^}]*overflow-wrap:\s*anywhere/,
    )
  })
})

describe('prompt queue styling', () => {
  it('keeps queued rows compact with a single-line preview', () => {
    const row = cssRule('.prompt-queue-item')
    expect(row).toMatch(/min-width:\s*0/)

    const preview = cssRule('.prompt-queue-text')
    expect(preview).toMatch(/overflow:\s*hidden/)
    expect(preview).toMatch(/text-overflow:\s*ellipsis/)
    expect(preview).toMatch(/white-space:\s*nowrap/)
  })
})

describe('generative form styling', () => {
  it('keeps choice indicators out of the text-control sizing', () => {
    expect(css).toMatch(
      /\.generative-ui input:not\(\[type='radio'\]\):not\(\[type='checkbox'\]\):not\(\[type='range'\]\),/,
    )
    expect(compactBlock()).toMatch(
      /\.generative-ui input:not\(\[type='radio'\]\):not\(\[type='checkbox'\]\):not\(\[type='range'\]\),/,
    )
  })

  it('shows radio group labels and the selected option', () => {
    expect(css).toMatch(
      /\[data-aui='radiogroup'\]\[aria-label\]:not\(\[aria-label=''\]\)::before[\s\S]*?content:\s*attr\(aria-label\)/,
    )
    expect(css).toMatch(
      /\[data-aui='radiogroup-option'\]:has\(> input:checked\)[\s\S]*?\{[^}]*border-color:\s*var\(--accent\)/,
    )
    expect(css).toMatch(
      /\[data-aui='radiogroup-option'\] > input[\s\S]*?\{[^}]*width:\s*16px;[^}]*appearance:\s*none;/,
    )
  })

  it('makes the submit action the accent button', () => {
    expect(css).toMatch(
      /\[data-aui='button'\]\[data-aui-submit\][\s\S]*?background:\s*var\(--accent-strong\)/,
    )
    expect(css).toMatch(
      /form > \[data-aui='button'\]\[data-aui-submit\]\s*\{[^}]*align-self:\s*flex-end/,
    )
  })
})

describe('generative chart styling', () => {
  it('lays axis ticks beside the plot and point labels underneath it', () => {
    const frame = cssRule(".generative-ui [data-aui='chart-frame']")
    expect(frame).toMatch(/display:\s*grid/)
    expect(frame).toMatch(/'ticks plot'/)
    expect(frame).toMatch(/grid-template-columns:\s*auto minmax\(0, 1fr\)/)

    expect(cssRule(".generative-ui [data-aui='chart-frame'] [data-aui='chart']")).toMatch(
      /height:\s*200px/,
    )
    expect(cssRule(".generative-ui [data-aui='chart-ticks']")).toMatch(
      /justify-content:\s*space-between/,
    )
    expect(cssRule(".generative-ui [data-aui='chart-xlabels']")).toMatch(/display:\s*flex/)
  })
})

describe('reduced motion styles', () => {
  it('disables the streaming indicator star animation', () => {
    const block = reducedMotionBlock()

    expect(block).toMatch(/\.streaming-indicator-star\s*\{[^}]*animation:\s*none/)
  })

  it('no longer references the removed streaming caret', () => {
    expect(reducedMotionBlock()).not.toContain('.streaming-caret')
  })

  it('still disables the sidebar transitions', () => {
    expect(reducedMotionBlock()).toMatch(/\.sidebar[\s,]/)
    expect(reducedMotionBlock()).toMatch(/transition:\s*none/)
  })

  it('disables the session action cross-fade', () => {
    const block = reducedMotionBlock()

    expect(block).toMatch(/\.session-actions-trigger,[\s\S]*?\.session-actions-menu[\s\S]*?transition:\s*none/)
  })
})

describe('session row actions', () => {
  it('reserves a fixed action slot beside the select button', () => {
    expect(cssRule('.session-row')).toMatch(/position:\s*relative/)
    expect(cssRule('.session-button')).toMatch(/padding:\s*8px 62px 8px 10px/)
    expect(cssRule('.session-actions')).toMatch(/position:\s*absolute/)
    expect(cssRule('.session-actions')).toMatch(/width:\s*52px/)
  })

  it('cross-fades the trigger into the rename and delete controls', () => {
    expect(css).toMatch(/\.session-actions-trigger,[\s\S]*?opacity 120ms ease/)
    expect(css).toMatch(/\.session-actions--open \.session-actions-trigger\s*\{[^}]*opacity:\s*0/)
    expect(css).toMatch(/\.session-actions--open \.session-actions-menu\s*\{[^}]*opacity:\s*1/)
  })

  it('styles the destructive confirmation distinctly', () => {
    expect(cssRule('.session-delete-confirm')).toMatch(/border:\s*1px solid var\(--danger\)/)
    expect(cssRule('.danger-button')).toMatch(/color:\s*var\(--danger\)/)
  })
})

describe('composer send button focus', () => {
  it('restores a visible focus ring', () => {
    const start = css.indexOf('.composer-send-button:focus')
    expect(start).toBeGreaterThan(-1)
    const rule = css.slice(start, css.indexOf('}', start))

    expect(rule).toContain('outline: 2px solid var(--accent)')
    expect(rule).not.toContain('outline: none')
  })

  it('keeps primary button content on the palette contrast color', () => {
    expect(cssRule('.primary-button')).toMatch(/color:\s*var\(--accent-contrast\)/)
  })
})

describe('composer field footer', () => {
  it('reserves a gutter that clears the absolute send button', () => {
    const footer = cssRule('.composer-field-footer')

    expect(footer).toMatch(/display:\s*flex/)
    expect(footer).toMatch(/padding:\s*0 48px 8px 8px/)
    expect(cssRule('.composer-attach-button')).toMatch(/width:\s*32px/)
  })
})

describe('composer surface', () => {
  it('merges with the chat instead of drawing its own border and background', () => {
    const composer = cssRule('.composer')

    expect(composer).not.toMatch(/border-top:/)
    expect(composer).not.toMatch(/background:/)
    expect(composer).not.toMatch(/backdrop-filter:/)
  })
})

describe('user message rail', () => {
  it('overlays the transcript gutter without taking pointer events from the chat', () => {
    const rail = cssRule('.user-message-rail')

    expect(rail).toMatch(/position:\s*absolute/)
    expect(rail).toMatch(/pointer-events:\s*none/)
    expect(rail).not.toMatch(/overflow-y:\s*auto/)
  })

  it('gives each marker a clickable hit area', () => {
    const marker = cssRule('.user-message-rail__marker')

    expect(marker).toMatch(/pointer-events:\s*auto/)
    expect(marker).toMatch(/width:\s*16px/)
  })

  it('shows a visible focus ring on the marker buttons', () => {
    const start = css.indexOf('.user-message-rail__marker:focus-visible')
    expect(start).toBeGreaterThan(-1)
    const rule = css.slice(start, css.indexOf('}', start))

    expect(rule).toContain('outline: 2px solid var(--accent)')
  })

  it('bounds the tooltip and fades truncated text', () => {
    const tooltip = cssRule('.user-message-rail__tooltip')

    expect(tooltip).toMatch(/width:\s*max-content/)
    expect(tooltip).toMatch(/max-height:\s*50%/)
    expect(tooltip).toMatch(/overflow:\s*hidden/)
    expect(css).toMatch(/\.user-message-rail__tooltip::after\s*\{[^}]*linear-gradient/)
  })

  it('removes rail transitions under reduced motion without hiding anything', () => {
    const block = reducedMotionBlock()

    expect(block).toMatch(
      /\.user-message-rail__marker,[\s\S]*?\.user-message-rail__line[\s\S]*?\.user-message-rail__tooltip[\s\S]*?transition:\s*none/,
    )
    expect(block).not.toMatch(/\.user-message-rail[^}]*visibility:\s*hidden/)
  })
})

describe('sidebar session scrolling', () => {
  it('clips outer overflow so the sidebar remains the fixed viewport', () => {
    const rule = cssRule('.sidebar')

    expect(rule).toMatch(/overflow:\s*hidden/)
    expect(rule).not.toMatch(/overflow-y:\s*auto/)
  })

  it.each(['.brand', '.sidebar-footer'])('%s stays anchored instead of shrinking', (selector) => {
    expect(cssRule(selector)).toMatch(/flex-shrink:\s*0/)
  })

  it('lets the session wrapper flex within the remaining height', () => {
    const rule = cssRule('.sidebar-sessions')

    expect(rule).toMatch(/flex:\s*1 1 auto/)
    expect(rule).toMatch(/min-height:\s*0/)
    expect(rule).toMatch(/grid-template-rows:\s*1fr/)
  })

  it('keeps the Sessions heading out of the scrolling surface', () => {
    const nav = cssRule('.sidebar-sessions > .sessions')
    const heading = cssRule('.sessions-heading')

    expect(nav).toMatch(/min-height:\s*0/)
    expect(nav).toMatch(/overflow:\s*hidden/)
    expect(nav).not.toMatch(/overflow-y:\s*auto/)
    expect(heading).toMatch(/flex:\s*none/)
  })

  it('makes the session list the vertical scroll container', () => {
    const rule = cssRule('.session-list')

    expect(rule).toMatch(/overflow-y:\s*auto/)
    expect(rule).toMatch(/min-height:\s*0/)
  })

  it('keeps the session scrollbar flush with the sidebar border', () => {
    const rule = cssRule('.session-list')

    expect(rule).toMatch(/margin-right:\s*calc\(-1 \* var\(--sidebar-pad-right\)\)/)
    expect(rule).toMatch(/padding-right:\s*var\(--sidebar-pad-right\)/)
    expect(cssRule('.sidebar')).toMatch(/--sidebar-pad-right:\s*16px/)
  })

  it('preserves the collapsing grid row and hidden rail state', () => {
    const wrapper = cssRule('.sidebar-sessions')
    const rail = cssRule('.sidebar--rail .sidebar-sessions')

    expect(wrapper).toMatch(/transition:[\s\S]*grid-template-rows/)
    expect(rail).toMatch(/grid-template-rows:\s*0fr/)
    expect(rail).toMatch(/visibility:\s*hidden/)
    expect(rail).toMatch(/pointer-events:\s*none/)
  })
})

describe('glass policy', () => {
  it('blurs only the allowed surfaces', () => {
    const allowed = ['.sidebar-backdrop']
    const blurred = [...css.matchAll(/^\.([\w-]+(?:--[\w-]+)?)\s*\{[^}]*backdrop-filter:/gm)].map(
      (match) => `.${match[1]}`,
    )

    expect(blurred.sort()).toEqual(allowed.sort())
  })

  it('gives every blurred surface an opaque fallback without backdrop-filter', () => {
    const start = css.indexOf('@supports not (backdrop-filter: blur(4px))')
    expect(start, 'missing glass fallback block').toBeGreaterThan(-1)
    const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('\n}', start))
    expect(body).not.toContain('backdrop-filter')
    expect(body).toMatch(/\.sidebar-backdrop\s*\{[^}]*background:\s*var\(--backdrop\)/)
  })

  it('keeps the compact blur budget at two surfaces', () => {
    const compactGlass = compactBlock().match(/backdrop-filter:/g) ?? []
    expect(compactGlass.length).toBeLessThanOrEqual(2)
  })
})

describe('sidebar actions', () => {
  it('groups Settings and the theme action in a row that stacks in the rail', () => {
    expect(cssRule('.sidebar-actions')).toMatch(/display:\s*flex/)
    expect(cssRule('.sidebar-actions')).toMatch(/gap:\s*4px/)
    expect(cssRule('.sidebar--rail .sidebar-actions')).toMatch(/flex-direction:\s*column/)
  })
})


describe('collapsible connection panel', () => {
  it('styles the header toggle, chevron, and collapsible body', () => {
    const toggle = cssRule('.panel-toggle')
    expect(toggle).toMatch(/display:\s*inline-flex/)
    expect(toggle).toMatch(/font:\s*inherit/)

    const focus = css.slice(
      css.indexOf('.panel-toggle:focus-visible'),
      css.indexOf('}', css.indexOf('.panel-toggle:focus-visible')),
    )
    expect(focus).toContain('outline: 2px solid var(--accent)')

    expect(css).toMatch(
      /\.panel-toggle\[aria-expanded='true'\] \.panel-chevron\s*\{[^}]*transform:\s*rotate\(180deg\)/,
    )
    expect(cssRule('#connection-panel-content')).toMatch(/display:\s*flex/)
  })

  it('keeps the chevron still under reduced motion and touch-sized when compact', () => {
    expect(reducedMotionBlock()).toMatch(/\.panel-chevron\s*\{[^}]*transition:\s*none/)
    expect(compactBlock()).toMatch(/\.app--compact \.panel-toggle\s*,/)
  })
})

describe('served file preview', () => {
  it('bounds a server preview image to the card without overflow', () => {
    const preview = cssRule('.served-file-preview')
    expect(preview).toMatch(/max-width:\s*100%/)
    expect(preview).toMatch(/max-height:\s*\d+px/)
    expect(preview).toMatch(/object-fit:\s*contain/)
  })

  it('styles the preview trigger, dialog surface, and enlarged image with theme tokens', () => {
    const trigger = cssRule('.served-file-preview-trigger')
    expect(trigger).toMatch(/border:\s*1px solid var\(--border\)/)
    expect(trigger).toMatch(/background:\s*transparent/)
    expect(cssRule('.served-file-preview-trigger:focus-visible')).toMatch(
      /outline:\s*2px solid var\(--accent\)/,
    )

    const dialog = cssRule('.served-preview-dialog')
    expect(dialog).toMatch(/background:\s*var\(--panel-raised\)/)
    expect(dialog).toMatch(/border:\s*1px solid var\(--border\)/)
    expect(dialog).toMatch(/border-radius:\s*var\(--radius-md\)/)
    expect(dialog).toMatch(/max-width:\s*calc\(100vw - 2rem\)/)
    expect(dialog).toMatch(/max-height:\s*calc\(100vh - 2rem\)/)
    expect(dialog).toMatch(/overflow:\s*hidden/)

    expect(cssRule('.served-preview-title')).toMatch(/color:\s*var\(--text\)/)
    expect(cssRule('.served-preview-title')).toMatch(/padding-right:\s*64px/)

    const expand = cssRule('.served-preview-expand')
    expect(expand).toMatch(/position:\s*absolute/)
    expect(expand).toMatch(/width:\s*28px/)
    expect(expand).toMatch(/height:\s*28px/)
    expect(expand).toMatch(/color:\s*var\(--text-muted\)/)
    expect(cssRule('.served-preview-expand:focus-visible')).toMatch(
      /outline:\s*2px solid var\(--accent\)/,
    )

    const image = cssRule('.served-preview-image')
    expect(image).toMatch(/max-width:\s*100%/)
    expect(image).toMatch(/max-height:\s*calc\(100vh - [\d.]+rem\)/)
    expect(image).toMatch(/object-fit:\s*contain/)

    const expandedDialog = cssRule('.served-preview-dialog--expanded')
    expect(expandedDialog).toMatch(/width:\s*calc\(100vw - 1rem\)/)
    expect(expandedDialog).toMatch(/max-width:\s*calc\(100vw - 1rem\)/)
    expect(expandedDialog).toMatch(/height:\s*calc\(100vh - 1rem\)/)
    expect(expandedDialog).toMatch(/max-height:\s*calc\(100vh - 1rem\)/)

    const expandedImage = cssRule(
      '.served-preview-dialog--expanded .served-preview-image',
    )
    expect(expandedImage).toMatch(/flex:\s*1 1 0/)
    expect(expandedImage).toMatch(/width:\s*100%/)
    expect(expandedImage).toMatch(/min-height:\s*0/)
    expect(expandedImage).toMatch(/max-height:\s*none/)
    expect(expandedImage).toMatch(/object-fit:\s*contain/)
    expect(expandedImage).not.toMatch(/max-height:\s*calc\(/)

    for (const rule of [
      trigger,
      dialog,
      expand,
      image,
      expandedDialog,
      expandedImage,
    ]) {
      expect(rule).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/)
    }
  })
})
