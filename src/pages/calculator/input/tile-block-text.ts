/** Copy shown for a blocked palette face, in the active language. */
import type { Messages } from '../../../i18n/messages';
import type { TileBlockReason } from './tile-limits';

export function tileBlockText(
  messages: Messages,
  reason: TileBlockReason,
): string {
  switch (reason) {
    case 'copy-limit':
      return messages.paletteBlockCopyLimit;
    case 'hand-limit':
      return messages.paletteBlockHandLimit;
    case 'red-five':
      return messages.paletteBlockRedFive;
    case 'rule':
    case 'slot':
      return messages.paletteBlockUnavailable;
  }
}
