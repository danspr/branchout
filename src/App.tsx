import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Globe,
  Home,
  Loader2,
  LogOut,
  Plus,
  Settings,
  ShieldCheck,
  UserCog,
} from 'lucide-react';
import {
  ApiError,
  createIdeaInDb,
  createProfileInDb,
  deleteIdeaInDb,
  deleteProfileInDb,
  fetchCurrentUser,
  fetchWorkspace,
  logoutAccount,
  savePreferencesToDb,
  setActiveIdeaInDb,
  setAuthToken,
  updateIdeaInDb,
  updateProfileInDb,
} from './api';
import { AiTaskProvider, useAiTasks } from './components/AiTaskContext';
import { AuthScreen } from './components/AuthScreen';
import { BranchOutLogo } from './components/BranchOutLogo';
import { HomeWorkspace } from './components/HomeWorkspace';
import { IdeaDetailShell } from './components/IdeaDetailShell';
import { NewIdeaModal } from './components/NewIdeaModal';
import { OfflineIndicator } from './components/PWAControls';
import { ProfileBuilderView } from './components/ProfileBuilderView';
import { SettingsView } from './components/SettingsView';
import { ToastProvider, useToast } from './components/ToastContext';
import { I18nProvider, useI18n } from './i18n';
import {
  buildSampleProfileAndIdea,
  createNewIdeaRecord,
  DEFAULT_APP_PREFERENCES,
  loadCachedLanguage,
  mergeFounderProfiles,
  saveCachedLanguage,
} from './storage';
import type {
  AppLanguage,
  AppPreferences,
  AuthUser,
  IdeaDetailTab,
  IdeaProfileContext,
  IdeaRecord,
  NamedFounderProfile,
  TopView,
} from './types';

const NAV_STATE_KEY = 'branchout_nav_state_v1';

function loadSavedNavState(): { topView: TopView; ideaSection: IdeaDetailTab } {
  try {
    const raw = localStorage.getItem(NAV_STATE_KEY);
    if (!raw) return { topView: 'home', ideaSection: 'mindmap' };
    const parsed = JSON.parse(raw) as { topView?: string; ideaSection?: string };
    const validTop: TopView[] = ['home', 'idea', 'profiles', 'settings'];
    const validSection: IdeaDetailTab[] = ['mindmap', 'validation', 'canvas', 'chat'];
    return {
      topView: validTop.includes(parsed.topView as TopView) ? (parsed.topView as TopView) : 'home',
      ideaSection: validSection.includes(parsed.ideaSection as IdeaDetailTab)
        ? (parsed.ideaSection as IdeaDetailTab)
        : 'mindmap',
    };
  } catch {
    return { topView: 'home', ideaSection: 'mindmap' };
  }
}

function saveNavState(topView: TopView, ideaSection: IdeaDetailTab): void {
  try {
    localStorage.setItem(NAV_STATE_KEY, JSON.stringify({ topView, ideaSection }));
  } catch {
    // ignore storage errors
  }
}

