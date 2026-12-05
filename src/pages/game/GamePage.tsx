import { Show, createMemo, createSignal, type JSX } from 'solid-js';

import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Tabs from '../../components/ui/Tabs';
import {
  getSessionsStore,
  playerTotals,
  RIICHI_STICK_VALUE,
  RULE_PLAYER_COUNT,
  type Session,
  type SessionEntry,
  sessionPot,
} from '../../store/sessions';

import './game.css';
import ConfirmDialog from './ConfirmDialog';
import CorrectScoreDialog from './CorrectScoreDialog';
import {
  correctionDelta,
  correctionLabel,
  entryDeltaSummary,
  formatPoints,
  signedPoints,
} from './deltas';
import EntryDialog, { type EntryDraft } from './EntryDialog';
import EntryLog from './EntryLog';
import QuickHandDialog from './QuickHandDialog';
import RenameDialog from './RenameDialog';
import ScoreBoard from './ScoreBoard';
import SessionCreateDialog from './SessionCreateDialog';
import { describeStoreError } from './store-errors';

type DialogState =
  | { entry: SessionEntry; kind: 'deleteEntry' }
  | { entry: SessionEntry; kind: 'editEntry' }
  | { kind: 'addEntry' }
  | { kind: 'correct'; playerId: string }
  | { kind: 'createSession' }
  | { kind: 'deleteSession' }
  | { kind: 'quickHand' }
  | { kind: 'renamePlayer'; playerId: string }
  | { kind: 'renameSession' };

