# focus-order-editor

Add, edit, and preview focus order for mobile native app design, connected to a Figma design. The tool infers how VoiceOver and TalkBack would move through a screen, lets a designer correct that order and the spoken announcements, and exports SwiftUI and Jetpack Compose handoff.

A later next-step coach will tell designers who are new to native accessibility where to start on a screen.

This repository currently holds the product architecture and the decisions that a later build should follow. Application code is not included yet.

## Documents

- [Architecture brief](docs/architecture.md): problem, default screen-reader behavior, functionalities, the next-step coach, dependencies, product directions, and limits.
- [Decisions](docs/decisions.md): source of truth, first surface, export depth, the first guide cut, and the other choices locked before a build plan.
- [First build plan](docs/build-plan.md): the web studio loop this repository will implement first.

## What the first build should prove

One loop on one mobile frame: connect Figma, infer focus order, edit that order, preview VoiceOver and TalkBack announcements, and export both code targets. The next-step coach, GitHub write-back, and device sample apps come after that loop.
