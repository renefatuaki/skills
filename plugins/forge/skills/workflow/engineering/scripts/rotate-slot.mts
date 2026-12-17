#!/usr/bin/env node

// Prints the alternative of a rotating entry that its seat runs this spawn, the first whose family differs from the family printed last, and records that family.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';

type Family = 'codex' | 'antigravity';

/** The state file, one record for every role, session and repository, so the families alternate across all of them. */
type State = { last: Family };

const FAMILIES: readonly Family[] = ['codex', 'antigravity'];

const USAGE =
  'usage: rotate-slot.mts <codex:<model>/<effort> | antigravity:<model>/<effort>> <...> [...]';

/** Names a state file in place of the one under the home folder. */
const STATE_ENV = 'FORGE_ROTATE_SLOT_STATE';

const alternatives = readAlternatives();
const families = alternatives.map(familyOf);

const statePath =
  process.env[STATE_ENV] ||
  join(homedir(), '.claude', 'forge', 'rotate-slot.json');

const last = readLast(statePath);
const differing = families.findIndex(family => family !== last);
const pick = differing === -1 ? 0 : differing;

const state: State = { last: families[pick] };

mkdirSync(dirname(statePath), { recursive: true });
writeFileSync(statePath, `${JSON.stringify(state)}\n`);

console.log(alternatives[pick]);

/** Reads two or more alternatives, and fails with the usage line on an option or fewer alternatives. */
function readAlternatives(): string[] {
  let positionals: string[];

  try {
    ({ positionals } = parseArgs({ allowPositionals: true, options: {} }));
  } catch {
    fail(USAGE);
  }

  if (positionals.length < 2) {
    fail(USAGE);
  }

  return positionals;
}

/** Returns the family an alternative names by its prefix, and fails with the usage line for any other entry. */
function familyOf(alternative: string): Family {
  const family = FAMILIES.find(name => alternative.startsWith(`${name}:`));

  if (family === undefined) {
    fail(USAGE);
  }

  return family;
}

/** Returns the family recorded last, or null when the file is missing, unreadable or names no family. */
function readLast(path: string): Family | null {
  try {
    const { last: recorded } = JSON.parse(readFileSync(path, 'utf8')) as {
      last?: unknown;
    };

    return FAMILIES.find(family => family === recorded) ?? null;
  } catch {
    return null;
  }
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}
