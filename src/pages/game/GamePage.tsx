import {
  createEffect,
  onCleanup,
  Show,
  createMemo,
  createSignal,
  type JSX,
} from 'solid-js';

import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { useLocale, useMessages } from '../../i18n/use-messages';
import {
  getSessionsStore,
  newId,
  nextEntryCreatedAt,
  playerTotals,
  RIICHI_STICK_VALUE,
  RULE_PLAYER_COUNT,
  type Session,
  type SessionEntry,
  type SessionStatePatch,
  UMA_UNIT,
} from '../../store/sessions';
import {
  activeSessionId,
  resolveActiveSession,
  setActiveSessionId,
} from './active-session';
import ConfirmDialog from './ConfirmDialog';
import CorrectScoreDialog from './CorrectScoreDialog';
import {
  correctionDelta,
  entryDeltaSummary,
  formatPoints,
  potText,
  signedPoints,
} from './deltas';
import {
  adjustEntryLabel,
  entryLogLabel,
  hasHandRoles,
  isQuickDrawEntry,
  riichiEntryLabel,
} from './entry-detail';
import EntryDialog, { type EntryDraft } from './EntryDialog';
import EntryLog, { type EntryLogUndo } from './EntryLog';
import QuickDrawDialog from './QuickDrawDialog';
import QuickHandDialog from './QuickHandDialog';
import RenameDialog from './RenameDialog';
import { advanceRoundForHand, drawRoundPatch } from './round-state';
import RoundStateBar from './RoundStateBar';
import RoundStateDialog from './RoundStateDialog';
import ScoreBoard from './ScoreBoard';
import SessionCreateDialog from './SessionCreateDialog';
import SessionPickerDialog from './SessionPickerDialog';
import SessionSettingsDialog, {
  type SessionSettingsDraft,
} from './SessionSettingsDialog';
import { describeStoreError } from './store-errors';

type DialogState =
  | { entry: SessionEntry; kind: 'deleteEntry' }
  | { entry: SessionEntry; kind: 'editEntry' }
  | { kind: 'addEntry' }
  | { kind: 'correct'; playerId: string }
  | { kind: 'createSession' }
  | { kind: 'deleteSession' }
  | { kind: 'quickDraw' }
  | { kind: 'quickHand' }
  | { kind: 'renamePlayer'; playerId: string }
  | { kind: 'roundState' }
  | { kind: 'sessionPicker' }
  | { kind: 'sessionSettings' };

/** How long a deleted entry stays restorable. */
const UNDO_WINDOW_MS = 10_000;

/** Last deletion, kept until its window runs out or another one replaces it. */
interface DeletedEntry {
  entry: SessionEntry;
  sessionId: string;
}

