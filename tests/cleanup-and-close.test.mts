#!/usr/bin/env node

// Reads the texts of the cleanup-merged and next-steps skills and fails when prose cannot reach the cleanup or a session ends without a verdict on closing it.

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const CLEANUP_MERGED = 'plugins/forge/skills/github/cleanup-merged/SKILL.md';

const NEXT_STEPS = 'plugins/forge/skills/github/next-steps/SKILL.md';

/** Phrases the operator types after a merge, which the description names so the skill loads without its slash command. */
const CLEANUP_PHRASES = ['räum auf', 'gemergt', 'clean up'];

/** Phrases of the rule that ends the reply of next-steps with a verdict on closing the session. */
const CLOSE_VERDICT = [
  'The last line says whether the session can be closed',
  'what blocks it',
];

const CASES: { name: string; failures: () => string[] }[] = [
  {
    name: 'Given the operator writes "räum auf", "gemergt" or "clean up", when Claude picks a skill, then cleanup-merged loads without the slash command',
    failures: () => {
      const frontmatter = read(CLEANUP_MERGED).split('---')[1];
      const description =
        /^description: (.*)$/m.exec(frontmatter)?.[1].toLowerCase() ?? '';

      return [
        ...(frontmatter.includes('disable-model-invocation')
          ? [`${CLEANUP_MERGED} still sets disable-model-invocation`]
          : []),
        ...CLEANUP_PHRASES.filter(phrase => !description.includes(phrase)).map(
          phrase => `the description of ${CLEANUP_MERGED} lacks "${phrase}"`,
        ),
      ];
    },
  },
  {
    name: 'Given pull requests merged into dev, when next-steps runs, then it closes their issues and sets them to Done before it lists what is open',
    failures: () => {
      const steps = read(NEXT_STEPS).split('## Steps')[1];
      const cleanup = steps.indexOf(
        'Call the Skill tool with `forge:cleanup-merged` on every run',
      );

      const listing = steps.indexOf('scripts/next-steps.mts');

      return cleanup !== -1 && cleanup < listing
        ? []
        : [`${NEXT_STEPS} lists before it runs the cleanup-merged skill`];
    },
  },
  {
    name: 'Given next-steps showed what is open, when its reply ends, then the last line says whether the session can be closed and what blocks it if not',
    failures: () => {
      const listStep = read(NEXT_STEPS)
        .split('\n')
        .find(line => line.includes('**Show the list.**'));

      return CLOSE_VERDICT.filter(phrase => !listStep?.includes(phrase)).map(
        phrase => `the list step of ${NEXT_STEPS} lacks "${phrase}"`,
      );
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
