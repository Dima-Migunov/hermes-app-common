import { describe, expect, it } from 'vitest'
import {
  MAX_ATTACHMENT_COUNT,
  MAX_ATTACHMENT_BYTES,
  MAX_TOTAL_ATTACHMENT_BYTES,
  createAttachmentLadder,
  readAttachmentFields,
  type AttachmentFields,
} from '@/attachments'

/** The union both apps' stored-record readers apply: field rules, then the ladder. */
function acceptedFields(entries: Record<string, unknown>[]): AttachmentFields[] {
  const ladder = createAttachmentLadder()
  const accepted: AttachmentFields[] = []
  for (const entry of entries) {
    const fields = readAttachmentFields(entry)
    if (!fields) continue
    if (ladder.accept(fields.id, fields.size) !== null) continue
    accepted.push(fields)
  }
  return accepted
}

// Merge record: Iroh contributed `readAttachmentFields` (id charset, kind, name
// safety, mime, per-item size), Ygg the count/total/duplicate ladder. The two
// apps' tests agree on every accepted value, so no rule was relaxed or dropped;
// this suite is the union of both rule sets.

function entry(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { id: 'a1', kind: 'image', name: 'photo.png', mime: 'image/png', size: 4, ...overrides }
}

describe('attachment validation union', () => {
  it('skips only the offending attachment and keeps the accepted prefix', () => {
    const accepted = acceptedFields([
      entry({ id: 'a1' }),
      entry({ id: 'a2', name: 'escape/../photo.png' }),
      entry({ id: 'a3' }),
      entry({ id: 'a4', kind: 'video' }),
      entry({ id: 'a5' }),
    ])

    expect(accepted.map((fields) => fields.id)).toEqual(['a1', 'a3', 'a5'])
  })

  it.each([
    ['id charset', { id: '../escape' }],
    ['name separators', { name: 'folder/photo.png' }],
    ['control characters in the name', { name: 'photo\u0000.png' }],
    ['unbounded mime', { mime: 'a'.repeat(256) }],
    ['empty mime', { mime: '' }],
    ['unknown kind', { kind: 'audio' }],
    ['per-item size', { size: MAX_ATTACHMENT_BYTES + 1 }],
    ['zero size', { size: 0 }],
  ])('rejects a wrong %s', (_rule, overrides) => {
    expect(acceptedFields([entry(), entry({ id: 'a2', ...overrides })])).toHaveLength(1)
  })

  it('accepts only the first of two attachments with the same id', () => {
    const accepted = acceptedFields([entry({ id: 'dup' }), entry({ id: 'dup' })])

    expect(accepted).toHaveLength(1)
    expect(accepted[0].id).toBe('dup')
  })

  it('stops at the count limit and keeps the attachments accepted before it', () => {
    const entries = Array.from({ length: MAX_ATTACHMENT_COUNT + 2 }, (_, index) =>
      entry({ id: `a${index}` }),
    )

    const accepted = acceptedFields(entries)

    expect(accepted).toHaveLength(MAX_ATTACHMENT_COUNT)
    expect(accepted.at(-1)?.id).toBe(`a${MAX_ATTACHMENT_COUNT - 1}`)
  })

  it('stops at the total-size limit and keeps the attachments accepted before it', () => {
    const perItem = MAX_ATTACHMENT_BYTES
    const entries = Array.from({ length: 4 }, (_, index) =>
      entry({ id: `a${index}`, size: perItem }),
    )

    const accepted = acceptedFields(entries)

    expect(accepted).toHaveLength(Math.floor(MAX_TOTAL_ATTACHMENT_BYTES / perItem))
  })
})