function AppShell() {
  const { lang, setLang, t } = useI18n();
  const { notify } = useToast();
  const initialNav = useMemo(() => loadSavedNavState(), []);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [founderProfiles, setFounderProfiles] = useState<NamedFounderProfile[]>([]);
  const [appPreferences, setAppPreferences] = useState<AppPreferences>(() => ({
    ...DEFAULT_APP_PREFERENCES,
    language: lang,
  }));
  const [ideas, setIdeas] = useState<IdeaRecord[]>([]);
  const [activeIdeaId, setActiveIdeaId] = useState<string | null>(null);
  const [topView, setTopView] = useState<TopView>(initialNav.topView);
  const [ideaSection, setIdeaSection] = useState<IdeaDetailTab>(initialNav.ideaSection);
  const [isHydrating, setIsHydrating] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [workspaceSessionSeq, setWorkspaceSessionSeq] = useState(1);

  const profileTimersRef = useRef<Map<string, number>>(new Map());
  const ideaTimersRef = useRef<Map<string, number>>(new Map());

  const hydrateWorkspace = useCallback(async () => {
    setIsHydrating(true);
    setDbError(null);
    try {
      const ws = await fetchWorkspace();
      setFounderProfiles(ws.founderProfiles || []);
      const prefs = ws.appPreferences || DEFAULT_APP_PREFERENCES;
      const serverLang: AppLanguage = prefs.language === 'id' ? 'id' : 'en';
      setAppPreferences({ ...DEFAULT_APP_PREFERENCES, ...prefs, language: serverLang });
      setLang(serverLang);
      setIdeas(ws.ideas || []);
      setActiveIdeaId(ws.activeIdeaId ?? null);
      setWorkspaceSessionSeq((seq) => seq + 1);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthToken(null);
        setAuthUser(null);
      } else {
        setDbError(err instanceof Error ? err.message : 'Unable to load workspace.');
      }
    } finally {
      setIsHydrating(false);
    }
  }, [setLang]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { user } = await fetchCurrentUser();
        if (cancelled) return;
        setAuthUser(user);
        await hydrateWorkspace();
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          setAuthToken(null);
        }
        setAuthUser(null);
      } finally {
        if (!cancelled) {
          setIsCheckingAuth(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrateWorkspace]);

  useEffect(() => {
    if (!authUser) return;
    saveNavState(topView, ideaSection);
  }, [authUser, topView, ideaSection]);

  useEffect(() => {
    return () => {
      profileTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      ideaTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
    };
  }, []);

  const handleAuthenticated = async (token: string, user: AuthUser) => {
    setAuthToken(token);
    setAuthUser(user);
    setTopView('home');
    setIdeaSection('mindmap');
    const chosenBeforeLogin = lang;
    await hydrateWorkspace();
    if (chosenBeforeLogin !== 'en') {
      setLang(chosenBeforeLogin);
      setAppPreferences((prev) => ({ ...prev, language: chosenBeforeLogin }));
      savePreferencesToDb({ language: chosenBeforeLogin }).catch(() => {});
    }
  };

  const handleLogout = async () => {
    try {
      await logoutAccount();
    } catch {
      // ignore logout network errors
    }
    setAuthToken(null);
    try {
      localStorage.removeItem(NAV_STATE_KEY);
    } catch {
      // ignore storage errors
    }
    setAuthUser(null);
    setFounderProfiles([]);
    setAppPreferences({ ...DEFAULT_APP_PREFERENCES, language: lang });
    setIdeas([]);
    setActiveIdeaId(null);
    setTopView('home');
    setIdeaSection('mindmap');
    setWorkspaceSessionSeq((seq) => seq + 1);
    notify(t.toast.loggedOut, 'info');
  };

  const handleChangePreferences = (patch: Partial<AppPreferences>) => {
    if (patch.language && (patch.language === 'en' || patch.language === 'id')) {
      setLang(patch.language);
    }
    setAppPreferences((prev) => ({ ...prev, ...patch }));
    if (authUser) {
      savePreferencesToDb(patch)
        .then((saved) => {
          setAppPreferences(saved);
          if (saved.language === 'en' || saved.language === 'id') {
            setLang(saved.language);
          }
        })
        .catch((err) => {
          const msg = err instanceof Error ? err.message : 'Failed to save settings.';
          setDbError(msg);
          notify(msg, 'error');
        });
    }
  };

  const activeIdea = useMemo(
    () => ideas.find((item) => item.id === activeIdeaId) ?? null,
    [ideas, activeIdeaId]
  );

  const handleCreateProfile = async (payload: {
    name: string;
    roleLabel: string;
    skills: string[];
    experience: string;
    passion: string;
    constraints: string;
    isDefault: boolean;
  }): Promise<NamedFounderProfile> => {
    const saved = await createProfileInDb(payload);
    setFounderProfiles((prev) => {
      const normalized = saved.isDefault
        ? prev.map((p) => ({ ...p, isDefault: false }))
        : prev;
      return [saved, ...normalized.filter((p) => p.id !== saved.id)];
    });
    return saved;
  };

  const handleUpdateProfile = (updated: NamedFounderProfile) => {
    setFounderProfiles((prev) =>
      prev.map((item) => {
        if (item.id === updated.id) return updated;
        return updated.isDefault ? { ...item, isDefault: false } : item;
      })
    );

    const existingTimer = profileTimersRef.current.get(updated.id);
    if (existingTimer) {
      window.clearTimeout(existingTimer);
    }
    const timerId = window.setTimeout(() => {
      updateProfileInDb(updated)
        .then((saved) => {
          setFounderProfiles((prev) =>
            prev.map((item) => {
              if (item.id === saved.id) return saved;
              return saved.isDefault ? { ...item, isDefault: false } : item;
            })
          );
        })
        .catch((err) => {
          setDbError(err instanceof Error ? err.message : 'Failed to save profile.');
        });
      profileTimersRef.current.delete(updated.id);
    }, 350);
    profileTimersRef.current.set(updated.id, timerId);
  };

  const handleDeleteProfile = async (id: string) => {
    const pendingTimer = profileTimersRef.current.get(id);
    if (pendingTimer) {
      window.clearTimeout(pendingTimer);
      profileTimersRef.current.delete(id);
    }

    try {
      const res = await deleteProfileInDb(id);
      setFounderProfiles(res.profiles);
      notify(t.toast.profileDeleted);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete profile.';
      setDbError(msg);
      notify(msg, 'error');
    }
  };

  const handleUpdateIdea = useCallback(
    (updated: IdeaRecord) => {
      setIdeas((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));

      const existingTimer = ideaTimersRef.current.get(updated.id);
      if (existingTimer) {
        window.clearTimeout(existingTimer);
      }
      const timerId = window.setTimeout(() => {
        updateIdeaInDb(updated).catch((err) => {
          const msg = err instanceof Error ? err.message : 'Failed to save idea.';
          setDbError(msg);
          notify(msg, 'error');
        });
        ideaTimersRef.current.delete(updated.id);
      }, 150);
      ideaTimersRef.current.set(updated.id, timerId);
    },
    [notify]
  );

  const handleApplyIdeaDirect = useCallback(async (updated: IdeaRecord) => {
    const pendingTimer = ideaTimersRef.current.get(updated.id);
    if (pendingTimer) {
      window.clearTimeout(pendingTimer);
      ideaTimersRef.current.delete(updated.id);
    }
    setIdeas((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    await updateIdeaInDb(updated);
  }, []);

  const handleCreateIdeaDirect = useCallback(async (newIdea: IdeaRecord): Promise<IdeaRecord> => {
    const saved = await createIdeaInDb(newIdea);
    setIdeas((prev) => [saved, ...prev]);
    return saved;
  }, []);

  const handleDeleteIdea = useCallback(
    async (id: string) => {
      const pendingTimer = ideaTimersRef.current.get(id);
      if (pendingTimer) {
        window.clearTimeout(pendingTimer);
        ideaTimersRef.current.delete(id);
      }

      setIdeas((prev) => prev.filter((item) => item.id !== id));

      if (activeIdeaId === id && topView === 'idea') {
        setTopView('home');
      }

      try {
        const res = await deleteIdeaInDb(id);
        if (activeIdeaId === id) {
          setActiveIdeaId(res.activeIdeaId);
        }
        notify(t.toast.ideaDeleted);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to delete idea.';
        setDbError(msg);
        notify(msg, 'error');
      }
    },
    [activeIdeaId, notify, t.toast.ideaDeleted, topView]
  );

  const handleOpenIdeaTab = useCallback((id: string, tab: IdeaDetailTab) => {
    setActiveIdeaId(id);
    setIdeaSection(tab);
    setTopView('idea');
    setActiveIdeaInDb(id).catch((err) => {
      console.error('Active idea sync failed:', err);
    });
  }, []);

  const handleCreatePivotedIdea = useCallback(async (newIdea: IdeaRecord) => {
    const saved = await createIdeaInDb(newIdea);
    setIdeas((prev) => [saved, ...prev]);
    setActiveIdeaId(saved.id);
    setIdeaSection('mindmap');
    setTopView('idea');
    setActiveIdeaInDb(saved.id).catch((err) => {
      console.error('Active idea sync failed:', err);
    });
  }, []);

  const handleIdeaCreatedAndSelect = useCallback((saved: IdeaRecord) => {
    setIdeas((prev) => [saved, ...prev]);
    setActiveIdeaId(saved.id);
    setIdeaSection('mindmap');
    setTopView('idea');
    setActiveIdeaInDb(saved.id).catch((err) => {
      console.error('Active idea sync failed:', err);
    });
  }, []);

  const handleLoadSample = async () => {
    const { profile, idea } = buildSampleProfileAndIdea(lang);
    const savedProfile = await createProfileInDb({
      name: profile.name,
      roleLabel: profile.roleLabel,
      skills: profile.skills,
      experience: profile.experience,
      passion: profile.passion,
      constraints: profile.constraints,
      isDefault: founderProfiles.length === 0,
    });
    setFounderProfiles((prev) => [savedProfile, ...prev]);

    const sampleWithSavedProfile: IdeaRecord = {
      ...idea,
      profileContext: {
        mode: 'single',
        selectedProfileIds: [savedProfile.id],
        label: savedProfile.name,
      },
    };
    const savedIdea = await createIdeaInDb(sampleWithSavedProfile);
    setIdeas((prev) => [savedIdea, ...prev]);
    setActiveIdeaId(savedIdea.id);
    setIdeaSection('mindmap');
    setTopView('idea');
    notify(t.toast.sampleLoaded);
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-dvh w-full bg-slate-50 flex flex-col items-center justify-center gap-3 px-4">
        <BranchOutLogo size={42} />
        <p className="font-display text-lg font-bold tracking-tight text-slate-900">
          {t.brandName}
        </p>
        <div className="h-1.5 w-28 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-blue-600" />
        </div>
      </div>
    );
  }

  if (!authUser) {
    return (
      <>
        <AuthScreen onAuthenticated={handleAuthenticated} />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <AiTaskProvider
      ideas={ideas}
      sessionResetKey={`${authUser.id}:${workspaceSessionSeq}`}
      onApplyIdeaDirect={handleApplyIdeaDirect}
      onCreateIdeaDirect={handleCreateIdeaDirect}
      onNavigateToIdea={handleOpenIdeaTab}
    >
      <AppWorkspace
        authUser={authUser}
        founderProfiles={founderProfiles}
        appPreferences={appPreferences}
        ideas={ideas}
        activeIdea={activeIdea}
        activeIdeaId={activeIdeaId}
        topView={topView}
        ideaSection={ideaSection}
        isHydrating={isHydrating}
        dbError={dbError}
        onSetTopView={setTopView}
        onSetIdeaSection={setIdeaSection}
        onChangePreferences={handleChangePreferences}
        onLogout={handleLogout}
        onCreateProfile={handleCreateProfile}
        onUpdateProfile={handleUpdateProfile}
        onDeleteProfile={handleDeleteProfile}
        onUpdateIdea={handleUpdateIdea}
        onDeleteIdea={handleDeleteIdea}
        onOpenIdeaTab={handleOpenIdeaTab}
        onCreatePivotedIdea={handleCreatePivotedIdea}
        onIdeaCreatedAndSelect={handleIdeaCreatedAndSelect}
        onLoadSample={handleLoadSample}
        onWorkspaceSynced={(synced) => {
          setFounderProfiles(synced.founderProfiles || []);
          const prefs = synced.appPreferences || DEFAULT_APP_PREFERENCES;
          const nextLang: AppLanguage = prefs.language === 'id' ? 'id' : 'en';
          setAppPreferences({ ...DEFAULT_APP_PREFERENCES, ...prefs, language: nextLang });
          setLang(nextLang);
          setIdeas(synced.ideas || []);
          setActiveIdeaId(synced.activeIdeaId ?? null);
          setWorkspaceSessionSeq((seq) => seq + 1);
        }}
      />
    </AiTaskProvider>
  );
}

interface AppWorkspaceProps {
  authUser: AuthUser;
  founderProfiles: NamedFounderProfile[];
  appPreferences: AppPreferences;
  ideas: IdeaRecord[];
  activeIdea: IdeaRecord | null;
  activeIdeaId: string | null;
  topView: TopView;
  ideaSection: IdeaDetailTab;
  isHydrating: boolean;
  dbError: string | null;
  onSetTopView: (view: TopView) => void;
  onSetIdeaSection: (section: IdeaDetailTab) => void;
  onChangePreferences: (patch: Partial<AppPreferences>) => void;
  onLogout: () => void;
  onCreateProfile: (payload: {
    name: string;
    roleLabel: string;
    skills: string[];
    experience: string;
    passion: string;
    constraints: string;
    isDefault: boolean;
  }) => Promise<NamedFounderProfile>;
  onUpdateProfile: (updated: NamedFounderProfile) => void;
  onDeleteProfile: (id: string) => Promise<void>;
  onUpdateIdea: (updated: IdeaRecord) => void;
  onDeleteIdea: (id: string) => Promise<void>;
  onOpenIdeaTab: (id: string, tab: IdeaDetailTab) => void;
  onCreatePivotedIdea: (newIdea: IdeaRecord) => Promise<void>;
  onIdeaCreatedAndSelect: (saved: IdeaRecord) => void;
  onLoadSample: () => Promise<void>;
  onWorkspaceSynced: (payload: {
    founderProfiles: NamedFounderProfile[];
    appPreferences: AppPreferences;
    ideas: IdeaRecord[];
    activeIdeaId: string | null;
  }) => void;
}

function AppWorkspace({
  authUser,
  founderProfiles,
  appPreferences,
  ideas,
  activeIdea,
  activeIdeaId,
  topView,
  ideaSection,
  isHydrating,
  dbError,
  onSetTopView,
  onSetIdeaSection,
  onChangePreferences,
  onLogout,
  onCreateProfile,
  onUpdateProfile,
  onDeleteProfile,
  onUpdateIdea,
  onDeleteIdea,
  onOpenIdeaTab,
  onCreatePivotedIdea,
  onIdeaCreatedAndSelect,
  onLoadSample,
  onWorkspaceSynced,
}: AppWorkspaceProps) {
  const { lang, t } = useI18n();
  const { notify } = useToast();
  const { activeTasks, isIdeaBusy, runBootstrapNewIdea } = useAiTasks();
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!profileMenuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProfileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [profileMenuOpen]);

  const userInitials =
    authUser.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'BO';

  const globalNavItems: { id: 'home' | 'profiles'; label: string; icon: React.ReactNode }[] = [
    {
      id: 'home',
      label: t.nav.home,
      icon: <Home className="w-5 h-5" />,
    },
    {
      id: 'profiles',
      label: t.nav.profiles,
      icon: <UserCog className="w-5 h-5" />,
    },
  ];

  const handleSafeUpdateIdea = useCallback(
    (updated: IdeaRecord) => {
      if (isIdeaBusy(updated.id)) return;
      onUpdateIdea(updated);
    },
    [isIdeaBusy, onUpdateIdea]
  );

  const handleSafeDeleteIdea = useCallback(
    async (id: string) => {
      if (isIdeaBusy(id)) return;
      await onDeleteIdea(id);
    },
    [isIdeaBusy, onDeleteIdea]
  );

  const handleCreateIdea = async (payload: {
    title: string;
    summary: string;
    targetMarket: string;
    autoExpand: boolean;
    profileContext: IdeaProfileContext;
    mergedProfile: ReturnType<typeof mergeFounderProfiles>;
  }) => {
    const record = createNewIdeaRecord({
      title: payload.title,
      summary: payload.summary,
      targetMarket: payload.targetMarket,
      profileContext: payload.profileContext,
    });

    const saved = await createIdeaInDb(record);
    onIdeaCreatedAndSelect(saved);

    const started = runBootstrapNewIdea({
      idea: saved,
      founderProfile: payload.mergedProfile,
      autoExpand: payload.autoExpand,
      lang,
    });
    notify(started ? t.backgroundAi.startedNotice : t.toast.ideaCreated, 'info');
  };

  const resolvedView: TopView = topView === 'idea' && !activeIdea ? 'home' : topView;
  const lockViewport = resolvedView === 'idea' && ideaSection === 'mindmap';

  return (
    <div
      className={`w-full max-w-full flex flex-col bg-slate-50 text-slate-900 ${
        lockViewport ? 'h-dvh overflow-hidden' : 'min-h-dvh overflow-x-clip'
      }`}
    >
      {/* Global Top Bar: Brand | Home & Profile Builder | Desktop New Idea + Top-Right User Menu */}
      <header className="sticky top-0 z-30 shrink-0 pt-safe bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="h-12 md:h-16 px-4 sm:px-6 flex items-center justify-between gap-3 md:gap-8">
          <button
            type="button"
            onClick={() => onSetTopView('home')}
            className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0 text-left"
          >
            <BranchOutLogo size={28} />
            <span>{t.brandName}</span>
          </button>

          {/* Desktop Primary Nav: Home & Profile Builder */}
          <nav className="hidden md:flex items-center gap-6" aria-label="Primary Navigation">
            {globalNavItems.map((item) => {
              const isActive = resolvedView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSetTopView(item.id)}
                  className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600 rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Top-Right Actions: Desktop New Idea + Profile Menu (mobile New Idea lives in bottom nav) */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsNewModalOpen(true)}
              className="hidden md:inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.nav.newIdea}</span>
            </button>

            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={profileMenuOpen}
                aria-label={t.nav.accountMenu}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 min-h-[36px] md:min-h-[40px]"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-[11px] font-semibold text-white">
                  {userInitials}
                </span>
                <span className="hidden sm:inline max-w-[120px] truncate text-slate-900">
                  {authUser.name}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                    profileMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  aria-label={t.nav.accountMenu}
                  className="absolute right-0 mt-2 w-64 rounded-xl border border-slate-200 bg-white shadow-lg py-1.5 z-50"
                >
                  <div className="px-3.5 py-2.5 border-b border-slate-100">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900 truncate">{authUser.name}</p>
                      {authUser.role === 'admin' && (
                        <span className="inline-flex items-center gap-1 rounded bg-blue-50 border border-blue-200 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 shrink-0">
                          <ShieldCheck className="w-2.5 h-2.5" />
                          {t.settings.localAdminBadge}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-mono text-slate-500 truncate">@{authUser.username}</p>
                  </div>

                  {/* Quick Language Switcher inside Account Menu */}
                  <div className="px-3.5 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                      <Globe className="w-4 h-4 text-slate-400" />
                      <span>{t.languageLabel}</span>
                    </span>
                    <div className="inline-flex items-center rounded-lg bg-slate-100 p-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          onChangePreferences({ language: 'en' });
                          notify(t.toast.languageUpdated);
                        }}
                        className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                          lang === 'en'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        EN
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onChangePreferences({ language: 'id' });
                          notify(t.toast.languageUpdated);
                        }}
                        className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                          lang === 'id'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        ID
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onSetTopView('profiles');
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[44px]"
                  >
                    <UserCog className="w-4 h-4 text-slate-400" />
                    <span>
                      {t.nav.profiles} ({founderProfiles.length})
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onSetTopView('settings');
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[44px]"
                  >
                    <Settings className="w-4 h-4 text-slate-400" />
                    <span>{t.nav.settings}</span>
                  </button>

                  <div className="my-1 border-t border-slate-100" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-medium text-red-600 hover:bg-red-50 transition-colors min-h-[44px]"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{t.nav.logout}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {dbError && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 text-center">
          {t.nav.workspaceNotice}: {dbError}
        </div>
      )}

      {/* Main Content */}
      <main
        className={`flex-1 flex flex-col min-w-0 w-full ${
          lockViewport ? 'min-h-0 overflow-hidden' : ''
        }`}
      >
        {!isHydrating && activeTasks.length > 0 && (
          <div className="shrink-0 border-b border-blue-200 bg-blue-50/90 px-3 sm:px-6 py-2">
            <div className="mx-auto max-w-7xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-blue-950">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 shrink-0" />
                <span>
                  {activeTasks.length === 1
                    ? t.backgroundAi.runningSingular
                    : t.backgroundAi.runningPlural.replace('{count}', String(activeTasks.length))}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {activeTasks.map((task) => (
                  <div
                    key={task.id}
                    className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs text-slate-800 max-w-full"
                  >
                    <span className="truncate max-w-[190px] sm:max-w-[260px]">
                      <strong className="font-semibold text-slate-900">{task.ideaTitle}</strong>
                      {' · '}
                      {t.backgroundAi.taskLabels[task.kind]}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenIdeaTab(task.ideaId, task.section)}
                      className="font-semibold text-blue-600 hover:text-blue-700 shrink-0 whitespace-nowrap"
                    >
                      {t.backgroundAi.openIdeaBtn}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {isHydrating ? (
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 py-12 space-y-4">
            <div className="h-8 w-64 rounded-lg bg-slate-200 animate-pulse" />
            <div className="h-48 w-full rounded-xl bg-slate-200/70 animate-pulse" />
          </div>
        ) : (
          <>
            {resolvedView === 'home' && (
              <HomeWorkspace
                user={authUser}
                founderProfiles={founderProfiles}
                preferences={appPreferences}
                ideas={ideas}
                activeIdeaId={activeIdeaId}
                onNewIdea={() => setIsNewModalOpen(true)}
                onOpenIdeaTab={onOpenIdeaTab}
                onUpdateIdea={handleSafeUpdateIdea}
                onDeleteIdea={handleSafeDeleteIdea}
                onLoadSample={onLoadSample}
                onOpenProfileBuilder={() => onSetTopView('profiles')}
              />
            )}

            {resolvedView === 'idea' && activeIdea && (
              <IdeaDetailShell
                idea={activeIdea}
                activeSection={ideaSection}
                allProfiles={founderProfiles}
                preferences={appPreferences}
                onSelectSection={onSetIdeaSection}
                onBackHome={() => onSetTopView('home')}
                onUpdateIdea={handleSafeUpdateIdea}
                onCreatePivotedIdea={onCreatePivotedIdea}
                onNewIdea={() => setIsNewModalOpen(true)}
                onOpenProfileBuilder={() => onSetTopView('profiles')}
              />
            )}

            {resolvedView === 'profiles' && (
              <ProfileBuilderView
                profiles={founderProfiles}
                onCreateProfile={onCreateProfile}
                onUpdateProfile={onUpdateProfile}
                onDeleteProfile={onDeleteProfile}
                onLoadSample={onLoadSample}
                onCreateIdea={() => setIsNewModalOpen(true)}
                onBackHome={() => onSetTopView('home')}
              />
            )}

            {resolvedView === 'settings' && (
              <SettingsView
                user={authUser}
                preferences={appPreferences}
                profileCount={founderProfiles.length}
                ideaCount={ideas.length}
                onChangePreferences={onChangePreferences}
                onWorkspaceSynced={onWorkspaceSynced}
                onOpenProfileBuilder={() => onSetTopView('profiles')}
                onBackHome={() => onSetTopView('home')}
                onLogout={onLogout}
              />
            )}
          </>
        )}
      </main>

      {/* Fixed Mobile Bottom Bar for Home / New Idea / Profile Builder / Settings */}
      {resolvedView !== 'idea' && (
        <nav
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
          aria-label="Mobile Navigation"
        >
          <div className="grid grid-cols-4 h-14 items-center">
            <button
              type="button"
              onClick={() => onSetTopView('home')}
              className={`flex flex-col items-center justify-center h-full min-h-[44px] active:scale-[0.96] transition-all ${
                resolvedView === 'home' ? 'text-blue-600' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Home className="w-5 h-5" />
              <span className="text-[10px] font-medium tracking-tight mt-0.5 truncate max-w-[76px]">
                {t.nav.mobileHome}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsNewModalOpen(true)}
              className="flex flex-col items-center justify-center h-full min-h-[44px] text-blue-600 hover:text-blue-700 active:scale-[0.96] transition-all"
            >
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-white">
                <Plus className="w-4 h-4" />
              </span>
              <span className="text-[10px] font-semibold tracking-tight mt-0.5 truncate max-w-[76px]">
                {t.nav.mobileNewIdea}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSetTopView('profiles')}
              className={`flex flex-col items-center justify-center h-full min-h-[44px] active:scale-[0.96] transition-all ${
                resolvedView === 'profiles' ? 'text-blue-600' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <UserCog className="w-5 h-5" />
              <span className="text-[10px] font-medium tracking-tight mt-0.5 truncate max-w-[76px]">
                {t.nav.mobileProfiles}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSetTopView('settings')}
              className={`flex flex-col items-center justify-center h-full min-h-[44px] active:scale-[0.96] transition-all ${
                resolvedView === 'settings' ? 'text-blue-600' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Settings className="w-5 h-5" />
              <span className="text-[10px] font-medium tracking-tight mt-0.5 truncate max-w-[76px]">
                {t.nav.mobileSettings}
              </span>
            </button>
          </div>
        </nav>
      )}

      <NewIdeaModal
        isOpen={isNewModalOpen}
        profiles={founderProfiles}
        preferences={appPreferences}
        onClose={() => setIsNewModalOpen(false)}
        onOpenProfileBuilder={() => onSetTopView('profiles')}
        onSubmit={handleCreateIdea}
      />

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  const [lang, setLangState] = useState<AppLanguage>(() => loadCachedLanguage());

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
    saveCachedLanguage(next);
    document.documentElement.lang = next;
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return (
    <I18nProvider lang={lang} setLang={setLang}>
      <ToastProvider>
        <AppShell />
      </ToastProvider>
    </I18nProvider>
  );
}
