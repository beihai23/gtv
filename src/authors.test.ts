import { describe, expect, it } from 'vitest';
import { authorKey, authorLanesOf, authorsInWindow, collectAuthors, filterAuthors } from './authors';
import type { CommitNode } from './types';

const commit = (
  name: string, email: string,
  owner: string, ts: number,
  refs: { name: string; is_tag?: boolean }[] = [],
): CommitNode => ({
  id: `${name}|${email}|${owner}|${ts}|${refs.map(r => r.name).join(',')}`,
  short_id: '0000000', message: 'm', author_name: name, author_email: email,
  timestamp: ts, parents: [], branch_refs: [], fork_branch_name: null,
  merge_branch_name: null, lane_owner: owner, is_head: false, is_key: true,
  additions: 0, deletions: 0, x: ts, y: 0, lane: 0,
  // Tests attach the ref names by hand below.
  ...(refs.length > 0 ? { branch_refs: refs.map(r => ({ name: r.name, is_remote: false, is_tag: r.is_tag ?? false, color: '#888888' })) } : {}),
});

describe('authorKey', () => {
  it('keys a mailed identity by its lower-cased mail', () => {
    expect(authorKey('Lance Wang', 'Lance@Example.com')).toBe('e:lance@example.com');
    expect(authorKey('lance', ' lance@example.com ')).toBe('e:lance@example.com');
  });
  it('falls back to the name when the mail is blank, in its own namespace', () => {
    expect(authorKey('Jane', '')).toBe('n:jane');
    expect(authorKey('jane', '   ')).toBe('n:jane');
    expect(authorKey('jane', '')).not.toBe(authorKey('Jane', 'jane'));
  });
});

describe('collectAuthors', () => {
  it('lists authors most-commits first, then by name', () => {
    const idx = collectAuthors([
      commit('Zed', 'zed@x.io', 'feat/z', 1),
      commit('Amy', 'amy@x.io', 'feat/a', 2),
      commit('Amy', 'amy@x.io', 'feat/a', 3),
      commit('Bob', 'bob@x.io', 'feat/b', 4),
      commit('Bob', 'bob@x.io', 'feat/b', 5),
    ]);
    expect(idx.authors.map(a => a.name)).toEqual(['Amy', 'Bob', 'Zed']);
    expect(idx.authors.map(a => a.commits)).toEqual([2, 2, 1]);
  });

  it('one mail under two display names is ONE author, shown as its most-used name', () => {
    const idx = collectAuthors([
      commit('Lance Wang', 'lance@x.io', 'feat/a', 1),
      commit('Lance Wang', 'lance@x.io', 'feat/a', 2),
      commit('lance.wang', 'lance@x.io', 'feat/a', 3),
      commit('Lance Wang', 'lance@x.io', 'feat/a', 4),
    ]);
    expect(idx.authors).toHaveLength(1);
    expect(idx.authors[0].name).toBe('Lance Wang');
    expect(idx.authors[0].email).toBe('lance@x.io');
  });

  it('a name tie resolves to the name used most recently', () => {
    const idx = collectAuthors([
      commit('Old Handle', 'lance@x.io', 'feat/a', 1),
      commit('New Handle', 'LANCE@x.io', 'feat/a', 9),
    ]);
    // Same mail modulo case -> one identity; equal uses -> the newer name.
    expect(idx.authors).toHaveLength(1);
    expect(idx.authors[0].name).toBe('New Handle');
    expect(idx.authors[0].lastTs).toBe(9);
  });

  it('one person under two mails lists twice (multi-select covers both)', () => {
    const idx = collectAuthors([
      commit('Lance Wang', 'lance@work.com', 'feat/a', 1),
      commit('Lance Wang', 'lance@home.com', 'feat/b', 2),
    ]);
    expect(idx.authors.map(a => a.email).sort()).toEqual(['lance@home.com', 'lance@work.com']);
  });

  it('attributes a lane by lane_owner ONLY: refs pointing at a commit never widen it', () => {
    const idx = collectAuthors([
      // origin/main rides the synced tip -- a ref, not a lane.
      commit('Amy', 'amy@x.io', 'main', 1, [{ name: 'origin/main' }]),
      // release/1.x is a ref parked on a main commit (a ref-only lane) and
      // v1.0 a tag: neither is a commit on a lane of its own, so neither
      // makes a lane "Amy's".
      commit('Amy', 'amy@x.io', 'main', 2, [{ name: 'release/1.x' }, { name: 'v1.0', is_tag: true }]),
      commit('Bob', 'bob@x.io', 'feat/b', 3, [{ name: 'feat/b' }]),
      // foreign lineage (lane_owner ''): counted, attributable to no lane
      commit('Bob', 'bob@x.io', '', 4),
    ]);
    const amy = idx.byKey.get('e:amy@x.io')!;
    const bob = idx.byKey.get('e:bob@x.io')!;
    expect(amy.commits).toBe(2);
    expect(amy.lanes).toBe(1);
    expect(bob.commits).toBe(2);
    expect(bob.lanes).toBe(1);
    expect([...idx.laneAuthors.keys()].sort()).toEqual(['feat/b', 'main']);
    expect([...authorLanesOf(idx, new Set(['e:bob@x.io']))]).toEqual(['feat/b']);
    expect([...authorLanesOf(idx, new Set(['e:amy@x.io', 'e:bob@x.io']))].sort()).toEqual(['feat/b', 'main']);
    expect(authorLanesOf(idx, new Set(['e:nobody@x.io'])).size).toBe(0);
  });

  it('an empty history yields an empty index', () => {
    const idx = collectAuthors([]);
    expect(idx.authors).toEqual([]);
    expect(authorLanesOf(idx, new Set(['x'])).size).toBe(0);
  });
});

