import type { CommitNode } from './types';

// ---------------------------------------------------------------------------
// Commit-author index behind the `author` lane view mode (the header's
// fourth mode, next to ★ starred / active). One pass over the LOADED commits
// yields the author list and, per branch lane, the authors with a commit
// there -- display-level narrowing, no backend round trip, the same contract
// as laneview.ts.
//
// Identity: git's author is the pair "Name <email>", and the two halves
// drift independently -- one person under two mails (work + personal), one
// mail under two display names (full name vs handle). The mail is the
// steadier half, so it is the key and the shown name is the one that
// identity uses most. A person under two mails therefore lists twice,
// exactly as in `git shortlog` without a mailmap -- the picker is
// multi-select, tick both.
// ---------------------------------------------------------------------------

export interface Author {
  /** Identity key (see authorKey). */
  key: string;
  /** Display name: the one this identity uses most. */
  name: string;
  /** Lower-cased email; '' when the commits carry none. */
  email: string;
  commits: number;
  /** Distinct branch lanes carrying at least one commit by this author. */
  lanes: number;
  /** Newest commit timestamp (epoch seconds). */
  lastTs: number;
}

export interface AuthorIndex {
  /** Most commits first, then name. */
  authors: Author[];
  byKey: Map<string, Author>;
  /** Branch lane name -> keys of the authors with a commit ON that lane. */
  laneAuthors: Map<string, Set<string>>;
}

/** `e:<mail>` for a mailed identity, `n:<name>` when a commit carries no
 *  mail at all (imports, broken tooling) -- prefixed so a mail-less "jane"
 *  can never collide with the mail "jane". */
export function authorKey(name: string, email: string): string {
  const mail = email.trim().toLowerCase();
  return mail ? `e:${mail}` : `n:${name.trim().toLowerCase()}`;
}

interface Acc {
  /** display name -> {uses, newest use} */
  names: Map<string, { n: number; lastTs: number }>;
  email: string;
  commits: number;
  lanes: Set<string>;
  lastTs: number;
}

export function collectAuthors(commits: readonly CommitNode[]): AuthorIndex {
  const acc = new Map<string, Acc>();
  const laneAuthors = new Map<string, Set<string>>();

  for (const c of commits) {
    const key = authorKey(c.author_name, c.author_email);
    let a = acc.get(key);
    if (a === undefined) {
      a = { names: new Map(), email: '', commits: 0, lanes: new Set(), lastTs: 0 };
      acc.set(key, a);
    }
    a.commits += 1;
    if (c.timestamp > a.lastTs) a.lastTs = c.timestamp;
    const nm = a.names.get(c.author_name);
    if (nm === undefined) {
      a.names.set(c.author_name, { n: 1, lastTs: c.timestamp });
    } else {
      nm.n += 1;
      if (c.timestamp > nm.lastTs) nm.lastTs = c.timestamp;
    }
    if (a.email === '' && c.author_email.trim() !== '') a.email = c.author_email.trim().toLowerCase();

    // Lane attribution is lane_owner AND ONLY lane_owner: a lane carries an
    // author's commit when a commit ON that lane is theirs. The commit's
    // refs must not widen this -- `origin/x` rides every synced branch tip
    // without being a lane (its commits belong to x), and a ref-only lane
    // (release/v1.x parked on somebody else's commit) has no commit of its
    // own to carry anybody. Both would inflate the counts and, worse, keep
    // lanes the author never wrote on. lane_owner '' is foreign lineage (a
    // deselected branch's commits kept as context): it belongs to no lane.
    if (c.lane_owner !== '') {
      let s = laneAuthors.get(c.lane_owner);
      if (s === undefined) {
        s = new Set();
        laneAuthors.set(c.lane_owner, s);
      }
      s.add(key);
      a.lanes.add(c.lane_owner);
    }
  }

  const authors: Author[] = [];
  const byKey = new Map<string, Author>();
  for (const [key, a] of acc) {
    // The most-used name wins; a tie goes to the one used most recently
    // (the handle someone dropped beats the handle they never dropped).
    let name = '';
    let best: { n: number; lastTs: number } | null = null;
    for (const [candidate, stat] of a.names) {
      if (best === null || stat.n > best.n || (stat.n === best.n && stat.lastTs > best.lastTs)) {
        name = candidate;
        best = stat;
      }
    }
    const author: Author = {
      key,
      name,
      email: a.email,
      commits: a.commits,
      lanes: a.lanes.size,
      lastTs: a.lastTs,
    };
    authors.push(author);
    byKey.set(key, author);
  }
  authors.sort((x, y) => y.commits - x.commits || x.name.localeCompare(y.name));
  return { authors, byKey, laneAuthors };
}

/** Lanes carrying at least one commit by any selected author. */
export function authorLanesOf(index: AuthorIndex, selected: ReadonlySet<string>): Set<string> {
  const lanes = new Set<string>();
  for (const [lane, keys] of index.laneAuthors) {
    for (const key of keys) {
      if (selected.has(key)) {
        lanes.add(lane);
        break;
      }
    }
  }
  return lanes;
}

/** Picker rows for a query: case-insensitive substring on name or mail;
 *  blank lists everybody. */
export function filterAuthors(index: AuthorIndex, query: string): Author[] {
  const q = query.trim().toLowerCase();
  if (q === '') return index.authors;
  return index.authors.filter(a =>
    a.name.toLowerCase().includes(q) || a.email.includes(q));
}

/** One picker row. Under a date window commits/lanes describe the WINDOW
 *  -- what ticking keeps, which may be zero -- while `allTime` keeps the
 *  whole-history numbers. */
export interface AuthorRow extends Author {
  allTime: Pick<Author, 'commits' | 'lanes'>;
}

/** The picker's rows under a time scope. `scoped` is the index over the
 *  windowed commits (null without a window). Every author of `full` stays
 *  listed, so a picked author remains visible and checked even when the
 *  window holds none of their commits -- but the counts describe the
 *  scope, and the order follows them (busiest in the window first), so the
 *  numbers on show are exactly what a tick will keep. */
export function authorsInWindow(full: AuthorIndex, scoped: AuthorIndex | null, query: string): AuthorRow[] {
  const rows: AuthorRow[] = filterAuthors(full, query).map(a => {
    const s = scoped === null ? a : scoped.byKey.get(a.key);
    return {
      ...a,
      commits: s?.commits ?? 0,
      lanes: s?.lanes ?? 0,
      allTime: { commits: a.commits, lanes: a.lanes },
    };
  });
  if (scoped !== null) rows.sort((x, y) => y.commits - x.commits || x.name.localeCompare(y.name));
  return rows;
}
