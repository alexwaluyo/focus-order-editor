# First build plan

This plan covers the first web studio loop only. It follows [decisions.md](decisions.md) and [architecture.md](architecture.md). It does not include the Figma plugin, the next-step coach, GitHub pull requests, or device sample apps.

## What this build proves

A visitor first lands on a page that asks for their Figma personal access token. After that, a designer can open one mobile frame, see a likely VoiceOver and TalkBack order, change that order and the spoken fields, preview the result, and copy SwiftUI, Jetpack Compose, and a JSON spec.

Until the plugin exists, edits are drafts in the browser. The screen says they are not yet saved back to Figma.

## In scope

- Next.js, TypeScript, Tailwind, and shadcn/ui web app.
- A landing page that asks for the visitor’s Figma personal access token before the studio opens.
- An info control on that landing page that explains why the token is needed and where to generate it.
- Paste a Figma file or frame URL.
- Read the frame through the Figma REST API with that personal access token. The token needs `file_content:read`.
- Render the frame image and overlay numbered focus stops.
- Infer an accessibility model from the node tree.
- Edit include/hide, grouping, order, label, value, hint, role, and heading.
- Preview VoiceOver and TalkBack separately: previous/next stop, caption, optional browser speech labeled as an approximation.
- Show uncertainty when a label, role, or order was guessed.
- Export SwiftUI snippets, Jetpack Compose snippets, and `a11y/<screen>.json`.
- Keep a local draft so a refresh does not lose edits.
- Include a built-in sample frame so the editor loop can be checked after a token has been accepted.
- Empty, loading, and error states for a missing token, a rejected token, a missing URL, a missing node, and a Figma render failure.
- Desktop and mobile layouts.

## Out of scope

- Figma plugin and write-back to plugin data or annotations.
- Next-step coach and the parked guide modes.
- Figma OAuth, GitHub connection, and pull requests.
- Database, accounts, and share links.
- Device sample apps, contrast checks, web/ARIA export, and Android View/XML.

## Landing page

The first screen is a simple landing page. The visitor cannot open the studio until they provide a Figma personal access token.

The page asks for the token in a password-style field, with a short label and a continue action. An info icon sits beside the field. The icon is a real button: it can be clicked, tapped, or activated from the keyboard, and it has an accessible name such as “Why a Figma personal access token is needed.”

Activating the icon opens a short explanation:

- Why: this app reads the visitor’s Figma file, including the layer tree and a picture of the frame. Figma allows that read only with the visitor’s own token. The token is used to read the file. It is not used to edit the design.
- Where: in Figma, open the account menu, then Settings, then the Security tab. Under Personal access tokens, generate a new token with File content set to read-only. Figma shows the token once, so it has to be copied then.

The explanation stays brief. It does not become a setup guide.

After the token is accepted, the visitor can paste a Figma URL or open the sample frame. A rejected or expired token keeps them on the landing page with a clear error.

The token is sent to the server and kept for the session. It is not placed in the page URL, the local draft, the exported JSON, or the code snippets. The landing page does not ask the visitor to paste the token into chat or store it in the repository.

## Figma connection

The server uses the session token to call Figma. The token stays on the server.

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

**Landing.** Ask for the Figma personal access token, with the info icon and its short explanation. Continue only after a token is accepted.

**Start.** Paste a Figma URL, or open the sample frame. Explain that this preview is a rehearsal, and that a device check is still required.

**Studio.** Frame image with numbered stops, platform switch for VoiceOver or TalkBack, stop list, and an editor for the selected stop. Previous and next move focus and update the caption. Speech is optional.

**Export.** SwiftUI, Compose, and JSON, each with a copy action. The JSON matches the saved draft model.

On a narrow screen, the frame stays on top and the stop list and editor stack below it.

## Draft storage

Drafts live in the browser, keyed by file key and node id. The studio labels them as local drafts. There is no server database in this build.

## Sample frame

The sample is a small mobile screen: header, title, a card with image and text, a primary button, and a decorative icon. It is enough to show inferred order, one uncertain image label, one hidden decoration, grouping, and both exports.

## Verification

- Landing page blocks the studio until a token is accepted. The info icon opens the why-and-where explanation by click, tap, and keyboard.
- A rejected token stays on the landing page with an error.
- Sample frame: infer, reorder, hide, group, preview both platforms, and export all three outputs.
- Edit survives reload from the local draft.
- Missing token, invalid URL, and Figma error each show a usable message.
- A live Figma frame loads with the visitor’s accepted token.
- The token does not appear in the draft, export, or URL.
- Desktop and mobile layouts both keep the landing page, frame, order, and editor usable.

## After this build

The next surfaces, in order: Figma plugin write-back, then the next-step coach, then GitHub spec pull requests.