describe('filterAuthors', () => {
  const idx = collectAuthors([
    commit('Lance Wang', 'lance@work.com', 'feat/a', 1),
    commit('Ava Chen', 'ava@example.com', 'feat/b', 2),
    commit('github-actions[bot]', '41898282+github-actions[bot]@users.noreply.github.com', 'main', 3),
  ]);
  it('a blank query lists everybody in index order (equal commits -> by name)', () => {
    expect(filterAuthors(idx, '  ').map(a => a.name)).toEqual(['Ava Chen', 'github-actions[bot]', 'Lance Wang']);
  });
  it('matches name or mail, case-insensitively, on either side', () => {
    expect(filterAuthors(idx, 'LANCE').map(a => a.name)).toEqual(['Lance Wang']);
    expect(filterAuthors(idx, 'users.noreply').map(a => a.name)).toEqual(['github-actions[bot]']);
    expect(filterAuthors(idx, 'chen').map(a => a.name)).toEqual(['Ava Chen']);
  });
  it('no match is an empty list', () => {
    expect(filterAuthors(idx, 'nobody')).toEqual([]);
  });
});

describe('authorsInWindow', () => {
  // Amy: three commits, only the newest in a late window. Bob: two, both
  // recent.
  const amy = [
    commit('Amy', 'amy@x.io', 'feat/a', 10),
    commit('Amy', 'amy@x.io', 'feat/b', 20),
    commit('Amy', 'amy@x.io', 'main', 30),
  ];
  const bob = [
    commit('Bob', 'bob@x.io', 'feat/z', 25),
    commit('Bob', 'bob@x.io', 'feat/y', 26),
  ];
  const full = collectAuthors([...amy, ...bob]);

  it('without a window it is the plain filtered list and the counts are all-time', () => {
    const rows = authorsInWindow(full, null, '');
    expect(rows.map(r => [r.name, r.commits, r.lanes])).toEqual([['Amy', 3, 3], ['Bob', 2, 2]]);
    expect(rows[0].allTime).toEqual({ commits: 3, lanes: 3 });
    expect(authorsInWindow(full, null, 'bob').map(r => r.name)).toEqual(['Bob']);
  });

  it('under a window the counts describe the window and the order follows them', () => {
    // Window from ts 22: Amy 1 (main), Bob 2 -> Bob now leads.
    const scoped = collectAuthors([...bob, amy[2]]);
    const rows = authorsInWindow(full, scoped, '');
    expect(rows.map(r => [r.name, r.commits, r.lanes])).toEqual([['Bob', 2, 2], ['Amy', 1, 1]]);
    // The all-time numbers ride along for the tooltip.
    expect(rows[1].allTime).toEqual({ commits: 3, lanes: 3 });
  });

  it('an author with nothing in the window stays listed at zero (a picked author must remain visible)', () => {
    const scoped = collectAuthors([amy[2]]);
    const rows = authorsInWindow(full, scoped, '');
    expect(rows.map(r => [r.name, r.commits, r.lanes, r.allTime.commits])).toEqual([
      ['Amy', 1, 1, 3],
      ['Bob', 0, 0, 2],
    ]);
    expect(rows[1].key).toBe('e:bob@x.io');
  });

  it('the query still filters under a window', () => {
    const scoped = collectAuthors([amy[2]]);
    expect(authorsInWindow(full, scoped, 'amy').map(r => r.name)).toEqual(['Amy']);
    expect(authorsInWindow(full, scoped, 'nobody')).toEqual([]);
  });
});
