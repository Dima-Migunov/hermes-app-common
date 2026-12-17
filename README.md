# hermes-app-common

Transport-neutral renderer library shared by the Hermes Agent desktop clients
`hermes-iroh-app` and `hermes-ygg-app`. It owns the parts of the renderer that
never touch a transport: protocol and stored-model types, attachment validation
and bounds, transcript geometry, model/command/composer helpers, theme and media
hooks, the generative-UI registry, and the React components whose imports are
already library-owned.

A client supplies its own transport types and screens. The library never learns
which client imported it.

## What lives here

- `src/protocol.ts` — transport-neutral protocol and stored-model types.
- `src/attachments.ts` — the attachment field rules (id, kind, name, mime,
  per-item size) and the count/total/uniqueness ladder.
- `src/errors.ts` — `isRecord`, `toError`, `messageOf`.
- `src/composer.ts`, `src/modelPicker.ts`, `src/answerMessage.ts` — pure view
  helpers for the composer, the model catalog, and answer markers.
- `src/transcriptGeometry.ts` — rail and tooltip geometry.
- `src/theme.ts`, `src/useMediaQuery.ts`, `src/useSidebarState.ts` — theme
  preference state and the media/sidebar hooks.
- `src/generativeRegistry.ts`, `src/generativeUiAvailability.ts` — the schema
  side of the generative-UI registry and the availability context shared with
  the apps' generative-UI runtimes.
- `src/chatReducer.ts`, `src/threadMessages.ts`, `src/threadMessageContent.ts`,
  `src/toolCalls.ts`, `src/workCounters.ts` — the generic chat state machine
  (`ChatState`, `ChatAction`, `chatReducer`, `createInitialChatState`),
  stored-thread mapping, assistant content builder, tool-call formatting, and
  test-only work counters.
- `src/fileDownloads.ts`, `src/previewCache.ts`, `src/composerAttachments.ts` —
  download helpers and stable empties, bounded preview caches, and composer
  attachment reading helpers.
- `src/markdown.tsx` — the single sanitized Markdown pipeline and `Markdown`
  component.
- `src/chatControllerPort.ts`, `src/sessionBookkeeping.ts`,
  `src/useChatController.ts`, `src/useSessionLifecycle.ts`,
  `src/useModelCatalog.ts`, `src/useNotices.ts`, `src/useDownloads.ts` — the
  transport-neutral chat controller hook and its injected-port hooks.
- `src/components/` — `MessageItem`, `MessageAttachments`, `ServedFiles`,
  `ToolProgressLine`, `Composer`, `SessionList`, `CommandPalette`,
  `ModelPicker`, `ComposerMetadata`, `UserMessageRail`, `PromptQueue`,
  `AppearancePanel`, `CopyButton`, and the `ui/` primitives.

Everything else stays in the apps: `App`, `Transcript`, `SessionWorkspace`,
`bridge`, `chatModelAdapter`, `generativeUi.tsx`, `styles.css`, the
workspace-retention and scroll/rail hooks, and every transport type.

## Local commands

```bash
npm ci
npm run typecheck
npm test
npm run build
npm run check:platform
```

`npm run build` writes `dist/` (`tsc`); `npm run prepare` runs it on install, so
a git install compiles the package before the consumer sees it. The package is a
single ESM entry with type declarations; importing it in a DOM-less Node process
must not throw:

```bash
node -e "import('./dist/index.js').then(m => console.log(Object.keys(m).length))"
```

## Consuming it

Add a pinned git dependency to the app, never a branch:

```json
"hermes-app-common": "git+https://github.com/Dima-Migunov/hermes-app-common.git#<full commit id>"
```

React and React DOM are peer dependencies: the app's single React instance is
the one the shared components use.

npm 12 refuses git dependencies by default (`EALLOWGIT`). The apps install
inside their container image, whose npm resolves them; a host install with npm
12 needs that policy allowed first.

Register the installed package with Tailwind so the utility classes the shared
components use are generated. In `src/renderer/src/styles.css`, next to the
Tailwind imports:

```css
@source "../../../node_modules/hermes-app-common/dist";
```

The library ships no stylesheet and no palette. Colours resolve from the
consumer's theme variables.

The highlight.js stylesheets are the consumer's, because the library cannot
import a bundler `?url` specifier and stay importable in plain Node. Register
them once at startup:

```ts
import githubDark from 'highlight.js/styles/github-dark.css?url'
import githubLight from 'highlight.js/styles/github.css?url'
import { registerHighlightStyles } from 'hermes-app-common'

registerHighlightStyles({ dark: githubDark, light: githubLight })
```

## Rules

- **No platform reference.** No `iroh` or `ygg` identifier and no platform
  branch anywhere in `src/`; `npm run check:platform` fails the build otherwise.
- **No transport or backend code.** No `invoke`/`listen`, no sidecars, no wire
  protocol.
- **Components are props-driven.** No store reads, no fetching; effects leave
  through callbacks.
- **Version discipline.** Every commit that changes the package bumps `version`
  (patch for fixes and internal work, minor for new behaviour, major for
  breaking changes). `npm run check:version` fails a commit that leaves the
  version untouched. Tags are created deliberately, and a consumer's pin refers
  to a commit that carries the matching version.
