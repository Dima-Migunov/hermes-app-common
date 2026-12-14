import { describe, expect, it } from 'vitest'
import { defaultGenerativeUILibrary } from '@assistant-ui/generative-ui/spec'
import {
  customGenerativeComponents,
  generativeSchemaLibrary,
} from '@/generativeRegistry'

describe('generative schema registry', () => {
  it('derives the schema library from the shared defaults and the custom entries', () => {
    expect(generativeSchemaLibrary).toEqual({
      ...defaultGenerativeUILibrary,
      ...customGenerativeComponents,
    })
  })
})
