import { describe, expect, it } from 'vitest'
import type { StoredMessage } from '@/protocol'
import { answerMessageSummary } from '@/answerMessage'

describe('answer messages', () => {
  it('reads a readable button answer instead of the marker and JSON', () => {
    const content = '⟨answer⟩{"tool":"present","id":"present-1","value":"continue"}'

    expect(answerMessageSummary(content)).toBe('Answered: continue')
  })

  it('shows every field in a readable form answer', () => {
    const content =
      '⟨answer⟩{"tool":"present","id":"present-2","value":{"city":"Paris","seats":2,"updates":true}}'

    expect(answerMessageSummary(content)).toBe(
      'Answered: city: Paris · seats: 2 · updates: true',
    )
  })

  it('leaves ordinary messages unchanged', () => {
    const message: StoredMessage = {
      id: 'message-1',
      role: 'user',
      content: 'hello',
      createdAt: '2026-01-01T00:00:00.000Z',
      status: 'complete',
    }

    expect(answerMessageSummary(message.content)).toBeUndefined()
    expect(answerMessageSummary('⟨answer⟩not-json')).toBeUndefined()
  })
})
