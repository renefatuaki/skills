#!/usr/bin/env node

// Sorts a realistic list of changed files with the categories of the mark-viewed script, then runs the script against a stand-in gh and checks what it marks, what it prints, that a second run changes nothing, that an unknown added path stops it before any mark, and that every call carries the user's own token.

import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { isSkippable } from '../plugins/forge/skills/github/pull-request/scripts/file-categories.mts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const scripts = join(
  root,
  'plugins',
  'forge',
  'skills',
  'github',
  'pull-request',
  'scripts',
);

const script = join(scripts, 'mark-viewed.mts');
const fakeGh = join(root, 'tests', 'fixtures', 'mark-viewed', 'bin');

const workspace = mkdtempSync(join(tmpdir(), 'forge-mark-viewed-'));
const statePath = join(workspace, 'state.json');
const logPath = join(workspace, 'gh.log');
const configHome = join(workspace, 'config');

mkdirSync(join(configHome, 'forge'), { recursive: true });

// An app is configured whose key is missing, so a run that tried the app's token would fail.
writeFileSync(
  join(configHome, 'forge', 'github-app.json'),
  JSON.stringify({ clientId: 'Iv1.test', privateKey: 'missing.pem' }),
);

/** A changed file as the API reports it for the user. */
type ChangedFile = { path: string; viewerViewedState: string };

const SKIPPABLE = [
  'README.md',
  'docs/guide/11-github-workflow.md',
  'CHANGELOG.md',
  '.changeset/pre-mark-viewed-files.md',
  'pnpm-lock.yaml',
  'ios/Grocery.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved',
  'ios/GroceryTests/ScanTests.swift',
  'ios/GroceryUITests/ScanUITests.swift',
  'web/src/__snapshots__/Receipt.test.tsx.snap',
  'web/src/total.test.ts',
  'tests/mark-viewed.test.mts',
  'graphify-out/graph.json',
];

const FOR_REVIEW = [
  'plugins/forge/skills/github/pull-request/SKILL.md',
  'plugins/forge/skills/workflow/engineering/playbooks/feature.md',
  'plugins/forge/skills/workflow/engineering/references/core.md',
  'plugins/forge/agents/ci-watcher.md',
  'CLAUDE.md',
  'ios/Grocery/Views/ScanView.swift',
  'ios/Grocery/Assets.xcassets/AccentColor.colorset/Contents.json',
  'web/src/total.ts',
  'web/src/styles/theme.css',
  'package.json',
];

let failures = 0;

failures += report(
  'tests, documentation, lockfiles, release notes and generated files are skippable',
  SKIPPABLE.filter(path => !isSkippable(path)),
  [],
);

failures += report(
  'code, design and instructions written as Markdown stay for review',
  FOR_REVIEW.filter(path => isSkippable(path)),
  [],
);

