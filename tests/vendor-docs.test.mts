#!/usr/bin/env node

// Reads the core of the engineering skill and fails when a platform or vendor claim can reach the operator from memory.

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const CORE = 'plugins/forge/skills/workflow/engineering/references/core.md';

const DOCS_RULE =
  'A platform or vendor API, service or tool the task touches → read its official documentation, at its latest stable version, before the first design or answer.';

const LINK_RULE =
  'A claim about a platform or vendor API, a vendor recommendation, a menu path or a command carries the link of the official page it was read from, or the label "not looked up".';

const DEVIATION_RULE =
  "A reply that recommends an approach for a platform or vendor API links the page it follows and names a deviation from the vendor's recommendation in its first line.";

const COMMAND_RULE =
  'A command or menu path handed to the operator was run or checked against its official page first, and holds no placeholder.';

const core = readFileSync(join(root, CORE), 'utf8');

const replyStart = core.indexOf('## Writing the reply');

const replySection = core.slice(replyStart, core.indexOf('\n## ', replyStart));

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
  {
    name: "Given a reply that recommends an approach for a platform or vendor API, when the agent writes it, then it links the page it follows or labels the claim not looked up, and names a deviation from the vendor's recommendation in its first line",
    failures: () =>
      [LINK_RULE, DEVIATION_RULE]
        .filter(rule => !replySection.includes(rule))
        .map(rule => `Writing the reply in ${CORE} lacks "${rule}"`),
  },
  {
    name: 'Given a command or menu path handed to the operator, when the agent writes the reply, then it was run or checked first and holds no placeholder',
    failures: () =>
      replySection.includes(COMMAND_RULE)
        ? []
        : [`Writing the reply in ${CORE} lacks "${COMMAND_RULE}"`],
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
