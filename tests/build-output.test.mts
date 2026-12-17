#!/usr/bin/env node

// Reads the skill texts and fails when one lets a build write its output outside the worktree it builds.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const ENGINEERING = 'plugins/forge/skills/workflow/engineering';

const VERIFICATION_GENERATOR =
  'plugins/forge/skills/verification/create-verification-skill/SKILL.md';

const OUTPUT_RULE =
  'A build writes its output only into the worktree it builds';

/** Matches a scratchpad or temporary folder, which the session's scratchpad lives in. */
const SCRATCH_FOLDER = /scratchpad|\/tmp\b|TMPDIR/i;

/** Matches a build instruction or an Xcode build folder. */
const BUILD = /\bbuild(s|ing)?\b|DerivedData|xcodebuild/i;

const DERIVED_DATA_PATH = /-derivedDataPath\s+(\S+)/g;

const skillTexts = execFileSync(
  'git',
  ['ls-files', ':(glob)plugins/*/skills/**/*.md'],
  { cwd: root, encoding: 'utf8' },
)
  .split('\n')
  .filter(Boolean);

const IGNORE_CHECK = '`git check-ignore -q ';

const LOCAL_EXCLUDE = '`$(git rev-parse --git-common-dir)/info/exclude`';

/** Matches the ignore check run in the worktree itself or through `git -C <worktree>`. */
const ANY_IGNORE_CHECK = /`git (-C \S+ )?check-ignore -q /;

/** Matches the local exclude file read in the worktree itself or through `git -C <worktree>` as an absolute path. */
const ANY_LOCAL_EXCLUDE =
  /`\$\(git (-C \S+ rev-parse --path-format=absolute|rev-parse) --git-common-dir\)\/info\/exclude`/;

const DISK_CHECK = 'Before a build, run `df -h ';

const DISK_LIMIT =
  'With less than 20 GB free under `Avail`, do not start the build and report the shortage instead.';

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
  {
    name: 'Given a repository whose .gitignore does not ignore the build folder, when an agent builds into the worktree, then it adds the folder to the local exclude file so the worktree stays clean for git worktree remove',
    failures: () =>
      skillTexts
        .filter(path => read(path).includes(OUTPUT_RULE))
        .filter(path => {
          const text = read(path);

          return !ANY_IGNORE_CHECK.test(text) || !ANY_LOCAL_EXCLUDE.test(text);
        })
        .map(
          path =>
            `${path} builds into the worktree without adding an unignored build folder to ${LOCAL_EXCLUDE}`,
        ),
  },
  {
    name: 'Given pull-request-review checks out in place, when it builds, then the build keeps its default location and only the worktree route builds into the folder it tests',
    failures: () => {
      const path = 'plugins/forge/skills/github/pull-request-review/SKILL.md';
      const text = read(path);

      return [
        ...(text.includes('`<folder>/DerivedData`')
          ? [
              `${path} builds into <folder>/DerivedData, the main checkout when it tests in place`,
            ]
          : []),
        ...(text.includes(
          'In a worktree, a build writes its output only into it, Xcode into `<path>/DerivedData`',
        )
          ? []
          : [
              `${path} does not send the worktree build into <path>/DerivedData`,
            ]),
        ...(text.includes(
          'After a checkout in place, a build keeps its default location',
        )
          ? []
          : [
              `${path} does not keep the default build location after a checkout in place`,
            ]),
      ];
    },
  },
  {
    name: 'Given every skill and playbook, when an agent reads where to build, then none tells it to build into the scratchpad',
    failures: () =>
      skillTexts.flatMap(path =>
        read(path)
          .split('\n')
          .flatMap((line, index) => {
            const location = `${path}:${index + 1}`;
            const outsidePaths = [...line.matchAll(DERIVED_DATA_PATH)]
              .map(([, folder]) => folder)
              .filter(folder => !folder.startsWith('<worktree>/'));

            return [
              ...(SCRATCH_FOLDER.test(line) && BUILD.test(line)
                ? [`${location} builds into a scratch folder`]
                : []),
              ...outsidePaths.map(
                folder => `${location} builds into ${folder}, not the worktree`,
              ),
            ];
          }),
      ),
  },
  {
    name: 'Given cleanup-merged and the Worktree cleanup playbook, when they free the build output, then they do it through git worktree remove, with no rm -rf',
    failures: () =>
      [
        'plugins/forge/skills/github/cleanup-merged/SKILL.md',
        `${ENGINEERING}/playbooks/worktree-cleanup.md`,
      ].flatMap(path => {
        const text = read(path);

        return [
          ...(text.includes('`git worktree remove --force')
            ? []
            : [
                `${path} does not free the build output with git worktree remove`,
              ]),
          ...(text.includes('rm -rf') ? [`${path} names rm -rf`] : []),
        ];
      }),
  },
  {
    name: 'Given a skill or playbook that builds, when an agent is about to build, then it checks free disk space and reports a shortage instead of starting when less than 20 GB are free',
    failures: () =>
      [
        `${ENGINEERING}/playbooks/ticket.md`,
        `${ENGINEERING}/playbooks/feature.md`,
        `${ENGINEERING}/worker.md`,
        'plugins/forge/skills/github/pull-request/SKILL.md',
        'plugins/forge/skills/github/pull-request-review/SKILL.md',
        VERIFICATION_GENERATOR,
      ]
        .filter(path => {
          const text = read(path);

          return !text.includes(DISK_CHECK) || !text.includes(DISK_LIMIT);
        })
        .map(path => `${path} builds without checking for 20 GB of free disk`),
  },
  {
    name: 'Given create-verification-skill writes a verify-<app> skill, when its script builds, then it derives the output folder from git rev-parse --show-toplevel and keeps that folder out of git status',
    failures: () => {
      const text = read(VERIFICATION_GENERATOR);

      return [
        '`git rev-parse --show-toplevel`',
        '`<toplevel>/DerivedData`',
        IGNORE_CHECK,
        LOCAL_EXCLUDE,
      ]
        .filter(phrase => !text.includes(phrase))
        .map(phrase => `${VERIFICATION_GENERATOR} lacks ${phrase}`);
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
