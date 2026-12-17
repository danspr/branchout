import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Database,
  Download,
  Globe,
  Layers,
  Loader2,
  LogOut,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sparkles,
  Upload,
  User,
  UserCog,
} from 'lucide-react';
import {
  checkpointDatabase,
  exportWorkspaceSync,
  importWorkspaceSync,
} from '../api';
import { useI18n } from '../i18n';
import type {
  AppPreferences,
  AuthUser,
  IdeaRecord,
  NamedFounderProfile,
} from '../types';
import { AdminAiSettingsCard, AdminUserManagementCard } from './AdminSettingsPanels';
import { useAiTasks } from './AiTaskContext';
import { ConfirmDialog } from './ConfirmDialog';
import { PWAInstallButton } from './PWAControls';
import { useToast } from './ToastContext';

interface SettingsViewProps {
  user: AuthUser;
  preferences: AppPreferences;
  profileCount: number;
  ideaCount: number;
  onChangePreferences: (updated: Partial<AppPreferences>) => void;
  onWorkspaceSynced: (payload: {
    founderProfiles: NamedFounderProfile[];
    appPreferences: AppPreferences;
    ideas: IdeaRecord[];
    activeIdeaId: string | null;
  }) => void;
  onOpenProfileBuilder: () => void;
  onBackHome: () => void;
  onLogout: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  preferences,
  profileCount,
  ideaCount,
  onChangePreferences,
  onWorkspaceSynced,
  onOpenProfileBuilder,
  onBackHome,
  onLogout,
}) => {
  const { t } = useI18n();
  const { notify } = useToast();
  const { hasAnyActiveTask } = useAiTasks();
  const [draftPrefs, setDraftPrefs] = useState<AppPreferences>(preferences);
  const [syncAction, setSyncAction] = useState<'disk' | 'export' | 'merge' | 'replace' | null>(
    null
  );
  const [pendingRestoreBundle, setPendingRestoreBundle] = useState<unknown | null>(null);
  const mergeFileRef = useRef<HTMLInputElement | null>(null);
  const replaceFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraftPrefs(preferences);
  }, [preferences]);

  const isDirty = useMemo(
    () =>
      draftPrefs.language !== preferences.language ||
      draftPrefs.defaultProfileMode !== preferences.defaultProfileMode ||
      draftPrefs.defaultAutoExpand !== preferences.defaultAutoExpand ||
      draftPrefs.strictConstraintsInAi !== preferences.strictConstraintsInAi ||
      draftPrefs.defaultMobileMapView !== preferences.defaultMobileMapView ||
      draftPrefs.compactHistoryCards !== preferences.compactHistoryCards,
    [draftPrefs, preferences]
  );

  const updateDraft = <K extends keyof AppPreferences>(key: K, value: AppPreferences[K]) => {
    setDraftPrefs((prev) => ({ ...prev, [key]: value }));
  };

  const handleSaveSettings = () => {
    onChangePreferences(draftPrefs);
    notify(t.toast.settingsSaved);
  };

  const handleResetSettings = () => {
    setDraftPrefs(preferences);
  };

  const handleSyncDisk = async () => {
    setSyncAction('disk');
    try {
      await checkpointDatabase();
      notify(t.toast.dbSyncedDisk);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sync failed.', 'error');
    } finally {
      setSyncAction(null);
    }
  };

  const handleExportSync = async () => {
    setSyncAction('export');
    try {
      const bundle = await exportWorkspaceSync();
      const blob = new Blob([JSON.stringify(bundle, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStr = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `branchout-sync-${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify(t.toast.syncExported);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export failed.', 'error');
    } finally {
      setSyncAction(null);
    }
  };

  const runImportSync = async (bundle: unknown, mode: 'merge' | 'replace') => {
    setSyncAction(mode);
    try {
      const res = await importWorkspaceSync({ bundle, mode });
      onWorkspaceSynced({
        founderProfiles: res.founderProfiles,
        appPreferences: res.appPreferences,
        ideas: res.ideas,
        activeIdeaId: res.activeIdeaId,
      });
      notify(mode === 'replace' ? t.toast.syncRestored : t.toast.syncMerged);
    } catch (err) {
      notify(err instanceof Error ? err.message : t.toast.syncInvalidFile, 'error');
    } finally {
      setSyncAction(null);
    }
  };

  const handleSyncFileSelected = async (
    event: React.ChangeEvent<HTMLInputElement>,
    mode: 'merge' | 'replace'
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      if (!parsed || typeof parsed !== 'object') {
        throw new Error(t.toast.syncInvalidFile);
      }
      if (mode === 'replace') {
        setPendingRestoreBundle(parsed);
      } else {
        await runImportSync(parsed, 'merge');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : t.toast.syncInvalidFile, 'error');
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-6 sm:py-8 pb-28 md:pb-12 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 mb-2 min-h-[32px]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t.settings.backToHistory}</span>
          </button>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {t.settings.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{t.settings.subtitle}</p>
        </div>

        <div className="hidden sm:flex items-center gap-2 shrink-0">
          {isDirty && (
            <span className="text-xs font-medium text-amber-700">
              {t.common.unsavedChanges}
            </span>
          )}
          <button
            type="button"
            disabled={!isDirty}
            onClick={handleSaveSettings}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-45 transition-colors min-h-[40px]"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{t.settings.saveSettings}</span>
          </button>
        </div>
      </div>

      {/* Account Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white font-semibold text-sm">
            {user.name.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <User className="w-3.5 h-3.5" />
              <span>{t.settings.signedInAccount}</span>
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  user.role === 'admin'
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {user.role === 'admin' && <ShieldCheck className="w-3 h-3" />}
                {user.role === 'admin'
                  ? t.settings.localAdminBadge
                  : t.settings.standardUserBadge}
              </span>
            </div>
            <p className="text-base font-semibold text-slate-900 truncate">{user.name}</p>
            <p className="text-xs font-mono text-slate-500 truncate">@{user.username}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={onOpenProfileBuilder}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[44px]"
          >
            <UserCog className="w-4 h-4 text-blue-600 shrink-0" />
            <span className="truncate">
              {t.settings.profileBuilder} ({profileCount})
            </span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-100 transition-colors min-h-[44px]"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="truncate">{t.settings.logout}</span>
          </button>
        </div>
      </section>

      {user.role === 'admin' && (
        <>
          <AdminAiSettingsCard />
          <AdminUserManagementCard currentUser={user} />
        </>
      )}

      {/* Language Selector */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <Globe className="w-4 h-4 text-blue-600" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {t.settings.languageSectionTitle}
            </h2>
            <p className="text-xs text-slate-500">{t.settings.languageSectionDesc}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => updateDraft('language', 'en')}
            className={`rounded-xl border p-4 text-left transition-all min-h-[76px] ${
              draftPrefs.language === 'en'
                ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600/20'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-900">English</p>
              {draftPrefs.language === 'en' && (
                <Check className="w-4 h-4 text-blue-600 shrink-0" />
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-600">{t.settings.langEnglishDesc}</p>
          </button>

          <button
            type="button"
            onClick={() => updateDraft('language', 'id')}
            className={`rounded-xl border p-4 text-left transition-all min-h-[76px] ${
              draftPrefs.language === 'id'
                ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600/20'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-900">Bahasa Indonesia</p>
              {draftPrefs.language === 'id' && (
                <Check className="w-4 h-4 text-blue-600 shrink-0" />
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-600">{t.settings.langIndonesianDesc}</p>
          </button>
        </div>
      </section>

      {/* AI & Idea Defaults */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <Sparkles className="w-4 h-4 text-blue-600" />
          <h2 className="text-base font-semibold text-slate-900">{t.settings.aiSectionTitle}</h2>
        </div>

        {/* Default Profile Mode */}
        <div className="space-y-2.5">
          <div>
            <p className="text-sm font-medium text-slate-900">{t.settings.defaultProfileTitle}</p>
            <p className="text-xs text-slate-500">{t.settings.defaultProfileDesc}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => updateDraft('defaultProfileMode', 'single')}
              className={`rounded-xl border p-4 text-left transition-all min-h-[76px] ${
                draftPrefs.defaultProfileMode === 'single'
                  ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600/20'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <p className="text-sm font-semibold text-slate-900">{t.settings.useDefaultTitle}</p>
              <p className="mt-0.5 text-xs text-slate-600">{t.settings.useDefaultDesc}</p>
            </button>

            <button
              type="button"
              onClick={() => updateDraft('defaultProfileMode', 'combine_all')}
              className={`rounded-xl border p-4 text-left transition-all min-h-[76px] ${
                draftPrefs.defaultProfileMode === 'combine_all'
                  ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600/20'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-blue-600" />
                <p className="text-sm font-semibold text-slate-900">{t.settings.combineAllTitle}</p>
              </div>
              <p className="mt-0.5 text-xs text-slate-600">{t.settings.combineAllDesc}</p>
            </button>
          </div>
        </div>

        {/* Boolean Toggles */}
        <div className="divide-y divide-slate-100 border-t border-slate-100">
          <label className="flex items-center justify-between gap-4 py-4 cursor-pointer min-h-[60px]">
            <div>
              <p className="text-sm font-medium text-slate-900">{t.settings.autoMapTitle}</p>
              <p className="text-xs text-slate-500">{t.settings.autoMapDesc}</p>
            </div>
            <input
              type="checkbox"
              checked={draftPrefs.defaultAutoExpand}
              onChange={(e) => updateDraft('defaultAutoExpand', e.target.checked)}
              className="h-5 w-5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-4 py-4 cursor-pointer min-h-[60px]">
            <div>
              <p className="text-sm font-medium text-slate-900">
                {t.settings.strictConstraintsTitle}
              </p>
              <p className="text-xs text-slate-500">{t.settings.strictConstraintsDesc}</p>
            </div>
            <input
              type="checkbox"
              checked={draftPrefs.strictConstraintsInAi}
              onChange={(e) => updateDraft('strictConstraintsInAi', e.target.checked)}
              className="h-5 w-5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 shrink-0"
            />
          </label>
        </div>
      </section>

      {/* Mobile & Workspace Preferences */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <Smartphone className="w-4 h-4 text-blue-600" />
          <h2 className="text-base font-semibold text-slate-900">
            {t.settings.mobileSectionTitle}
          </h2>
        </div>

        <div className="space-y-2.5">
          <div>
            <p className="text-sm font-medium text-slate-900">
              {t.settings.defaultMobileViewTitle}
            </p>
            <p className="text-xs text-slate-500">{t.settings.defaultMobileViewDesc}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => updateDraft('defaultMobileMapView', 'canvas')}
              className={`rounded-xl border p-3.5 text-left transition-all min-h-[64px] ${
                draftPrefs.defaultMobileMapView === 'canvas'
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              <p className="text-xs sm:text-sm font-semibold">{t.settings.canvasTitle}</p>
              <p
                className={`mt-0.5 text-[11px] ${
                  draftPrefs.defaultMobileMapView === 'canvas' ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {t.settings.canvasDesc}
              </p>
            </button>

            <button
              type="button"
              onClick={() => updateDraft('defaultMobileMapView', 'list')}
              className={`rounded-xl border p-3.5 text-left transition-all min-h-[64px] ${
                draftPrefs.defaultMobileMapView === 'list'
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              <p className="text-xs sm:text-sm font-semibold">{t.settings.branchListTitle}</p>
              <p
                className={`mt-0.5 text-[11px] ${
                  draftPrefs.defaultMobileMapView === 'list' ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {t.settings.branchListDesc}
              </p>
            </button>
          </div>
        </div>

        <label className="flex items-center justify-between gap-4 pt-3 border-t border-slate-100 cursor-pointer min-h-[56px]">
          <div className="flex items-start gap-2.5">
            <Sliders className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-slate-900">{t.settings.compactCardsTitle}</p>
              <p className="text-xs text-slate-500">{t.settings.compactCardsDesc}</p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={draftPrefs.compactHistoryCards}
            onChange={(e) => updateDraft('compactHistoryCards', e.target.checked)}
            className="h-5 w-5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 shrink-0"
          />
        </label>
      </section>

      {/* Database Sync & Backup */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-start gap-2.5">
            <Database className="w-4 h-4 text-blue-600 mt-1 shrink-0" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">{t.settings.sync.title}</h2>
              <p className="text-xs text-slate-500 mt-0.5">{t.settings.sync.subtitle}</p>
            </div>
          </div>
          <span className="font-mono text-xs text-slate-600 tabular-nums shrink-0">
            {t.settings.sync.summaryPrefix}: {profileCount} {t.settings.sync.profilesWord} ·{' '}
            {ideaCount} {t.settings.sync.ideasWord}
          </span>
        </div>

        {hasAnyActiveTask && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/75 px-3.5 py-2.5 flex items-center gap-2 text-xs text-blue-950">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 shrink-0" />
            <span>{t.backgroundAi.settingsImportLocked}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <button
            type="button"
            disabled={syncAction !== null}
            onClick={handleSyncDisk}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 transition-colors min-h-[44px]"
          >
            {syncAction === 'disk' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 shrink-0" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            )}
            <span className="truncate">
              {syncAction === 'disk' ? t.settings.sync.syncingDisk : t.settings.sync.syncDiskBtn}
            </span>
          </button>

          <button
            type="button"
            disabled={syncAction !== null}
            onClick={handleExportSync}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 transition-colors min-h-[44px]"
          >
            {syncAction === 'export' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 shrink-0" />
            ) : (
              <Download className="w-3.5 h-3.5 text-slate-600 shrink-0" />
            )}
            <span className="truncate">
              {syncAction === 'export' ? t.settings.sync.exporting : t.settings.sync.exportBtn}
            </span>
          </button>

          <button
            type="button"
            disabled={syncAction !== null || hasAnyActiveTask}
            onClick={() => mergeFileRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 transition-colors min-h-[44px]"
          >
            {syncAction === 'merge' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <Upload className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">
              {syncAction === 'merge' ? t.settings.sync.merging : t.settings.sync.mergeBtn}
            </span>
          </button>

          <button
            type="button"
            disabled={syncAction !== null || hasAnyActiveTask}
            onClick={() => replaceFileRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50/70 px-3.5 py-2.5 text-xs font-medium text-amber-900 hover:bg-amber-100/70 disabled:opacity-50 transition-colors min-h-[44px]"
          >
            {syncAction === 'replace' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <Upload className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">
              {syncAction === 'replace' ? t.settings.sync.restoring : t.settings.sync.restoreBtn}
            </span>
          </button>
        </div>

        <input
          ref={mergeFileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => void handleSyncFileSelected(e, 'merge')}
        />
        <input
          ref={replaceFileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => void handleSyncFileSelected(e, 'replace')}
        />

        <p className="text-xs text-slate-500 leading-relaxed">{t.settings.sync.mergeHint}</p>
      </section>

      {/* Installable Mobile & Desktop PWA */}
      <section className="rounded-2xl border border-slate-200 bg-slate-900 text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-white">{t.settings.pwaTitle}</h3>
          <p className="mt-1 text-xs text-slate-300 leading-relaxed max-w-lg">
            {t.settings.pwaDesc}
          </p>
        </div>
        <div className="shrink-0">
          <PWAInstallButton variant="card" />
        </div>
      </section>

      <ConfirmDialog
        isOpen={Boolean(pendingRestoreBundle)}
        title={t.confirm.restoreReplaceTitle}
        description={t.confirm.restoreReplaceDesc}
        confirmLabel={t.confirm.restoreReplaceConfirm}
        loading={syncAction === 'replace'}
        onConfirm={async () => {
          const bundle = pendingRestoreBundle;
          setPendingRestoreBundle(null);
          if (bundle) {
            await runImportSync(bundle, 'replace');
          }
        }}
        onCancel={() => setPendingRestoreBundle(null)}
      />

      {/* Explicit Save Settings & Reset Footer Bar */}
      <div className="sticky bottom-[calc(3.75rem+env(safe-area-inset-bottom,0px))] md:static z-20 rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-md p-3.5 sm:p-5 shadow-md md:shadow-none flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <span className="text-xs font-medium text-center sm:text-left">
          {isDirty ? (
            <span className="text-amber-700">{t.common.unsavedChanges}</span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-emerald-700">
              <Check className="w-3.5 h-3.5" />
              {t.settings.savedNotice}
            </span>
          )}
        </span>

        <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
          <button
            type="button"
            disabled={!isDirty}
            onClick={handleResetSettings}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 min-h-[46px] md:min-h-[42px]"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            <span>{t.settings.discardChanges}</span>
          </button>

          <button
            type="button"
            disabled={!isDirty}
            onClick={handleSaveSettings}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-45 transition-colors min-h-[46px] md:min-h-[42px]"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>{t.settings.saveSettings}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
