import { describe, expect, it } from 'vitest';
import { applyBucketPatch, bucketHashes, bucketPatch, encodeBucketHeader, parseBucketHeader, type Values } from '../rowBuckets';

const rows = (n: number, status = 'Livré'): Values[] => Array.from({ length: n }, (_, i) => [n - i, '2026-12-01', status, 1000 + i]);
const sorted = (r: readonly Values[]) => [...r].map(v => JSON.stringify(v)).sort();

describe('row buckets', () => {
  it('ignores row order', () => {
    const a = rows(900);
    expect(bucketHashes([...a].reverse())).toEqual(bucketHashes(a));
  });

  it('sends only the groups that changed and rebuilds the new data exactly', () => {
    const old = rows(1000);
    const next = old.map(v => (v[0] === 950 ? [950, '2026-12-01', 'Retour', v[3]] : v)).filter(v => v[0] !== 10).concat([[1001, '2026-12-17', 'Nouveau', 1]]);
    const patch = bucketPatch(next, bucketHashes(old));
    // id 950 -> group 4, id 10 -> group 0, id 1001 -> group 5; groups 1..3 are unchanged.
    expect(patch.keep).toEqual([1, 2, 3]);
    expect(patch.rows.length).toBeLessThan(next.length / 2);
    const rebuilt = applyBucketPatch(old, v => v[0], patch.rows, patch.keep);
    expect(sorted(rebuilt)).toEqual(sorted(next));
    expect(bucketHashes(rebuilt).join(',')).toBe(patch.hashes);
  });

  it('drops a group that disappeared and sends everything to an empty client', () => {
    const old = rows(500);
    const next = old.filter(v => Number(v[0]) < 400);
    const patch = bucketPatch(next, bucketHashes(old));
    expect(sorted(applyBucketPatch(old, v => v[0], patch.rows, patch.keep))).toEqual(sorted(next));
    expect(bucketPatch(next, []).rows).toHaveLength(next.length);
  });

  it('parses only well-formed headers', () => {
    const header = encodeBucketHeader(bucketHashes(rows(450)), ['', 'abc']);
    expect(parseBucketHeader(header)?.Tracking).toEqual(['', 'abc']);
    expect(parseBucketHeader('O=x;y')).toBeNull();
    expect(parseBucketHeader('O=;T=' + 'a'.repeat(30000))).toBeNull();
  });
});
