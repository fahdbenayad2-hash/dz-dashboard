import { describe, expect, it } from 'vitest';
import { matchesText, normalizeText, suggest } from '../suggest';

const products = ['روب حجاب لمياء أناقة وإحتشام', 'طاقم شرعي 4 قطع', 'حجاب هندة الصيفي', 'الوشاح الملكي الأندونيسي', 'طقم صفية الخيار المثالي للعيد'];

describe('suggest', () => {
  it('unifies Arabic letter variants', () => {
    expect(normalizeText('أناقة')).toBe(normalizeText('اناقه'));
  });
  it('ranks names that start with the text first', () => {
    expect(suggest('حجاب', products)).toEqual(['حجاب هندة الصيفي', 'روب حجاب لمياء أناقة وإحتشام']);
  });
  it('matches every typed word in any order and ignores spelling variants', () => {
    expect(suggest('اناقه روب', products)).toEqual(['روب حجاب لمياء أناقة وإحتشام']);
    expect(matchesText('الوشاح الملكي الأندونيسي', 'الاندونيسي')).toBe(true);
    expect(suggest('', products)).toEqual([]);
  });
});
