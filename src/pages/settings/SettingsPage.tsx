import { createMemo, createSignal, Show, type JSX } from 'solid-js';

import Badge, { type BadgeTone } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Dialog from '../../components/ui/Dialog';
import LanguageSwitch from '../../components/ui/LanguageSwitch';
import SegmentedControl, {
  type SegmentedOption,
} from '../../components/ui/SegmentedControl';
import { type RuleKind } from '../../core/types';
import { useMessages } from '../../i18n/use-messages';
import {
  applyImport,
  exportAll,
  readDraft,
  writeDraft,
} from '../../store/data-transfer';
import { storageKey } from '../../store/persistence';
import {
  DROPPED_SESSIONS_STORAGE_NAME,
  getSessionsStore,
} from '../../store/sessions';
import { defaultSettings, getSettingsStore } from '../../store/settings';
import { clearSessionsAndAuxiliary } from './clear-data';
import {
  inspectDroppedSessions,
  planDroppedRestore,
  restoreDroppedSessions,
  rewriteDroppedSessions,
} from './dropped-sessions';
import { copyText, downloadTextFile, exportFileName } from './export-file';
import {
  type ImportSummary,
  summarizeImport,
  summarizeSessions,
} from './import-summary';
import TutorialSection from './TutorialSection';

const REPO_URL = 'https://github.com/lxl66566/Riichinya';

/** Import that passed validation and waits for the confirmation. */
type AcceptedImport = Extract<ImportSummary, { ok: true }>;

interface TransferStatus {
  text: string;
  tone: BadgeTone;
}

