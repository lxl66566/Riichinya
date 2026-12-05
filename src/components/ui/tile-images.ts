import chun from '../../assets/tiles/chun.svg';
import haku from '../../assets/tiles/haku.svg';
import hatsu from '../../assets/tiles/hatsu.svg';
import man1 from '../../assets/tiles/man1.svg';
import man2 from '../../assets/tiles/man2.svg';
import man3 from '../../assets/tiles/man3.svg';
import man4 from '../../assets/tiles/man4.svg';
import man5Dora from '../../assets/tiles/man5-dora.svg';
import man5 from '../../assets/tiles/man5.svg';
import man6 from '../../assets/tiles/man6.svg';
import man7 from '../../assets/tiles/man7.svg';
import man8 from '../../assets/tiles/man8.svg';
import man9 from '../../assets/tiles/man9.svg';
import nan from '../../assets/tiles/nan.svg';
import pei from '../../assets/tiles/pei.svg';
import pin1 from '../../assets/tiles/pin1.svg';
import pin2 from '../../assets/tiles/pin2.svg';
import pin3 from '../../assets/tiles/pin3.svg';
import pin4 from '../../assets/tiles/pin4.svg';
import pin5Dora from '../../assets/tiles/pin5-dora.svg';
import pin5 from '../../assets/tiles/pin5.svg';
import pin6 from '../../assets/tiles/pin6.svg';
import pin7 from '../../assets/tiles/pin7.svg';
import pin8 from '../../assets/tiles/pin8.svg';
import pin9 from '../../assets/tiles/pin9.svg';
import shaa from '../../assets/tiles/shaa.svg';
import sou1 from '../../assets/tiles/sou1.svg';
import sou2 from '../../assets/tiles/sou2.svg';
import sou3 from '../../assets/tiles/sou3.svg';
import sou4 from '../../assets/tiles/sou4.svg';
import sou5Dora from '../../assets/tiles/sou5-dora.svg';
import sou5 from '../../assets/tiles/sou5.svg';
import sou6 from '../../assets/tiles/sou6.svg';
import sou7 from '../../assets/tiles/sou7.svg';
import sou8 from '../../assets/tiles/sou8.svg';
import sou9 from '../../assets/tiles/sou9.svg';
import ton from '../../assets/tiles/ton.svg';
/** Tile face images, one SVG per tile; red fives use the `-dora` artwork. */
import type { Tile } from '../../core/types';

/** Face of every tile in the MPSZ notation. */
export const TILE_IMAGES: Record<Tile, string> = {
  '0m': man5Dora,
  '0p': pin5Dora,
  '0s': sou5Dora,
  '1m': man1,
  '1p': pin1,
  '1s': sou1,
  '1z': ton,
  '2m': man2,
  '2p': pin2,
  '2s': sou2,
  '2z': nan,
  '3m': man3,
  '3p': pin3,
  '3s': sou3,
  '3z': shaa,
  '4m': man4,
  '4p': pin4,
  '4s': sou4,
  '4z': pei,
  '5m': man5,
  '5p': pin5,
  '5s': sou5,
  '5z': haku,
  '6m': man6,
  '6p': pin6,
  '6s': sou6,
  '6z': hatsu,
  '7m': man7,
  '7p': pin7,
  '7s': sou7,
  '7z': chun,
  '8m': man8,
  '8p': pin8,
  '8s': sou8,
  '9m': man9,
  '9p': pin9,
  '9s': sou9,
};
