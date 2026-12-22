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
3. On the empty Studio page, choose Load Figma design and paste a Figma frame URL, or open the sample screen. After a frame is open, hover the previewed design to show Load design.
4. Choose VoiceOver or TalkBack in the Preview panel, step through the focus stops, and read the current caption under the frame. Use the Voice switch to turn the spoken approximation on or off. Reorder a stop from its list tile, and edit grouping, label, value, hint, role, and heading in the element editor.
5. Use Export in the top bar to copy the SwiftUI, Compose, or JSON handoff.

The token is kept in an HTTP-only session cookie and is not written into drafts or exports. Browser speech is an approximation of device screen readers.

## Documents

- [Architecture brief](docs/architecture.md)
- [Decisions](docs/decisions.md)
- [First build plan](docs/build-plan.md)
