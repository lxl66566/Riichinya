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
import Tabs from '../../components/ui/Tabs';
import { useLocale, useMessages } from '../../i18n/use-messages';
import {
  getSessionsStore,
  newId,
  playerTotals,
  RIICHI_STICK_VALUE,
  RULE_PLAYER_COUNT,
  type Session,
  type SessionEntry,
  type SessionStatePatch,
  type SessionTablePatch,
  sessionPot,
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
  signedPoints,
} from './deltas';
import { entryLogLabel, hasHandRoles } from './entry-detail';
import EntryDialog, { type EntryDraft } from './EntryDialog';
import EntryLog, { type EntryLogUndo } from './EntryLog';
import QuickHandDialog from './QuickHandDialog';
import RenameDialog from './RenameDialog';
import { nextRoundState, type RoundAdvance } from './round-state';
import RoundStateBar from './RoundStateBar';
import RoundStateDialog from './RoundStateDialog';
import ScoreBoard from './ScoreBoard';
import SessionCreateDialog from './SessionCreateDialog';
import { describeStoreError } from './store-errors';
import TableSettingsDialog from './TableSettingsDialog';

type DialogState =
  | { entry: SessionEntry; kind: 'deleteEntry' }
  | { entry: SessionEntry; kind: 'editEntry' }
  | { kind: 'addEntry' }
  | { kind: 'correct'; playerId: string }
  | { kind: 'createSession' }
  | { kind: 'deleteSession' }
  | { kind: 'quickHand' }
  | { kind: 'renamePlayer'; playerId: string }
  | { kind: 'renameSession' }
  | { kind: 'roundState' }
  | { kind: 'tableSettings' };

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

  const handleRenameSession = (
    session: Session,
    name: string,
  ): string | undefined => {
    try {
      store.renameSession(session.id, name);
      return undefined;
    } catch (caught) {
      return describeStoreError(caught, locale());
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
      store.addEntry(session.id, {
        ...draft,
        createdAt: Date.now(),
        id: newId(),
      });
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

  const handleUpdateTable = (
    session: Session,
    patch: SessionTablePatch,
  ): string | undefined => {
    try {
      store.updateSessionTable(session.id, patch);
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

  const handleAdvanceRound = (session: Session, advance: RoundAdvance) => {
    const failure = handleRoundPatch(session, nextRoundState(session, advance));
    if (failure !== undefined) {
      setPageError(failure);
    }
  };

  /** Undo affordance of one session; the target belongs to the session it came from. */
  const undoFor = (sessionId: string): EntryLogUndo | undefined => {
    const target = deleted();
    if (target?.sessionId !== sessionId) {
      return undefined;
    }
    return {
      label: t().undoDeletedEntry(entryLogLabel(target.entry, locale())),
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
        createdAt: Date.now(),
        deltas: { [playerId]: -RIICHI_STICK_VALUE },
        id: newId(),
        kind: 'riichi',
        label: `${t().riichi} · ${player.name}`,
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
        createdAt: Date.now(),
        deltas: { [playerId]: delta },
        id: newId(),
        kind: 'adjust',
        label: t().correctionEntryLabel(player.name),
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
              <Tabs
                active={session().id}
                class="min-w-0 flex-1"
                items={sessions().map(item => ({
                  id: item.id,
                  label: item.name,
                }))}
                label={t().sessionListLabel}
                onChange={setActiveId}
              />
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
                    ariaLabel={t().rename}
                    class="game-icon-button"
                    onClick={() => {
                      setDialog({ kind: 'renameSession' });
                    }}
                    size="sm"
                    variant="ghost"
                  >
                    <span aria-hidden="true" class="i-lucide-pencil h-4 w-4" />
                  </Button>
                  <Button
                    ariaLabel={t().tableSettingsTitle}
                    class="game-icon-button"
                    onClick={() => {
                      setDialog({ kind: 'tableSettings' });
                    }}
                    size="sm"
                    variant="ghost"
                  >
                    <span
                      aria-hidden="true"
                      class="i-lucide-sliders-horizontal h-4 w-4"
                    />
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
                      .uma.map(value => signedPoints(value * 1000))
                      .join(' / ')}
                  </span>
                </div>
              </div>
            </section>

            <RoundStateBar
              onAdjust={() => {
                setDialog({ kind: 'roundState' });
              }}
              onRenchan={() => {
                handleAdvanceRound(session(), 'renchan');
              }}
              onRotate={() => {
                handleAdvanceRound(session(), 'rotate');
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
              undo={undoFor(session().id)}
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
        when={dialog()?.kind === 'renameSession' ? activeSession() : undefined}
      >
        {session => (
          <RenameDialog
            initialName={session().name}
            label={t().sessionNameLabel}
            onClose={closeDialog}
            onRename={name => handleRenameSession(session(), name)}
            title={t().renameSessionTitle}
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

      <Show when={deleteTarget()}>
        {target => (
          <ConfirmDialog
            body={t().deleteEntryBody(
              entryLogLabel(target().entry, locale()),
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
        when={dialog()?.kind === 'tableSettings' ? activeSession() : undefined}
      >
        {session => (
          <TableSettingsDialog
            onClose={closeDialog}
            onSubmit={patch => handleUpdateTable(session(), patch)}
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

/**
 * Sticks are the pot unit, but a manual entry can leave a pot that is not a
 * whole number of sticks; such pots show as raw points instead.
 */
function potText(session: Session): string {
  const pot = sessionPot(session);
  return pot % RIICHI_STICK_VALUE === 0
    ? String(pot / RIICHI_STICK_VALUE)
    : formatPoints(pot);
}

export default GamePage;
