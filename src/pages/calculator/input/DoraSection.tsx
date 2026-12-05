import type { JSX } from 'solid-js';

import type { HandInput } from '../../../core/types';
import DoraPanel from './DoraPanel';
import type { HandState } from './hand-state';
import {
  type IndicatorSlot,
  removeIndicator,
  setIndicator,
} from './tile-limits';

export interface DoraSectionProps {
  disabled?: boolean;
  /** Applies a hand mutation; the caller owns the draft value. */
  onUpdate: (mutate: (input: HandState) => HandState) => void;
  value: HandInput;
}

/** Dora panel wired to the hand mutations. */
function DoraSection(props: DoraSectionProps): JSX.Element {
  return (
    <DoraPanel
      disabled={props.disabled}
      onClear={(slot: IndicatorSlot, index) => {
        props.onUpdate(input => removeIndicator(input, slot, index));
      }}
      onSetIndicator={(slot: IndicatorSlot, index, tile) => {
        props.onUpdate(input => setIndicator(input, slot, index, tile));
      }}
      value={props.value}
    />
  );
}

export default DoraSection;
