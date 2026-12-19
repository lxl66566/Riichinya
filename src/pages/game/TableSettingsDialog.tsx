import {
  For,
  Index,
  Show,
  createEffect,
  createMemo,
  createSignal,
  untrack,
  type JSX,
} from 'solid-js';

import Button from '../../components/ui/Button';
import Dialog from '../../components/ui/Dialog';
import Hint from '../../components/ui/Hint';
import SegmentedControl, {
  type SegmentedOption,
} from '../../components/ui/SegmentedControl';
import type { RuleKind } from '../../core/types';
import { useMessages } from '../../i18n/use-messages';
import {
  RULE_PLAYER_COUNT,
  type Session,
  type SessionTablePatch,
  settlementDrift,
} from '../../store/sessions';
import { parseIntegerInput, signedPoints } from './deltas';
import { PointsField } from './Fields';
import { parseSettlementFields, sessionPresetFields } from './session-form';

export interface TableSettingsDialogProps {
  onClose: () => void;
  /** Returns an error message, or undefined when the store accepted the patch. */
  onSubmit: (patch: SessionTablePatch) => string | undefined;
  session: Session;
}

/**
 * Corrects the preset of a stored table. The fields start at the stored values
 * so a single wrong uma stays one edit away; player names are renamed from the
 * board instead.
 */
function TableSettingsDialog(props: TableSettingsDialogProps): JSX.Element {
  const t = useMessages();
  const ruleOptions = createMemo<readonly SegmentedOption<RuleKind>[]>(() => [
    { label: t().ruleName('yonma'), value: 'yonma' },
    { label: t().ruleName('sanma'), value: 'sanma' },
  ]);
  const stored = untrack(() => props.session);
  const [rule, setRule] = createSignal<RuleKind>(stored.rule);
  const [startScore, setStartScore] = createSignal(String(stored.startScore));
  const [returnScore, setReturnScore] = createSignal(
    String(stored.returnScore),
  );
  const [umaTexts, setUmaTexts] = createSignal(
    stored.uma.map(value => String(value)),
  );
  const [order, setOrder] = createSignal(
    stored.players.map(player => player.id),
  );
  const [error, setError] = createSignal('');

  const playerCount = () => RULE_PLAYER_COUNT[rule()];

  // A store rejection describes the input as it was submitted; any later edit
  // makes it stale.
  createEffect(() => {
    startScore();
    returnScore();
    umaTexts();
    rule();
    setError('');
  });

  // Warns instead of blocking, like the create dialog: a host may deliberately
  // run an uneven table.
  const drift = createMemo(() => {
    const table = parseSettlementFields(
      { returnScore: returnScore(), startScore: startScore(), uma: umaTexts() },
      playerCount(),
    );
    return table === undefined ? 0 : settlementDrift(table);
  });

  const applyRule = (next: RuleKind) => {
    setRule(next);
    const preset = sessionPresetFields(next);
    setStartScore(preset.startScore);
    setReturnScore(preset.returnScore);
    setUmaTexts(preset.uma);
    setOrder(previous => previous.slice(0, RULE_PLAYER_COUNT[next]));
  };

  const playerName = (playerId: string): string =>
    props.session.players.find(player => player.id === playerId)?.name ??
    playerId;

  const movePlayer = (from: number, delta: number) => {
    setOrder(previous => {
      const to = from + delta;
      const moved = previous[from];
      if (moved === undefined || to < 0 || to >= previous.length) {
        return previous;
      }
      const next = [...previous];
      next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  const updateUma = (rank: number, value: string) => {
    setUmaTexts(previous =>
      previous.map((current, index) => (index === rank ? value : current)),
    );
  };

  const submit = () => {
    const startScoreValue = parseIntegerInput(startScore());
    if (startScoreValue === undefined || startScoreValue <= 0) {
      setError(t().startScoreRequired);
      return;
    }
    const returnScoreValue = parseIntegerInput(returnScore());
    if (returnScoreValue === undefined || returnScoreValue <= 0) {
      setError(t().returnScoreRequired);
      return;
    }
    const uma: number[] = [];
    for (const text of umaTexts().slice(0, playerCount())) {
      const value = parseIntegerInput(text);
      if (value === undefined) {
        setError(t().umaIntegerRequired);
        return;
      }
      uma.push(value);
    }
    const failure = props.onSubmit({
      playerOrder: order(),
      returnScore: returnScoreValue,
      rule: rule(),
      startScore: startScoreValue,
      uma,
    });
    if (failure === undefined) {
      props.onClose();
    } else {
      setError(failure);
    }
  };

  return (
    <Dialog
      actions={
        <>
          <Button onClick={props.onClose} variant="ghost">
            {t().cancel}
          </Button>
          <Button onClick={submit}>{t().save}</Button>
        </>
      }
      onClose={props.onClose}
      open
      title={t().tableSettingsTitle}
    >
      <div class="game-form">
        <div class="game-field">
          <span class="game-field-label">{t().rule}</span>
          <SegmentedControl
            label={t().rule}
            onChange={applyRule}
            options={ruleOptions()}
            value={rule()}
          />
        </div>
        <div class="game-field-row">
          <PointsField
            label={t().startScoreField}
            onChange={setStartScore}
            value={startScore()}
          />
          <PointsField
            hint={t().returnScoreHint}
            label={t().returnScoreField}
            onChange={setReturnScore}
            value={returnScore()}
          />
        </div>
        <div class="game-field">
          <span class="game-field-label">
            {t().umaThousandField}
            <Hint text={t().umaHint} />
          </span>
          <div class="game-field-row">
            <Index each={umaTexts().slice(0, playerCount())}>
              {(uma, rank) => (
                <PointsField
                  label={t().rankLabel(rank + 1)}
                  onChange={value => {
                    updateUma(rank, value);
                  }}
                  value={uma()}
                />
              )}
            </Index>
          </div>
        </div>
        <Show when={drift() !== 0}>
          <p class="text-[13px] text-[var(--danger)]">
            {t().tableSettlementEditWarning(signedPoints(drift()))}
          </p>
        </Show>
        <div class="game-field">
          <span class="game-field-label">{t().tableSeatsLabel}</span>
          <div class="flex flex-col gap-1">
            <For each={order()}>
              {(playerId, index) => (
                <div class="flex items-center gap-2">
                  <span class="min-w-0 flex-1 text-sm wrap-anywhere">
                    {playerName(playerId)}
                  </span>
                  <Button
                    ariaLabel={`${t().moveUp} ${playerName(playerId)}`}
                    disabled={index() === 0}
                    onClick={() => {
                      movePlayer(index(), -1);
                    }}
                    size="sm"
                    variant="ghost"
                  >
                    ↑
                  </Button>
                  <Button
                    ariaLabel={`${t().moveDown} ${playerName(playerId)}`}
                    disabled={index() === order().length - 1}
                    onClick={() => {
                      movePlayer(index(), 1);
                    }}
                    size="sm"
                    variant="ghost"
                  >
                    ↓
                  </Button>
                </div>
              )}
            </For>
          </div>
          <p class="game-form-hint">{t().tableSeatsHint}</p>
        </div>
        <p class="game-form-hint">{t().tableSettingsHint}</p>
        <Show when={error() !== ''}>
          <p class="game-form-error">{error()}</p>
        </Show>
      </div>
    </Dialog>
  );
}

export default TableSettingsDialog;
