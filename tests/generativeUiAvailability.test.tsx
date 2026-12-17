import { useContext } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { GenerativeUiAvailabilityContext } from '@/generativeUiAvailability'

function Probe() {
  const pending = useContext(GenerativeUiAvailabilityContext)
  if (pending === null) return <span>no-provider</span>
  return <span>{[...pending].sort().join(',') || 'empty'}</span>
}

describe('GenerativeUiAvailabilityContext', () => {
  it('reads the pending-id set provided by a wrapper', () => {
    const html = renderToStaticMarkup(
      <GenerativeUiAvailabilityContext.Provider value={new Set(['call-b', 'call-a'])}>
        <Probe />
      </GenerativeUiAvailabilityContext.Provider>,
    )

    expect(html).toContain('call-a,call-b')
  })

  it('defaults to null without a provider', () => {
    expect(renderToStaticMarkup(<Probe />)).toContain('no-provider')
  })
})
