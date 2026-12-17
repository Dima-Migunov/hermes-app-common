import { describe, expect, it } from 'vitest'
import type { ModelCatalog, ModelProvider } from '@/protocol'
import { currentModelModes, filterModelProviders } from '@/modelPicker'

const providers: ModelProvider[] = [
  {
    slug: 'openai',
    name: 'OpenAI',
    models: ['gpt-5.1', 'gpt-5.1-mini', 'o4'],
    totalModels: 3,
    isCurrent: true,
  },
  {
    slug: 'anthropic',
    name: 'Anthropic',
    models: ['claude-sonnet', 'claude-opus'],
    totalModels: 2,
    isCurrent: false,
  },
  {
    slug: 'qwen',
    name: 'Qwen Cloud',
    models: ['Qwen/Qwen3.7-Flash'],
    totalModels: 1,
    isCurrent: false,
  },
]

function models(query: string): string[] {
  return filterModelProviders(providers, query).flatMap((provider) => provider.models)
}

describe('filterModelProviders', () => {
  it('keeps every provider and model for an empty query', () => {
    expect(filterModelProviders(providers, '')).toBe(providers)
    expect(filterModelProviders(providers, '   ')).toBe(providers)
  })

  it('matches a model id case-insensitively', () => {
    expect(models('qwen')).toEqual(['Qwen/Qwen3.7-Flash'])
    expect(models('SONNET')).toEqual(['claude-sonnet'])
  })

  it('matches a provider name and keeps all of its models', () => {
    expect(models('anthropic')).toEqual(['claude-sonnet', 'claude-opus'])
    expect(models('qwen cloud')).toEqual(['Qwen/Qwen3.7-Flash'])
  })

  it('ignores spaces and punctuation in both query and candidate', () => {
    expect(models('gpt51')).toEqual(['gpt-5.1', 'gpt-5.1-mini'])
    expect(models('qwen/qwen3.7-flash')).toEqual(['Qwen/Qwen3.7-Flash'])
  })

  it('returns nothing when no model or provider matches', () => {
    expect(filterModelProviders(providers, 'zzz')).toEqual([])
  })

  const withModes: ModelProvider[] = [
    {
      slug: 'openai',
      name: 'OpenAI',
      models: ['gpt-5.1', 'gpt-5.1-mini'],
      totalModels: 2,
      isCurrent: true,
      modes: { 'gpt-5.1': ['instant', 'thinking'] },
    },
    {
      slug: 'anthropic',
      name: 'Anthropic',
      models: ['claude-sonnet'],
      totalModels: 1,
      isCurrent: false,
    },
  ]

  it('matches a mode name and keeps the model that carries it', () => {
    const result = filterModelProviders(withModes, 'thinking')
    expect(result.flatMap((provider) => provider.models)).toEqual(['gpt-5.1'])
  })

  it('matches mode names ignoring case', () => {
    const result = filterModelProviders(withModes, 'INSTANT')
    expect(result.flatMap((provider) => provider.models)).toEqual(['gpt-5.1'])
  })

  it('returns nothing when no model, provider, or mode matches', () => {
    expect(filterModelProviders(withModes, 'zzz')).toEqual([])
  })

  it('keeps modeless providers filtering exactly as before', () => {
    expect(filterModelProviders(providers, 'sonnet')).toEqual([
      {
        slug: 'anthropic',
        name: 'Anthropic',
        models: ['claude-sonnet'],
        totalModels: 2,
        isCurrent: false,
      },
    ])
  })
})

describe('currentModelModes', () => {
  const modeProviders: ModelProvider[] = [
    {
      slug: 'openai',
      name: 'OpenAI',
      models: ['gpt-5.1'],
      modes: { 'gpt-5.1': ['thinking', 'instant'] },
      totalModels: 1,
      isCurrent: true,
    },
    {
      slug: 'other',
      name: 'Other',
      models: ['gpt-5.1', 'o4'],
      modes: { 'gpt-5.1': ['fast', 'deep'], o4: ['low', 'high'] },
      totalModels: 2,
      isCurrent: false,
    },
  ]

  function catalog(overrides: Partial<ModelCatalog> = {}): ModelCatalog {
    return {
      providers: modeProviders,
      currentModel: 'gpt-5.1',
      currentProvider: 'openai',
      ...overrides,
    }
  }

  it('returns the current provider modes in catalog order', () => {
    expect(currentModelModes(catalog({ currentProvider: 'other' }))).toEqual([
      'fast',
      'deep',
    ])
    expect(currentModelModes(catalog())).toEqual(['thinking', 'instant'])
  })

  it('ignores another provider modes for the same model id', () => {
    expect(currentModelModes(catalog({ currentProvider: 'openai' }))).toEqual([
      'thinking',
      'instant',
    ])
  })

  it('falls back to the first provider listing the model when current provider is empty', () => {
    const withEmptyFirst: ModelProvider[] = [
      {
        slug: 'empty',
        name: 'Empty',
        models: ['other-model'],
        modes: { 'other-model': ['a', 'b'] },
        totalModels: 1,
        isCurrent: false,
      },
      modeProviders[0]!,
      modeProviders[1]!,
    ]
    expect(
      currentModelModes(
        catalog({ providers: withEmptyFirst, currentProvider: '' }),
      ),
    ).toEqual(['thinking', 'instant'])
  })

  it('returns an empty list for zero or one mode, missing data, or an unknown model', () => {
    const single: ModelProvider[] = [
      {
        slug: 'openai',
        name: 'OpenAI',
        models: ['gpt-5.1'],
        modes: { 'gpt-5.1': ['thinking'] },
        totalModels: 1,
        isCurrent: true,
      },
    ]
    const empty: ModelProvider[] = [
      { ...single[0]!, modes: { 'gpt-5.1': [] } },
    ]
    const modeless: ModelProvider[] = [
      {
        slug: 'openai',
        name: 'OpenAI',
        models: ['gpt-5.1'],
        totalModels: 1,
        isCurrent: true,
      },
    ]

    expect(currentModelModes(catalog({ providers: single }))).toEqual([])
    expect(currentModelModes(catalog({ providers: empty }))).toEqual([])
    expect(currentModelModes(catalog({ providers: modeless }))).toEqual([])
    expect(currentModelModes(catalog({ currentModel: 'unknown' }))).toEqual([])
  })
})
