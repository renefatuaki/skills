#!/usr/bin/env node

// Reads the Ticket and Feature playbooks and fails when one lets a runner build infrastructure or a large change without a plan and a line budget.
// Runs the measurement command each playbook names in throwaway git repositories, each with a bare origin, and compares the lines it counts with the lines the change holds.

import { execFileSync, spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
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
  'the line budget and the base SHA of step 7 when step 7 wrote a plan';

const FEATURE_BRIEF =
  'The brief names the line budget and the base SHA of step 2 when step 2 wrote a plan.';

const BUDGET_STOP =
  'reaches 150 % of the budget, and reports the diff and what is left instead of continuing.';

const MAIN_THREAD_MEASURES =
  'After it integrates each diff, the main thread measures and stops the same way.';

const GO_ON =
  'When the operator says go on, the budget becomes the diff plus the lines the report expects for what is left, unless the operator names another.';

const PLAN_ON_ISSUE =
  'Post the plan on the issue, in the design comment when there is one.';

const BUDGET_ON_ISSUE =
  'Post the new budget on the issue. An auto run goes to step 13 as Blocked, and its comment proposes that budget.';

const RESUME_BUDGET =
  "Step 7 keeps a design and a plan the issue's comments already hold, with the newest budget and base SHA they name,";

const REBASE_BASE_SHA =
  'When the issue holds a plan, post `git merge-base HEAD origin/<base>` after the rebase as its new base SHA.';

const NO_RELEASE =
  'For an app that has no release, write no migration or compatibility code for older installs.';

/** Matches the measurement command a playbook names in a code span. */
const MEASUREMENT = /insertions plus deletions that `([^`]+)` prints/;

/** Matches the command whose output the plan records as its base SHA. */
const BASE_SHA = /base SHA, the commit that `([^`]+)` prints/;

/** Matches the pathspec a playbook adds for each untracked file that is not part of the change. */
const OUTSIDE_THE_CHANGE =
  /one more `([^`]+)` leaves out each other generated file and each untracked file that is not part of the change/;

const SCRATCH_OUTSIDE =
  'A builder writes its scratch files outside the worktree.';

/** Records the base of a branch as a playbook's plan does, before the change is built. */
type Plan = (cwd: string, base?: string) => void;

/** Holds every throwaway repository, and an empty global git config so the user's own config never reaches git. */
const scratch = realpathSync(mkdtempSync(join(tmpdir(), 'size-budget-')));
const gitConfig = join(scratch, 'gitconfig');

writeFileSync(gitConfig, '');

const GIT_ENV = {
  ...process.env,
  GIT_CONFIG_GLOBAL: gitConfig,
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_AUTHOR_NAME: 'Test',
  GIT_AUTHOR_EMAIL: 'test@example.com',
  GIT_COMMITTER_NAME: 'Test',
  GIT_COMMITTER_EMAIL: 'test@example.com',
};

const CASES: { name: string; failures: () => string[] }[] = [
  {
    name: 'Given the Ticket and Feature playbooks, when a change touches infrastructure or expects a diff above 300 lines, then each names that threshold and the three plan items',
    failures: () => missing([TICKET, FEATURE], [THRESHOLD, PLAN_ITEMS]),
  },
  {
    name: 'Given a bug or refactoring ticket that changes infrastructure or expects a diff above 300 lines, when step 7 runs without the architect skill, then it still ends with the plan',
    failures: () =>
      missing(
        [TICKET],
        [
          `Whatever its label, when the ticket ${THRESHOLD}, step 7 also ends with ${PLAN_ITEMS}`,
        ],
      ),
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
    name: 'Given a branch of 40 lines of code and the lockfiles of npm, pnpm, Yarn, Cargo, Terraform and Swift, when the measurement runs, then it counts the 40 lines of code',
    failures: () =>
      miscounts([TICKET, FEATURE], 40, () => {
        const clone = branchOffDev();

        writeLines(clone, 'feature.txt', 40);
        writeLines(clone, 'pnpm-lock.yaml', 315);
        writeLines(clone, 'package-lock.json', 100);
        mkdirSync(join(clone, 'packages', 'app'), { recursive: true });
        writeLines(clone, 'packages/app/yarn.lock', 50);
        writeLines(clone, 'Cargo.lock', 25);
        writeLines(clone, '.terraform.lock.hcl', 30);
        writeLines(clone, 'Package.resolved', 20);

        return clone;
      }),
  },
  {
    name: 'Given a ticket worktree with a staged change of 10 lines and an untracked file of 20 lines, when the measurement runs, then it counts 30 lines and git status reads as before',
    failures: () =>
      [TICKET, FEATURE].flatMap(path => {
        const worktree = join(mkdtempSync(join(scratch, 'ticket-')), 'ticket');

        git(branchOffDev(), 'worktree', 'add', '--quiet', worktree, 'HEAD');
        writeLines(worktree, 'app.txt', 60);
        git(worktree, 'add', 'app.txt');
        writeLines(worktree, 'criterion.txt', 20);

        const before = git(worktree, 'status', '--porcelain');
        const miscounted = miscounts([path], 30, () => worktree);
        const after = git(worktree, 'status', '--porcelain');

        return after === before
          ? miscounted
          : [
              ...miscounted,
              `${path} changes git status from ${JSON.stringify(before)} to ${JSON.stringify(after)}`,
            ];
      }),
  },
  {
    name: 'Given criteria built in parallel, when the main thread integrates each diff, then it measures the whole change and stops at 150 % of the budget the same way',
    failures: () => missing([TICKET, FEATURE], [MAIN_THREAD_MEASURES]),
  },
  {
    name: 'Given a builder stopped at 150 % of the budget, when the operator says go on, then the budget becomes the diff plus what is left, and a resumed Ticket run reads the plan and the newest budget from the issue',
    failures: () => [
      ...missing([TICKET, FEATURE], [GO_ON]),
      ...missing(
        [TICKET],
        [PLAN_ON_ISSUE, BUDGET_ON_ISSUE, RESUME_BUDGET, REBASE_BASE_SHA],
      ),
    ],
  },
  {
    name: 'Given an app that has no release, when a runner builds a change, then the Ticket and Feature playbooks tell it to write no migration or compatibility code for older installs',
    failures: () => missing([TICKET, FEATURE], [NO_RELEASE]),
  },
  {
    name: 'Given a branch of 40 lines and 500 lines that land on its base after it branched off, when the measurement runs, then it counts the 40 lines of the branch',
    failures: () =>
      miscounts([TICKET, FEATURE], 40, plan => {
        const clone = branchOffDev();

        plan(clone);
        landOnDev(clone, 'other.txt', 500);
        writeLines(clone, 'feature.txt', 40);

        return clone;
      }),
  },
  {
    name: 'Given a unit of 250 lines already committed on the branch, when the next unit of 250 lines is measured, then the Ticket and Feature playbooks count both units with one command',
    failures: () => [
      ...(MEASUREMENT.exec(read(TICKET))?.[1] ===
      MEASUREMENT.exec(read(FEATURE))?.[1]
        ? []
        : [`${TICKET} and ${FEATURE} name different measurement commands`]),
      ...miscounts([TICKET, FEATURE], 500, () => {
        const clone = branchOffDev();

        writeLines(clone, 'unit1.txt', 250);
        git(clone, 'add', '.');
        git(clone, 'commit', '--quiet', '--message', 'feat: unit 1');
        writeLines(clone, 'unit2.txt', 250);

        return clone;
      }),
    ],
  },
  {
    name: 'Given a ticket stacked on a base branch of 50 lines, when the base merges into dev and its branch is pruned before the ticket measures its 100 lines, then the measurement counts the 100 lines',
    failures: () =>
      miscounts([TICKET, FEATURE], 100, plan => {
        const clone = branchOffDev();

        writeLines(clone, 'base.txt', 50);
        git(clone, 'add', '.');
        git(clone, 'commit', '--quiet', '--message', 'feat: base');
        git(clone, 'push', '--quiet', 'origin', 'HEAD:feat/0-base');
        git(clone, 'fetch', '--quiet', 'origin');
        git(
          clone,
          'switch',
          '--quiet',
          '--create',
          'feat/2-x',
          'origin/feat/0-base',
        );

        plan(clone, 'feat/0-base');
        writeLines(clone, 'feature.txt', 100);
        squashIntoDevAndPrune(clone, 'feat/0-base');

        return clone;
      }),
  },
  {
    name: 'Given a branch with a new file of 20 lines and an untracked file of 30 lines that is not part of the change, when the measurement runs with the pathspec the playbooks name for it, then it counts the 20 lines and builders keep scratch files outside the worktree',
    failures: () => [
      ...missing([TICKET, FEATURE], [SCRATCH_OUTSIDE]),
      ...[TICKET, FEATURE].flatMap(path => {
        const pathspec = OUTSIDE_THE_CHANGE.exec(read(path))?.[1] ?? '';

        return miscounts(
          [path],
          20,
          () => {
            const clone = branchOffDev();

            writeLines(clone, 'criterion.txt', 20);
            writeLines(clone, 'scratch-repro.sh', 30);

            return clone;
          },
          pathspec.replace('<path>', 'scratch-repro.sh'),
        );
      }),
    ],
  },
  {
    name: 'Given a main checkout with 30 new lines at its top, 10 in a subfolder and a lockfile at its top, when the measurement runs from the subfolder, then it counts the 40 lines',
    failures: () =>
      miscounts([TICKET, FEATURE], 40, () => {
        const clone = branchOffDev();

        mkdirSync(join(clone, 'sub'));
        writeLines(clone, 'feature.txt', 30);
        writeLines(clone, 'sub/feature.txt', 10);
        writeLines(clone, 'pnpm-lock.yaml', 25);

        return join(clone, 'sub');
      }),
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

/** Runs the base SHA and measurement commands of each playbook in a repository of its own and names each playbook whose count differs from the expected lines. */
function miscounts(
  paths: string[],
  expected: number,
  repository: (plan: Plan) => string,
  extraPathspec = '',
): string[] {
  return paths.flatMap(path => {
    const text = read(path);
    const command = MEASUREMENT.exec(text)?.[1];

    if (command === undefined) {
      return [`${path} names no measurement command`];
    }

    const recorded = { base: '', sha: '', error: '' };

    const plan: Plan = (cwd, base = 'dev') => {
      const baseCommand = BASE_SHA.exec(text)?.[1] ?? 'true';
      const run = shell(cwd, baseCommand.replaceAll('<base>', base));

      recorded.base = base;
      recorded.sha = run.stdout.trim();
      recorded.error = run.status === 0 ? '' : run.stderr.trim();
    };

    const cwd = repository(plan);

    if (recorded.base === '') {
      plan(cwd);
    }

    if (recorded.error !== '') {
      return [`${path} base SHA command fails: ${recorded.error}`];
    }

    const { status, stdout, stderr } = shell(
      cwd,
      `${command} ${extraPathspec}`
        .replaceAll('<base>', recorded.base)
        .replaceAll('<sha>', recorded.sha),
    );

    if (status !== 0) {
      return [`${path} measurement exits ${status}: ${stderr.trim()}`];
    }

    const counted = changedLines(stdout);

    return counted === expected
      ? []
      : [`${path} counts ${counted} lines, the change holds ${expected}`];
  });
}

function shell(cwd: string, command: string) {
  return spawnSync('/bin/sh', ['-c', command], {
    cwd,
    encoding: 'utf8',
    env: GIT_ENV,
  });
}

/** Adds the insertions and deletions of a `git diff --shortstat` line. */
function changedLines(shortstat: string): number {
  return [...shortstat.matchAll(/(\d+) (?:insertion|deletion)/g)].reduce(
    (sum, [, count]) => sum + Number(count),
    0,
  );
}

/** Creates an origin whose `dev` holds one commit and a clone on a branch off `origin/dev`, and returns the clone. */
function branchOffDev(): string {
  const folder = mkdtempSync(join(scratch, 'repository-'));
  const origin = join(folder, 'origin.git');
  const clone = join(folder, 'clone');

  git(folder, 'init', '--quiet', '--bare', '--initial-branch=dev', origin);
  git(folder, 'init', '--quiet', '--initial-branch=dev', clone);
  git(clone, 'remote', 'add', 'origin', origin);
  writeLines(clone, 'app.txt', 50);
  git(clone, 'add', '.');
  git(clone, 'commit', '--quiet', '--message', 'init');
  git(clone, 'push', '--quiet', 'origin', 'dev');
  git(clone, 'switch', '--quiet', '--create', 'feat/1-x', 'origin/dev');

  return clone;
}

/** Pushes a commit of another branch onto `origin/dev` and fetches it, as when another pull request merges. */
function landOnDev(clone: string, file: string, count: number): void {
  const other = mkdtempSync(join(scratch, 'other-'));

  git(clone, 'worktree', 'add', '--quiet', '--detach', other, 'origin/dev');
  writeLines(other, file, count);
  git(other, 'add', '.');
  git(other, 'commit', '--quiet', '--message', 'other');
  git(other, 'push', '--quiet', 'origin', 'HEAD:dev');
  git(clone, 'fetch', '--quiet', 'origin');
}

/** Squashes a base branch into `origin/dev`, deletes it on the origin and prunes it, as when its pull request merges. */
function squashIntoDevAndPrune(clone: string, base: string): void {
  const other = mkdtempSync(join(scratch, 'merge-'));

  git(clone, 'worktree', 'add', '--quiet', '--detach', other, 'origin/dev');
  git(other, 'merge', '--quiet', '--squash', `origin/${base}`);
  git(other, 'commit', '--quiet', '--message', `${base} (#1)`);
  git(other, 'push', '--quiet', 'origin', 'HEAD:dev', `:${base}`);
  git(clone, 'fetch', '--quiet', '--prune', 'origin');
}

function writeLines(folder: string, file: string, count: number): void {
  const lines = Array.from({ length: count }, (_, index) => `line ${index}`);

  writeFileSync(join(folder, file), `${lines.join('\n')}\n`);
}

function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: GIT_ENV,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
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

rmSync(scratch, { recursive: true, force: true });

process.exit(failed === 0 ? 0 : 1);
