/**
 * Copy for edits the session store rejects, in the language of the UI. The
 * store reports typed failures, so the mapping stays stable when messages
 * change; anything that did not come from the store keeps its own text.
 */
import type { Locale } from '../../i18n/locale';
import { messagesFor, type Messages } from '../../i18n/messages';
import {
  MAX_HONBA,
  MAX_PLAYERS,
  MIN_PLAYERS,
  SessionError,
  type SessionFailure,
} from '../../store/sessions';
import { formatPoints, signedPoints } from './deltas';

export function describeStoreError(caught: unknown, locale: Locale): string {
  if (!(caught instanceof SessionError)) {
    return caught instanceof Error ? caught.message : String(caught);
  }
  const t = messagesFor(locale);
  return caught.failures.map(failure => describeFailure(failure, t)).join('；');
}

function describeFailure(failure: SessionFailure, t: Messages): string {
  switch (failure.code) {
    case 'dealerNotFound':
      return t.storeDealerNotFound;
    case 'drawPotNonZero':
      return t.storeDrawPotNonZero;
    case 'duplicateEntryId':
      return t.storeDuplicateEntryId;
    case 'duplicateSessionId':
      return t.storeDuplicateSessionId;
    case 'entryNotFound':
      return t.storeEntryNotFound;
    case 'honbaInvalid':
      return t.storeHonbaInvalid(failure.count, MAX_HONBA);
    case 'invalidSession':
      return t.storeInvalidSession(failure.issues.join('；'));
    case 'nonZeroSum':
      return t.storeNonZeroSum(signedPoints(failure.sum));
    case 'playerCount':
      return failure.expected === undefined
        ? t.storePlayerCount(failure.count, MIN_PLAYERS, MAX_PLAYERS)
        : t.storeRulePlayerCount(failure.count, failure.expected);
    case 'playerNameDuplicate':
      return t.playerNamesDuplicate;
    case 'playerNotFound':
      return t.storePlayerNotFound;
    case 'playerOrderInvalid':
      return t.storePlayerOrderInvalid;
    case 'potLeftover':
      return t.storePotLeftover(
        formatPoints(failure.amount),
        formatPoints(failure.pot),
      );
    case 'potUnderflow':
      return t.storePotUnderflow(
        formatPoints(failure.amount),
        formatPoints(failure.pot),
      );
    case 'riichiEntryInvalid':
      return t.storeRiichiEntryInvalid;
    case 'roundNumberInvalid':
      return t.storeRoundNumberInvalid(failure.count);
    case 'roundWindInvalid':
      return t.storeRoundWindInvalid;
    case 'ruleSeats':
      return t.tableRuleSwitchBlocked(failure.count, failure.expected);
    case 'sessionNotFound':
      return t.storeSessionNotFound;
    case 'umaCount':
      return t.tableUmaCount(failure.count, failure.expected);
    case 'uncoveredPlayers':
      return t.storeUncoveredPlayers;
    case 'unknownPlayers':
      return t.storeUnknownPlayers;
    case 'windCycleInvalid':
      return t.storeWindCycleInvalid;
  }
}
