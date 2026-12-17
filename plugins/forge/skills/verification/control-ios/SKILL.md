---
name: control-ios
description: Drive an iOS app in a Simulator device of its own and return screenshots of a named screen in light and dark mode. Use to verify a change to an iOS view, SwiftUI or UIKit, or to reproduce an iOS UI bug, before the change counts as done.
---

# Control iOS

A change to an iOS view counts as done only with screenshots of it that you took and read. Drive the app with `xcrun simctl`, as `xcrun simctl help <subcommand>` documents each step, and as Apple's [Running your app on simulated or physical devices](https://developer.apple.com/documentation/xcode/running-your-app-on-simulated-or-physical-devices) describes the run.

## Device

Every agent drives a Simulator device of its own, so agents that run in parallel never share one. Create it named after the worktree, boot it, and fix the clock so images compare.

```sh
xcrun simctl create "control-ios-$(basename <worktree>)-$(uuidgen | cut -c1-8)" "<device type>"
```

`<device type>` is the iPhone the task names, otherwise one from `xcrun simctl list devicetypes`, such as `"iPhone 17"`. Without a runtime, `create` picks the newest one the device type supports.

`create` prints the UDID of the new device. Write it in place of `<udid>` in every later command, because a shell variable does not survive into the next Bash call. Never address the device by its name, which `create` lets another device share. Never pass `booted`, which picks one of the booted devices, the user's or another agent's among them. Never drive, erase or delete a device you did not create.

```sh
xcrun simctl bootstatus <udid> -b
xcrun simctl status_bar <udid> override --time 9:41
```

## Build and install

Reuse the scheme and the launch arguments the project already has, in its `.claude/skills/verify-<app>/` or its UI tests, on your own device.

A build writes its output only into the worktree it builds, Xcode into `<worktree>/DerivedData` with `-derivedDataPath`. When `git -C <worktree> check-ignore -q DerivedData` fails, append the line `/DerivedData` to `$(git -C <worktree> rev-parse --path-format=absolute --git-common-dir)/info/exclude`, which every worktree of the repository reads, so the worktree stays clean and no tracked file changes. Before a build, run `df -h <worktree>`. `<project>` is the path of the `.xcodeproj` in the worktree, or pass `-workspace` with its `.xcworkspace` when the app has one, because each Bash call starts outside the worktree. With less than 20 GB free under `Avail`, do not start the build and report the shortage instead.

```sh
xcodebuild build \
  -project <project> \
  -scheme <scheme> \
  -destination "platform=iOS Simulator,id=<udid>" \
  -derivedDataPath <worktree>/DerivedData

xcrun simctl install <udid> <worktree>/DerivedData/Build/Products/Debug-iphonesimulator/<app>.app
```

## Open the named screen

The named screen is the one the change touches. Launch the app straight onto it with a launch argument the app reads from [`ProcessInfo.processInfo.arguments`](https://developer.apple.com/documentation/foundation/processinfo/arguments). `--terminate-running-process` ends a copy that already runs, which would keep its screen.

```sh
xcrun simctl launch --terminate-running-process <udid> <bundle-id> <argument>...
```

When the app reads no argument for that screen, add one that opens it behind `#if DEBUG`, so a release build ignores it, and name it in the reply as work the task did not name. A deep link through `xcrun simctl openurl` is no route, because iOS first asks `Open in "<app>"?` and `simctl` cannot confirm it.

## Light and dark

Take the screenshots once the screen shows. `simctl ui` fades the running app into the new appearance, so wait 2 seconds after each switch.

```sh
mkdir -p <shots>
xcrun simctl ui <udid> appearance light
sleep 2
xcrun simctl io <udid> screenshot <shots>/<screen>-light.png
xcrun simctl ui <udid> appearance dark
sleep 2
xcrun simctl io <udid> screenshot <shots>/<screen>-dark.png
```

`<shots>` is a folder outside the worktree, such as the session's scratchpad, with the UDID in its path, so parallel agents never overwrite each other's images.

Read both screenshots. Check that each shows the named screen with the change, and that text and controls stay legible in dark mode. Take a screenshot again when it still shows the launch screen or the other appearance. Return both paths with what each shows.

## Clean up

Delete the device once the screenshots are read, also when a step failed.

```sh
xcrun simctl delete <udid>
```

When `simctl` or `xcodebuild` fails with `CoreSimulatorService connection became invalid`, the Bash sandbox blocks CoreSimulator. Run the command with the sandbox disabled.
