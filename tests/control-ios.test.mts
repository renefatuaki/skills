#!/usr/bin/env node

// Reads the skill texts, runs the skill's commands against stand-ins for the simulator tools, and fails when an iOS view change can count as done without a simulator screenshot the agent took and read.

import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Stands in for xcrun, xcodebuild, sleep and uuidgen, so the skill's commands run without a simulator and log what they received. */
const STAND_INS = join(root, 'tests', 'fixtures', 'control-ios', 'bin');

/** Matches a placeholder an agent fills in the skill's commands, such as `<scheme>` or `<argument>...`. */
const PLACEHOLDER = /<[a-z][a-z -]*>(\.\.\.)?/g;

/** Holds the shortest wait in seconds after an appearance switch, twice the half second the fade took on iOS 27.2. */
const SETTLE_SECONDS = 1;

/** Matches the UDID `simctl create` prints for a new device. */
const UDID = /[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}/;

/** What the stand-ins received in one run of the skill, the UDID the agent read from create, and the images left in the shots folder. */
type Run = { calls: string[][]; udid: string | undefined; shots: string[] };

const SKILL_FOLDER = './skills/verification/control-ios';

const SKILL = 'plugins/forge/skills/verification/control-ios/SKILL.md';

const MANIFEST = 'plugins/forge/.claude-plugin/plugin.json';

/** Lists the commands that take a named screen from a build to a screenshot in each appearance, in the order the skill runs them. */
const SCREENSHOT_RUN = [
  '-derivedDataPath <worktree>/DerivedData',
  'xcrun simctl install <udid>',
  'xcrun simctl launch --terminate-running-process <udid> <bundle-id> <argument>',
  'xcrun simctl ui <udid> appearance light',
  'xcrun simctl io <udid> screenshot <shots>/<screen>-light.png',
  'xcrun simctl ui <udid> appearance dark',
  'xcrun simctl io <udid> screenshot <shots>/<screen>-dark.png',
];

const DISK_LIMIT =
  'With less than 20 GB free under `Avail`, do not start the build and report the shortage instead.';

const ENGINEERING = 'plugins/forge/skills/workflow/engineering';

const CORE = `${ENGINEERING}/references/core.md`;

const SHIPPING_UI = '- Shipping UI / IDE / CLI →';

const SWIFTUI_RULE =
  'Every change to a SwiftUI view in an iOS target runs the `control-ios` skill as well, for its screenshots in light and dark mode.';

const SCREENSHOT_REPLY =
  'A reply about a change to a view names the path of each screenshot of it that you took and read, or says in its first line that the change was not seen and why.';

/** Lists the commands that give each agent a device of its own, named after its worktree, from creation to deletion. */
const OWN_DEVICE = [
  'xcrun simctl create "control-ios-$(basename <worktree>)-$(uuidgen | cut -c1-8)"',
  'xcrun simctl bootstatus <udid> -b',
  'xcrun simctl delete <udid>',
];

