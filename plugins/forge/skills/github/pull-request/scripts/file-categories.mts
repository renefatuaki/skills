// Sorts the changed files of a pull request by path into the files the reviewer reads and the files the mark-viewed script marks as viewed.

import { matchesGlob } from 'node:path';

/** A kind of changed file, found by its path. */
export type Category = {
  readonly name: string;
  /** Whether the reviewer never reads a file of this kind, so it is marked as viewed. */
  readonly isSkippable: boolean;
  readonly patterns: readonly string[];
};

/**
 * The categories in order, where the first whose pattern matches a path wins, and a path that none matches stays for review.
 * @see {@link https://nodejs.org/api/path.md#pathmatchesglobpath-pattern | Node.js, path.matchesGlob}
 */
export const CATEGORIES: readonly Category[] = [
  {
    name: 'instructions',
    isSkippable: false,
    patterns: [
      '**/SKILL.md',
      '**/skills/**/*.md',
      '**/agents/**',
      '**/commands/**',
      '**/playbooks/**',
      '**/references/**',
      '**/CLAUDE.md',
      '**/AGENTS.md',
      '**/.claude/**',
    ],
  },
  {
    name: 'tests',
    isSkippable: true,
    patterns: [
      '**/tests/**',
      '**/__tests__/**',
      '**/*.test.*',
      '**/*.spec.*',
      '**/*Tests/**',
      '**/__snapshots__/**',
      '**/*.snap',
    ],
  },
  {
    name: 'documentation',
    isSkippable: true,
    patterns: [
      '**/README*',
      '**/CHANGELOG*',
      '**/LICENSE*',
      '**/docs/**',
      '**/*.md',
      '**/*.mdx',
    ],
  },
  {
    name: 'lockfiles',
    isSkippable: true,
    patterns: [
      '**/pnpm-lock.yaml',
      '**/package-lock.json',
      '**/yarn.lock',
      '**/bun.lock*',
      '**/Package.resolved',
      '**/Podfile.lock',
      '**/Cargo.lock',
    ],
  },
  {
    name: 'release notes',
    isSkippable: true,
    patterns: ['.changeset/**'],
  },
  {
    name: 'generated',
    isSkippable: true,
    patterns: ['graphify-out/**', '**/*.generated.*', '**/*.g.*', '**/*.pb.*'],
  },
];

export function isSkippable(path: string): boolean {
  const category = CATEGORIES.find(({ patterns }) =>
    patterns.some(pattern => matchesGlob(path, pattern)),
  );

  return category?.isSkippable ?? false;
}
