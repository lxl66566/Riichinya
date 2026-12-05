import {
  For,
  Show,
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
import type { EntryKind, Session, SessionEntry } from '../../store/sessions';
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
  kind: EntryKind;
  label: string;
  potDelta: number;
}

const KIND_OPTIONS: readonly SegmentedOption<EntryKind>[] = [
  { label: '和了', value: 'hand' },
  { label: '流局', value: 'draw' },
  { label: '立直', value: 'riichi' },
  { label: '修正', value: 'adjust' },
];

function EntryDialog(props: EntryDialogProps): JSX.Element {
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

  const submit = () => {
    const entryLabel = label().trim();
    if (entryLabel === '') {
      setError('请填写记录说明');
      return;
    }
    const deltas: Record<string, number> = {};
    for (const player of props.session.players) {
      const value = parseIntegerInput(deltaTexts()[player.id] ?? '0');
      if (value === undefined) {
        setError(`${player.name} 的点数必须是整数`);
        return;
      }
      deltas[player.id] = value;
    }
    const potDelta = parseIntegerInput(potText());
    if (potDelta === undefined) {
      setError('供托增减必须是整数');
      return;
    }
    if (kind() !== 'adjust' && sumDeltas(deltas) + potDelta !== 0) {
      setError(
        `点数与供托合计必须为 0，当前为 ${signedPoints(sumDeltas(deltas) + potDelta)}`,
      );
      return;
    }
    const failure = props.onSubmit({
      deltas,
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
            取消
          </Button>
          <Button onClick={submit}>保存</Button>
        </>
      }
      onClose={props.onClose}
      open
      title={props.entry ? '编辑记录' : '手动录入'}
    >
      <div class="game-form">
        <SegmentedControl
          label="记录类型"
          onChange={setKind}
          options={KIND_OPTIONS}
          value={kind()}
        />
        <TextField
          label="说明"
          onChange={setLabel}
          placeholder="例如 東1局 荣和"
          value={label()}
        />
        <p class="game-form-hint">
          {kind() === 'adjust'
            ? '修正可以只改部分玩家，合计不必为 0。'
            : '点数与供托合计必须为 0：立直入托写正数，和了取走供托写负数。'}
          {liveSum() === undefined
            ? undefined
            : ` 当前合计 ${signedPoints(liveSum() ?? 0)}。`}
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
        <PointsField label="供托增减" onChange={setPotText} value={potText()} />
        <Show when={error() !== ''}>
          <p class="game-form-error">{error()}</p>
        </Show>
      </div>
    </Dialog>
  );
}

export default EntryDialog;
