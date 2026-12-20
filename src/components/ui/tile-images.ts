import spriteUrl from '../../assets/tile-sprite.svg?url';
import type { Tile } from '../../core/types';

/**
 * Tile face images in the MPSZ notation, all pointing into the shared sprite
 * sheet; the `#tile-<notation>` fragment selects one face and red fives use the
 * `-dora` artwork.
 */
export const TILE_IMAGES: Record<Tile, string> = {
  '0m': `${spriteUrl}#tile-0m`,
  '0p': `${spriteUrl}#tile-0p`,
  '0s': `${spriteUrl}#tile-0s`,
  '1m': `${spriteUrl}#tile-1m`,
  '1p': `${spriteUrl}#tile-1p`,
  '1s': `${spriteUrl}#tile-1s`,
  '1z': `${spriteUrl}#tile-1z`,
  '2m': `${spriteUrl}#tile-2m`,
  '2p': `${spriteUrl}#tile-2p`,
  '2s': `${spriteUrl}#tile-2s`,
  '2z': `${spriteUrl}#tile-2z`,
  '3m': `${spriteUrl}#tile-3m`,
  '3p': `${spriteUrl}#tile-3p`,
  '3s': `${spriteUrl}#tile-3s`,
  '3z': `${spriteUrl}#tile-3z`,
  '4m': `${spriteUrl}#tile-4m`,
  '4p': `${spriteUrl}#tile-4p`,
  '4s': `${spriteUrl}#tile-4s`,
  '4z': `${spriteUrl}#tile-4z`,
  '5m': `${spriteUrl}#tile-5m`,
  '5p': `${spriteUrl}#tile-5p`,
  '5s': `${spriteUrl}#tile-5s`,
  '5z': `${spriteUrl}#tile-5z`,
  '6m': `${spriteUrl}#tile-6m`,
  '6p': `${spriteUrl}#tile-6p`,
  '6s': `${spriteUrl}#tile-6s`,
  '6z': `${spriteUrl}#tile-6z`,
  '7m': `${spriteUrl}#tile-7m`,
  '7p': `${spriteUrl}#tile-7p`,
  '7s': `${spriteUrl}#tile-7s`,
  '7z': `${spriteUrl}#tile-7z`,
  '8m': `${spriteUrl}#tile-8m`,
  '8p': `${spriteUrl}#tile-8p`,
  '8s': `${spriteUrl}#tile-8s`,
  '9m': `${spriteUrl}#tile-9m`,
  '9p': `${spriteUrl}#tile-9p`,
  '9s': `${spriteUrl}#tile-9s`,
};
