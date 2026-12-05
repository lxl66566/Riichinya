import { describe, expect, it } from 'vitest';

import { seedSessionForm, sessionPresetFields } from './session-form';

describe('create-session form seed', () => {
  it('seeds the 三麻 preset of the configured default rule', () => {
    const seed = seedSessionForm('sanma', 0);

    expect(seed.startScore).toBe('35000');
    expect(seed.returnScore).toBe('35000');
    expect(seed.uma).toEqual(['15', '0', '-15']);
    expect(seed.name).toBe('对局 1');
    expect(seed.playerNames).toEqual(['玩家1', '玩家2', '玩家3', '玩家4']);
  });

  it('seeds the 四麻 preset and numbers the name by the existing tables', () => {
    const seed = seedSessionForm('yonma', 2);

    expect(seed.startScore).toBe('25000');
    expect(seed.returnScore).toBe('25000');
    expect(seed.uma).toEqual(['15', '5', '-5', '-15']);
    expect(seed.name).toBe('对局 3');
  });

  it('swaps only the score fields when the host switches the rule', () => {
    expect(sessionPresetFields('sanma')).toEqual({
      returnScore: '35000',
      startScore: '35000',
      uma: ['15', '0', '-15'],
    });
    expect(sessionPresetFields('yonma').uma).toHaveLength(4);
  });
});
