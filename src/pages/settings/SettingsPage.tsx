import { createMemo, createSignal, Show, type JSX } from 'solid-js';

import Badge, { type BadgeTone } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Dialog from '../../components/ui/Dialog';
import LanguageSwitch from '../../components/ui/LanguageSwitch';
import SegmentedControl, {
  type SegmentedOption,
} from '../../components/ui/SegmentedControl';
import type { RuleKind } from '../../core/types';
import { useMessages } from '../../i18n/use-messages';
import { type DataSnapshot, exportAll } from '../../store/data-transfer';
import { getSessionsStore } from '../../store/sessions';
import { defaultSettings, getSettingsStore } from '../../store/settings';
import { clearAuxiliaryStorage } from './clear-data';
import { copyText, downloadTextFile, exportFileName } from './export-file';
import { summarizeImport, summarizeSessions } from './import-summary';

import './settings.css';

const RULE_OPTIONS: readonly SegmentedOption<RuleKind>[] = [
  { label: '四麻', value: 'yonma' },
  { label: '三麻', value: 'sanma' },
];

const REPO_URL = 'https://github.com/lxl66566/Riichinya';

interface TransferStatus {
  text: string;
  tone: BadgeTone;
}

function ruleLabel(rule: RuleKind): string {
  return RULE_OPTIONS.find(option => option.value === rule)?.label ?? rule;
}

