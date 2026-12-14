// @vitest-environment node
import { describe, expect, it } from 'vitest'
import * as entry from '@/index'

describe('package entry', () => {
  it('imports in a DOM-less environment and exports the shared surface', () => {
    for (const name of [
      'composerAction',
      'filterModelProviders',
      'readAttachmentFields',
      'createAttachmentLadder',
      'answerMessageSummary',
      'normalizePreference',
      'registerHighlightStyles',
      'useMediaQuery',
      'useSidebarState',
      'generativeSchemaLibrary',
      'cn',
      'SessionList',
      'CommandPalette',
      'ModelPicker',
      'ComposerMetadata',
      'UserMessageRail',
      'PromptQueue',
      'AppearancePanel',
      'CopyButton',
      'Button',
      'Input',
      'Label',
      'Dialog',
    ]) {
      expect(entry, name).toHaveProperty(name)
    }
  })
})