/** Captures the local exclude file of the worktree as the skill names it, read through `git -C <worktree>`. */
const LOCAL_EXCLUDE =
  /`(\$\(git -C <worktree> rev-parse [^`]*\)\/info\/exclude)`/;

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
    name: 'Given an iOS UI change, when the agent reaches the "Shipping UI" trigger of references/core.md, then it routes to control-ios, and the Ticket and Feature playbooks run control-ios for every change to a SwiftUI view in an iOS target, which leaves out a macOS view the simulator cannot build',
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
  {
    name: 'Given the animated switch between light and dark, when the agent takes a screenshot in each appearance, then it waits for the switch to settle first',
    failures: () => {
      const { calls } = runSkill();

      return ['light', 'dark'].flatMap(appearance => {
        const switched = calls.findIndex(
          call =>
            call[2] === 'ui' &&
            call[4] === 'appearance' &&
            call[5] === appearance,
        );

        const shot = calls.findIndex(
          (call, index) =>
            index > switched &&
            call[2] === 'io' &&
            call[4] === 'screenshot' &&
            call[5].endsWith(`-${appearance}.png`),
        );

        const waited = calls
          .slice(switched, shot)
          .some(
            call => call[0] === 'sleep' && Number(call[1]) >= SETTLE_SECONDS,
          );

        return switched !== -1 && shot !== -1 && waited
          ? []
          : [
              `${SKILL} takes the ${appearance} screenshot without waiting ${SETTLE_SECONDS} s after the switch`,
            ];
      });
    },
  },
  {
    name: 'Given each step in a Bash call of its own, when the agent builds, installs, launches, takes the screenshots and deletes the device, then every call targets the device create returned',
    failures: () => {
      const { calls, udid } = runSkill();

      return [
        ...calls
          .filter(
            call => targetOf(call) !== undefined && targetOf(call) !== udid,
          )
          .map(
            call =>
              `${call.join(' ')} targets "${targetOf(call)}", not the device create returned`,
          ),
        ...(udid !== undefined &&
        calls.some(call => call[2] === 'delete' && call[3] === udid)
          ? []
          : [`${SKILL} leaves the device create returned`]),
      ];
    },
  },
  {
    name: 'Given two agents whose Bash calls start in the same folder, when each creates its device, then the two devices get different names',
    failures: () => {
      const [first, second] = [runSkill(), runSkill()].map(
        ({ calls }) => calls.find(call => call[2] === 'create')?.[3],
      );

      return first !== undefined && first !== second
        ? []
        : [
            `${SKILL} names the devices of two agents "${first}" and "${second}"`,
          ];
    },
  },
  {
    name: 'Given the app already runs on another screen, when the agent launches it onto the named screen, then simctl ends the running copy first',
    failures: () => {
      const { calls, udid } = runSkill();
      const launches = calls.filter(call => call[2] === 'launch');

      return launches.length > 0 &&
        launches.every(call => {
          const flag = call.indexOf('--terminate-running-process');

          return flag !== -1 && flag < call.indexOf(udid ?? '');
        })
        ? []
        : [
            `${SKILL} launches the app without --terminate-running-process before the device, so a running copy keeps its screen`,
          ];
    },
  },
  {
    name: 'Given a Bash call that starts outside the worktree, when the agent builds, then xcodebuild builds the project of the worktree',
    failures: () => {
      const { calls } = runSkill();
      const builds = calls.filter(call => call[0] === 'xcodebuild');

      return builds.length > 0 &&
        builds.every(call => {
          const project = call.indexOf('-project');

          return (
            project !== -1 &&
            (call[project + 1] ?? '').endsWith(
              join('worktree', 'Probe.xcodeproj'),
            )
          );
        })
        ? []
        : [
            `${SKILL} builds without -project in the worktree, so the build depends on the folder the Bash call starts in`,
          ];
    },
  },
  {
    name: 'Given a main checkout and a Bash call that starts in another repository, when the agent adds DerivedData to the local exclude file, then the checkout ignores DerivedData',
    failures: () => {
      const exclude = LOCAL_EXCLUDE.exec(read(SKILL))?.[1];

      if (exclude === undefined) {
        return [`${SKILL} names no local exclude file read through git -C`];
      }

      const scratch = realpathSync(mkdtempSync(join(tmpdir(), 'control-ios-')));
      const worktree = join(scratch, 'worktree');
      const elsewhere = join(scratch, 'elsewhere');

      for (const repository of [worktree, elsewhere]) {
        spawnSync('git', ['init', '-q', repository]);
      }

      spawnSync(
        '/bin/sh',
        [
          '-c',
          `echo /DerivedData >> "${exclude.replace('<worktree>', worktree)}"`,
        ],
        { cwd: elsewhere },
      );

      const { status } = spawnSync('git', [
        '-C',
        worktree,
        'check-ignore',
        '-q',
        'DerivedData',
      ]);

      rmSync(scratch, { recursive: true, force: true });

      return status === 0
        ? []
        : [
            `${SKILL} writes the exclude line of a main checkout into the repository the Bash call starts in`,
          ];
    },
  },
  {
    name: 'Given a shots folder that does not exist yet, when the agent takes the screenshots, then both images are written',
    failures: () => {
      const { shots } = runSkill();

      return ['detail-light.png', 'detail-dark.png']
        .filter(image => !shots.includes(image))
        .map(image => `${SKILL} leaves no ${image} in a new shots folder`);
    },
  },
];

function read(path: string): string {
  return readFileSync(join(root, path), 'utf8');
}

/** Runs each sh block of the skill in a shell of its own, as an agent runs each step in a Bash call of its own, and returns the calls the stand-ins logged with the UDID the agent read from create. */
function runSkill(): Run {
  const scratch = realpathSync(mkdtempSync(join(tmpdir(), 'control-ios-')));
  const log = join(scratch, 'calls.jsonl');
  const shotsFolder = join(scratch, 'shots');
  const values = new Map([
    ['<device type>', 'iPhone 17'],
    ['<worktree>', join(scratch, 'worktree')],
    ['<project>', join(scratch, 'worktree', 'Probe.xcodeproj')],
    ['<scheme>', 'Probe'],
    ['<app>', 'Probe'],
    ['<bundle-id>', 'dev.example.probe'],
    ['<argument>...', '-screen detail'],
    ['<screen>', 'detail'],
    ['<shots>', shotsFolder],
  ]);

  writeFileSync(log, '');

  for (const [, block] of read(SKILL).matchAll(/```sh\n([\s\S]*?)```/g)) {
    const script = block.replace(PLACEHOLDER, placeholder => {
      const value = values.get(placeholder);

      if (value === undefined) {
        throw new Error(
          `${SKILL} uses ${placeholder}, which the test does not fill`,
        );
      }

      return value;
    });

    const { stdout } = spawnSync('/bin/sh', ['-c', script], {
      cwd: root,
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${STAND_INS}:${process.env.PATH}`,
        CONTROL_IOS_LOG: log,
      },
    });

    const printed = UDID.exec(stdout)?.[0];

    if (printed !== undefined && !values.has('<udid>')) {
      values.set('<udid>', printed);
    }
  }

  const calls = readFileSync(log, 'utf8')
    .split('\n')
    .filter(line => line !== '')
    .map(line => JSON.parse(line));

  const shots = existsSync(shotsFolder) ? readdirSync(shotsFolder) : [];

  rmSync(scratch, { recursive: true, force: true });

  return { calls, udid: values.get('<udid>'), shots };
}

/** Returns the device a stand-in call targets, or undefined for a call that takes none. */
function targetOf(call: string[]): string | undefined {
  if (call[0] === 'xcodebuild') {
    return call.find(arg => arg.startsWith('platform='))?.split('id=')[1];
  }

  if (call[0] === 'xcrun' && call[2] !== 'create') {
    return call.slice(3).find(arg => !arg.startsWith('-'));
  }

  return undefined;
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
