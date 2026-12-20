# First build plan

This plan covers the first web studio loop only. It follows [decisions.md](decisions.md) and [architecture.md](architecture.md). It does not include the Figma plugin, the next-step coach, GitHub pull requests, or device sample apps.

## What this build proves

A designer can open one mobile frame, see a likely VoiceOver and TalkBack order, change that order and the spoken fields, preview the result, and copy SwiftUI, Jetpack Compose, and a JSON spec.

Until the plugin exists, edits are drafts in the browser. The screen says they are not yet saved back to Figma.

## In scope

- Next.js, TypeScript, Tailwind, and shadcn/ui web app.
- Paste a Figma file or frame URL.
- Read the frame through the Figma REST API with a personal access token that has `file_content:read`.
- Render the frame image and overlay numbered focus stops.
- Infer an accessibility model from the node tree.
- Edit include/hide, grouping, order, label, value, hint, role, and heading.
- Preview VoiceOver and TalkBack separately: previous/next stop, caption, optional browser speech labeled as an approximation.
- Show uncertainty when a label, role, or order was guessed.
- Export SwiftUI snippets, Jetpack Compose snippets, and `a11y/<screen>.json`.
- Keep a local draft so a refresh does not lose edits.
- Include a built-in sample frame so the loop can be tried before a Figma token is available.
- Empty, loading, and error states for a missing URL, a bad token, a missing node, and a Figma render failure.
- Desktop and mobile layouts.

## Out of scope

- Figma plugin and write-back to plugin data or annotations.
- Next-step coach and the parked guide modes.
- Figma OAuth, GitHub connection, and pull requests.
- Database, accounts, and share links.
- Device sample apps, contrast checks, web/ARIA export, and Android View/XML.

## Figma connection

The server reads `FIGMA_TOKEN` and calls Figma. The token stays on the server.

If `FIGMA_TOKEN` is missing, the app opens the sample frame and explains that a live Figma URL needs a token with file content read access.

A pasted URL is parsed for the file key and optional node id. If the URL has no node id, the app lists top-level frames and lets the designer pick one.

Live reads use:

- `GET /v1/files/:key/nodes` for the frame tree, including annotations when present.
- `GET /v1/images/:key` for the frame PNG.

## Accessibility model

Each node record follows the architecture model:

- `include`: focusable, hidden, or container
- `children`: contain, combine, or ignore
- `order`: explicit index, or platform default
- iOS label, value, hint, traits
- Android content description, role, state, traversal group, traversal index
- `source`, `confidence`, and the guess reason

Inference, preview, editing, and both exporters read and write only this model.

Default inference:

- Visible text is a focusable static text stop, labeled with its characters.
- A node whose name or component looks like a button, link, input, toggle, tab, or image becomes that role.
- Image fills without text become image stops, labeled from the layer name and marked uncertain.
- Names such as icon, divider, spacer, or decoration become hidden.
- Frames and components become containers. Children are contained, and a card-like group can be combined when it has one clear action and supporting text.
- Hidden and zero-opacity nodes are skipped.

Default order:

- VoiceOver: containers first, then geometry, top-left to bottom-right. An explicit designer order overrides geometry among siblings.
- TalkBack: traversal groups first, then geometry. An explicit designer order becomes `traversalIndex` inside the group.

The preview uses the same ordering functions the exporters use.

## Screens

**Start.** Paste a Figma URL, or open the sample frame. Explain that this preview is a rehearsal, and that a device check is still required.

**Studio.** Frame image with numbered stops, platform switch for VoiceOver or TalkBack, stop list, and an editor for the selected stop. Previous and next move focus and update the caption. Speech is optional.

**Export.** SwiftUI, Compose, and JSON, each with a copy action. The JSON matches the saved draft model.

On a narrow screen, the frame stays on top and the stop list and editor stack below it.

## Draft storage

Drafts live in the browser, keyed by file key and node id. The studio labels them as local drafts. There is no server database in this build.

## Sample frame

The sample is a small mobile screen: header, title, a card with image and text, a primary button, and a decorative icon. It is enough to show inferred order, one uncertain image label, one hidden decoration, grouping, and both exports.

## Verification

- Sample frame: infer, reorder, hide, group, preview both platforms, and export all three outputs.
- Edit survives reload from the local draft.
- Missing token, invalid URL, and Figma error each show a usable message.
- A live Figma frame loads when `FIGMA_TOKEN` is set.
- Desktop and mobile layouts both keep the frame, order, and editor usable.

## After this build

The next surfaces, in order: Figma plugin write-back, then the next-step coach, then GitHub spec pull requests.
