import { describe, expect, it } from 'vitest';
import { mergeRows } from '../sheetsApi';

const row = (id: number, status: string) => ({ c: [{ v: id }, { v: status }] });

describe('mergeRows', () => {
  it('lays recent rows over the saved copy, newest first, without duplicates', () => {
    const merged = mergeRows([row(3, 'new'), row(2, 'delivered')], [row(2, 'pending'), row(1, 'returned')]);
    expect(merged.map(r => [r.c?.[0].v, r.c?.[1].v])).toEqual([[3, 'new'], [2, 'delivered'], [1, 'returned']]);
  });
});
