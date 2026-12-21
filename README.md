# focus-order-editor

Preview and edit how VoiceOver and TalkBack would move through a mobile Figma frame, then copy SwiftUI, Jetpack Compose, and JSON handoff.

This first build is a web studio. A visitor enters a Figma personal access token, opens a frame or the sample screen, adjusts focus order and spoken fields, and exports the result. Edits stay in the browser until a later Figma plugin can save them back to the file.

## Run locally

```bash
npm install
npm run dev
```

The dev server listens on [http://127.0.0.1:4317](http://127.0.0.1:4317).

## Use the studio

1. On the landing page, enter a Figma personal access token with File content set to read-only. The info icon explains why the token is needed and where to generate it.
2. To try the sample screen without a Figma token, enter `sample-preview`.
3. Paste a Figma file or frame URL, or open the sample screen.
4. Switch between VoiceOver and TalkBack, step through the focus stops from the preview, reorder a stop from its list tile, and edit grouping, label, value, hint, role, and heading in the element editor. Each stop in the list shows its screen-reader caption.
5. Copy the SwiftUI, Compose, or JSON export.

The token is kept in an HTTP-only session cookie and is not written into drafts or exports. Browser speech is an approximation of device screen readers.

## Documents

- [Architecture brief](docs/architecture.md)
- [Decisions](docs/decisions.md)
- [First build plan](docs/build-plan.md)