/** Team scorekeeper: sessions, live standings and an auditable entry log. */
function GamePage(): JSX.Element {
  const store = getSessionsStore();
  const sessions = store.value;
  const t = useMessages();
  const locale = useLocale();
  const activeId = activeSessionId;
  const setActiveId = setActiveSessionId;
  const [dialog, setDialog] = createSignal<DialogState | undefined>(undefined);
  const [pageError, setPageError] = createSignal('');
  const [deleted, setDeleted] = createSignal<DeletedEntry | undefined>(
    undefined,
  );

  // The window restarts on every deletion and is cleared by the undo itself.
  createEffect(() => {
    if (!deleted()) {
      return;
    }
    const timer = setTimeout(() => {
      setDeleted(undefined);
    }, UNDO_WINDOW_MS);
    onCleanup(() => {
      clearTimeout(timer);
    });
  });

  const activeSession = createMemo<Session | undefined>(() =>
    resolveActiveSession(sessions(), activeId()),
  );

  // A page error belongs to the session it happened on; it clears when the
  // active session changes or a store write lands.
  createEffect(() => {
    activeSession();
    setPageError('');
  });
  const editTarget = createMemo(() => {
    const state = dialog();
    const session = activeSession();
    return state?.kind === 'editEntry' && session
      ? { entry: state.entry, session }
      : undefined;
  });
  const deleteTarget = createMemo(() => {
    const state = dialog();
    const session = activeSession();
    return state?.kind === 'deleteEntry' && session
      ? { entry: state.entry, session }
      : undefined;
  });
  const renamePlayerTarget = createMemo(() => {
    const state = dialog();
    const session = activeSession();
    if (state?.kind !== 'renamePlayer' || !session) {
      return undefined;
    }
    const player = session.players.find(item => item.id === state.playerId);
    return player ? { player, session } : undefined;
  });
  const correctTarget = createMemo(() => {
    const state = dialog();
    const session = activeSession();
    if (state?.kind !== 'correct' || !session) {
      return undefined;
    }
    const player = session.players.find(item => item.id === state.playerId);
    const total = player ? playerTotals(session)[player.id] : undefined;
    return player && total !== undefined
      ? { player, session, total }
      : undefined;
  });

  const closeDialog = () => {
    setDialog(undefined);
  };

  const handleCreateSession = (session: Session) => {
    try {
      store.addSession(session);
      setActiveId(session.id);
      closeDialog();
    } catch (caught) {
      setPageError(describeStoreError(caught, locale()));
    }
  };

  const handleRenamePlayer = (
    session: Session,
    playerId: string,
    name: string,
  ): string | undefined => {
    try {
      store.renamePlayer(session.id, playerId, name);
      return undefined;
    } catch (caught) {
      return describeStoreError(caught, locale());
    }
  };

  const handleDeleteSession = (session: Session): string | undefined => {
    try {
      // Stay on the tab beside the deleted session instead of the list tail.
      const list = sessions();
      const index = list.findIndex(item => item.id === session.id);
      const neighbor = list[index - 1] ?? list[index + 1];
      store.deleteSession(session.id);
      setActiveId(neighbor?.id);
      return undefined;
    } catch (caught) {
      return describeStoreError(caught, locale());
    }
  };

  const handleAddEntry = (
    session: Session,
    draft: EntryDraft,
  ): string | undefined => {
    try {
      // Quick hands with winner roles and quick draws advance the round in the
      // same write; manual entries without roles and edits leave it alone.
      const detail = draft.detail;
      const patch =
        draft.kind === 'draw' && detail?.source === 'quick-draw'
          ? drawRoundPatch(
              session,
              detail.tenpaiPlayerIds.includes(session.dealerPlayerId),
            )
          : advanceRoundForHand(
              session,
              draft.kind === 'hand' &&
                (detail?.source === 'quick' || detail?.source === 'calculator')
                ? detail.winnerPlayerId
                : undefined,
            );
      store.addEntries(
        session.id,
        [
          {
            ...draft,
            createdAt: nextEntryCreatedAt(session),
            id: newId(),
          },
        ],
        patch,
      );
      return undefined;
    } catch (caught) {
      return describeStoreError(caught, locale());
    }
  };

  const handleUpdateEntry = (
    session: Session,
    entry: SessionEntry,
    draft: EntryDraft,
  ): string | undefined => {
    try {
      store.updateEntry(session.id, entry.id, draft);
      return undefined;
    } catch (caught) {
      return describeStoreError(caught, locale());
    }
  };

  const handleDeleteEntry = (
    session: Session,
    entry: SessionEntry,
  ): string | undefined => {
    try {
      store.deleteEntry(session.id, entry.id);
      // The entry keeps its id and createdAt, so restoring it replays the pot
      // and the sort order exactly as before.
      setDeleted({ entry, sessionId: session.id });
      return undefined;
    } catch (caught) {
      return describeStoreError(caught, locale());
    }
  };

  const handleUndoDelete = () => {
    const target = deleted();
    if (!target) {
      return;
    }
    setDeleted(undefined);
    try {
      store.addEntry(target.sessionId, target.entry);
    } catch (caught) {
      setPageError(describeStoreError(caught, locale()));
    }
  };

  const handleUpdateSessionSettings = (
    session: Session,
    draft: SessionSettingsDraft,
  ): string | undefined => {
    try {
      // Table validation runs first so a rejected table leaves the name alone.
      store.updateSessionTable(session.id, draft.table);
      store.renameSession(session.id, draft.name);
      return undefined;
    } catch (caught) {
      return describeStoreError(caught, locale());
    }
  };

  const handleRoundPatch = (
    session: Session,
    patch: SessionStatePatch,
  ): string | undefined => {
    try {
      store.updateSessionState(session.id, patch);
      return undefined;
    } catch (caught) {
      return describeStoreError(caught, locale());
    }
  };

  /** Undo affordance of one session; the target belongs to the session it came from. */
  const undoFor = (session: Session): EntryLogUndo | undefined => {
    const target = deleted();
    if (target?.sessionId !== session.id) {
      return undefined;
    }
    return {
      label: t().undoDeletedEntry(
        entryLogLabel(target.entry, locale(), session.players),
      ),
      onUndo: handleUndoDelete,
    };
  };

  const handleDeclareRiichi = (session: Session, playerId: string) => {
    const player = session.players.find(item => item.id === playerId);
    if (!player) {
      return;
    }
    try {
      store.addEntry(session.id, {
        createdAt: nextEntryCreatedAt(session),
        deltas: { [playerId]: -RIICHI_STICK_VALUE },
        detail: { declarerPlayerId: playerId, source: 'riichi' },
        id: newId(),
        kind: 'riichi',
        label: riichiEntryLabel(player.name, 'zh'),
        potDelta: RIICHI_STICK_VALUE,
      });
    } catch (caught) {
      setPageError(describeStoreError(caught, locale()));
    }
  };

  const handleCorrectScore = (
    session: Session,
    playerId: string,
    newTotal: number,
  ): string | undefined => {
    const player = session.players.find(item => item.id === playerId);
    const currentTotal = playerTotals(session)[playerId];
    if (!player || currentTotal === undefined) {
      return t().gamePlayerMissing;
    }
    const delta = correctionDelta(currentTotal, newTotal);
    if (delta === 0) {
      return t().scoreUnchanged;
    }
    try {
      store.addEntry(session.id, {
        createdAt: nextEntryCreatedAt(session),
        deltas: { [playerId]: delta },
        detail: { playerId, source: 'adjust' },
        id: newId(),
        kind: 'adjust',
        label: adjustEntryLabel(player.name, 'zh'),
        potDelta: 0,
      });
      return undefined;
    } catch (caught) {
      return describeStoreError(caught, locale());
    }
  };

  return (
    <div class="flex flex-col gap-4">
      <header>
        <h1 class="text-xl font-bold">{t().nav('game')}</h1>
      </header>

      <Show when={pageError() !== ''}>
        <p class="rounded-[var(--radius-md)] border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 text-[13px] text-[var(--danger)]">
          {pageError()}
        </p>
      </Show>

      <Show
        fallback={
          <div class="flex flex-col items-start gap-3 rounded-[var(--radius-lg)] border border-dashed border-[var(--border-strong)] bg-[var(--surface-raised)] p-6">
            <h2 class="text-base font-bold">{t().gameEmptyTitle}</h2>
            <p class="text-sm text-[var(--text-muted)]">{t().gameEmptyBody}</p>
            <Button
              onClick={() => {
                setDialog({ kind: 'createSession' });
              }}
              size="lg"
            >
              {t().newSession}
            </Button>
          </div>
        }
        when={activeSession()}
      >
        {session => (
          <div class="flex flex-col gap-4">
            <div class="flex items-center gap-2">
              <Button
                ariaLabel={t().sessionSwitchLabel(session().name)}
                class="game-session-switch"
                onClick={() => {
                  setDialog({ kind: 'sessionPicker' });
                }}
                variant="ghost"
              >
                <span
                  aria-hidden="true"
                  class="i-lucide-list h-4 w-4 shrink-0"
                />
                <span class="min-w-0 truncate font-normal">
                  {session().name}
                </span>
                <span
                  aria-hidden="true"
                  class="i-lucide-chevrons-up-down h-4 w-4 shrink-0"
                />
              </Button>
              <Button
                onClick={() => {
                  setDialog({ kind: 'createSession' });
                }}
                size="sm"
                variant="ghost"
              >
                {t().newShort}
              </Button>
            </div>

            <section class="flex flex-col gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-raised)] p-3.5 shadow-[var(--shadow-sm)]">
              <div>
                <div class="flex items-center gap-1">
                  <h2 class="text-base font-bold">{session().name}</h2>
                  <Button
                    ariaLabel={t().tableSettingsTitle}
                    class="game-icon-button"
                    onClick={() => {
                      setDialog({ kind: 'sessionSettings' });
                    }}
                    size="sm"
                    variant="ghost"
                  >
                    <span aria-hidden="true" class="i-lucide-pencil h-4 w-4" />
                  </Button>
                  <Button
                    ariaLabel={t().remove}
                    class="game-icon-button"
                    onClick={() => {
                      setDialog({ kind: 'deleteSession' });
                    }}
                    size="sm"
                    variant="ghost"
                  >
                    <span aria-hidden="true" class="i-lucide-trash-2 h-4 w-4" />
                  </Button>
                </div>
                <div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--text-muted)] tabular-nums">
                  <Badge tone="neutral">{t().ruleName(session().rule)}</Badge>
                  <span>
                    {session().players.length}/
                    {t().playerCount(RULE_PLAYER_COUNT[session().rule])}
                  </span>
                  <span>
                    {t().startScoreLabel} {formatPoints(session().startScore)}
                  </span>
                  <span>
                    {t().returnScoreLabel} {formatPoints(session().returnScore)}
                  </span>
                  <span>
                    {t().riichiSticks} {potText(session())}
                  </span>
                  <span>
                    {t().umaLabel}{' '}
                    {session()
                      .uma.map(value => signedPoints(value * UMA_UNIT))
                      .join(' / ')}
                  </span>
                </div>
              </div>
            </section>

            <RoundStateBar
              onAdjust={() => {
                setDialog({ kind: 'roundState' });
              }}
              session={session()}
            />

            <ScoreBoard
              onCorrect={playerId => {
                setDialog({ kind: 'correct', playerId });
              }}
              onRename={playerId => {
                setDialog({ kind: 'renamePlayer', playerId });
              }}
              onRiichi={playerId => {
                handleDeclareRiichi(session(), playerId);
              }}
              session={session()}
            />

            <div class="game-actions">
              <Button
                onClick={() => {
                  setDialog({ kind: 'quickHand' });
                }}
                size="lg"
              >
                {t().quickHandTitle}
              </Button>
              <Button
                onClick={() => {
                  setDialog({ kind: 'quickDraw' });
                }}
                size="lg"
              >
                {t().quickDrawTitle}
              </Button>
              <Button
                onClick={() => {
                  setDialog({ kind: 'addEntry' });
                }}
                size="lg"
                variant="ghost"
              >
                {t().manualEntryTitle}
              </Button>
            </div>

            <EntryLog
              onDelete={entry => {
                setDialog({ entry, kind: 'deleteEntry' });
              }}
              onEdit={entry => {
                setDialog({ entry, kind: 'editEntry' });
              }}
              session={session()}
              undo={undoFor(session())}
            />
          </div>
        )}
      </Show>

      <Show when={dialog()?.kind === 'createSession'}>
        <SessionCreateDialog
          existingCount={sessions().length}
          onClose={closeDialog}
          onCreated={handleCreateSession}
        />
      </Show>

      <Show
        when={dialog()?.kind === 'sessionPicker' ? activeSession() : undefined}
      >
        {session => (
          <SessionPickerDialog
            activeId={session().id}
            onClose={closeDialog}
            onSelect={id => {
              setActiveId(id);
              closeDialog();
            }}
            sessions={sessions()}
          />
        )}
      </Show>

      <Show when={renamePlayerTarget()}>
        {target => (
          <RenameDialog
            initialName={target().player.name}
            label={t().playerNameLabel}
            onClose={closeDialog}
            onRename={name =>
              handleRenamePlayer(target().session, target().player.id, name)
            }
            title={t().renamePlayerTitle}
          />
        )}
      </Show>

      <Show
        when={dialog()?.kind === 'deleteSession' ? activeSession() : undefined}
      >
        {session => (
          <ConfirmDialog
            body={t().deleteSessionBody(session().name)}
            confirmLabel={t().remove}
            onClose={closeDialog}
            onConfirm={() => handleDeleteSession(session())}
            title={t().deleteSessionTitle}
          />
        )}
      </Show>

      <Show when={dialog()?.kind === 'addEntry' ? activeSession() : undefined}>
        {session => (
          <EntryDialog
            onClose={closeDialog}
            onSubmit={draft => handleAddEntry(session(), draft)}
            session={session()}
          />
        )}
      </Show>

      <Show when={dialog()?.kind === 'quickHand' ? activeSession() : undefined}>
        {session => (
          <QuickHandDialog
            onClose={closeDialog}
            onSubmit={draft => handleAddEntry(session(), draft)}
            session={session()}
          />
        )}
      </Show>

      <Show when={dialog()?.kind === 'quickDraw' ? activeSession() : undefined}>
        {session => (
          <QuickDrawDialog
            onClose={closeDialog}
            onSubmit={draft => handleAddEntry(session(), draft)}
            session={session()}
          />
        )}
      </Show>

      <Show when={deleteTarget()}>
        {target => (
          <ConfirmDialog
            body={t().deleteEntryBody(
              entryLogLabel(target().entry, locale(), target().session.players),
              entryDeltaSummary(target().session, target().entry, locale()),
            )}
            confirmLabel={t().remove}
            onClose={closeDialog}
            onConfirm={() =>
              handleDeleteEntry(target().session, target().entry)
            }
            title={t().deleteEntryTitle}
          />
        )}
      </Show>

      <Show when={editTarget()}>
        {target => (
          <Show
            fallback={
              <Show
                fallback={
                  <EntryDialog
                    entry={target().entry}
                    onClose={closeDialog}
                    onSubmit={draft =>
                      handleUpdateEntry(target().session, target().entry, draft)
                    }
                    session={target().session}
                  />
                }
                when={hasHandRoles(target().entry)}
              >
                <QuickHandDialog
                  entry={target().entry}
                  onClose={closeDialog}
                  onSubmit={draft =>
                    handleUpdateEntry(target().session, target().entry, draft)
                  }
                  session={target().session}
                />
              </Show>
            }
            when={isQuickDrawEntry(target().entry)}
          >
            <QuickDrawDialog
              entry={target().entry}
              onClose={closeDialog}
              onSubmit={draft =>
                handleUpdateEntry(target().session, target().entry, draft)
              }
              session={target().session}
            />
          </Show>
        )}
      </Show>

      <Show
        when={dialog()?.kind === 'roundState' ? activeSession() : undefined}
      >
        {session => (
          <RoundStateDialog
            onClose={closeDialog}
            onSubmit={patch => handleRoundPatch(session(), patch)}
            session={session()}
          />
        )}
      </Show>

      <Show
        when={
          dialog()?.kind === 'sessionSettings' ? activeSession() : undefined
        }
      >
        {session => (
          <SessionSettingsDialog
            onClose={closeDialog}
            onSubmit={draft => handleUpdateSessionSettings(session(), draft)}
            session={session()}
          />
        )}
      </Show>

      <Show when={correctTarget()}>
        {target => (
          <CorrectScoreDialog
            currentTotal={target().total}
            onClose={closeDialog}
            onSubmit={newTotal =>
              handleCorrectScore(target().session, target().player.id, newTotal)
            }
            playerName={target().player.name}
          />
        )}
      </Show>
    </div>
  );
}

export default GamePage;
