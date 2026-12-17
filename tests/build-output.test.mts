#!/usr/bin/env node

// Reads the skill texts and fails when one lets a build write its output outside the worktree it builds.

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const ENGINEERING = 'plugins/forge/skills/workflow/engineering';

const OUTPUT_RULE =
  'A build writes its output only into the worktree it builds';

const CASES: { name: string; failures: () => string[] }[] = [
  {
    name: 'Given the Ticket playbook, the Feature playbook and the worker brief, when an agent builds, then each names <worktree>/DerivedData or the build folder of the stack as the only build output path',
    failures: () =>
      [
        `${ENGINEERING}/playbooks/ticket.md`,
        `${ENGINEERING}/playbooks/feature.md`,
        `${ENGINEERING}/worker.md`,
      ]
        .filter(path => {
          const text = read(path);

          return (
            !text.includes(OUTPUT_RULE) ||
            !text.includes('`<worktree>/DerivedData`')
          );
        })
        .map(
          path => `${path} lacks "${OUTPUT_RULE}" with <worktree>/DerivedData`,
        ),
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
