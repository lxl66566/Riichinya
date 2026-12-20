import {
  For,
  Index,
  Show,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  untrack,
  type JSX,
} from 'solid-js';

import Button from '../../components/ui/Button';
import { cx } from '../../components/ui/cx';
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
import { PointsField, TextField } from './Fields';
import { parseSettlementFields, sessionPresetFields } from './session-form';

export interface SessionSettingsDialogProps {
  onClose: () => void;
  /** Returns an error message, or undefined when the store accepted the draft. */
  onSubmit: (draft: SessionSettingsDraft) => string | undefined;
  session: Session;
}

export interface SessionSettingsDraft {
  name: string;
  table: SessionTablePatch;
}

/**
 * Edits the name, rule and preset of a stored table in one dialog. The fields
 * start at the stored values so a single wrong value stays one edit away;
 * players are renamed from the board instead.
 */
function SessionSettingsDialog(props: SessionSettingsDialogProps): JSX.Element {
  const t = useMessages();
  const stored = untrack(() => props.session);
  const ruleOptions = createMemo<readonly SegmentedOption<RuleKind>[]>(() => [
    { label: t().ruleName('yonma'), value: 'yonma' },
    { label: t().ruleName('sanma'), value: 'sanma' },
  ]);
  const [rule, setRule] = createSignal<RuleKind>(stored.rule);
  const playerCount = (): number => RULE_PLAYER_COUNT[rule()];
  const [name, setName] = createSignal(stored.name);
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
  const [dragId, setDragId] = createSignal<string | undefined>();
  const [error, setError] = createSignal('');
  const rowElements = new Map<string, HTMLElement>();

  // A store rejection describes the input as it was submitted; any later edit
  // makes it stale.
  createEffect(() => {
    name();
    startScore();
    returnScore();
    umaTexts();
    setError('');
  });

  const changeRule = (next: RuleKind) => {
    setRule(next);
    // The new rule brings its own uma count; seats beyond its table are dropped.
    setUmaTexts(sessionPresetFields(next).uma);
    setOrder(
      stored.players.slice(0, RULE_PLAYER_COUNT[next]).map(player => player.id),
    );
    setError('');
  };

  // Warns instead of blocking, like the create dialog: a host may deliberately
  // run an uneven table.
  const drift = createMemo(() => {
    const table = parseSettlementFields(
      { returnScore: returnScore(), startScore: startScore(), uma: umaTexts() },
      playerCount(),
    );
    return table === undefined ? 0 : settlementDrift(table);
  });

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

  // A row takes the dragged seat as soon as the pointer enters it, so the list
  // previews the drop position without measuring gaps between rows.
  const dragOver = (event: PointerEvent) => {
    const active = dragId();
    if (active === undefined) {
      return;
    }
    for (const [playerId, element] of rowElements) {
      if (playerId === active) {
        continue;
      }
      const box = element.getBoundingClientRect();
      if (event.clientY < box.top || event.clientY > box.bottom) {
        continue;
      }
      const from = order().indexOf(active);
      const to = order().indexOf(playerId);
      if (from === -1 || to === -1 || from === to) {
        return;
      }
      setOrder(previous => {
        const next = [...previous];
        const [moved] = next.splice(from, 1);
        if (moved !== undefined) {
          next.splice(to, 0, moved);
        }
        return next;
      });
      return;
    }
  };

  const endDrag = () => {
    setDragId(undefined);
    window.removeEventListener('pointermove', dragOver);
    window.removeEventListener('pointerup', endDrag);
    window.removeEventListener('pointercancel', endDrag);
  };

  const startDrag = (event: PointerEvent, playerId: string) => {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    endDrag();
    setDragId(playerId);
    window.addEventListener('pointermove', dragOver);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
  };

  onCleanup(endDrag);

  const updateUma = (rank: number, value: string) => {
    setUmaTexts(previous =>
      previous.map((current, index) => (index === rank ? value : current)),
    );
  };

  const submit = () => {
    const sessionName = name().trim();
    if (sessionName === '') {
      setError(t().sessionNameRequired);
      return;
    }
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
      name: sessionName,
      table: {
        playerOrder: order(),
        returnScore: returnScoreValue,
        rule: rule(),
        startScore: startScoreValue,
        uma,
      },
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
          <Button type="submit">{t().save}</Button>
        </>
      }
      onClose={props.onClose}
      onSubmit={submit}
      open
      title={t().tableSettingsTitle}
    >
      <div class="game-form">
        <TextField
          label={t().sessionNameLabel}
          onChange={setName}
          value={name()}
        />
        <div class="game-field">
          <span class="game-field-label">{t().rule}</span>
          <SegmentedControl
            label={t().rule}
            onChange={changeRule}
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
          <span class="game-field-label">
            {t().tableSeatsLabel}
            <Hint text={t().tableSeatsHint} />
          </span>
          <div class="flex flex-col gap-1">
            <For each={order()}>
              {(playerId, index) => (
                <div
                  class={cx(
                    'flex items-center gap-2 rounded-[var(--radius-sm)] px-1',
                    dragId() === playerId && 'bg-[var(--surface-sunken)]',
                  )}
                  ref={element => {
                    rowElements.set(playerId, element);
                  }}
                >
                  <button
                    aria-label={t().seatDragHandle(playerName(playerId))}
                    class="game-seat-handle"
                    onKeyDown={event => {
                      if (event.key === 'ArrowUp') {
                        event.preventDefault();
                        movePlayer(index(), -1);
                      } else if (event.key === 'ArrowDown') {
                        event.preventDefault();
                        movePlayer(index(), 1);
                      }
                    }}
                    onPointerDown={event => {
                      startDrag(event, playerId);
                    }}
                    type="button"
                  >
                    <span
                      aria-hidden="true"
                      class="i-lucide-grip-vertical h-4 w-4"
                    />
                  </button>
                  <span class="min-w-0 flex-1 text-sm wrap-anywhere">
                    {playerName(playerId)}
                  </span>
                </div>
              )}
            </For>
          </div>
        </div>
        <p class="game-form-hint">{t().tableSettingsHint}</p>
        <Show when={error() !== ''}>
          <p class="game-form-error">{error()}</p>
        </Show>
      </div>
    </Dialog>
  );
}

export default SessionSettingsDialog;
