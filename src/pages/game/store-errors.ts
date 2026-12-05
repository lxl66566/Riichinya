/**
 * Chinese copy for edits the session store rejects. The store reports typed
 * failures, so the mapping stays stable when messages change; anything that did
 * not come from the store keeps its own text.
 */
import {
  MAX_PLAYERS,
  MIN_PLAYERS,
  SessionError,
  type SessionFailure,
} from '../../store/sessions';
import { formatPoints, signedPoints } from './deltas';

export function describeStoreError(caught: unknown): string {
  if (!(caught instanceof SessionError)) {
    return caught instanceof Error ? caught.message : String(caught);
  }
  return caught.failures.map(describeFailure).join('；');
}

function describeFailure(failure: SessionFailure): string {
  switch (failure.code) {
    case 'entryNotFound':
      return '这条记录已不存在，请重新打开对局。';
    case 'nonZeroSum':
      return `点数合计必须为 0，当前为 ${signedPoints(failure.sum)}。`;
    case 'playerCount':
      return `对局需要 ${String(MIN_PLAYERS)}–${String(MAX_PLAYERS)} 名玩家，当前为 ${String(failure.count)} 名。`;
    case 'playerNotFound':
      return '找不到该玩家，请重新打开对局。';
    case 'potUnderflow':
      return `供托不足：这条记录要取走 ${formatPoints(failure.amount)} 点，但当时供托只有 ${formatPoints(failure.pot)} 点；请先删除取走供托的和了记录。`;
    case 'sessionNotFound':
      return '对局已不存在，请重新打开对局。';
    case 'uncoveredPlayers':
      return '和了与流局记录必须覆盖全部玩家。';
    case 'unknownPlayers':
      return '记录里含有对局中不存在的玩家。';
  }
}