/** Team scorekeeper: sessions, live standings and an auditable entry log. */
function GamePage(): JSX.Element {
  const store = getSessionsStore();
  const sessions = store.value;
  const [activeId, setActiveId] = createSignal<string | undefined>(undefined);
  const [dialog, setDialog] = createSignal<DialogState | undefined>(undefined);
  const [pageError, setPageError] = createSignal('');

  const activeSession = createMemo<Session | undefined>(() => {
    const list = sessions();
    return list.find(session => session.id === activeId()) ?? list.at(-1);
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
      setPageError(describeStoreError(caught));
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
      return describeStoreError(caught);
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
      return describeStoreError(caught);
    }
  };

  const handleDeleteSession = (session: Session): string | undefined => {
    try {
      store.deleteSession(session.id);
      setActiveId(undefined);
      return undefined;
    } catch (caught) {
      return describeStoreError(caught);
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
        id: crypto.randomUUID(),
      });
      return undefined;
    } catch (caught) {
      return describeStoreError(caught);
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
      return describeStoreError(caught);
    }
  };

  const handleDeleteEntry = (
    session: Session,
    entry: SessionEntry,
  ): string | undefined => {
    try {
      store.deleteEntry(session.id, entry.id);
      return undefined;
    } catch (caught) {
      return describeStoreError(caught);
    }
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
        id: crypto.randomUUID(),
        kind: 'riichi',
        label: `立直 · ${player.name}`,
        potDelta: RIICHI_STICK_VALUE,
      });
    } catch (caught) {
      setPageError(describeStoreError(caught));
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
      return '找不到该玩家';
    }
    const delta = correctionDelta(currentTotal, newTotal);
    if (delta === 0) {
      return '分数没有变化';
    }
    try {
      store.addEntry(session.id, {
        createdAt: Date.now(),
        deltas: { [playerId]: delta },
        id: crypto.randomUUID(),
        kind: 'adjust',
        label: correctionLabel(player.name),
        potDelta: 0,
      });
      return undefined;
    } catch (caught) {
      return describeStoreError(caught);
    }
  };

  return (
    <div class="game-page">
      <header class="game-page-head">
        <div>
          <h1 class="game-page-title">对局记分</h1>
          <p class="game-page-subtitle">
            线下免筹码计分，记录只保存在本机浏览器。
          </p>
        </div>
        <a class="game-settings-link" href="#/settings">
          设置
        </a>
      </header>

      <Show when={pageError() !== ''}>
        <p class="game-error">{pageError()}</p>
      </Show>

      <Show
        fallback={
          <div class="game-empty">
            <h2 class="game-empty-title">还没有对局</h2>
            <p class="game-empty-body">
              建一桌后，每一局的和了、流局与分数修正都会记在这里，实时显示顺位与预计得点。
            </p>
            <Button
              onClick={() => {
                setDialog({ kind: 'createSession' });
              }}
              size="lg"
            >
              新建对局
            </Button>
          </div>
        }
        when={activeSession()}
      >
        {session => (
          <div class="game-session">
            <div class="game-session-bar">
              <Tabs
                active={session().id}
                class="game-session-tabs"
                items={sessions().map(item => ({
                  id: item.id,
                  label: item.name,
                }))}
                label="对局列表"
                onChange={setActiveId}
              />
              <Button
                onClick={() => {
                  setDialog({ kind: 'createSession' });
                }}
                size="sm"
                variant="ghost"
              >
                新建
              </Button>
            </div>

            <section class="game-panel">
              <div class="game-panel-head">
                <div>
                  <h2 class="game-panel-title">{session().name}</h2>
                  <div class="game-session-meta">
                    <Badge tone="neutral">
                      {session().rule === 'sanma' ? '三麻' : '四麻'}
                    </Badge>
                    <span>
                      {session().players.length}/
                      {RULE_PLAYER_COUNT[session().rule]} 人
                    </span>
                    <span>起手 {formatPoints(session().startScore)}</span>
                    <span>返点 {formatPoints(session().returnScore)}</span>
                    <span>
                      供托 {String(sessionPot(session()) / RIICHI_STICK_VALUE)}
                    </span>
                    <span>
                      马点{' '}
                      {session()
                        .uma.map(value => signedPoints(value * 1000))
                        .join(' / ')}
                    </span>
                  </div>
                </div>
                <div class="game-actions">
                  <Button
                    onClick={() => {
                      setDialog({ kind: 'renameSession' });
                    }}
                    size="sm"
                    variant="ghost"
                  >
                    重命名
                  </Button>
                  <Button
                    onClick={() => {
                      setDialog({ kind: 'deleteSession' });
                    }}
                    size="sm"
                    variant="ghost"
                  >
                    删除
                  </Button>
                </div>
              </div>
            </section>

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
                快速和了
              </Button>
              <Button
                onClick={() => {
                  setDialog({ kind: 'addEntry' });
                }}
                size="lg"
                variant="ghost"
              >
                手动录入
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
            label="对局名称"
            onClose={closeDialog}
            onRename={name => handleRenameSession(session(), name)}
            title="重命名对局"
          />
        )}
      </Show>

      <Show when={renamePlayerTarget()}>
        {target => (
          <RenameDialog
            initialName={target().player.name}
            label="玩家名称"
            onClose={closeDialog}
            onRename={name =>
              handleRenamePlayer(target().session, target().player.id, name)
            }
            title="重命名玩家"
          />
        )}
      </Show>

      <Show
        when={dialog()?.kind === 'deleteSession' ? activeSession() : undefined}
      >
        {session => (
          <ConfirmDialog
            body={`删除「${session().name}」及其全部记录？此操作无法撤销。`}
            confirmLabel="删除"
            onClose={closeDialog}
            onConfirm={() => handleDeleteSession(session())}
            title="删除对局"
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
            body={`删除「${target().entry.label}」？将同时撤回 ${entryDeltaSummary(target().session, target().entry)}。`}
            confirmLabel="删除"
            onClose={closeDialog}
            onConfirm={() =>
              handleDeleteEntry(target().session, target().entry)
            }
            title="删除记录"
          />
        )}
      </Show>

      <Show when={editTarget()}>
        {target => (
          <EntryDialog
            entry={target().entry}
            onClose={closeDialog}
            onSubmit={draft =>
              handleUpdateEntry(target().session, target().entry, draft)
            }
            session={target().session}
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