function SettingsPage(): JSX.Element {
  const settingsStore = getSettingsStore();
  const sessionsStore = getSessionsStore();
  const t = useMessages();

  const [status, setStatus] = createSignal<TransferStatus>();
  const [importOpen, setImportOpen] = createSignal(false);
  const [importText, setImportText] = createSignal('');
  const [importError, setImportError] = createSignal<string>();
  const [pendingImport, setPendingImport] = createSignal<DataSnapshot>();
  const [clearOpen, setClearOpen] = createSignal(false);

  const currentCounts = createMemo(() =>
    summarizeSessions(sessionsStore.value()),
  );
  const pendingCounts = createMemo(() => {
    const snapshot = pendingImport();
    return snapshot ? summarizeSessions(snapshot.sessions) : undefined;
  });

  const handleExport = async (): Promise<void> => {
    const json = exportAll({
      sessions: sessionsStore.value(),
      settings: settingsStore.value(),
    });
    try {
      downloadTextFile(exportFileName(), json);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      setStatus({ text: `下载失败：${reason}`, tone: 'danger' });
      return;
    }
    setStatus(
      (await copyText(json))
        ? { text: '已下载备份文件并复制到剪贴板', tone: 'success' }
        : { text: '已下载备份文件，但复制到剪贴板失败', tone: 'danger' },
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
      setImportError(`读取文件失败：${reason}`);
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
    setPendingImport(summary.snapshot);
  };

  const confirmImport = (): void => {
    const snapshot = pendingImport();
    if (!snapshot) {
      return;
    }
    const counts = summarizeSessions(snapshot.sessions);
    sessionsStore.replaceSessions(snapshot.sessions);
    settingsStore.set(snapshot.settings);
    closeImport();
    setStatus({
      text: `已导入 ${String(counts.sessions)} 个对局 / ${String(counts.entries)} 条记录`,
      tone: 'success',
    });
  };

  const clearAll = (): void => {
    const counts = currentCounts();
    clearAuxiliaryStorage();
    sessionsStore.replaceSessions([]);
    settingsStore.set(() => ({ ...defaultSettings }));
    setClearOpen(false);
    setStatus({
      text: `已清空 ${String(counts.sessions)} 个对局 / ${String(counts.entries)} 条记录`,
      tone: 'success',
    });
  };

  return (
    <div class="settings-page">
      <h1 class="settings-title">{t().nav('settings')}</h1>

      <section class="settings-section">
        <h2 class="settings-section-title">{t().localeSwitchLabel}</h2>
        <LanguageSwitch />
        <p class="settings-text">界面与术语跟随所选语言。</p>
      </section>

      <section class="settings-section">
        <h2 class="settings-section-title">默认规则</h2>
        <SegmentedControl
          label="默认规则"
          onChange={rule => {
            settingsStore.setRule(rule);
          }}
          options={RULE_OPTIONS}
          value={settingsStore.value().rule}
        />
        <p class="settings-text">点数计算器与新对局的初始桌型。</p>
      </section>

      <section class="settings-section">
        <h2 class="settings-section-title">数据管理</h2>
        <p class="settings-text">
          当前 {String(currentCounts().sessions)} 个对局，
          {String(currentCounts().entries)} 条记录。
        </p>
        <div class="settings-actions">
          <Button
            onClick={() => {
              void handleExport();
            }}
            variant="primary"
          >
            导出全部数据
          </Button>
          <Button onClick={openImport} variant="ghost">
            导入数据
          </Button>
        </div>
        <Show when={status()}>
          {value => <Badge tone={value().tone}>{value().text}</Badge>}
        </Show>
        <div class="settings-danger">
          <p class="settings-text">
            删除全部对局、偏好设置与计算器草稿，并把默认规则恢复为
            {ruleLabel(defaultSettings.rule)}。无法撤销。
          </p>
          <Button
            onClick={() => {
              setClearOpen(true);
            }}
            variant="danger"
          >
            清空所有数据
          </Button>
        </div>
      </section>

      <section class="settings-section">
        <h2 class="settings-section-title">关于</h2>
        <p class="settings-text">
          立直麻将算点与对局记分，支持四麻与三麻，计分沿用雀魂段位戦规则，数据只保存在浏览器本地。
        </p>
        <a
          class="settings-repo"
          href={REPO_URL}
          rel="noreferrer"
          target="_blank"
        >
          <svg
            aria-hidden="true"
            class="settings-repo-mark"
            viewBox="0 0 16 16"
          >
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
          </svg>
          <span class="settings-repo-text">
            <span class="settings-repo-name">
              <span class="settings-repo-owner">lxl66566</span>
              {' · '}
              {t().appTitle}
            </span>
            <span class="settings-repo-hint">GitHub 仓库 · 源码与问题反馈</span>
          </span>
          <span aria-hidden="true" class="settings-repo-arrow">
            ↗
          </span>
        </a>
      </section>

      <Dialog
        actions={
          <>
            <Button onClick={closeImport} variant="ghost">
              {pendingImport() ? '取消' : '关闭'}
            </Button>
            <Show
              fallback={
                <Button
                  disabled={importText().trim() === ''}
                  onClick={validateImport}
                >
                  校验数据
                </Button>
              }
              when={pendingImport()}
            >
              <Button onClick={confirmImport}>替换并导入</Button>
            </Show>
          </>
        }
        onClose={closeImport}
        open={importOpen()}
        title={pendingImport() ? '确认导入' : '导入数据'}
      >
        <div class="settings-import">
          <Show
            fallback={
              <>
                <p class="settings-text">
                  选择导出的 .json 备份文件，或直接粘贴文件内容。
                </p>
                <input
                  accept=".json,application/json"
                  aria-label="选择备份文件"
                  class="settings-file"
                  onChange={event => {
                    const input = event.currentTarget;
                    void handleImportFile(input);
                  }}
                  type="file"
                />
                <textarea
                  aria-label="备份文件内容"
                  class="settings-textarea"
                  onInput={event => {
                    setImportText(event.currentTarget.value);
                  }}
                  placeholder='{"version": 1, "sessions": [], "settings": {…}}'
                  value={importText()}
                />
              </>
            }
            when={pendingCounts()}
          >
            {counts => (
              <p class="settings-text" role="status">
                现有 {String(currentCounts().sessions)} 个对局 /{' '}
                {String(currentCounts().entries)} 条记录将被全部替换为导入的{' '}
                {String(counts().sessions)} 个对局 / {String(counts().entries)}{' '}
                条记录。
              </p>
            )}
          </Show>
          <Show when={importError()}>
            {error => (
              <p class="settings-error" role="alert">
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
              取消
            </Button>
            <Button onClick={clearAll} variant="danger">
              清空
            </Button>
          </>
        }
        onClose={() => {
          setClearOpen(false);
        }}
        open={clearOpen()}
        title="清空所有数据"
      >
        <p class="settings-text">
          将删除 {String(currentCounts().sessions)} 个对局 /{' '}
          {String(currentCounts().entries)}{' '}
          条记录，清空点数计算器的草稿，并把默认规则恢复为
          {ruleLabel(defaultSettings.rule)}。
        </p>
      </Dialog>
    </div>
  );
}

export default SettingsPage;
