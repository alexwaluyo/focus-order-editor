# Screen reader design tool: architecture brief

## The problem this tool can actually solve

A Figma file has layers, text, and layout. VoiceOver and TalkBack do not read Figma. They read the accessibility tree of a running iOS or Android app: which elements are focusable, what each one is called, what role it has, how children are grouped, and in what order focus moves.

So the tool cannot be a live TalkBack or VoiceOver session on the design. It can be a design-time accessibility model: infer a likely tree from the frame, let the designer correct it, play a close simulation of swipe order and announcements, and export the same decisions as SwiftUI and Compose code.

Figma’s own accessible prototypes are a weak substitute for this. They map a prototype to HTML, follow layer order, and work only on desktop with VoiceOver, JAWS, or NVDA. They do not run on iPhone VoiceOver or Android TalkBack, and they do not produce native mobile semantics.

## What “default behavior” means

Default order is not “whatever the layer panel says.”

- **iOS VoiceOver** sorts sibling elements mainly by geometry, roughly top-left to bottom-right, then by accessibility containers. Designers change order with grouping (`.accessibilityElement(children: .contain)` or `.combine`) and `.accessibilitySortPriority`. Higher priority is read first. Equal priorities fall back to geometry.
- **Android TalkBack / Compose** also prefers reading order, usually left-to-right then top-to-bottom. Designers change order with `isTraversalGroup` on a parent and `traversalIndex` on focusable children. Lower index is read first. Index only works inside a traversal group, and only on elements TalkBack can focus.
- **Older Android Views** use `android:accessibilityTraversalBefore` / `After`. Those are fragile. The first version should target Compose, and treat View/XML as a later export.

A useful default preview is therefore: detect likely focusable nodes, sort them with each platform’s geometric rules, announce a platform-shaped string, and show where that guess is uncertain.

Announcement shape differs by platform:

- VoiceOver typically speaks **label, value, trait, hint**. Example: “Notifications, switch, on. Double tap to toggle.”
- TalkBack typically speaks **content description, role, state, actions**. Example: “Notifications, switch, on.”

The same Figma button can be correct on one platform and incomplete on the other. The model has to be shared, with platform-specific fields.

## Core loop

```mermaid
flowchart LR
  figmaFrame[FigmaFrame] --> infer[InferAccessibilityTree]
  infer --> preview[SimulateSwipeAndSpeech]
  preview --> edit[DesignerEditsOrderLabelsRoles]
  edit --> preview
  edit --> store[SaveSpecOnNodes]
  store --> exportCode[ExportSwiftUIAndCompose]
  store --> handoff[SharePreviewWithDevelopers]
  exportCode --> repo[GitHubOrOtherRepo]
```

1. Connect a Figma file or paste a frame URL.
2. Select a screen or component.
3. Infer focusable elements, labels, roles, and a default order for iOS and Android.
4. Preview: numbered focus order on the frame, next/previous swipe, spoken or captioned announcement.
5. Edit: reorder, group, hide decorative layers, set label/value/hint/role, mark headings.
6. Save the spec back onto the design.
7. Show developers the same preview, plus copyable SwiftUI and Compose.
8. Optionally open a pull request or attach the spec to the repo.

## Functionalities worth covering

### Must have for the product to be real

- Figma connect: file URL, frame/component picker, rendered preview of the frame.
- Inference: text nodes, images, buttons, inputs, toggles, tabs, lists, headers, decorative shapes.
- Dual preview: VoiceOver mode and TalkBack mode, with different announcement text and order rules.
- Focus-order editor: drag to reorder, show the numbered path on the canvas, reset to inferred default.
- Grouping: combine several layers into one swipe stop, or keep a container so its children are read together before focus leaves.
- Semantics editor: label, value, hint, role/trait, hidden, heading.
- Uncertainty flags: “label came from layer name”, “role guessed from component name”, “order may differ on device”.
- Developer preview: read-only share link of the same screen, order, and announcements.
- Code export: SwiftUI and Jetpack Compose snippets a developer can paste, generated from the edited model rather than from raw layers.

### Strong next layer

- Next-step coach: after a frame is inferred, tell a designer who is new to native accessibility where to start and what to do next on this screen. See the guide section below.
- Component-level specs: define accessibility once on a master component, inherit on instances, allow instance overrides.
- States: default, pressed, disabled, selected, error, loading. Screen readers announce state; a static frame usually shows only one.
- Custom actions: “Delete”, “More options”, rotor-style actions on iOS.
- Screen structure: headings, landmarks or containers, modal focus trap, initial focus when a screen opens.
- Diff against the last saved spec when the Figma frame changes.
- Import existing Figma annotations from Stark, Include, or Accessibility Assistant where they can be read.

### Later, and easy to overbuild

