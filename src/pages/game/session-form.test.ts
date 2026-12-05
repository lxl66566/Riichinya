import { describe, expect, it } from 'vitest';

import { messagesFor } from '../../i18n/messages';
import { seedSessionForm, sessionPresetFields } from './session-form';

const zh = messagesFor('zh');

describe('create-session form seed', () => {
  it('seeds the 三麻 preset of the configured default rule', () => {
    const seed = seedSessionForm('sanma', 0, zh);

    expect(seed.startScore).toBe('35000');
    expect(seed.returnScore).toBe('35000');
    expect(seed.uma).toEqual(['15', '0', '-15']);
    expect(seed.name).toBe('对局 1');
    expect(seed.playerNames).toEqual(['玩家1', '玩家2', '玩家3', '玩家4']);
  });

  it('seeds the 四麻 preset and numbers the name by the existing tables', () => {
    const seed = seedSessionForm('yonma', 2, zh);

    expect(seed.startScore).toBe('25000');
    expect(seed.returnScore).toBe('25000');
    expect(seed.uma).toEqual(['15', '5', '-5', '-15']);
    expect(seed.name).toBe('对局 3');
  });

  it('seeds the same form in Japanese', () => {
    const seed = seedSessionForm('yonma', 0, messagesFor('ja'));

    expect(seed.name).toBe('対局 1');
    expect(seed.playerNames).toEqual([
      'プレイヤー1',
      'プレイヤー2',
      'プレイヤー3',
      'プレイヤー4',
    ]);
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
