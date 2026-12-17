#!/usr/bin/env node

// Reads the skill texts and fails when an iOS view change can count as done without a simulator screenshot the agent took and read.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const SKILL_FOLDER = './skills/verification/control-ios';

const SKILL = 'plugins/forge/skills/verification/control-ios/SKILL.md';

const MANIFEST = 'plugins/forge/.claude-plugin/plugin.json';

/** Lists the commands that take a named screen from a build to a screenshot in each appearance, in the order the skill runs them. */
const SCREENSHOT_RUN = [
  '-derivedDataPath <worktree>/DerivedData',
  'xcrun simctl install "$device"',
  'xcrun simctl launch "$device" <bundle-id> <argument>',
  'xcrun simctl ui "$device" appearance light',
  'xcrun simctl io "$device" screenshot <shots>/<screen>-light.png',
  'xcrun simctl ui "$device" appearance dark',
  'xcrun simctl io "$device" screenshot <shots>/<screen>-dark.png',
];

const DISK_LIMIT =
  'With less than 20 GB free under `Avail`, do not start the build and report the shortage instead.';

const ENGINEERING = 'plugins/forge/skills/workflow/engineering';

const CORE = `${ENGINEERING}/references/core.md`;

const SHIPPING_UI = '- Shipping UI / IDE / CLI →';

const SWIFTUI_RULE =
  'Every change to a SwiftUI view runs the `control-ios` skill as well, for its screenshots in light and dark mode.';

const SCREENSHOT_REPLY =
  'A reply about a change to a view names the path of each screenshot of it that you took and read, or says in its first line that the change was not seen and why.';

/** Lists the commands that give each agent a device of its own, named after its worktree, from creation to deletion. */
const OWN_DEVICE = [
  'device=$(xcrun simctl create "control-ios-$(basename "$(git rev-parse --show-toplevel)")"',
  'xcrun simctl bootstatus "$device" -b',
  'xcrun simctl delete "$device"',
];

/** Matches a simctl command that targets whichever device is booted, the user's or another agent's among them. */
const BOOTED_DEVICE = /xcrun simctl \S+ booted\b/;

const SUBAGENT_RULE =
  'A subagent that runs the app gets its own ports, simulator device, `/tmp` subdirectory and test data.';

const CASES: { name: string; failures: () => string[] }[] = [
  {
    name: 'Given an iOS view change, when an agent runs the control-ios skill under verification/, then it drives the simulator and returns a screenshot of the named screen in light and in dark mode',
    failures: () => {
      const manifest: { skills: string[] } = JSON.parse(read(MANIFEST));

      if (!existsSync(join(root, SKILL))) {
        return [`${SKILL} does not exist`];
      }

      const text = read(SKILL);
      const positions = SCREENSHOT_RUN.map(command => text.indexOf(command));

      return [
        ...(manifest.skills.includes(SKILL_FOLDER)
          ? []
          : [`${MANIFEST} does not list ${SKILL_FOLDER}`]),
        ...(text.startsWith('---\nname: control-ios\n')
          ? []
          : [`${SKILL} does not open with the name control-ios`]),
        ...SCREENSHOT_RUN.filter((_, index) => positions[index] === -1).map(
          command => `${SKILL} lacks ${command}`,
        ),
        ...(positions.every(
          (position, index) => index === 0 || position > positions[index - 1],
        )
          ? []
          : [
              `${SKILL} does not run ${SCREENSHOT_RUN.join(', ')} in this order`,
            ]),
        ...(text.includes(DISK_LIMIT)
          ? []
          : [`${SKILL} builds without checking for 20 GB of free disk`]),
        ...(text.includes('Read both screenshots')
          ? []
          : [`${SKILL} returns screenshots it did not read`]),
      ];
    },
  },
  {
    name: 'Given an iOS UI change, when the agent reaches the "Shipping UI" trigger of references/core.md, then it routes to control-ios, and the Ticket and Feature playbooks run control-ios for every change to a SwiftUI view',
    failures: () => {
      const trigger = read(CORE)
        .split('\n')
        .find(line => line.startsWith(SHIPPING_UI));

      return [
        ...(trigger?.includes('`control-ios` (iOS apps in the Simulator)')
          ? []
          : [
              `"Shipping UI" in ${CORE} does not route an iOS app to control-ios`,
            ]),
        ...[
          `${ENGINEERING}/playbooks/ticket.md`,
          `${ENGINEERING}/playbooks/feature.md`,
        ]
          .filter(path => !read(path).includes(SWIFTUI_RULE))
          .map(path => `${path} lacks "${SWIFTUI_RULE}"`),
      ];
    },
  },
  {
    name: 'Given a reply about a view change, when the agent writes it, then it shows the screenshot path, or says in its first line that the change was not seen and why',
    failures: () => {
      const core = read(CORE);
      const replyStart = core.indexOf('## Writing the reply');
      const replySection = core.slice(
        replyStart,
        core.indexOf('\n## ', replyStart),
      );

      return replySection.includes(SCREENSHOT_REPLY)
        ? []
        : [`Writing the reply in ${CORE} lacks "${SCREENSHOT_REPLY}"`];
    },
  },
  {
    name: 'Given agents that run in parallel, when each drives the simulator, then each uses its own simulator device',
    failures: () => {
      const text = read(SKILL);
      const ticket = `${ENGINEERING}/playbooks/ticket.md`;

      return [
        ...OWN_DEVICE.filter(command => !text.includes(command)).map(
          command => `${SKILL} lacks ${command}`,
        ),
        ...(BOOTED_DEVICE.test(text)
          ? [`${SKILL} drives the booted device, which another agent may own`]
          : []),
        ...(read(ticket).includes(SUBAGENT_RULE)
          ? []
          : [`${ticket} lacks "${SUBAGENT_RULE}"`]),
      ];
    },
  },
];

function read(path: string): string {
  return readFileSync(join(root, path), 'utf8');
}

let failed = 0;

for (const { name, failures } of CASES) {
  const found = failures();

  if (found.length === 0) {
    console.log(`ok - ${name}`);
  } else {
    failed += 1;
    console.error(`not ok - ${name}`);

    for (const failure of found) {
      console.error(`  ${failure}`);
    }
  }
}

process.exit(failed === 0 ? 0 : 1);
