#!/usr/bin/env node

// Reads the Ticket and Feature playbooks and fails when one lets a runner build infrastructure or a large change without a plan and a line budget.

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const PLAYBOOKS = 'plugins/forge/skills/workflow/engineering/playbooks';

const TICKET = `${PLAYBOOKS}/ticket.md`;

const FEATURE = `${PLAYBOOKS}/feature.md`;

const THRESHOLD =
  'changes infrastructure, such as CI, a deployment or cloud resources, or expects a diff above 300 lines';

const PLAN_ITEMS =
  'a plan of three items: the files it touches, a line budget and one sentence on how the operator maintains the result.';

const PLAN_INTERACTIVE =
  'An interactive run puts the plan to the operator through AskUserQuestion before any code.';

const PLAN_AUTO = 'An auto run asks nothing and puts the plan in its report.';

const TICKET_BRIEF =
  'the line budget of step 7 and the base when step 7 wrote a plan';

const FEATURE_BRIEF =
  'The brief names the line budget of step 2 when step 2 wrote a plan.';

const BUDGET_STOP =
  'reaches 150 % of the budget, and reports the diff and what is left instead of continuing.';

const NO_RELEASE =
  'For an app that has no release, write no migration or compatibility code for older installs.';

const CASES: { name: string; failures: () => string[] }[] = [
  {
    name: 'Given the Ticket and Feature playbooks, when a change touches infrastructure or expects a diff above 300 lines, then each names that threshold and the three plan items',
    failures: () => missing([TICKET, FEATURE], [THRESHOLD, PLAN_ITEMS]),
  },
  {
    name: 'Given a plan, when the run is interactive, then the plan goes out through AskUserQuestion, and when the run is auto, then it goes into the report',
    failures: () => missing([TICKET, FEATURE], [PLAN_INTERACTIVE, PLAN_AUTO]),
  },
  {
    name: 'Given a plan, when a runner gets its brief, then the brief names the line budget, and when its diff reaches 150 % of the budget, then the runner stops and reports',
    failures: () => [
      ...missing([TICKET], [TICKET_BRIEF, BUDGET_STOP]),
      ...missing([FEATURE], [FEATURE_BRIEF, BUDGET_STOP]),
    ],
  },
  {
    name: 'Given an app that has no release, when a runner builds a change, then the Ticket and Feature playbooks tell it to write no migration or compatibility code for older installs',
    failures: () => missing([TICKET, FEATURE], [NO_RELEASE]),
  },
];

function read(path: string): string {
  return readFileSync(join(root, path), 'utf8');
}

function missing(paths: string[], phrases: string[]): string[] {
  return paths.flatMap(path => {
    const text = read(path);

    return phrases
      .filter(phrase => !text.includes(phrase))
      .map(phrase => `${path} lacks "${phrase}"`);
  });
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
