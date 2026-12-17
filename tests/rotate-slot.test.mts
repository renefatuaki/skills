#!/usr/bin/env node

// Runs the rotate-slot script in sequences of calls against a fresh state file and compares each output and exit code with the expected ones.

import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const script = join(
  root,
  'plugins',
  'forge',
  'skills',
  'workflow',
  'engineering',
  'scripts',
  'rotate-slot.mts',
);

const CODEX = 'codex:astra/xhigh';
const ANTIGRAVITY = 'antigravity:neon/xhigh~';

/** What one call prints on stdout and the code it exits with. */
type Result = {
  stdout: string;
  status: number | null;
};

/** A case starts from a state file holding `state`, or none, then makes each call in order. */
const CASES: {
  name: string;
  state: string | null;
  calls: { args: string[]; expected: Result }[];
}[] = [
  {
    name: 'the families alternate over several calls',
    state: null,
    calls: [CODEX, ANTIGRAVITY, CODEX, ANTIGRAVITY].map(stdout => ({
      args: [CODEX, ANTIGRAVITY],
      expected: { stdout, status: 0 },
    })),
  },
  {
    name: 'the alternation holds across entries in another order',
    state: null,
    calls: [
      { args: [CODEX, ANTIGRAVITY], expected: { stdout: CODEX, status: 0 } },
      {
        args: ['codex:sol/high', 'antigravity:argon/high'],
        expected: { stdout: 'antigravity:argon/high', status: 0 },
      },
      { args: [ANTIGRAVITY, CODEX], expected: { stdout: CODEX, status: 0 } },
    ],
  },
  {
    name: 'a state file naming the family of the first alternative',
    state: '{"last":"codex"}',
    calls: [
      {
        args: [CODEX, ANTIGRAVITY],
        expected: { stdout: ANTIGRAVITY, status: 0 },
      },
    ],
  },
  {
    name: 'an unreadable state file means the first alternative',
    state: 'not json',
    calls: [
      {
        args: [ANTIGRAVITY, CODEX],
        expected: { stdout: ANTIGRAVITY, status: 0 },
      },
      { args: [ANTIGRAVITY, CODEX], expected: { stdout: CODEX, status: 0 } },
    ],
  },
  {
    name: 'a single-family list always runs its first alternative',
    state: '{"last":"codex"}',
    calls: [1, 2].map(() => ({
      args: [CODEX, 'codex:sol/high'],
      expected: { stdout: CODEX, status: 0 },
    })),
  },
  {
    name: 'a single alternative',
    state: null,
    calls: [{ args: [CODEX], expected: { stdout: '', status: 1 } }],
  },
  {
    name: 'an alternative of another family',
    state: null,
    calls: [
      { args: [CODEX, 'opus/high'], expected: { stdout: '', status: 1 } },
    ],
  },
];

const scratch = mkdtempSync(join(tmpdir(), 'rotate-slot-'));
let failures = 0;

for (const [index, { name, state, calls }] of CASES.entries()) {
  const statePath = join(scratch, `${index}`, 'rotate-slot.json');

  if (state !== null) {
    mkdirSync(dirname(statePath));
    writeFileSync(statePath, state);
  }

  const actual = calls.map(({ args }) =>
    run(args, { FORGE_ROTATE_SLOT_STATE: statePath }),
  );

  report(
    name,
    calls.map(({ expected }) => expected),
    actual,
  );
}

const home = join(scratch, 'home');
const homeResults = [1, 2].map(() => run([CODEX, ANTIGRAVITY], { HOME: home }));

report(
  'without the override the state lives under the home folder',
  [
    { stdout: CODEX, status: 0 },
    { stdout: ANTIGRAVITY, status: 0 },
  ],
  homeResults,
  existsSync(join(home, '.claude', 'forge', 'rotate-slot.json')),
);

rmSync(scratch, { recursive: true });

console.log(failures === 0 ? 'All cases pass.' : `${failures} case(s) failed.`);

process.exit(failures === 0 ? 0 : 1);

/** Prints PASS or FAIL for a case and counts a failure. */
function report(
  name: string,
  expected: Result[],
  actual: Result[],
  stateWritten = true,
): void {
  const ok =
    stateWritten && JSON.stringify(actual) === JSON.stringify(expected);

  if (!ok) {
    failures++;
  }

  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);

  if (!ok) {
    console.log(
      `  expected ${JSON.stringify(expected)}\n  actual   ${JSON.stringify(actual)}`,
    );
  }
}

/** Starts the script with the environment of the call, whose state override decides which file it reads and writes. */
function run(args: string[], env: Record<string, string>): Result {
  const { FORGE_ROTATE_SLOT_STATE: _, ...inherited } = process.env;
  const result = spawnSync(process.execPath, [script, ...args], {
    encoding: 'utf8',
    env: { ...inherited, HOME: join(scratch, 'no-home'), ...env },
  });

  return { stdout: result.stdout.trim(), status: result.status };
}
