#!/usr/bin/env node

// Reads the core of the engineering skill and fails when a platform or vendor claim can reach the operator from memory.

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const CORE = 'plugins/forge/skills/workflow/engineering/references/core.md';

const DOCS_RULE =
  'A platform or vendor API, service or tool the task touches → read its official documentation, at its latest stable version, before the first design or answer.';

const core = readFileSync(join(root, CORE), 'utf8');

const CASES: { name: string; failures: () => string[] }[] = [
  {
    name: 'Given a task that touches a platform or vendor API, when the agent loads the core, then one rule has it read the official documentation before the first design',
    failures: () => {
      const count = core.split('official documentation').length - 1;

      return [
        ...(core.includes(DOCS_RULE) ? [] : [`${CORE} lacks "${DOCS_RULE}"`]),
        ...(count === 1
          ? []
          : [
              `${CORE} names the official documentation ${count} times, not in one rule`,
            ]),
      ];
    },
  },
];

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
