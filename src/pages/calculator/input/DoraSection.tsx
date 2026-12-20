import type { JSX } from 'solid-js';

import type { HandInput } from '../../../core/types';
import DoraPanel from './DoraPanel';
import type { HandState } from './hand-state';
import {
  type IndicatorSlot,
  appendIndicators,
  removeIndicator,
} from './tile-limits';

export interface DoraSectionProps {
  /** Applies a hand mutation synchronously; the caller owns the draft value. */
  onUpdate: (mutate: (input: HandState) => HandState) => void;
  value: HandInput;
}

/** Dora panel wired to the hand mutations. */
function DoraSection(props: DoraSectionProps): JSX.Element {
  return (
    <DoraPanel
      onClear={(slot: IndicatorSlot, index) => {
        props.onUpdate(input => removeIndicator(input, slot, index));
      }}
      onSetIndicators={(slot, index, tiles) => {
        // `onUpdate` runs the mutation before returning, so the callback sees
        // how many faces the write accepted.
        let accepted = 0;
        props.onUpdate(input => {
          const result = appendIndicators(input, slot, index, tiles);
          accepted = result.accepted;
          return result.next;
        });
        return accepted;
      }}
      value={props.value}
    />
  );
}

export default DoraSection;
