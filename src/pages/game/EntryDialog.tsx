import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  untrack,
  type JSX,
} from 'solid-js';

import Button from '../../components/ui/Button';
import Dialog from '../../components/ui/Dialog';
import SegmentedControl, {
  type SegmentedOption,
} from '../../components/ui/SegmentedControl';
import { useMessages } from '../../i18n/use-messages';
import type {
  EntryKind,
  HandEntryDetail,
  Session,
  SessionEntry,
} from '../../store/sessions';
import { parseIntegerInput, signedPoints, sumDeltas } from './deltas';
import { PointsField, TextField } from './Fields';

export interface EntryDialogProps {
  /** Present when editing an existing entry. */
  entry?: SessionEntry;
  onClose: () => void;
  /** Returns an error message, or undefined when the store accepted the entry. */
  onSubmit: (draft: EntryDraft) => string | undefined;
  session: Session;
}

export interface EntryDraft {
  deltas: Record<string, number>;
  /** Cleared on edits, so a hand-edited label wins over the stored detail. */
  detail?: HandEntryDetail | undefined;
  kind: EntryKind;
  label: string;
  potDelta: number;
}

function EntryDialog(props: EntryDialogProps): JSX.Element {
  const t = useMessages();
  const kindOptions = createMemo<readonly SegmentedOption<EntryKind>[]>(() => [
    { label: t().kindHand, value: 'hand' },
    { label: t().kindDraw, value: 'draw' },
    { label: t().kindRiichi, value: 'riichi' },
    { label: t().kindAdjust, value: 'adjust' },
  ]);
  const [kind, setKind] = createSignal<EntryKind>(
    untrack(() => props.entry?.kind ?? 'hand'),
  );
  const [label, setLabel] = createSignal(
    untrack(() => props.entry?.label ?? ''),
  );
  const [deltaTexts, setDeltaTexts] = createSignal<Record<string, string>>(
    untrack(() =>
      Object.fromEntries(
        props.session.players.map(player => [
          player.id,
          String(props.entry?.deltas[player.id] ?? 0),
        ]),
      ),
    ),
  );
  const [potText, setPotText] = createSignal(
    untrack(() => String(props.entry?.potDelta ?? 0)),
  );
  const [error, setError] = createSignal('');

  const liveSum = createMemo<number | undefined>(() => {
    let sum = parseIntegerInput(potText());
    if (sum === undefined) {
      return undefined;
    }
    for (const player of props.session.players) {
      const value = parseIntegerInput(deltaTexts()[player.id] ?? '0');
      if (value === undefined) {
        return undefined;
      }
      sum += value;
    }
    return sum;
  });

  const updateDelta = (playerId: string, value: string) => {
    setDeltaTexts(previous => ({ ...previous, [playerId]: value }));
  };

  // A store rejection describes the input as it was submitted; any later
  // edit makes it stale.
  createEffect(() => {
    kind();
    label();
    deltaTexts();
    potText();
    setError('');
  });

  const submit = () => {
    const entryLabel = label().trim();
    if (entryLabel === '') {
      setError(t().entryNoteRequired);
      return;
    }
    const deltas: Record<string, number> = {};
    for (const player of props.session.players) {
      const value = parseIntegerInput(deltaTexts()[player.id] ?? '0');
      if (value === undefined) {
        setError(t().entryPointsInteger(player.name));
        return;
      }
      deltas[player.id] = value;
    }
    const potDelta = parseIntegerInput(potText());
    if (potDelta === undefined) {
      setError(t().potDeltaIntegerRequired);
      return;
    }
    if (kind() !== 'adjust' && sumDeltas(deltas) + potDelta !== 0) {
      setError(
        t().entryBalanceRequired(signedPoints(sumDeltas(deltas) + potDelta)),
      );
      return;
    }
    const failure = props.onSubmit({
      deltas,
      // An edited label is the source of truth; a stored detail no longer is.
      detail: undefined,
      kind: kind(),
      label: entryLabel,
      potDelta,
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
      title={props.entry ? t().editEntryTitle : t().manualEntryTitle}
    >
      <div class="game-form">
        <SegmentedControl
          label={t().entryTypeField}
          onChange={setKind}
          options={kindOptions()}
          value={kind()}
        />
        <TextField
          label={t().entryNoteField}
          onChange={setLabel}
          placeholder={t().entryNotePlaceholder}
          value={label()}
        />
        <p class="game-form-hint">
          {kind() === 'adjust' ? t().entryAdjustHint : t().entrySumHint}
          {liveSum() === undefined
            ? undefined
            : t().entryLiveSum(signedPoints(liveSum() ?? 0))}
        </p>
        <div class="game-field-row">
          <For each={props.session.players}>
            {player => (
              <PointsField
                label={player.name}
                onChange={value => {
                  updateDelta(player.id, value);
                }}
                value={deltaTexts()[player.id] ?? '0'}
              />
            )}
          </For>
        </div>
        <PointsField
          label={t().potDeltaField}
          onChange={setPotText}
          value={potText()}
        />
        <Show when={error() !== ''}>
          <p class="game-form-error">{error()}</p>
        </Show>
      </div>
    </Dialog>
  );
}

export default EntryDialog;