function SettingsPage(): JSX.Element {
  const settingsStore = getSettingsStore();
  const sessionsStore = getSessionsStore();
  const t = useMessages();

  const ruleOptions = createMemo<readonly SegmentedOption<RuleKind>[]>(() => [
    { label: t().ruleName('yonma'), value: 'yonma' },
    { label: t().ruleName('sanma'), value: 'sanma' },
  ]);

  const [status, setStatus] = createSignal<TransferStatus>();
  const [importOpen, setImportOpen] = createSignal(false);
  const [importText, setImportText] = createSignal('');
  const [importError, setImportError] = createSignal<string>();
  const [pendingImport, setPendingImport] = createSignal<AcceptedImport>();
  const [clearOpen, setClearOpen] = createSignal(false);
  const [dropped, setDropped] = createSignal(inspectDroppedSessions());
  const [droppedRestoreOpen, setDroppedRestoreOpen] = createSignal(false);

  const currentCounts = createMemo(() =>
    summarizeSessions(sessionsStore.value()),
  );
  const pendingCounts = createMemo(() => pendingImport()?.counts);

  const handleExport = async (): Promise<void> => {
    const json = exportAll({
      draft: readDraft(),
      sessions: sessionsStore.value(),
      settings: settingsStore.value(),
    });
    try {
      downloadTextFile(exportFileName(), json);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      setStatus({ text: t().settingsExportFailed(reason), tone: 'danger' });
      return;
    }
    setStatus(
      (await copyText(json))
        ? { text: t().settingsExportCopied, tone: 'success' }
        : { text: t().settingsExportNoCopy, tone: 'danger' },
    );
  };

  const openImport = (): void => {
    setImportText('');
    setImportError(undefined);
    setPendingImport(undefined);
    setImportOpen(true);
  };

  const closeImport = (): void => {
    setImportOpen(false);
    setPendingImport(undefined);
    setImportError(undefined);
  };

  const handleImportFile = async (input: HTMLInputElement): Promise<void> => {
    const file = input.files?.[0];
    // Clearing the input lets the user pick the same file again.
    input.value = '';
    if (!file) {
      return;
    }
    try {
      setImportText(await file.text());
      setImportError(undefined);
      setPendingImport(undefined);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      setImportError(t().settingsFileReadFailed(reason));
    }
  };

  const validateImport = (): void => {
    const summary = summarizeImport(importText());
    if (!summary.ok) {
      setPendingImport(undefined);
      setImportError(summary.error);
      return;
    }
    setImportError(undefined);
    setPendingImport(summary);
  };

  const confirmImport = (): void => {
    const pending = pendingImport();
    if (!pending) {
      return;
    }
    const draftStored = applyImport(pending.snapshot, {
      replaceDraft: draft => writeDraft(draft),
      replaceSessions: sessions => {
        sessionsStore.replaceSessions(sessions);
      },
      replaceSettings: settings => {
        settingsStore.set(() => settings);
      },
    });
    closeImport();
    if (!draftStored) {
      setStatus({ text: t().storageWriteFailed, tone: 'danger' });
      return;
    }
    const notes = [
      t().settingsImported(pending.counts.sessions, pending.counts.entries),
    ];
    if (pending.draft === 'restored') {
      notes.push(t().dataDraftRestored);
    }
    if (pending.draft === 'skipped') {
      notes.push(t().dataDraftSkipped);
    }
    setStatus({
      text: notes.join(' · '),
      tone: pending.draft === 'skipped' ? 'neutral' : 'success',
    });
  };

  const clearAll = (): void => {
    const counts = currentCounts();
    const cleared = clearSessionsAndAuxiliary(sessionsStore);
    settingsStore.set(() => ({ ...defaultSettings }));
    setDropped(inspectDroppedSessions());
    setClearOpen(false);
    setStatus(
      // A failed session write keeps the old sessions in storage; the app
      // banner reports the write failure itself.
      cleared
        ? {
            text: t().settingsCleared(counts.sessions, counts.entries),
            tone: 'success',
          }
        : { text: t().storageWriteFailed, tone: 'danger' },
    );
  };

  const handleDownloadDropped = (): void => {
    const slot = dropped();
    if (!slot) {
      return;
    }
    try {
      downloadTextFile(exportFileName(), slot.raw);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      setStatus({ text: t().settingsExportFailed(reason), tone: 'danger' });
      return;
    }
    setStatus({ text: t().dataDroppedDownloaded, tone: 'success' });
  };

  const droppedRestoreCount = (): number =>
    planDroppedRestore(dropped()?.sessions ?? [], sessionsStore.value())
      .accepted.length;

  /** Merges the recoverable sessions back; the rejected ones stay quarantined. */
  const restoreDropped = (): void => {
    const slot = dropped();
    setDroppedRestoreOpen(false);
    if (!slot) {
      return;
    }
    const plan = planDroppedRestore(slot.sessions, sessionsStore.value());
    // Keep the quarantined slot until the recovered sessions are stored; a
    // failed flush rolls the in-memory store back so a retry plans the same.
    if (!restoreDroppedSessions(sessionsStore, plan)) {
      setStatus({ text: t().storageWriteFailed, tone: 'danger' });
      return;
    }
    rewriteDroppedSessions(plan.rejected);
    setDropped(inspectDroppedSessions());
    setStatus({
      text: t().dataDroppedRestored(plan.accepted.length, plan.rejected.length),
      tone: plan.accepted.length > 0 ? 'success' : 'danger',
    });
  };

  return (
    <div class="flex flex-col gap-4">
      <h1 class="text-xl font-bold">{t().nav('settings')}</h1>

      {/* The desktop header carries the same switch; only the phone layout has
          no header, so the page-level section shows there. */}
      <section class="flex flex-col gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-raised)] p-4 min-[720px]:hidden">
        <h2 class="text-[15px] font-bold">{t().localeSwitchLabel}</h2>
        <LanguageSwitch />
      </section>

      <TutorialSection />

      <section class="flex flex-col gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-raised)] p-4">
        <h2 class="text-[15px] font-bold">{t().settingsRuleTitle}</h2>
        <SegmentedControl
          label={t().settingsRuleTitle}
          onChange={rule => {
            settingsStore.setRule(rule);
          }}
          options={ruleOptions()}
          value={settingsStore.value().rule}
        />
        <p class="text-[13px] wrap-anywhere text-[var(--text-muted)]">
          {t().settingsRuleHint}
        </p>
      </section>

      <section class="flex flex-col gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-raised)] p-4">
        <h2 class="text-[15px] font-bold">{t().settingsDataTitle}</h2>
        <p class="text-[13px] wrap-anywhere text-[var(--text-muted)]">
          {t().settingsCounts(
            currentCounts().sessions,
            currentCounts().entries,
          )}
        </p>
        <div class="flex flex-wrap gap-2">
          <Button
            onClick={() => {
              void handleExport();
            }}
            variant="primary"
          >
            {t().settingsExport}
          </Button>
          <Button onClick={openImport} variant="ghost">
            {t().settingsImport}
          </Button>
        </div>
        <Show when={status()}>
          {value => <Badge tone={value().tone}>{value().text}</Badge>}
        </Show>
        <Show when={dropped()}>
          {slot => (
            <div class="flex flex-col gap-2 border-t border-[var(--border)] pt-3">
              <h3 class="text-[13px] font-bold">{t().dataDroppedTitle}</h3>
              <p class="text-[13px] wrap-anywhere text-[var(--text-muted)]">
                {slot().readable
                  ? t().dataDroppedCount(slot().sessions.length)
                  : t().dataDroppedUnreadable}
              </p>
              <p class="font-mono text-xs wrap-anywhere text-[var(--text-muted)]">
                {storageKey(DROPPED_SESSIONS_STORAGE_NAME)}
              </p>
              <div class="flex flex-wrap gap-2">
                <Button onClick={handleDownloadDropped} variant="ghost">
                  {t().dataDroppedDownload}
                </Button>
                <Button
                  disabled={!slot().readable}
                  onClick={() => {
                    setDroppedRestoreOpen(true);
                  }}
                  variant="ghost"
                >
                  {t().dataDroppedRestore}
                </Button>
              </div>
            </div>
          )}
        </Show>
        <div class="flex flex-col gap-2 border-t border-[var(--border)] pt-3">
          <p class="text-[13px] wrap-anywhere text-[var(--text-muted)]">
            {t().settingsDangerHint(t().ruleName(defaultSettings.rule))}
          </p>
          <Button
            onClick={() => {
              setClearOpen(true);
            }}
            variant="danger"
          >
            {t().settingsClearAll}
          </Button>
        </div>
      </section>

      <section class="flex flex-col gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-raised)] p-4">
        <h2 class="text-[15px] font-bold">{t().settingsAboutTitle}</h2>
        <p class="text-[13px] wrap-anywhere text-[var(--text-muted)]">
          {t().settingsAboutText}
        </p>
        <p class="text-[13px] text-[var(--text-muted)]">
          {t().settingsVersion(__BUILD_ID__)}
        </p>
        <a
          class="group flex items-center gap-3 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-3 text-[var(--text)] no-underline transition-[background-color,border-color] duration-120 hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
          href={REPO_URL}
          rel="noreferrer"
          target="_blank"
        >
          <svg
            aria-hidden="true"
            class="h-6 w-6 fill-current"
            viewBox="0 0 16 16"
          >
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
          </svg>
          <span class="flex min-w-0 flex-col gap-0.5">
            <span class="text-sm font-bold">
              <span class="font-medium text-[var(--text-muted)]">lxl66566</span>
              {' · '}
              {t().appTitle}
            </span>
            <span class="text-xs text-[var(--text-muted)]">
              {t().settingsRepoHint}
            </span>
          </span>
          <span
            aria-hidden="true"
            class="ms-auto text-base text-[var(--text-muted)] group-hover:text-[var(--accent)]"
          >
            ↗
          </span>
        </a>
      </section>

      <Dialog
        actions={
          <>
            <Button onClick={closeImport} variant="ghost">
              {pendingImport() ? t().cancel : t().close}
            </Button>
            <Show
              fallback={
                <Button
                  disabled={importText().trim() === ''}
                  onClick={validateImport}
                >
                  {t().settingsValidateButton}
                </Button>
              }
              when={pendingImport()}
            >
              <Button onClick={confirmImport}>
                {t().settingsReplaceImportButton}
              </Button>
            </Show>
          </>
        }
        onClose={closeImport}
        open={importOpen()}
        title={
          pendingImport() ? t().settingsImportConfirmTitle : t().settingsImport
        }
      >
        <div class="flex flex-col gap-2.5">
          <Show
            fallback={
              <>
                <p class="text-[13px] wrap-anywhere text-[var(--text-muted)]">
                  {t().settingsImportHint}
                </p>
                <input
                  accept=".json,application/json"
                  aria-label={t().settingsBackupFileAria}
                  class="min-h-[var(--touch-target)] rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--surface)] p-2 text-[13px]"
                  onChange={event => {
                    const input = event.currentTarget;
                    void handleImportFile(input);
                  }}
                  type="file"
                />
                <textarea
                  aria-label={t().settingsBackupContentAria}
                  class="min-h-24 resize-y rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--surface)] p-2.5 font-mono text-xs"
                  onInput={event => {
                    setImportText(event.currentTarget.value);
                    // Editing the payload makes a previous rejection stale.
                    setImportError(undefined);
                    setPendingImport(undefined);
                  }}
                  placeholder='{"version": 1, "sessions": [], "settings": {…}}'
                  value={importText()}
                />
              </>
            }
            when={pendingCounts()}
          >
            {counts => (
              <p
                class="text-[13px] wrap-anywhere text-[var(--text-muted)]"
                role="status"
              >
                {t().settingsReplaceBody(
                  currentCounts().sessions,
                  currentCounts().entries,
                  counts().sessions,
                  counts().entries,
                )}
              </p>
            )}
          </Show>
          <Show when={pendingImport()?.draft === 'restored'}>
            <p class="text-[13px] wrap-anywhere text-[var(--text-muted)]">
              {t().dataDraftIncluded}
            </p>
          </Show>
          <Show when={pendingImport()?.draft === 'skipped'}>
            <p class="text-[13px] wrap-anywhere text-[var(--text-muted)]">
              {t().dataDraftSkipped}
            </p>
          </Show>
          <Show when={importError()}>
            {error => (
              <p
                class="text-[13px] wrap-anywhere text-[var(--danger)]"
                role="alert"
              >
                {error()}
              </p>
            )}
          </Show>
        </div>
      </Dialog>

      <Dialog
        actions={
          <>
            <Button
              onClick={() => {
                setClearOpen(false);
              }}
              variant="ghost"
            >
              {t().cancel}
            </Button>
            <Button onClick={clearAll} variant="danger">
              {t().clear}
            </Button>
          </>
        }
        onClose={() => {
          setClearOpen(false);
        }}
        open={clearOpen()}
        title={t().settingsClearAll}
      >
        <p class="text-[13px] wrap-anywhere text-[var(--text-muted)]">
          {t().settingsClearBody(
            currentCounts().sessions,
            currentCounts().entries,
            t().ruleName(defaultSettings.rule),
          )}
        </p>
      </Dialog>

      <Dialog
        actions={
          <>
            <Button
              onClick={() => {
                setDroppedRestoreOpen(false);
              }}
              variant="ghost"
            >
              {t().cancel}
            </Button>
            <Button onClick={restoreDropped}>
              {t().dataDroppedRestoreConfirm}
            </Button>
          </>
        }
        onClose={() => {
          setDroppedRestoreOpen(false);
        }}
        open={droppedRestoreOpen()}
        title={t().dataDroppedRestoreTitle}
      >
        <p class="text-[13px] wrap-anywhere text-[var(--text-muted)]">
          {t().dataDroppedRestoreBody(droppedRestoreCount())}
        </p>
      </Dialog>
    </div>
  );
}

export default SettingsPage;
