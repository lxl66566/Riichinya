/**
 * The ja overlay must cover every catalog row: a missing entry silently falls
 * back to the zh copy instead of failing `tsc` for the id-less rows.
 */
import { describe, expect, it } from 'vitest';

import { FU_SECTIONS } from '../core/fu-table';
import { YAKU_ROWS, yakuMeta } from '../core/yaku-catalog';
import {
  fuRuleText,
  fuScoreNote,
  fuSectionLabel,
  yakuText,
} from './reference-ja';

describe('reference-ja', () => {
  it('localizes every fu section and rule', () => {
    for (const section of FU_SECTIONS) {
      expect(fuSectionLabel(section, 'ja')).not.toBe('');
      for (const rule of section.rows) {
        const ja = fuRuleText(rule, 'ja');
        expect(ja.label).not.toBe(rule.label);
        expect(ja.note).not.toBe(rule.note);
      }
    }
  });

  it('localizes every yaku row', () => {
    for (const row of YAKU_ROWS) {
      const ja = yakuText(row, 'ja');
      expect(ja.description).not.toBe(yakuMeta(row).description);
      expect(ja.stacking).not.toBe(row.stacking);
    }
  });

  it('localizes the 点数表 fu notes', () => {
    expect(fuScoreNote('仅七対子', 'ja')).toBe('七対子のみ');
    expect(fuScoreNote('仅平和自摸', 'ja')).toBe('平和ツモのみ');
  });

  it('keeps the zh catalog copy unchanged', () => {
    for (const section of FU_SECTIONS) {
      expect(fuSectionLabel(section, 'zh')).toBe(section.label);
      for (const rule of section.rows) {
        expect(fuRuleText(rule, 'zh')).toEqual({
          label: rule.label,
          note: rule.note,
        });
      }
    }
    for (const row of YAKU_ROWS) {
      expect(yakuText(row, 'zh')).toEqual({
        description: yakuMeta(row).description,
        stacking: row.stacking,
      });
    }
    expect(fuScoreNote('仅七対子', 'zh')).toBe('仅七対子');
  });
});
