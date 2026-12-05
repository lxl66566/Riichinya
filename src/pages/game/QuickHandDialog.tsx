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
import { seatCount } from '../../core/rules';
import type { WinMethod } from '../../core/types';
import {
  RIICHI_STICK_VALUE,
  type Session,
  sessionPot,
} from '../../store/sessions';
import { deltaTone, parseIntegerInput, signedPoints } from './deltas';
import type { EntryDraft } from './EntryDialog';
import { PointsField, TextField } from './Fields';
import {
  assertPotCovers,
  hanFuDeltas,
  handLabel,
  MAX_QUICK_HAN,
  manualDeltas,
  toPlayerDeltas,
} from './hand-quick';

export interface QuickHandDialogProps {
  onClose: () => void;
  /** Returns an error message, or undefined when the store accepted the entry. */
  onSubmit: (draft: EntryDraft) => string | undefined;
  session: Session;
}

type PaymentMode = 'hanFu' | 'manual';

type PreviewResult = QuickHandPreview | { error: string };

interface QuickHandPreview {
  deltas: number[];
  label: string;
  potDelta: number;
}

const METHOD_OPTIONS: readonly SegmentedOption<WinMethod>[] = [
  { label: '荣和', value: 'ron' },
  { label: '自摸', value: 'tsumo' },
];

const MODE_OPTIONS: readonly SegmentedOption<PaymentMode>[] = [
  { label: '番/符 早見', value: 'hanFu' },
  { label: '直接点数', value: 'manual' },
];

