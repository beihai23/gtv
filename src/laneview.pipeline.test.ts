// Starred-view pipeline integration: modeHiddenLanes -> collapseLanes must
// reduce the canvas to exactly the starred lanes (+HEAD). Guards the
// "starred view still shows a pile of lanes" report. The author mode rides
// the same pipeline (authors.ts -> modeHiddenLanes -> collapseLanes).
import { describe, it, expect } from 'vitest';
import { modeHiddenLanes } from './laneview';
import { collapseLanes } from './inactive';
import { applyDateRange } from './daterange';
import { authorKey, authorLanesOf, collectAuthors } from './authors';
import type { BranchLane, CommitNode, GitData } from './types';

const lane = (name: string, lane_index: number): BranchLane => ({
  name, lane_index, color: '#888888', is_tag: false,
  fork_point: null, merged_into: null, is_active: true, is_remote: false,
});
const commit = (id: string, lane: number, owner: string, x: number, ts: number, author = 'a'): CommitNode => ({
  id, short_id: id.slice(0, 7), message: 'm', author_name: author, author_email: `${author}@x.io`,
  timestamp: ts, parents: [], branch_refs: [], fork_branch_name: null,
  merge_branch_name: null, lane_owner: owner, is_head: false, is_key: true,
  additions: 0, deletions: 0, x, y: lane * 80, lane,
});
const data: GitData = {
  commits: [], edges: [], branches: [], main_branch: 'main',
  time_gaps: [], has_more: false, head_branch: 'main', head_commit_count: null,
};

const LANES = [lane('main', 0), ...Array.from({ length: 39 }, (_, i) => lane(`br/${i}`, i + 1))];
const COMMITS = LANES.map((l, i) => commit(`c${i}`, i, l.name, i * 40, 1_000_000 + i));
const REPO: GitData = { ...data, commits: COMMITS, branches: LANES };
const STARS = new Set(['br/1', 'br/4', 'br/7', 'br/11', 'br/16', 'br/22', 'br/28', 'br/33', 'br/38']);
const NO_AUTHOR_LANES: ReadonlySet<string> = new Set();

describe('starred view excludes everything but the stars (+HEAD)', () => {
  it('view.branches reduces to stars + HEAD lane', () => {
    const hidden = modeHiddenLanes(
      'starred', LANES, STARS, 'main',
      name => parseInt(name.slice(4), 10), new Set(), NO_AUTHOR_LANES,
    );
    expect(hidden.size).toBe(40 - STARS.size - 1); // everything but stars + HEAD
    const view = collapseLanes(REPO, new Map([...hidden].map(n => [n, 'excluded' as const])));
    const names = view.data.branches.map(b => b.name).sort();
    expect(names).toEqual(['br/1', 'br/11', 'br/16', 'br/22', 'br/28', 'br/33', 'br/38', 'br/4', 'br/7', 'main']);
    // Commits of excluded lanes are gone from the display data.
    expect(view.data.commits.some(c => c.id === 'c3')).toBe(false); // c3 -> br/2, excluded
    expect(view.data.commits.some(c => c.id === 'c2')).toBe(true); // c2 -> br/1, starred
  });

  it('the no-blank guard cannot silently keep every lane when stars exist', () => {
    // Regression shape: even with a large keep set the guard only fires when
    // NOTHING would remain — 9 stars out of 40 must still exclude 31.
    const hidden = modeHiddenLanes('starred', LANES, STARS, null, () => 0, new Set(), NO_AUTHOR_LANES);
    expect(hidden.size).toBe(31);
  });
});

describe('author view excludes everything but the selected authors\' lanes (+HEAD)', () => {
  // Three authors over the 40 lanes (index i: main at 0, br/<i-1> after):
  // alice takes every third lane, bob every seventh, carol the rest.
  const authored = LANES.map((l, i) => commit(
    `c${i}`, i, l.name, i * 40, 1_000_000 + i,
    i % 7 === 3 ? 'bob' : i % 3 === 0 ? 'alice' : 'carol',
  ));
  const REPO3: GitData = { ...data, commits: authored, branches: LANES };
  const index = collectAuthors(authored);
  const alice = new Set([authorKey('alice', 'alice@x.io')]);
  // i % 3 === 0 minus the bob lanes: 0, 6, 9, 12, 15, 18, 21, 27, 30, 33, 36, 39.
  const ALICE_LANES = ['br/11', 'br/14', 'br/17', 'br/20', 'br/26', 'br/29', 'br/32', 'br/35', 'br/38', 'br/5', 'br/8', 'main'];

  it('the index attributes lanes by the commit author', () => {
    expect(index.authors.map(a => a.name)).toEqual(['carol', 'alice', 'bob']); // commits desc
    expect([...authorLanesOf(index, alice)].sort()).toEqual(ALICE_LANES);
    expect(authorLanesOf(index, new Set(['e:nobody@x.io'])).size).toBe(0);
  });

  it('view.branches reduces to the author\'s lanes + HEAD lane', () => {
    // HEAD on br/1 -- a carol lane: "you are here" survives the filter.
    const hidden = modeHiddenLanes('author', LANES, new Set(), 'br/1', () => 0, new Set(), authorLanesOf(index, alice));
    const view = collapseLanes(REPO3, new Map([...hidden].map(n => [n, 'excluded' as const])));
    const names = view.data.branches.map(b => b.name).sort();
    expect(names).toEqual([...ALICE_LANES, 'br/1'].sort());
    expect(names).toHaveLength(13);
    // Commits of excluded lanes are gone from the display data, including
    // their nodes on the time axis.
    expect(view.data.commits.every(c => names.includes(c.lane_owner))).toBe(true);
    expect(view.data.commits.some(c => c.id === 'c1')).toBe(false); // br/0, carol's only
  });

  it('a time scope narrows the lanes to those with an IN-WINDOW commit by the author', () => {
    // Window = the newest 20 lanes' commits (i >= 20; ts = 1_000_000 + i).
    const windowed = applyDateRange(REPO3, { kind: 'custom', start: 1_000_000 + 20, end: 1_000_000 + 39 });
    const keep = authorLanesOf(collectAuthors(windowed.commits), alice);
    // alice's i % 3 === 0 lanes from 20 up: 21, 27, 30, 33, 36, 39.
    expect([...keep].sort()).toEqual(['br/20', 'br/26', 'br/29', 'br/32', 'br/35', 'br/38']);
    // Hers, but nothing of hers inside the window: not kept by the author
    // rule -- the lane must vanish rather than sit on the canvas empty.
    expect(keep.has('main')).toBe(false);
    expect(keep.has('br/5')).toBe(false);
    const hidden = modeHiddenLanes('author', LANES, new Set(), 'main', () => 0, new Set(), keep);
    expect(hidden.has('br/5')).toBe(true);
    expect(hidden.has('main')).toBe(false); // HEAD's lane, the one universal survivor
    const view = collapseLanes(windowed, new Map([...hidden].map(n => [n, 'excluded' as const])));
    expect(view.data.branches.map(b => b.name).sort()).toEqual(
      [...['br/20', 'br/26', 'br/29', 'br/32', 'br/35', 'br/38'], 'main'].sort(),
    );
    // And nothing outside the window is drawn on the survivors either.
    expect(view.data.commits.every(c => c.timestamp >= 1_000_000 + 20)).toBe(true);
  });
});
