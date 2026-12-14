import React, { useEffect, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Network,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  createAdminUser,
  deleteAdminUser,
  fetchAdminAiSettings,
  fetchAdminUsers,
  saveAdminAiSettings,
  testAdminAiSettings,
  updateAdminUser,
} from '../api';
import { useI18n } from '../i18n';
import type {
  AdminUserSummary,
  AiProviderMode,
  AuthUser,
  MaskedAiSystemConfig,
  UserRole,
} from '../types';
import { ConfirmDialog } from './ConfirmDialog';
import { useToast } from './ToastContext';

const GEMINI_MODEL_PRESETS = [
  'gemini-4-hydrogen',
  'gemini-4-neon',
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash',
];

export const AdminAiSettingsCard: React.FC = () => {
  const { t } = useI18n();
  const { notify } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [clearingKey, setClearingKey] = useState<'gemini' | '9router' | null>(null);
  const [config, setConfig] = useState<MaskedAiSystemConfig | null>(null);

  const [provider, setProvider] = useState<AiProviderMode>('gemini');
  const [geminiApiKeyInput, setGeminiApiKeyInput] = useState('');
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [geminiModel, setGeminiModel] = useState('gemini-4-hydrogen');

  const [nineRouterBaseUrl, setNineRouterBaseUrl] = useState('http://localhost:20128/v1');
  const [nineRouterApiKeyInput, setNineRouterApiKeyInput] = useState('');
  const [showNineRouterKey, setShowNineRouterKey] = useState(false);
  const [nineRouterModel, setNineRouterModel] = useState('');

  const [detectedModels, setDetectedModels] = useState<string[]>([]);
  const [testBanner, setTestBanner] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchAdminAiSettings()
      .then((res) => {
        if (cancelled) return;
        setConfig(res.config);
        setProvider(res.config.provider);
        setGeminiModel(res.config.geminiModel || 'gemini-4-hydrogen');
        setNineRouterBaseUrl(res.config.nineRouterBaseUrl || 'http://localhost:20128/v1');
        setNineRouterModel(res.config.nineRouterModel || '');
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Failed to load AI configuration.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSaveAi = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await saveAdminAiSettings({
        provider,
        geminiApiKey: geminiApiKeyInput.trim() || undefined,
        geminiModel: geminiModel.trim() || 'gemini-4-hydrogen',
        nineRouterBaseUrl: nineRouterBaseUrl.trim() || 'http://localhost:20128/v1',
        nineRouterApiKey: nineRouterApiKeyInput.trim() || undefined,
        nineRouterModel: nineRouterModel.trim(),
      });
      setConfig(res.config);
      setProvider(res.config.provider);
      setGeminiModel(res.config.geminiModel);
      setNineRouterBaseUrl(res.config.nineRouterBaseUrl);
      setNineRouterModel(res.config.nineRouterModel);
      setGeminiApiKeyInput('');
      setNineRouterApiKeyInput('');
      notify(t.toast.aiSettingsSaved);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save AI settings.';
      setErrorMsg(msg);
      notify(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleClearKey = async (target: 'gemini' | '9router') => {
    setClearingKey(target);
    setErrorMsg(null);
    try {
      const res = await saveAdminAiSettings(
        target === 'gemini' ? { clearGeminiApiKey: true } : { clearNineRouterApiKey: true }
      );
      setConfig(res.config);
      if (target === 'gemini') setGeminiApiKeyInput('');
      else setNineRouterApiKeyInput('');
      notify(t.toast.aiKeyCleared);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to clear API key.';
      setErrorMsg(msg);
      notify(msg, 'error');
    } finally {
      setClearingKey(null);
    }
  };

  const handleFetchModels = async () => {
    setFetchingModels(true);
    setErrorMsg(null);
    setTestBanner(null);
    try {
      const res = await testAdminAiSettings({
        provider: '9router',
        nineRouterBaseUrl: nineRouterBaseUrl.trim() || 'http://localhost:20128/v1',
        nineRouterApiKey: nineRouterApiKeyInput.trim() || undefined,
        verifyCompletion: false,
      });
      const models = Array.isArray(res.models) ? res.models : [];
      setDetectedModels(models);
      if (!nineRouterModel.trim() && models.length > 0) {
        setNineRouterModel(models[0]);
      }
      setTestBanner(
        `${t.settings.adminAi.modelsFetchedPrefix} ${res.baseUrl} (${models.length} ${t.settings.adminAi.modelsFoundWord})`
      );
      notify(t.toast.aiModelsFetched);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch 9Router models.';
      setErrorMsg(msg);
      notify(msg, 'error');
    } finally {
      setFetchingModels(false);
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setErrorMsg(null);
    setTestBanner(null);
    try {
      const res = await testAdminAiSettings({
        provider,
        geminiApiKey: geminiApiKeyInput.trim() || undefined,
        geminiModel: geminiModel.trim() || 'gemini-4-hydrogen',
        nineRouterBaseUrl: nineRouterBaseUrl.trim() || 'http://localhost:20128/v1',
        nineRouterApiKey: nineRouterApiKeyInput.trim() || undefined,
        nineRouterModel: nineRouterModel.trim() || undefined,
        verifyCompletion: provider === '9router' && Boolean(nineRouterModel.trim()),
      });
      if (provider === '9router') {
        const models = Array.isArray(res.models) ? res.models : [];
        setDetectedModels(models);
        if (!nineRouterModel.trim() && models.length > 0) {
          setNineRouterModel(models[0]);
        }
        if (res.completionOk === false) {
          setTestBanner(
            `${t.settings.adminAi.modelsFetchedPrefix} ${res.baseUrl} (${models.length} ${t.settings.adminAi.modelsFoundWord})`
          );
          const warnMsg = `${t.settings.adminAi.modelCheckFailedHint} ${res.completionError || 'Upstream request failed.'}`;
          setErrorMsg(warnMsg);
          notify(res.completionError || warnMsg, 'error');
          return;
        }
        const summary = `${t.settings.adminAi.testSuccessPrefix} ${res.baseUrl} (${models.length} ${t.settings.adminAi.modelsFoundWord})`;
        setTestBanner(summary);
      } else {
        setTestBanner(`${t.settings.adminAi.testSuccessPrefix} ${res.model}`);
      }
      notify(t.toast.aiTestOk);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Connection test failed.';
      setErrorMsg(msg);
      notify(msg, 'error');
    } finally {
      setTesting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-blue-200/80 bg-white p-5 sm:p-6 space-y-5 shadow-xs">
      <div className="flex items-start gap-2.5 pb-3 border-b border-slate-100">
        <KeyRound className="w-4 h-4 text-blue-600 mt-1 shrink-0" />
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {t.settings.adminAi.title}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">{t.settings.adminAi.subtitle}</p>
        </div>
      </div>

      {loading ? (
        <div className="py-8 flex items-center justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
        </div>
      ) : (
        <form onSubmit={handleSaveAi} className="space-y-5">
          {errorMsg && (
            <div
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              role="alert"
            >
              {errorMsg}
            </div>
          )}

          {testBanner && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900 flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="break-all">{testBanner}</span>
            </div>
          )}

          {/* Provider Switcher */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {t.settings.adminAi.providerLabel}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setProvider('gemini');
                  setErrorMsg(null);
                  setTestBanner(null);
                }}
                className={`rounded-xl border p-4 text-left transition-all min-h-[76px] ${
                  provider === 'gemini'
                    ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600/20'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="text-sm font-semibold text-slate-900">
                      {t.settings.adminAi.geminiTitle}
                    </span>
                  </div>
                  {provider === 'gemini' && (
                    <Check className="w-4 h-4 text-blue-600 shrink-0" />
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-600">{t.settings.adminAi.geminiDesc}</p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setProvider('9router');
                  setErrorMsg(null);
                  setTestBanner(null);
                }}
                className={`rounded-xl border p-4 text-left transition-all min-h-[76px] ${
                  provider === '9router'
                    ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600/20'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Network className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="text-sm font-semibold text-slate-900">
                      {t.settings.adminAi.nineRouterTitle}
                    </span>
                  </div>
                  {provider === '9router' && (
                    <Check className="w-4 h-4 text-blue-600 shrink-0" />
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-600">{t.settings.adminAi.nineRouterDesc}</p>
              </button>
            </div>
          </div>

          {provider === 'gemini' ? (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="admin-gemini-key"
                    className="text-xs font-semibold text-slate-700"
                  >
                    {t.settings.adminAi.geminiKeyLabel}
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-slate-600">
                      {config?.hasDbGeminiApiKey
                        ? `${t.settings.adminAi.storedInDb} (${config.geminiApiKeyPreview})`
                        : config?.hasEnvGeminiApiKey
                          ? `${t.settings.adminAi.usingEnvFallback} (${config.geminiApiKeyPreview})`
                          : t.settings.adminAi.notConfigured}
                    </span>
                    {config?.hasDbGeminiApiKey && (
                      <button
                        type="button"
                        disabled={clearingKey !== null}
                        onClick={() => void handleClearKey('gemini')}
                        className="text-[11px] font-semibold text-red-600 hover:text-red-700 disabled:opacity-50"
                      >
                        {t.settings.adminAi.clearSavedKey}
                      </button>
                    )}
                  </div>
                </div>
                <div className="relative">
                  <input
                    id="admin-gemini-key"
                    type={showGeminiKey ? 'text' : 'password'}
                    autoComplete="off"
                    value={geminiApiKeyInput}
                    onChange={(e) => setGeminiApiKeyInput(e.target.value)}
                    placeholder={t.settings.adminAi.geminiKeyPlaceholder}
                    className="w-full rounded-lg border border-slate-300 bg-white pl-3.5 pr-11 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none min-h-[44px]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowGeminiKey((s) => !s)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-700 min-h-[38px] min-w-[38px] flex items-center justify-center"
                    aria-label={showGeminiKey ? t.auth.hidePassword : t.auth.showPassword}
                  >
                    {showGeminiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  {t.settings.adminAi.leaveBlankHint}
                </p>
              </div>

              <div>
                <label
                  htmlFor="admin-gemini-model"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  {t.settings.adminAi.geminiModelLabel}
                </label>
                <input
                  id="admin-gemini-model"
                  type="text"
                  value={geminiModel}
                  onChange={(e) => setGeminiModel(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:border-blue-600 focus:outline-none min-h-[44px]"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {GEMINI_MODEL_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setGeminiModel(preset)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-mono transition-colors min-h-[32px] ${
                        geminiModel === preset
                          ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <div>
                <label
                  htmlFor="admin-9r-url"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  {t.settings.adminAi.nineRouterUrlLabel}
                </label>
                <input
                  id="admin-9r-url"
                  type="url"
                  required={provider === '9router'}
                  value={nineRouterBaseUrl}
                  onChange={(e) => setNineRouterBaseUrl(e.target.value)}
                  placeholder={t.settings.adminAi.nineRouterUrlPlaceholder}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none min-h-[44px]"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  {t.settings.adminAi.nineRouterUrlHint}
                </p>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="admin-9r-key"
                    className="text-xs font-semibold text-slate-700"
                  >
                    {t.settings.adminAi.nineRouterKeyLabel}
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-slate-600">
                      {config?.hasDbNineRouterApiKey
                        ? `${t.settings.adminAi.storedInDb} (${config.nineRouterApiKeyPreview})`
                        : config?.hasEnvNineRouterApiKey
                          ? `${t.settings.adminAi.usingEnvFallback} (${config.nineRouterApiKeyPreview})`
                          : t.settings.adminAi.notConfigured}
                    </span>
                    {config?.hasDbNineRouterApiKey && (
                      <button
                        type="button"
                        disabled={clearingKey !== null}
                        onClick={() => void handleClearKey('9router')}
                        className="text-[11px] font-semibold text-red-600 hover:text-red-700 disabled:opacity-50"
                      >
                        {t.settings.adminAi.clearSavedKey}
                      </button>
                    )}
                  </div>
                </div>
                <div className="relative">
                  <input
                    id="admin-9r-key"
                    type={showNineRouterKey ? 'text' : 'password'}
                    autoComplete="off"
                    value={nineRouterApiKeyInput}
                    onChange={(e) => setNineRouterApiKeyInput(e.target.value)}
                    placeholder={t.settings.adminAi.nineRouterKeyPlaceholder}
                    className="w-full rounded-lg border border-slate-300 bg-white pl-3.5 pr-11 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none min-h-[44px]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNineRouterKey((s) => !s)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-700 min-h-[38px] min-w-[38px] flex items-center justify-center"
                    aria-label={showNineRouterKey ? t.auth.hidePassword : t.auth.showPassword}
                  >
                    {showNineRouterKey ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  {t.settings.adminAi.leaveBlankHint}
                </p>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="admin-9r-model"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    {t.settings.adminAi.nineRouterModelLabel}
                  </label>
                  <button
                    type="button"
                    disabled={fetchingModels || testing || saving}
                    onClick={() => void handleFetchModels()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 min-h-[30px]"
                  >
                    {fetchingModels ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 shrink-0" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    )}
                    <span>
                      {fetchingModels
                        ? t.settings.adminAi.fetchingModels
                        : t.settings.adminAi.fetchModelsBtn}
                    </span>
                  </button>
                </div>
                <input
                  id="admin-9r-model"
                  type="text"
                  required={provider === '9router'}
                  value={nineRouterModel}
                  onChange={(e) => setNineRouterModel(e.target.value)}
                  placeholder={t.settings.adminAi.nineRouterModelPlaceholder}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none min-h-[44px]"
                />
                {detectedModels.length > 0 && (
                  <div className="mt-2.5 space-y-1.5">
                    <p className="text-[11px] font-medium text-slate-600">
                      {t.settings.adminAi.detectedModelsLabel}
                    </p>
                    <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-1">
                      {detectedModels.map((modelId) => (
                        <button
                          key={modelId}
                          type="button"
                          onClick={() => {
                            setNineRouterModel(modelId);
                            setErrorMsg(null);
                          }}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-mono transition-colors min-h-[32px] ${
                            nineRouterModel === modelId
                              ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {modelId}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Action Row */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              disabled={testing || fetchingModels || saving}
              onClick={() => void handleTestConnection()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 min-h-[44px]"
            >
              {testing ? (
                <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
              ) : (
                <RefreshCw className="w-4 h-4 text-blue-600 shrink-0" />
              )}
              <span>
                {testing
                  ? t.settings.adminAi.testing
                  : provider === '9router'
                    ? t.settings.adminAi.testConnectionBtn
                    : t.settings.adminAi.testGeminiBtn}
              </span>
            </button>

            <button
              type="submit"
              disabled={saving || testing || fetchingModels}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors min-h-[44px]"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <Check className="w-4 h-4 shrink-0" />
              )}
              <span>{saving ? t.settings.adminAi.savingAi : t.settings.adminAi.saveAiBtn}</span>
            </button>
          </div>
        </form>
      )}
    </section>
  );
};

interface AdminUserManagementCardProps {
  currentUser: AuthUser;
}

export const AdminUserManagementCard: React.FC<AdminUserManagementCardProps> = ({
  currentUser,
}) => {
  const { t } = useI18n();
  const { notify } = useToast();
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [editingUser, setEditingUser] = useState<AdminUserSummary | null>(null);
  const [formName, setFormName] = useState('');
  const [formUsername, setFormUsername] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('user');
  const [formPassword, setFormPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [pendingDelete, setPendingDelete] = useState<AdminUserSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadUsers = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchAdminUsers();
      setUsers(res.users);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers();
  }, []);

  const openAddModal = () => {
    setModalMode('add');
    setEditingUser(null);
    setFormName('');
    setFormUsername('');
    setFormRole('user');
    setFormPassword('');
    setShowPassword(false);
    setModalError(null);
  };

  const openEditModal = (u: AdminUserSummary) => {
    setModalMode('edit');
    setEditingUser(u);
    setFormName(u.name);
    setFormUsername(u.username);
    setFormRole(u.role);
    setFormPassword('');
    setShowPassword(false);
    setModalError(null);
  };

  const closeModal = () => {
    if (submitting) return;
    setModalMode(null);
    setEditingUser(null);
    setModalError(null);
  };

  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setModalError(null);
    try {
      if (modalMode === 'add') {
        const res = await createAdminUser({
          name: formName.trim(),
          username: formUsername.trim(),
          password: formPassword,
          role: formRole,
        });
        setUsers((prev) => [res.user, ...prev]);
        notify(t.toast.userCreated);
      } else if (modalMode === 'edit' && editingUser) {
        const res = await updateAdminUser(editingUser.id, {
          name: formName.trim(),
          role: editingUser.id === currentUser.id ? editingUser.role : formRole,
          password: formPassword.trim() ? formPassword : undefined,
        });
        setUsers((prev) => prev.map((u) => (u.id === res.user.id ? res.user : u)));
        notify(t.toast.userUpdated);
      }
      setModalMode(null);
      setEditingUser(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Operation failed.';
      setModalError(msg);
      notify(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteAdminUser(pendingDelete.id);
      setUsers((prev) => prev.filter((u) => u.id !== pendingDelete.id));
      notify(t.toast.userDeleted);
      setPendingDelete(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete user.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-start gap-2.5">
          <Users className="w-4 h-4 text-blue-600 mt-1 shrink-0" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {t.settings.adminUsers.title}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{t.settings.adminUsers.subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors min-h-[42px] shrink-0"
        >
          <UserPlus className="w-3.5 h-3.5 shrink-0" />
          <span>{t.settings.adminUsers.addUserBtn}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="py-8 flex items-center justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {users.map((u) => {
            const isSelf = u.id === currentUser.id;
            return (
              <div
                key={u.id}
                className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {u.name}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        u.role === 'admin'
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {u.role === 'admin' && <ShieldCheck className="w-3 h-3" />}
                      {u.role === 'admin'
                        ? t.settings.localAdminBadge
                        : t.settings.standardUserBadge}
                    </span>
                    {isSelf && (
                      <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                        {t.settings.adminUsers.youBadge}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-mono text-slate-500 truncate mt-0.5">@{u.username}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5 font-mono">
                    {u.profileCount} {t.settings.adminUsers.profilesWord} · {u.ideaCount}{' '}
                    {t.settings.adminUsers.ideasWord}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(u)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[38px]"
                  >
                    <Pencil className="w-3.5 h-3.5 text-slate-500" />
                    <span>{t.settings.adminUsers.editBtn}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSelf}
                    onClick={() => setPendingDelete(u)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-40 disabled:cursor-not-allowed min-h-[38px]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.settings.adminUsers.deleteBtn}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit User Modal (Full-Screen on Mobile, Clean Card on Desktop) */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 md:p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div className="w-full md:max-w-lg h-dvh md:h-auto md:max-h-[90dvh] bg-white rounded-none md:rounded-2xl border-0 md:border md:border-slate-200 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 pt-safe-modal pb-3.5 border-b border-slate-100 flex items-start justify-between gap-3 shrink-0">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  {modalMode === 'add'
                    ? t.settings.adminUsers.addModalTitle
                    : t.settings.adminUsers.editModalTitle}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {modalMode === 'add'
                    ? t.settings.adminUsers.addModalDesc
                    : t.settings.adminUsers.editModalDesc}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="p-2 -mr-2 text-slate-400 hover:text-slate-700 rounded-lg min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
                aria-label={t.common.cancel}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitModal} className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-4">
                {modalError && (
                  <div
                    className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800"
                    role="alert"
                  >
                    {modalError}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="admin-user-name"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    {t.settings.adminUsers.nameLabel}
                  </label>
                  <input
                    id="admin-user-name"
                    type="text"
                    required
                    minLength={2}
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder={t.settings.adminUsers.namePlaceholder}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none min-h-[44px]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-user-username"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    {t.settings.adminUsers.usernameLabel}
                  </label>
                  <input
                    id="admin-user-username"
                    type="text"
                    required
                    minLength={2}
                    maxLength={40}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    disabled={modalMode === 'edit'}
                    value={formUsername}
                    onChange={(e) => setFormUsername(e.target.value)}
                    placeholder={t.settings.adminUsers.usernamePlaceholder}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:border-blue-600 focus:outline-none min-h-[44px]"
                  />
                  {modalMode === 'add' && (
                    <p className="mt-1 text-[11px] text-slate-500">
                      {t.settings.adminUsers.usernameHint}
                    </p>
                  )}
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-700 mb-1.5">
                    {t.settings.adminUsers.roleLabel}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={editingUser?.id === currentUser.id}
                      onClick={() => setFormRole('user')}
                      className={`rounded-xl border p-3 text-left transition-all disabled:opacity-50 ${
                        formRole === 'user'
                          ? 'border-blue-600 bg-blue-50/70'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <p className="text-xs font-semibold text-slate-900">
                        {t.settings.adminUsers.roleUser}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {t.settings.adminUsers.roleUserDesc}
                      </p>
                    </button>

                    <button
                      type="button"
                      disabled={editingUser?.id === currentUser.id}
                      onClick={() => setFormRole('admin')}
                      className={`rounded-xl border p-3 text-left transition-all disabled:opacity-50 ${
                        formRole === 'admin'
                          ? 'border-blue-600 bg-blue-50/70'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <p className="text-xs font-semibold text-slate-900">
                        {t.settings.adminUsers.roleAdmin}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {t.settings.adminUsers.roleAdminDesc}
                      </p>
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-user-password"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    {modalMode === 'add'
                      ? t.settings.adminUsers.passwordLabel
                      : t.settings.adminUsers.newPasswordLabel}
                  </label>
                  <div className="relative">
                    <input
                      id="admin-user-password"
                      type={showPassword ? 'text' : 'password'}
                      required={modalMode === 'add'}
                      minLength={modalMode === 'add' || formPassword.length > 0 ? 6 : undefined}
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
                      placeholder={t.settings.adminUsers.passwordPlaceholder}
                      className="w-full rounded-lg border border-slate-300 bg-white pl-3.5 pr-11 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none min-h-[44px]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-700 min-h-[38px] min-w-[38px] flex items-center justify-center"
                      aria-label={showPassword ? t.auth.hidePassword : t.auth.showPassword}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="px-5 pb-safe-footer pt-3 border-t border-slate-100 bg-white grid grid-cols-2 sm:flex items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={closeModal}
                  className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px]"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 min-h-[44px]"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : modalMode === 'add' ? (
                    <Plus className="w-4 h-4 shrink-0" />
                  ) : (
                    <Check className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {submitting
                      ? modalMode === 'add'
                        ? t.settings.adminUsers.creatingUser
                        : t.settings.adminUsers.savingUser
                      : modalMode === 'add'
                        ? t.settings.adminUsers.createUserSubmit
                        : t.settings.adminUsers.saveUserSubmit}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(pendingDelete)}
        title={t.confirm.deleteUserTitle}
        description={t.confirm.deleteUserDesc}
        itemLabel={pendingDelete ? `${pendingDelete.name} (@${pendingDelete.username})` : undefined}
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </section>
  );
};
