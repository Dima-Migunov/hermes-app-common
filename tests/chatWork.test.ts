import { beforeEach, describe, expect, it } from 'vitest'
import {
  chatReducer,
  createInitialChatState,
  type ChatState,
} from '@/chatReducer'
import type { StoredMessage } from '@/protocol'
import { buildAssistantContent } from '@/threadMessageContent'
import { workCounters } from '@/workCounters'

interface TestIdentity {
  address: string
  publicKey: string
}

interface TestConfig {
  ticket: string | null
}

const DELTAS = 400
const PREVIEWED_SESSIONS = 5
const FULL_TRANSCRIPT = 50

function resetWorkCounts(): void {
  workCounters.contentBuilds = 0
  workCounters.previewEntriesSwept = 0
  workCounters.deltaArraySteps = 0
  workCounters.lengthMapAllocations = 0
}

beforeEach(resetWorkCounts)

function deltaState(messageCount: number): ChatState<TestIdentity, TestConfig> {
  const messages: StoredMessage[] = []
  for (let index = 0; index < messageCount - 1; index += 1) {
    messages.push({
      id: `message-${index}`,
      role: 'user',
      content: `earlier message ${index}`,
      createdAt: '2026-01-01T00:00:00.000Z',
      status: 'complete',
    })
  }
  messages.push({
    id: 'assistant-request-1',
    role: 'assistant',
    content: '',
    createdAt: '2026-01-01T00:00:00.000Z',
    status: 'streaming',
  })
  return {
    ...createInitialChatState<TestIdentity, TestConfig>(),
    sessions: [
      {
        id: 'session-a',
        title: 'Session A',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    activeSessionId: 'session-a',
    activeRequestId: 'request-1',
    activeRequestSessionId: 'session-a',
    activeAssistantId: 'assistant-request-1',
    generating: true,
    transcripts: { 'session-a': messages },
    transcriptOrder: ['session-a'],
  }
}

function previewedState(): ChatState<TestIdentity, TestConfig> {
  let state = createInitialChatState<TestIdentity, TestConfig>()
  for (let index = 0; index < PREVIEWED_SESSIONS; index += 1) {
    state = chatReducer(state, { type: 'preview/sent', sessionId: `session-${index}`, text: 'hi' })
  }
  return chatReducer(state, {
    type: 'preview/prompt-event',
    event: { requestId: 'request-1', type: 'start', sessionId: 'session-0' },
  })
}

describe('streaming work counters', () => {
  it('records the delta array work for a 400-delta stream over 50 messages', () => {
    let state = deltaState(FULL_TRANSCRIPT)
    for (let delta = 0; delta < DELTAS; delta += 1) {
      state = chatReducer(state, {
        type: 'prompt/delta',
        requestId: 'request-1',
        chunks: [`tok${delta} `],
        createdAt: '2026-01-01T00:00:00.000Z',
      })
    }
    const messages = state.transcripts['session-a'] ?? []
    expect(messages).toHaveLength(FULL_TRANSCRIPT)
    expect(messages.at(-1)?.content.startsWith('tok0 ')).toBe(true)
    expect(workCounters.deltaArraySteps).toBeGreaterThan(0)
  })

  it('records the assistant content rebuild count', () => {
    for (let index = 0; index < 5; index += 1) {
      buildAssistantContent('hello', [], 'message-1')
    }
    expect(workCounters.contentBuilds).toBe(5)
  })

  it('records the preview sweep count for 400 deltas across five sessions', () => {
    let state = previewedState()
    for (let delta = 0; delta < DELTAS; delta += 1) {
      state = chatReducer(state, {
        type: 'preview/prompt-event',
        event: { requestId: 'request-1', type: 'delta', content: `tok${delta} ` },
      })
    }
    expect(Object.keys(state.sessionPreviews)).toHaveLength(PREVIEWED_SESSIONS)
    expect(workCounters.previewEntriesSwept).toBeGreaterThan(0)
  })
})
