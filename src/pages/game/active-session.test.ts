import { describe, expect, it } from 'vitest';

import { createSession, type Session } from '../../store/sessions';
import { resolveActiveSession } from './active-session';

function sessionOf(name: string): Session {
  return createSession({
    createdAt: 0,
    name,
    playerNames: ['甲', '乙', '丙', '丁'],
    rule: 'yonma',
  });
}

describe('active session resolution', () => {
  it('returns the selected tab when it still exists', () => {
    const first = sessionOf('第一桌');
    const second = sessionOf('第二桌');

    expect(resolveActiveSession([first, second], first.id)).toBe(first);
  });

  it('falls back to the newest session for an unset or stale id', () => {
    const first = sessionOf('第一桌');
    const second = sessionOf('第二桌');

    expect(resolveActiveSession([first, second], undefined)).toBe(second);
    expect(resolveActiveSession([first, second], 'gone')).toBe(second);
  });

  it('returns undefined for an empty list', () => {
    expect(resolveActiveSession([], 'anything')).toBeUndefined();
  });
});
