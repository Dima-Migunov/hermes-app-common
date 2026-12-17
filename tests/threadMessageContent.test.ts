import { describe, expect, it } from 'vitest'
import { buildAssistantContent } from '@/threadMessageContent'

describe('buildAssistantContent', () => {
  it('replaces a progress line with its row instead of repeating it', () => {
    const content = 'before\n⌨ Running the command\nafter'

    expect(
      buildAssistantContent(
        content,
        [
          {
            id: 'call-progress',
            name: 'exec',
            arguments: { command: 'hermes --version' },
            truncated: false,
            lineIndex: 1,
          },
        ],
        'request-1',
      ),
    ).toEqual([
      { type: 'text', text: 'before\n' },
      expect.objectContaining({
        type: 'tool-call',
        providerMetadata: {
          hermes: { lineIndex: 1, truncated: false, text: '⌨ Running the command' },
        },
      }),
      { type: 'text', text: '\nafter' },
    ])
  })

  it('inserts an unbound UI call at its recorded content offset', () => {
    const content = 'Before\nAfter\n'
    const parts = buildAssistantContent(
      content,
      [
        {
          id: 'call-ui',
          name: 'prompt_user',
          arguments: { question: 'Continue?' },
          lineIndex: -1,
          contentOffset: 'Before\n'.length,
          mode: 'prompt_user',
        },
      ],
      'request-1',
    )

    expect(parts).toEqual([
      { type: 'text', text: 'Before\n' },
      expect.objectContaining({ type: 'tool-call', toolCallId: 'call-ui' }),
      { type: 'text', text: 'After\n' },
    ])
  })
})
