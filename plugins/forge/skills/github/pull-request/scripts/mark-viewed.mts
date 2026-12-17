#!/usr/bin/env node

// Marks the changed files of a pull request that need no review as viewed for the user that gh is logged in as, and prints as JSON the marked files and the files left for review.

import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';

import { isSkippable } from './file-categories.mts';

/** A changed file of the pull request, where DISMISSED means it changed since the user viewed it. */
type ChangedFile = {
  path: string;
  viewerViewedState: 'VIEWED' | 'UNVIEWED' | 'DISMISSED';
};

/** A page of the files query as `gh api graphql --paginate --slurp` returns it. */
type FilesPage = {
  data: { node: { files: { nodes: ChangedFile[] } } };
};

const USAGE =
  'usage: mark-viewed.mts <number-or-url> [--also <path>]... [--repo <owner>/<repo>]';

const FILES_QUERY = `query($id: ID!, $endCursor: String) {
  node(id: $id) {
    ... on PullRequest {
      files(first: 100, after: $endCursor) {
        nodes { path viewerViewedState }
        pageInfo { hasNextPage endCursor }
      }
    }
  }
}`;

// 1. Read the pull request and the paths the agent adds from the command line.
// https://nodejs.org/api/util.md#utilparseargsconfig
const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    also: { type: 'string', multiple: true, default: [] },
    repo: { type: 'string' },
  },
});

if (positionals.length !== 1) {
  fail(USAGE);
}

const repository = values.repo === undefined ? [] : ['--repo', values.repo];

// 2. Find the node id of the pull request, which gh resolves from a number or a URL.
// https://cli.github.com/manual/gh_pr_view
const { id } = JSON.parse(
  gh(['pr', 'view', positionals[0], ...repository, '--json', 'id']),
) as { id: string };

// 3. Read every changed file with its viewed state for the user.
// https://docs.github.com/en/graphql/reference/pulls.md#object-pullrequestchangedfile
const pages = JSON.parse(
  gh([
    'api',
    'graphql',
    '--paginate',
    '--slurp',
    '-f',
    `query=${FILES_QUERY}`,
    '-f',
    `id=${id}`,
  ]),
) as FilesPage[];

const files = pages.flatMap(page => page.data.node.files.nodes);

// 4. Stop before marking anything when the agent adds a path the pull request does not change.
const changed = new Set(files.map(file => file.path));
const unknown = values.also.filter(path => !changed.has(path));

if (unknown.length > 0) {
  fail(`The pull request changes no file ${unknown.join(', ')}.`);
}

// 5. Mark the skippable and the added files that are not viewed yet, in one request.
// https://docs.github.com/en/graphql/reference/pulls.md#mutation-markfileasviewed
const also = new Set(values.also);
const toView = files.filter(
  file => also.has(file.path) || isSkippable(file.path),
);

const unviewed = toView.filter(file => file.viewerViewedState !== 'VIEWED');

if (unviewed.length > 0) {
  gh([
    'api',
    'graphql',
    '-f',
    `query=${markMutation(unviewed.length)}`,
    '-f',
    `id=${id}`,
    ...unviewed.flatMap((file, index) => ['-f', `path${index}=${file.path}`]),
  ]);
}

// 6. Print every file once, as marked or left for review.
console.log(
  JSON.stringify(
    {
      marked: toView.map(file => file.path),
      review: files
        .filter(file => !toView.includes(file))
        .map(file => file.path),
    },
    null,
    2,
  ),
);

/** Writes one aliased markFileAsViewed per path, so a single request marks them all. */
function markMutation(count: number): string {
  const indices = [...Array(count).keys()];
  const variables = indices.map(index => `$path${index}: String!`).join(', ');
  const fields = indices.map(
    index =>
      `file${index}: markFileAsViewed(input: { pullRequestId: $id, path: $path${index} }) { clientMutationId }`,
  );

  return `mutation($id: ID!, ${variables}) {\n  ${fields.join('\n  ')}\n}`;
}

/**
 * Runs gh with the user's own login and returns its stdout, while its stderr goes straight to the terminal.
 * @see {@link https://nodejs.org/api/child_process.md#child_processexecfilesyncfile-args-options | Node.js, child_process.execFileSync}
 */
function gh(args: string[]): string {
  return execFileSync('gh', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  });
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}
