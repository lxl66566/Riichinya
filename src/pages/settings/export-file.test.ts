import { describe, expect, it } from 'vitest';

import { exportFileName } from './export-file';

describe('exportFileName', () => {
  it('stamps the local date and time', () => {
    // Built from local components, so the expected name holds in every zone.
    const now = new Date(2024, 0, 2, 3, 4, 5).getTime();

    expect(exportFileName(now)).toBe('mahjong-calc-20240102-030405.json');
  });

  it('pads single-digit parts', () => {
    const now = new Date(2025, 8, 9, 8, 7, 6).getTime();

    expect(exportFileName(now)).toBe('mahjong-calc-20250909-080706.json');
  });
});
