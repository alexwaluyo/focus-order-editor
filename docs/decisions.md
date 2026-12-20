# Decisions before a build plan

These choices close the open questions in the architecture brief. They are the product direction for the first build. They do not start that build.

## Source of truth

**Both, with Figma as primary.**

The structured accessibility spec lives on the Figma nodes as compact plugin data, keyed by file and node id. The web app may cache a copy so a developer share link can open without the designer’s Figma session, but a saved edit is not final until it is written back to the file.

Native Dev Mode annotations are a short human-readable mirror of that spec. They are not the database for order, grouping, or platform fields.

If the plugin has not written a spec yet, the web app may infer one for preview. That inferred spec stays a draft until a designer saves it to Figma.

## First surface

**Hybrid, built in two steps.**

The durable product is a Figma plugin plus a web studio that share one accessibility model.

The first build surface is the web studio: paste a Figma frame URL, infer order, edit order and announcements, preview VoiceOver and TalkBack, and export SwiftUI and Compose. That proves the loop developers and designers both need to see.

The plugin is the next surface, not a separate product. It writes the same spec into the open file and mirrors a short annotation. Until the plugin exists, the web studio can read Figma through the REST API and keep drafts locally, with the limit that those drafts are not yet the file’s source of truth.

A plugin-only first version would leave developers without a shareable preview. A web-only product that never writes back to Figma would leave the design file without the decisions.

## Export depth

**Generic snippets from the accessibility model, plus a machine-readable spec.**

Export emits SwiftUI and Jetpack Compose accessibility modifiers and a suggested container structure, keyed by layer or component name. It does not generate the visual UI, and it does not patch existing files in a repository.

A developer can copy the snippets into an IDE. The same decisions can also be downloaded as JSON, for example `a11y/home-screen.json`, so a later GitHub step can open a pull request of the spec without rewriting app code.

Snippets become tied to named repo components only after a component map exists. Automatic patches to Swift or Kotlin stay out of scope until that map and a human review step exist.

## Other choices the first build should follow

**Platforms.** iOS VoiceOver with SwiftUI, and Android TalkBack with Jetpack Compose. Older Android View/XML export is later.

**Preview.** Captioned announcements are required. Browser speech is included as an optional approximation, labeled as unlike device VoiceOver or TalkBack.

**GitHub.** First repo connection, when added, opens a pull request that adds the spec file and generated snippets. It does not edit existing UI source.

**Annotation import.** Stark, Include, and Accessibility Assistant import is later. The first loop infers from the Figma frame and native annotations already on the nodes, when those annotations are readable.

**Accessibility guide.** The first guide cut is a next-step coach. After a frame is inferred, it tells a designer who is new to native accessibility where to start and what to do next on that screen. It proposes one action at a time, with a reason. The designer accepts or ignores it. Accepting writes a designer edit. The coach does not save to Figma, export code, or open a pull request by itself.

The coach comes after the first loop of connect, infer, edit, preview, and export, because it points at that model and preview. If the model API is unavailable, the rest of the tool still works.

Parked guide enhancements: swipe walkthrough, selected-element explanation, a dedicated VoiceOver versus TalkBack teaching mode, handoff explanation, and free-form accessibility chat.

**Out of the first build.** Auth beyond what Figma read access requires, a general database platform, repo bots, device sample apps, contrast checking, web/ARIA export, the next-step coach, and the parked guide modes.
