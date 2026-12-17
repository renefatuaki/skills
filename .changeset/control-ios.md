---
"forge": minor
---

The new `control-ios` skill drives an iOS app in the Simulator and returns screenshots of a named screen in light and dark mode, so a change to an iOS view no longer counts as done with "built, not looked at". It creates a Simulator device of its own named after the worktree, builds into `<worktree>/DerivedData`, launches the app straight onto the screen with a launch argument, takes a screenshot in each appearance, reads both and deletes the device at the end. When the app reads no launch argument for that screen, the agent adds one that only Debug builds honour and names it in the reply. `/engineering` sends shipping UI of an iOS app to the skill, and the Ticket and Feature playbooks run it for every change to a SwiftUI view. A reply about a change to a view names the path of each screenshot the agent took and read, or says in its first line that the change was not seen and why.
