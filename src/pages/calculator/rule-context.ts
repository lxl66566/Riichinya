/** Rule kind of the hand the calculator is showing; the draft owns its rule apart from the settings default. */
import { createContext, useContext, type Accessor } from 'solid-js';

import type { RuleKind } from '../../core/types';

export const HandRuleContext = createContext<Accessor<RuleKind>>();

export function useHandRule(): Accessor<RuleKind> {
  const rule = useContext(HandRuleContext);
  if (rule === undefined) {
    throw new Error('useHandRule must be used inside HandRuleContext.Provider');
  }
  return rule;
}