- Real device verification: generate a tiny SwiftUI or Compose sample app and run actual VoiceOver/TalkBack. This is the only true preview.
- Code audit: read the linked repo and compare implemented labels/order with the design spec.
- Multi-screen flows: focus after navigation, back button, tab bars.
- Web/ARIA export.
- Localization of spoken labels.
- Automated contrast and touch-target checks. Useful, but a different product from screen-reader behavior. Stark already covers much of this.
- Advanced guide modes: swipe walkthrough, selected-element explanation, side-by-side VoiceOver and TalkBack teaching, handoff explanation, and free-form accessibility chat. These wait until the next-step coach is in place.

## Accessibility guide

The first guide cut is a next-step coach for people who are new to native accessibility. It looks at the open frame, the accessibility model, and the current preview, then names where to start and the next action on this screen.

On a newly loaded frame, the coach points at the first few things worth reviewing: unlabeled controls, layers that should be hidden from the screen reader, and groups that will be swiped in a confusing order. It prefers “read this card as one group” before it suggests a long manual reorder. Each suggestion says why it matters, in platform terms a beginner can use, and offers one action the designer can accept or ignore.

The coach reads the same model the preview and code export use. A suggestion is a proposal, with a reason and a confidence. The designer’s accept is what changes the spec. The coach does not write Figma data, export code, or open a pull request on its own.

If the model service is unavailable, the editor, preview, and export still work. The uncertainty flags already on inferred fields remain visible.

Parked for later guide enhancements:

- Walking the current VoiceOver or TalkBack swipe order stop by stop.
- Explaining the selected element: focusable or hidden, where the label came from, and what each platform would say.
- Teaching the iOS and Android announcement difference as its own mode.
- Explaining the exported SwiftUI and Compose snippets before handoff.
- Free-form questions such as why one control is read before another.

Those modes need the same model and preview. They are more useful after the coach has shown that beginners can follow a single next step.

## Technology dependencies

### Figma

- Plugin API can read and write the open file, including native Dev Mode annotations. Best place for a designer to edit while looking at the canvas.
- REST API can read files, nodes, images, and annotations with OAuth or a personal token. It is largely read-only. It can write comments, variables, and Dev Resources. It cannot write layer content or annotations.
- Plugin data and shared plugin data can store a structured accessibility spec on nodes. REST can read that data if the request asks for it. Plugin data has a size limit, so the spec should stay compact.
- Native annotations are good for human-readable handoff in Dev Mode. They are a poor database for order, grouping, and platform fields. Store structured data separately, and mirror a short annotation for developers who stay in Figma.
- Code Connect can map a Figma component to SwiftUI and Compose in Dev Mode. It does not currently carry accessibility attributes by itself. A later integration could put the generated accessibility modifiers into those snippets.
- Figma MCP can read design context. Useful for the next-step coach when it proposes labels and order. It does not replace the editor or the saved spec.

### Guide model

- The next-step coach needs a model API and a secret for it.
- It should receive the frame image and the compact accessibility model. The full Figma file is unnecessary.
- Suggestions stay platform-specific: VoiceOver labels, traits, and grouping, or TalkBack content descriptions, roles, and traversal. Web ARIA wording would teach the wrong native habit.
- The editor, preview, and export must keep working when the model API is unavailable.

### Assistive technology

- There is no public API that runs iOS VoiceOver or Android TalkBack against a Figma frame in the browser.
- Browser speech synthesis can approximate the spoken preview. It will not match Apple or Google voices, verbosity settings, or punctuation rules.
- True verification needs a device or simulator, plus Accessibility Inspector on iOS or Accessibility Scanner / TalkBack on Android.
- Default order depends on the implemented layout, not only the mock. Absolute-positioned Figma layers and the eventual SwiftUI/Compose layout can diverge. The tool should say when exported code assumes a container structure the design does not make explicit.

### Code targets

- SwiftUI: `accessibilityLabel`, `accessibilityValue`, `accessibilityHint`, traits, `accessibilityHidden`, `accessibilityElement(children:)`, `accessibilitySortPriority`, `accessibilityAction`.
- Jetpack Compose: `contentDescription`, `semantics` role and state, `hideFromAccessibility`, `mergeDescendants`, `isTraversalGroup`, `traversalIndex`, custom actions.
- Export should emit accessibility modifiers and a suggested container structure. It should not pretend to generate the whole visual UI unless that becomes a separate goal.
- Snippets are copy-paste ready only when node-to-code mapping is known. Without a linked component in the repo, export is a spec-shaped snippet keyed by layer name, and the developer still wires it into the real view.

### GitHub and other repos

- GitHub App or OAuth: list repos, read component files, open a pull request with generated snippets or a machine-readable spec such as `a11y/home-screen.json`.
- GitLab, Bitbucket, or a generic git remote can come later behind the same repo connection idea.
- Writing to a repo is a handoff action. It should stay explicit: generate, review, then open a PR.
- A deeper dependency appears only if the tool tries to patch existing Swift/Kotlin automatically. That needs parsing, component mapping, and review. Code Connect is the Figma-native version of that mapping.

