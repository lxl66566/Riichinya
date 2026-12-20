import { describe, expect, it } from 'vitest';

import { sessionPresetFields } from './session-form';
import { switchRuleFields } from './session-rule-fields';

describe('switching the create-session rule', () => {
  it('follows the new preset while the fields are untouched', () => {
    expect(
      switchRuleFields(sessionPresetFields('yonma'), 'yonma', 'sanma'),
    ).toEqual(sessionPresetFields('sanma'));
    expect(
      switchRuleFields(sessionPresetFields('sanma'), 'sanma', 'yonma'),
    ).toEqual(sessionPresetFields('yonma'));
  });

  it('keeps customized score fields across the switch', () => {
    const edited = {
      returnScore: '30000',
      startScore: '30000',
      uma: ['20', '5', '-5', '-15'],
    };
    expect(switchRuleFields(edited, 'yonma', 'sanma')).toEqual({
      returnScore: '30000',
      startScore: '30000',
      uma: ['20', '0', '-15'],
    });
  });

  it('fills uma slots the previous rule did not have from the new preset', () => {
    const editedSanma = {
      returnScore: '35000',
      startScore: '35000',
      uma: ['20', '0', '-15'],
    };
    expect(switchRuleFields(editedSanma, 'sanma', 'yonma').uma).toEqual([
      '20',
      '5',
      '-5',
      '-15',
    ]);
  });
});
