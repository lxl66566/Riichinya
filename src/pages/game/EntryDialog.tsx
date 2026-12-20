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
import {
  type EntryDetail,
  type EntryKind,
  potBeforeEntry,
  RIICHI_STICK_VALUE,
  type Session,
  type SessionEntry,
} from '../../store/sessions';
import {
  formatPoints,
  parseIntegerInput,
  signedPoints,
  sumDeltas,
} from './deltas';
import { riichiEntryLabel } from './entry-detail';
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
  detail?: EntryDetail | undefined;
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
  const declarerOptions = (): SegmentedOption<string>[] =>
    props.session.players.map(player => ({
      label: player.name,
      value: player.id,
    }));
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
    untrack(() =>
      String(props.entry?.kind === 'adjust' ? props.entry.potDelta : 0),
    ),
  );
  const [declarerId, setDeclarerId] = createSignal(
    untrack(() => {
      const detail = props.entry?.detail;
      if (
        detail?.source === 'riichi' &&
        detail.declarerPlayerId !== undefined &&
        props.session.players.some(
          player => player.id === detail.declarerPlayerId,
        )
      ) {
        return detail.declarerPlayerId;
      }
      if (props.entry?.kind === 'riichi') {
        const payer = Object.entries(props.entry.deltas).find(
          ([, delta]) => delta < 0,
        )?.[0];
        if (
          payer !== undefined &&
          props.session.players.some(player => player.id === payer)
        ) {
          return payer;
        }
      }
      return props.session.players[0]?.id ?? '';
    }),
  );
  const [sticksText, setSticksText] = createSignal(
    untrack(() => {
      const potDelta = props.entry?.potDelta ?? 0;
      return props.entry?.kind === 'riichi' &&
        potDelta > 0 &&
        potDelta % RIICHI_STICK_VALUE === 0
        ? String(potDelta / RIICHI_STICK_VALUE)
        : '1';
    }),
  );
  const [error, setError] = createSignal('');

  // Pot replayed before the entry being edited; a new entry sees the whole pot.
  const potBefore = (): number => potBeforeEntry(props.session, props.entry);
  const autoPotDelta = (): number => (kind() === 'hand' ? 0 - potBefore() : 0);

  const liveSum = createMemo<number | undefined>(() => {
    if (kind() === 'riichi') {
      return undefined;
    }
    let sum =
      kind() === 'adjust' ? parseIntegerInput(potText()) : autoPotDelta();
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
    declarerId();
    sticksText();
    setError('');
  });

  const submit = () => {
    if (kind() === 'riichi') {
      const declarer = props.session.players.find(
        player => player.id === declarerId(),
      );
      if (!declarer) {
        setError(t().gamePlayerMissing);
        return;
      }
      const sticks = parseIntegerInput(sticksText());
      if (sticks === undefined || sticks < 1) {
        setError(t().entryRiichiSticksRequired);
        return;
      }
      const amount = sticks * RIICHI_STICK_VALUE;
      const deltas: Record<string, number> = {};
      for (const player of props.session.players) {
        deltas[player.id] = player.id === declarer.id ? -amount : 0;
      }
      const failure = props.onSubmit({
        deltas,
        detail: { declarerPlayerId: declarer.id, source: 'riichi' },
        kind: 'riichi',
        label: riichiEntryLabel(declarer.name, 'zh'),
        potDelta: amount,
      });
      if (failure === undefined) {
        props.onClose();
      } else {
        setError(failure);
      }
      return;
    }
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
    const potDelta =
      kind() === 'adjust' ? parseIntegerInput(potText()) : autoPotDelta();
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
          <Button type="submit">{t().save}</Button>
        </>
      }
      onClose={props.onClose}
      onSubmit={submit}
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
        <Show when={kind() !== 'riichi'}>
          <TextField
            label={t().entryNoteField}
            onChange={setLabel}
            placeholder={t().entryNotePlaceholder}
            value={label()}
          />
        </Show>
        <Show when={kind() === 'riichi'}>
          <div class="game-field">
            <span class="game-field-label">{t().riichiDeclarers}</span>
            <SegmentedControl
              label={t().riichiDeclarers}
              onChange={setDeclarerId}
              options={declarerOptions()}
              value={declarerId()}
            />
          </div>
          <PointsField
            label={t().riichiSticksField}
            onChange={setSticksText}
            value={sticksText()}
          />
        </Show>
        <Show when={kind() !== 'riichi'}>
          <p class="game-form-hint">
            {kind() === 'adjust' ? t().entryAdjustHint : t().entrySumHint}
            {liveSum() === undefined
              ? undefined
              : t().entryLiveSum(signedPoints(liveSum() ?? 0))}
          </p>
          <Show when={kind() === 'hand'}>
            <p class="game-form-hint">
              {t().entryHandPotHint(formatPoints(potBefore()))}
            </p>
          </Show>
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
          <Show when={kind() === 'adjust'}>
            <PointsField
              label={t().potDeltaField}
              onChange={setPotText}
              value={potText()}
            />
          </Show>
        </Show>
        <Show when={error() !== ''}>
          <p class="game-form-error">{error()}</p>
        </Show>
      </div>
    </Dialog>
  );
}

export default EntryDialog;