/** Adds a hand from the table without opening the full calculator. */
function QuickHandDialog(props: QuickHandDialogProps): JSX.Element {
  const [winnerSeat, setWinnerSeat] = createSignal(0);
  const [dealerSeat, setDealerSeat] = createSignal(0);
  const [method, setMethod] = createSignal<WinMethod>('ron');
  const [mode, setMode] = createSignal<PaymentMode>('hanFu');
  const [discarderSeat, setDiscarderSeat] = createSignal(1);
  const [hanText, setHanText] = createSignal('3');
  const [fuText, setFuText] = createSignal('30');
  const [honbaText, setHonbaText] = createSignal('0');
  const [sticksText, setSticksText] = createSignal('0');
  const [round, setRound] = createSignal('東1局');
  const [payments, setPayments] = createSignal<string[]>(
    untrack(() => props.session.players.map(() => '0')),
  );
  const [error, setError] = createSignal('');

  const seatOptions = (excludeSeat?: number): SegmentedOption<string>[] =>
    props.session.players.map((player, seat) => ({
      disabled: seat === excludeSeat,
      label: player.name,
      value: String(seat),
    }));

  const chooseWinner = (value: string) => {
    const seat = Number(value);
    setWinnerSeat(seat);
    if (discarderSeat() === seat) {
      setDiscarderSeat(seat === 0 ? 1 : 0);
    }
  };

  const updatePayment = (seat: number, value: string) => {
    setPayments(previous =>
      previous.map((current, index) => (index === seat ? value : current)),
    );
  };

  const preview = createMemo<PreviewResult>(() => {
    try {
      const winner = winnerSeat();
      const dealer = dealerSeat();
      const sticks = requireInteger(sticksText(), '供托');
      assertPotCovers(sticks, sessionPot(props.session));
      const potDelta = 0 - sticks * RIICHI_STICK_VALUE;
      if (mode() === 'manual') {
        const entered = props.session.players.map((player, seat) =>
          seat === winner
            ? 0
            : requireInteger(payments()[seat] ?? '0', `${player.name} 的支付`),
        );
        return {
          deltas: manualDeltas({
            payments: entered,
            playerCount: entered.length,
            riichiSticks: sticks,
            winnerSeat: winner,
          }),
          label: handLabel({
            dealerSeat: dealer,
            honba: 0,
            round: round(),
            winMethod: method(),
            winnerSeat: winner,
          }),
          potDelta,
        };
      }

      const han = requireInteger(hanText(), '番数');
      const fu = requireInteger(fuText(), '符数');
      const honba = requireInteger(honbaText(), '本场数');
      const expectedPlayers = seatCount(props.session.rule);
      if (props.session.players.length !== expectedPlayers) {
        throw new Error(
          `番/符早见需要 ${String(expectedPlayers)} 名玩家，当前对局有 ${String(props.session.players.length)} 名`,
        );
      }
      if (han < 1 || han > MAX_QUICK_HAN) {
        throw new Error(`番数需在 1–${String(MAX_QUICK_HAN)} 之间`);
      }
      if (fu < 20 || fu > 110) {
        throw new Error('符数需在 20–110 之间');
      }
      if (honba < 0) {
        throw new Error('本场数不能为负');
      }
      const common = {
        dealerSeat: dealer,
        fu,
        han,
        honba,
        riichiSticks: sticks,
        rule: props.session.rule,
        winnerSeat: winner,
      };
      const deltas =
        method() === 'ron'
          ? hanFuDeltas({
              ...common,
              discarderSeat: discarderSeat(),
              winMethod: 'ron',
            })
          : hanFuDeltas({ ...common, winMethod: 'tsumo' });
      return {
        deltas,
        label: handLabel({
          dealerSeat: dealer,
          fu,
          han,
          honba,
          round: round(),
          winMethod: method(),
          winnerSeat: winner,
        }),
        potDelta,
      };
    } catch (caught) {
      return {
        error: caught instanceof Error ? caught.message : String(caught),
      };
    }
  });

  const previewData = () => {
    const result = preview();
    return 'error' in result ? undefined : result;
  };
  const previewError = () => {
    const result = preview();
    return 'error' in result ? result.error : '';
  };
  const previewChips = createMemo(() => {
    const result = preview();
    if ('error' in result) {
      return [];
    }
    return props.session.players.map((player, seat) => ({
      delta: result.deltas[seat] ?? 0,
      player,
    }));
  });

  const submit = () => {
    const data = previewData();
    if (!data) {
      setError(previewError());
      return;
    }
    const failure = props.onSubmit({
      deltas: toPlayerDeltas(
        props.session.players.map(player => player.id),
        data.deltas,
      ),
      kind: 'hand',
      label: data.label,
      potDelta: data.potDelta,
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
          <Button disabled={previewData() === undefined} onClick={submit}>
            记录和了
          </Button>
        </>
      }
      onClose={props.onClose}
      open
      title="快速和了"
    >
      <div class="game-form">
        <div class="game-field">
          <span class="game-field-label">和了者</span>
          <SegmentedControl
            label="和了者"
            onChange={chooseWinner}
            options={seatOptions()}
            value={String(winnerSeat())}
          />
        </div>
        <div class="game-field">
          <span class="game-field-label">方式</span>
          <SegmentedControl
            label="和了方式"
            onChange={setMethod}
            options={METHOD_OPTIONS}
            value={method()}
          />
        </div>
        <div class="game-field">
          <span class="game-field-label">录入方式</span>
          <SegmentedControl
            label="录入方式"
            onChange={setMode}
            options={MODE_OPTIONS}
            value={mode()}
          />
        </div>
        <div class="game-field">
          <span class="game-field-label">亲家</span>
          <SegmentedControl
            label="亲家"
            onChange={value => {
              setDealerSeat(Number(value));
            }}
            options={seatOptions()}
            value={String(dealerSeat())}
          />
        </div>
        <Show when={method() === 'ron'}>
          <div class="game-field">
            <span class="game-field-label">放铳者</span>
            <SegmentedControl
              label="放铳者"
              onChange={value => {
                setDiscarderSeat(Number(value));
              }}
              options={seatOptions(winnerSeat())}
              value={String(discarderSeat())}
            />
          </div>
        </Show>

        <Show
          fallback={
            <div class="game-field-row">
              <For each={props.session.players}>
                {(player, seat) => (
                  <Show when={seat() !== winnerSeat()}>
                    <PointsField
                      label={`${player.name} 支付`}
                      onChange={value => {
                        updatePayment(seat(), value);
                      }}
                      value={payments()[seat()] ?? '0'}
                    />
                  </Show>
                )}
              </For>
            </div>
          }
          when={mode() === 'hanFu'}
        >
          <div class="game-field-row">
            <PointsField label="番数" onChange={setHanText} value={hanText()} />
            <PointsField label="符数" onChange={setFuText} value={fuText()} />
            <PointsField
              label="本场数"
              onChange={setHonbaText}
              value={honbaText()}
            />
          </div>
          <p class="game-form-hint">13 翻起为役满，26 翻为二倍役满。</p>
        </Show>

        <div class="game-field-row">
          <TextField
            label="局（可留空）"
            onChange={setRound}
            placeholder="東1局"
            value={round()}
          />
          <PointsField
            label="供托（立直棒）"
            onChange={setSticksText}
            value={sticksText()}
          />
        </div>

        <div class="game-preview">
          <Show
            fallback={<p class="game-form-error">{previewError()}</p>}
            when={previewData()}
          >
            {data => (
              <>
                <p class="game-preview-label">记录：{data().label}</p>
                <div class="game-chips">
                  <For each={previewChips()}>
                    {chip => (
                      <span
                        class={`game-chip game-chip--${deltaTone(chip.delta)}`}
                      >
                        <span class="game-chip-name">{chip.player.name}</span>
                        <span>{signedPoints(chip.delta)}</span>
                      </span>
                    )}
                  </For>
                </div>
              </>
            )}
          </Show>
        </div>

        <Show when={error() !== ''}>
          <p class="game-form-error">{error()}</p>
        </Show>
      </div>
    </Dialog>
  );
}

function requireInteger(text: string, name: string): number {
  const value = parseIntegerInput(text);
  if (value === undefined) {
    throw new Error(`${name}必须是整数`);
  }
  return value;
}

export default QuickHandDialog;