### App platform for the tool itself

- A web app is the right home for developer preview, share links, speech playback, and GitHub.
- A Figma plugin is the right home for editing in context and writing annotations or plugin data.
- The durable architecture is both, sharing one accessibility model. A plugin-only tool traps developers inside Figma. A web-only tool cannot write the spec back into the file.

### Accounts and hosting

- Figma OAuth app, GitHub OAuth or GitHub App.
- Storage for saved specs and share links if the spec is not only inside the Figma file.
- No design-file write path exists without a plugin or a human editing Figma.

## Possible product directions

1. **Figma plugin for designers.** Designer stays on the canvas, runs inference, edits order, writes annotations. Weak developer preview and weak repo connection. Fastest design-side tool, incomplete handoff.
2. **Web studio connected by Figma URL.** Paste a frame, preview, edit, export code, share a link. Cannot save edits into Figma except as comments or Dev Resources. Good for developers, weaker as the source of truth.
3. **Hybrid: plugin plus web studio.** Plugin writes the spec into the file. Web app reads it through the REST API, hosts the developer preview, and exports code or a PR. This matches the workflow: designer adjusts, developer previews, developer copies code.
4. **Spec layer on top of existing annotation plugins.** Read Stark or Include annotations and add simulation plus code export. Faster start, dependent on another vendor’s data shape, and those tools already annotate more than they simulate.
5. **Design-to-sample-app verifier.** From the spec, generate a minimal iOS and Android screen whose only job is to be swiped with real VoiceOver and TalkBack. Highest fidelity, more setup, and the sample must stay in sync with the design.
6. **Repo-aware accessibility handoff.** Once components are linked, export lands in the right SwiftUI or Compose files and CI comments when design spec and code drift. Highest value for a team that already has a design system, and the most integration work.

The long-term shape is direction 3, with direction 5 as the fidelity upgrade and direction 6 once real components exist in a repo. Direction 1 or 2 alone leaves half of the requested workflow out.

## Existing tools and the gap

- Stark annotates VoiceOver and TalkBack notes, focus order, and Dev Mode snippets, including Swift and Kotlin. It is annotation and handoff first.
- Include, from eBay, covers native reading order, grouping, headings, and Dev Mode guidance.
- Accessibility Assistant writes native Figma annotations for roles, headings, and focus order.
- Screen Ready and Voice Over Simulator offer lighter role editing or spoken preview.
- Figma accessible prototypes expose a desktop HTML reading order.

The open gap is a single loop: inferred mobile default, editable focus order, platform-specific spoken preview, developer share view, and SwiftUI plus Compose export from the same saved decisions.

## Suggested accessibility model

One record per Figma node, keyed by file key and node id:

- `include`: focusable, decorative/hidden, or container
- `children`: contain, combine, or ignore
- `order`: explicit index among siblings, or “use platform default”
- iOS: label, value, hint, traits, actions
- Android: content description, role, state, traversal group, traversal index, actions
- `source`: inferred, designer, or imported annotation
- `confidence` and the reason a field was guessed

Inference fills this model. The preview and both code generators read only this model. That keeps VoiceOver and TalkBack from drifting into two unrelated editors.

Example export shape, not a commitment to generate full screens:

```swift
Image(systemName: "bell")
  .accessibilityLabel("Notifications")
  .accessibilityAddTraits(.isButton)
  .accessibilitySortPriority(2)
```

```kotlin
Icon(
  imageVector = Icons.Default.Notifications,
  contentDescription = "Notifications",
  modifier = Modifier.semantics {
    role = Role.Button
    traversalIndex = 1f
  }
)
```

## Limits to keep visible in the product

- Simulation is a rehearsal. Device testing remains the acceptance check.
- Figma layer names are often not acceptable spoken labels.
- A component’s accessibility can change with state, data, and locale. A single frame is one snapshot.
- Reordering focus without grouping often fights the platform. The editor should prefer “read this card as a group” before a long manual order.
- Decorative icons, overlapping hit areas, and custom gestures cannot be inferred reliably.
- Writing generated code into an arbitrary repo is unsafe without a component map and a human review.

## What a later build plan should not assume

Do not start by scaffolding a full platform, auth system, or repo bot. The first build, when requested, should prove one loop on one real mobile frame: connect Figma, infer order, edit order, preview VoiceOver and TalkBack announcements, export both code targets. GitHub write-back and device sample apps can follow that loop.

The next-step coach follows that loop. It needs the inferred model and the preview before it can point at a real next action. Advanced guide modes stay parked until the coach is in place.

The choices that first build should follow are recorded in [decisions.md](decisions.md).