try {
  writeState([
    { path: 'ios/Grocery/Views/ScanView.swift', viewerViewedState: 'UNVIEWED' },
    { path: 'web/src/total.ts', viewerViewedState: 'VIEWED' },
    {
      path: 'plugins/forge/skills/github/pull-request/SKILL.md',
      viewerViewedState: 'UNVIEWED',
    },
    { path: 'README.md', viewerViewedState: 'UNVIEWED' },
    {
      path: 'ios/GroceryTests/ScanTests.swift',
      viewerViewedState: 'DISMISSED',
    },
    { path: 'pnpm-lock.yaml', viewerViewedState: 'VIEWED' },
    {
      path: 'web/src/__snapshots__/Receipt.test.tsx.snap',
      viewerViewedState: 'UNVIEWED',
    },
    { path: 'web/src/legacy/Total.ts', viewerViewedState: 'UNVIEWED' },
  ]);

  const expectedOutput = {
    marked: [
      'README.md',
      'ios/GroceryTests/ScanTests.swift',
      'pnpm-lock.yaml',
      'web/src/__snapshots__/Receipt.test.tsx.snap',
      'web/src/legacy/Total.ts',
    ],
    review: [
      'ios/Grocery/Views/ScanView.swift',
      'web/src/total.ts',
      'plugins/forge/skills/github/pull-request/SKILL.md',
    ],
  };

  const unknown = run(['42', '--also', 'web/src/gone.ts']);

  failures += report(
    'an added path the pull request does not change stops the run',
    unknown.status,
    1,
  );

  failures += report(
    'the stop names the unknown path',
    unknown.stderr.includes('web/src/gone.ts'),
    true,
  );

  failures += report('the stop marks nothing', mutations().length, 0);

  const first = run(['42', '--also', 'web/src/legacy/Total.ts']);

  failures += report(
    'the run prints each file once, as marked or left for review',
    JSON.parse(first.stdout),
    expectedOutput,
  );

  failures += report(
    'skippable files and added paths are viewed, the rest keeps its state',
    readState(),
    {
      'ios/Grocery/Views/ScanView.swift': 'UNVIEWED',
      'web/src/total.ts': 'VIEWED',
      'plugins/forge/skills/github/pull-request/SKILL.md': 'UNVIEWED',
      'README.md': 'VIEWED',
      'ios/GroceryTests/ScanTests.swift': 'VIEWED',
      'pnpm-lock.yaml': 'VIEWED',
      'web/src/__snapshots__/Receipt.test.tsx.snap': 'VIEWED',
      'web/src/legacy/Total.ts': 'VIEWED',
    },
  );

  failures += report(
    'a file already viewed is not marked again',
    mutations().flatMap(markedPaths).includes('pnpm-lock.yaml'),
    false,
  );

  const callsBefore = calls().length;
  const second = run(['42', '--also', 'web/src/legacy/Total.ts']);

  failures += report(
    'a second run prints the same lists',
    JSON.parse(second.stdout),
    expectedOutput,
  );

  failures += report(
    'a second run marks nothing',
    mutations(calls().slice(callsBefore)).length,
    0,
  );

  failures += report(
    'every call runs as the user that gh is logged in as',
    [...new Set(calls().map(call => call.token))],
    ['user-token'],
  );
} finally {
  rmSync(workspace, { recursive: true });
}

console.log(failures === 0 ? 'All cases pass.' : `${failures} case(s) failed.`);

process.exit(failures === 0 ? 0 : 1);

function writeState(files: ChangedFile[]): void {
  writeFileSync(statePath, JSON.stringify({ id: 'PR_kwDO42', files }));
  writeFileSync(logPath, '');
}

/** Returns the viewed state of each file by its path. */
function readState(): Record<string, string> {
  const { files } = JSON.parse(readFileSync(statePath, 'utf8')) as {
    files: ChangedFile[];
  };

  return Object.fromEntries(
    files.map(file => [file.path, file.viewerViewedState]),
  );
}

/** Returns every call the stand-in gh received, with the token it carried. */
function calls(): { args: string[]; token: string | null }[] {
  return readFileSync(logPath, 'utf8')
    .split('\n')
    .filter(line => line !== '')
    .map(line => JSON.parse(line));
}

function mutations(of = calls()): { args: string[] }[] {
  return of.filter(call =>
    call.args.some(arg => arg.startsWith('query=mutation')),
  );
}

function markedPaths(call: { args: string[] }): string[] {
  return call.args
    .filter(arg => /^path\d+=/.test(arg))
    .map(arg => arg.slice(arg.indexOf('=') + 1));
}

/** Runs the script with the stand-in gh first on the path and the user's token in the environment. */
function run(args: string[]): {
  status: number | null;
  stdout: string;
  stderr: string;
} {
  const result = spawnSync(process.execPath, [script, ...args], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${fakeGh}${delimiter}${process.env.PATH}`,
      XDG_CONFIG_HOME: configHome,
      GH_TOKEN: 'user-token',
      FAKE_GH_STATE: statePath,
      FAKE_GH_LOG: logPath,
    },
  });

  return {
    status: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
  };
}

function report(name: string, actual: unknown, expected: unknown): number {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);

  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);

  if (!ok) {
    console.log(
      `  expected ${JSON.stringify(expected)}\n  actual   ${JSON.stringify(actual)}`,
    );
  }

  return ok ? 0 : 1;
}
