import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  ChevronRight,
  Clock,
  Compass,
  Copy,
  Flame,
  Plus,
  RotateCcw,
  Sparkles,
  Star,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n';
import type { NamedFounderProfile } from '../types';
import { ConfirmDialog } from './ConfirmDialog';
import { useToast } from './ToastContext';

interface ProfileBuilderViewProps {
  profiles: NamedFounderProfile[];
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
  onLoadSample: () => Promise<void>;
  onCreateIdea: () => void;
  onBackHome: () => void;
}

type MobileSectionFilter = 'all' | 'identity' | 'skills' | 'experience' | 'passion' | 'constraints';

export const ProfileBuilderView: React.FC<ProfileBuilderViewProps> = ({
  profiles,
  onCreateProfile,
  onUpdateProfile,
  onDeleteProfile,
  onLoadSample,
  onCreateIdea,
  onBackHome,
}) => {
  const { lang, t } = useI18n();
  const { notify } = useToast();
  const [selectedId, setSelectedId] = useState<string | null>(
    () => (profiles.find((p) => p.isDefault) || profiles[0])?.id ?? null
  );
  // Mobile view strictly separates list screen vs detail/edit screen
  const [mobileScreen, setMobileScreen] = useState<'list' | 'detail'>('list');

  const [draftProfile, setDraftProfile] = useState<NamedFounderProfile | null>(null);
  const lastLoadedIdRef = useRef<string | null>(null);

  const [skillInput, setSkillInput] = useState('');
  const [creatingNew, setCreatingNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('');
  const [submittingNew, setSubmittingNew] = useState(false);

  const [deleteTargetProfile, setDeleteTargetProfile] = useState<NamedFounderProfile | null>(null);
  const [deletingProfile, setDeletingProfile] = useState(false);
  const [removeSkillTarget, setRemoveSkillTarget] = useState<string | null>(null);

  const [mobileSection, setMobileSection] = useState<MobileSectionFilter>('all');

  useEffect(() => {
    if (profiles.length === 0) {
      setSelectedId(null);
      setDraftProfile(null);
      lastLoadedIdRef.current = null;
      setMobileScreen('list');
      return;
    }
    if (!selectedId || !profiles.some((p) => p.id === selectedId)) {
      const def = profiles.find((p) => p.isDefault) || profiles[0];
      setSelectedId(def.id);
    }
  }, [profiles, selectedId]);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === selectedId) ?? null,
    [profiles, selectedId]
  );

  // Sync draft when switching selected profile (without overwriting unsaved edits during background updates)
  useEffect(() => {
    if (!activeProfile) {
      setDraftProfile(null);
      lastLoadedIdRef.current = null;
      return;
    }
    if (lastLoadedIdRef.current !== activeProfile.id) {
      setDraftProfile({ ...activeProfile, skills: [...activeProfile.skills] });
      lastLoadedIdRef.current = activeProfile.id;
      setSkillInput('');
    }
  }, [activeProfile]);

  const isDirty = useMemo(() => {
    if (!activeProfile || !draftProfile) return false;
    return (
      activeProfile.name !== draftProfile.name ||
      activeProfile.roleLabel !== draftProfile.roleLabel ||
      activeProfile.experience !== draftProfile.experience ||
      activeProfile.passion !== draftProfile.passion ||
      activeProfile.constraints !== draftProfile.constraints ||
      JSON.stringify(activeProfile.skills) !== JSON.stringify(draftProfile.skills)
    );
  }, [activeProfile, draftProfile]);

  const updateDraftField = <K extends keyof NamedFounderProfile>(
    key: K,
    value: NamedFounderProfile[K]
  ) => {
    setDraftProfile((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleSaveDraft = () => {
    if (!draftProfile) return;
    const savedRecord: NamedFounderProfile = {
      ...draftProfile,
      name: draftProfile.name.trim() || activeProfile?.name || 'Founder Profile',
      roleLabel: draftProfile.roleLabel.trim(),
      updatedAt: new Date().toISOString(),
    };
    setDraftProfile({ ...savedRecord, skills: [...savedRecord.skills] });
    onUpdateProfile(savedRecord);
    notify(t.toast.profileSaved);
  };

  const handleDiscardDraft = () => {
    if (!activeProfile) return;
    setDraftProfile({ ...activeProfile, skills: [...activeProfile.skills] });
    setSkillInput('');
  };

  const addSkill = (raw: string) => {
    if (!draftProfile) return;
    const clean = raw.trim();
    if (!clean) return;
    if (draftProfile.skills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSkillInput('');
      return;
    }
    updateDraftField('skills', [...draftProfile.skills, clean]);
    setSkillInput('');
    notify(t.toast.skillAdded, 'info');
  };

  const confirmRemoveSkill = () => {
    if (!draftProfile || !removeSkillTarget) return;
    updateDraftField(
      'skills',
      draftProfile.skills.filter((s) => s !== removeSkillTarget)
    );
    setRemoveSkillTarget(null);
    notify(t.toast.skillRemoved, 'info');
  };

  const handleSetDefault = () => {
    if (!draftProfile) return;
    const updatedRecord: NamedFounderProfile = {
      ...draftProfile,
      isDefault: true,
      updatedAt: new Date().toISOString(),
    };
    setDraftProfile({ ...updatedRecord, skills: [...updatedRecord.skills] });
    onUpdateProfile(updatedRecord);
    notify(t.toast.profileDefaultSet);
  };

  const handleCreateNewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setSubmittingNew(true);
    try {
      const created = await onCreateProfile({
        name: newName.trim(),
        roleLabel: newRole.trim(),
        skills: [],
        experience: '',
        passion: '',
        constraints: '',
        isDefault: profiles.length === 0,
      });
      lastLoadedIdRef.current = created.id;
      setSelectedId(created.id);
      setDraftProfile({ ...created, skills: [...created.skills] });
      setMobileScreen('detail');
      setNewName('');
      setNewRole('');
      setCreatingNew(false);
      notify(t.toast.profileCreated);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create profile.', 'error');
    } finally {
      setSubmittingNew(false);
    }
  };

  const handleDuplicateProfile = async () => {
    if (!draftProfile) return;
    setSubmittingNew(true);
    try {
      const created = await onCreateProfile({
        name: `${draftProfile.name} (${lang === 'id' ? 'Salinan' : 'Copy'})`,
        roleLabel: draftProfile.roleLabel,
        skills: [...draftProfile.skills],
        experience: draftProfile.experience,
        passion: draftProfile.passion,
        constraints: draftProfile.constraints,
        isDefault: false,
      });
      lastLoadedIdRef.current = created.id;
      setSelectedId(created.id);
      setDraftProfile({ ...created, skills: [...created.skills] });
      notify(t.toast.profileDuplicated);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to duplicate profile.', 'error');
    } finally {
      setSubmittingNew(false);
    }
  };

  const handleConfirmDeleteProfile = async () => {
    if (!deleteTargetProfile) return;
    setDeletingProfile(true);
    try {
      await onDeleteProfile(deleteTargetProfile.id);
      setDeleteTargetProfile(null);
      setMobileScreen('list');
    } finally {
      setDeletingProfile(false);
    }
  };

  const selectProfileItem = (p: NamedFounderProfile) => {
    setSelectedId(p.id);
    setMobileScreen('detail');
    setMobileSection('all');
  };

  const getCompleteness = (p: NamedFounderProfile) => {
    const checks = [
      p.skills.length > 0,
      p.experience.trim().length > 10,
      p.passion.trim().length > 10,
      p.constraints.trim().length > 5,
    ];
    return checks.filter(Boolean).length;
  };

  const editorProfile = draftProfile;

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl px-4 sm:px-6 py-6 sm:py-8 pb-28 md:pb-12 space-y-6">
      {/* Page Header (hidden on mobile detail view so mobile detail feels like its own clean dedicated screen) */}
      <div
        className={`${
          mobileScreen === 'detail' && profiles.length > 0 ? 'hidden lg:flex' : 'flex'
        } flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200`}
      >
        <div className="max-w-2xl min-w-0">
          <p className="text-xs font-medium text-blue-600 mb-1">
            {t.profiles.kicker}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {t.profiles.title}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
            {t.profiles.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={onLoadSample}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap min-h-[44px]"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span className="truncate">{t.profiles.loadSample}</span>
          </button>
          <button
            type="button"
            onClick={() => setCreatingNew(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap min-h-[44px]"
          >
            <UserPlus className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t.profiles.newProfile}</span>
          </button>
        </div>
      </div>

      {/* Empty State */}
      {profiles.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-4">
          <Compass className="w-10 h-10 text-blue-600 mx-auto" />
          <div>
            <h2 className="text-lg font-bold text-slate-900">{t.profiles.emptyTitle}</h2>
            <p className="mt-1 text-sm text-slate-600 max-w-md mx-auto">
              {t.profiles.emptyDesc}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setCreatingNew(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 min-h-[44px]"
            >
              <UserPlus className="w-4 h-4" />
              <span>{t.profiles.createFirstProfile}</span>
            </button>
            <button
              type="button"
              onClick={onLoadSample}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px]"
            >
              <Sparkles className="w-4 h-4 text-blue-600" />
              <span>{t.profiles.loadSample}</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Mobile List Screen ONLY (never shown alongside editor on < lg) */}
          {mobileScreen === 'list' && (
            <div className="lg:hidden space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-semibold text-slate-700">
                  {t.profiles.yourProfiles} ({profiles.length})
                </span>
                <span>{t.profiles.tapToEditHint}</span>
              </div>

              <div className="space-y-2.5">
                {profiles.map((p) => {
                  const score = getCompleteness(p);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => selectProfileItem(p)}
                      className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-slate-300 active:scale-[0.98] transition-all flex items-center justify-between gap-3 min-h-[76px]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-900 truncate">{p.name}</span>
                          {p.isDefault && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 shrink-0">
                              <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                              {t.profiles.defaultBadge}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 truncate">
                          {p.roleLabel || `${p.skills.length} ${t.profiles.skillsCount}`}
                        </p>
                        <div className="mt-2 flex items-center gap-3 text-[11px] font-mono tabular-nums">
                          <span className="text-blue-700 font-medium">
                            {p.skills.length} {t.profiles.skillsCount}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="text-emerald-700 font-medium">
                            {score}/4 {t.profiles.ready}
                          </span>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Main Layout: Desktop Left Directory + Editor (on Mobile, Editor ONLY shows when mobileScreen === 'detail') */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Desktop Left Profile Directory */}
            <aside className="hidden lg:block lg:col-span-4 space-y-4 lg:sticky lg:top-20">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">
                    {t.profiles.savedProfiles} ({profiles.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setCreatingNew(true)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t.profiles.add}</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {profiles.map((p) => {
                    const isSelected = p.id === activeProfile?.id;
                    const score = getCompleteness(p);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => selectProfileItem(p)}
                        className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                          isSelected
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-900'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold truncate">{p.name}</span>
                          {p.isDefault && (
                            <span
                              className={`text-[10px] font-semibold uppercase tracking-wide ${
                                isSelected ? 'text-amber-300' : 'text-amber-700'
                              }`}
                            >
                              {t.profiles.defaultBadge}
                            </span>
                          )}
                        </div>
                        {p.roleLabel && (
                          <p
                            className={`mt-0.5 text-xs truncate ${
                              isSelected ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {p.roleLabel}
                          </p>
                        )}
                        <div className="mt-2 flex items-center justify-between text-[11px] font-mono tabular-nums">
                          <span className={isSelected ? 'text-blue-300' : 'text-slate-500'}>
                            {p.skills.length} {t.profiles.skillsCount}
                          </span>
                          <span className={isSelected ? 'text-emerald-300' : 'text-slate-600'}>
                            {score}/4 {t.profiles.complete}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
                <button
                  type="button"
                  onClick={onCreateIdea}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors min-h-[44px]"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t.profiles.startNewIdeaWithProfile}</span>
                </button>
                <button
                  type="button"
                  onClick={onBackHome}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[44px]"
                >
                  <span>{t.profiles.backToHistory}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </aside>

            {/* Right: Active Profile Detailed Editor */}
            {editorProfile && (
              <div
                className={`${
                  mobileScreen === 'detail' ? 'block' : 'hidden lg:block'
                } lg:col-span-8 space-y-5 min-w-0`}
              >
                {/* Mobile Back Bar + Profile Title (Separate Detail Screen Header) */}
                <div className="lg:hidden flex items-center justify-between gap-3 pb-3 border-b border-slate-200">
                  <button
                    type="button"
                    onClick={() => setMobileScreen('list')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 min-h-[44px] shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>{t.profiles.backToProfiles}</span>
                  </button>
                  <div className="min-w-0 text-right">
                    <p className="text-sm font-bold text-slate-900 truncate">{editorProfile.name}</p>
                    {editorProfile.isDefault && (
                      <p className="text-[11px] font-medium text-amber-700">
                        {t.profiles.defaultBadge}
                      </p>
                    )}
                  </div>
                </div>

                {/* Desktop Unsaved Changes & Explicit Save Bar */}
                <div className="hidden lg:flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5">
                  <div className="text-xs font-medium">
                    {isDirty ? (
                      <span className="text-amber-700">{t.common.unsavedChanges}</span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-emerald-700">
                        <Check className="w-3.5 h-3.5" />
                        {t.profiles.saved}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5">
                    {isDirty && (
                      <button
                        type="button"
                        onClick={handleDiscardDraft}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[40px]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{t.profiles.discardChanges}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!isDirty}
                      onClick={handleSaveDraft}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-45 transition-colors min-h-[40px]"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{t.profiles.saveProfile}</span>
                    </button>
                  </div>
                </div>

                {/* Mobile Interactive Section Jump Grid */}
                <div className="md:hidden grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'all', label: t.profiles.allSections },
                      { id: 'identity', label: t.profiles.identity },
                      {
                        id: 'skills',
                        label: `${t.profiles.skillsTab} (${editorProfile.skills.length})`,
                      },
                      { id: 'experience', label: t.profiles.experienceTab },
                      { id: 'passion', label: t.profiles.passionTab },
                      { id: 'constraints', label: t.profiles.limitsTab },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setMobileSection(tab.id)}
                      className={`px-2 py-2 rounded-lg text-xs font-medium text-center truncate min-h-[44px] transition-colors ${
                        mobileSection === tab.id
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-700'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Profile Identity & Actions */}
                {(mobileSection === 'all' || mobileSection === 'identity') && (
                  <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                      <div>
                        <h2 className="text-base font-semibold text-slate-900">
                          {t.profiles.identityTitle}
                        </h2>
                        <p className="text-xs text-slate-500">{t.profiles.identityDesc}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {!editorProfile.isDefault && (
                          <button
                            type="button"
                            onClick={handleSetDefault}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 min-h-[40px]"
                          >
                            <Star className="w-3.5 h-3.5" />
                            <span>{t.profiles.setDefault}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleDuplicateProfile}
                          disabled={submittingNew}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[40px]"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>{t.profiles.duplicate}</span>
                        </button>
                        {profiles.length > 1 && (
                          <button
                            type="button"
                            disabled={deletingProfile}
                            onClick={() => setDeleteTargetProfile(editorProfile)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 min-h-[40px]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{t.profiles.delete}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="prof-name"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          {t.profiles.profileTitle}
                        </label>
                        <input
                          id="prof-name"
                          type="text"
                          value={editorProfile.name}
                          onChange={(e) => updateDraftField('name', e.target.value)}
                          placeholder={t.profiles.profileTitlePlaceholder}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none min-h-[44px]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="prof-role"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          {t.profiles.focusArea}
                        </label>
                        <input
                          id="prof-role"
                          type="text"
                          value={editorProfile.roleLabel}
                          onChange={(e) => updateDraftField('roleLabel', e.target.value)}
                          placeholder={t.profiles.focusAreaPlaceholder}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none min-h-[44px]"
                        />
                      </div>
                    </div>
                  </section>
                )}

                {/* Skills Card */}
                {(mobileSection === 'all' || mobileSection === 'skills') && (
                  <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label htmlFor="skill-input" className="text-base font-semibold text-slate-900">
                        {t.profiles.coreSkills}
                      </label>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {editorProfile.skills.length} {t.profiles.added}
                      </span>
                    </div>
                    <p className="text-sm text-slate-500 mb-4">{t.profiles.coreSkillsDesc}</p>

                    <div className="flex gap-2">
                      <input
                        id="skill-input"
                        type="text"
                        value={skillInput}
                        onChange={(e) => setSkillInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ',') {
                            e.preventDefault();
                            addSkill(skillInput);
                          }
                        }}
                        placeholder={t.profiles.skillInputPlaceholder}
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none min-h-[44px]"
                      />
                      <button
                        type="button"
                        disabled={!skillInput.trim()}
                        onClick={() => addSkill(skillInput)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{t.profiles.add}</span>
                      </button>
                    </div>

                    {editorProfile.skills.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {editorProfile.skills.map((skill) => (
                          <button
                            key={skill}
                            type="button"
                            onClick={() => setRemoveSkillTarget(skill)}
                            className="group inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs font-medium text-blue-900 hover:bg-blue-100 transition-colors min-h-[44px] sm:min-h-[38px]"
                            title={t.profiles.removeSkillHint}
                          >
                            <span>{skill}</span>
                            <X className="w-3.5 h-3.5 text-blue-600 group-hover:text-blue-900" />
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="mt-5 pt-4 border-t border-slate-100">
                      <p className="text-xs font-medium text-slate-500 mb-2.5">
                        {t.profiles.quickAddSkills}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {t.profiles.suggestedSkills
                          .filter(
                            (s) =>
                              !editorProfile.skills.some((ps) => ps.toLowerCase() === s.toLowerCase())
                          )
                          .map((skill) => (
                            <button
                              key={skill}
                              type="button"
                              onClick={() => addSkill(skill)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 hover:border-slate-300 hover:bg-slate-100 transition-colors min-h-[44px] sm:min-h-[36px]"
                            >
                              <Plus className="w-3 h-3 text-slate-400" />
                              <span>{skill}</span>
                            </button>
                          ))}
                      </div>
                    </div>
                  </section>
                )}

                {/* Experience */}
                {(mobileSection === 'all' || mobileSection === 'experience') && (
                  <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                    <div className="flex items-center gap-2 mb-1">
                      <Briefcase className="w-4 h-4 text-slate-500" />
                      <label
                        htmlFor="founder-experience"
                        className="text-base font-semibold text-slate-900"
                      >
                        {t.profiles.experienceTitle}
                      </label>
                    </div>
                    <p className="text-sm text-slate-500 mb-3">{t.profiles.experienceDesc}</p>
                    <textarea
                      id="founder-experience"
                      rows={4}
                      value={editorProfile.experience}
                      onChange={(e) => updateDraftField('experience', e.target.value)}
                      placeholder={t.profiles.experiencePlaceholder}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none leading-relaxed"
                    />
                  </section>
                )}

                {/* Passion */}
                {(mobileSection === 'all' || mobileSection === 'passion') && (
                  <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                    <div className="flex items-center gap-2 mb-1">
                      <Flame className="w-4 h-4 text-slate-500" />
                      <label
                        htmlFor="founder-passion"
                        className="text-base font-semibold text-slate-900"
                      >
                        {t.profiles.passionTitle}
                      </label>
                    </div>
                    <p className="text-sm text-slate-500 mb-3">{t.profiles.passionDesc}</p>
                    <textarea
                      id="founder-passion"
                      rows={3}
                      value={editorProfile.passion}
                      onChange={(e) => updateDraftField('passion', e.target.value)}
                      placeholder={t.profiles.passionPlaceholder}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none leading-relaxed"
                    />
                  </section>
                )}

                {/* Constraints */}
                {(mobileSection === 'all' || mobileSection === 'constraints') && (
                  <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                    <div className="flex items-center gap-2 mb-1">
                      <Clock className="w-4 h-4 text-slate-500" />
                      <label
                        htmlFor="founder-constraints"
                        className="text-base font-semibold text-slate-900"
                      >
                        {t.profiles.constraintsTitle}
                      </label>
                    </div>
                    <p className="text-sm text-slate-500 mb-3">{t.profiles.constraintsDesc}</p>
                    <textarea
                      id="founder-constraints"
                      rows={3}
                      value={editorProfile.constraints}
                      onChange={(e) => updateDraftField('constraints', e.target.value)}
                      placeholder={t.profiles.constraintsPlaceholder}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none leading-relaxed"
                    />
                  </section>
                )}

                {/* Explicit Save & Discard Action Bar (Sticky above mobile nav on mobile, standard card on desktop) */}
                <div className="lg:hidden sticky bottom-[calc(3.75rem+env(safe-area-inset-bottom,0px))] z-20 rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-md p-3 shadow-md space-y-2">
                  {isDirty && (
                    <p className="text-[11px] font-semibold text-amber-700 text-center">
                      {t.common.unsavedChanges}
                    </p>
                  )}
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={!isDirty}
                      onClick={handleDiscardDraft}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 disabled:opacity-40 min-h-[46px]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{t.profiles.discardChanges}</span>
                    </button>
                    <button
                      type="button"
                      disabled={!isDirty}
                      onClick={handleSaveDraft}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-45 min-h-[46px]"
                    >
                      <Check className="w-4 h-4" />
                      <span>{t.profiles.saveProfile}</span>
                    </button>
                  </div>
                </div>

                {/* Mobile Quick Launch CTA */}
                <div className="lg:hidden pt-1">
                  <button
                    type="button"
                    onClick={onCreateIdea}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 active:scale-[0.98] transition-all min-h-[48px]"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{t.profiles.createNewIdeaMobile}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Full-Screen on Mobile Create New Profile Modal */}
      {creatingNew && (
        <div
          className="fixed inset-0 z-50 flex items-stretch md:items-center justify-center bg-slate-950/50 backdrop-blur-xs md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.profiles.createNewTitle}
        >
          <div className="w-full h-dvh md:h-auto md:max-w-lg md:max-h-[88dvh] bg-white md:rounded-2xl md:border md:border-slate-200 md:shadow-2xl flex flex-col">
            <div className="px-5 pt-safe-modal pb-3 md:pt-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                {t.profiles.createNewTitle}
              </h2>
              <button
                type="button"
                onClick={() => setCreatingNew(false)}
                className="p-2 -mr-2 text-slate-400 hover:text-slate-700 rounded-lg min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
                aria-label={t.profiles.cancel}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              id="create-profile-form"
              onSubmit={handleCreateNewSubmit}
              className="flex-1 p-5 sm:p-6 overflow-y-auto overscroll-contain space-y-4"
            >
              <div>
                <label
                  htmlFor="new-prof-name"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  {t.profiles.profileName}
                </label>
                <input
                  id="new-prof-name"
                  type="text"
                  required
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={t.profiles.profileNamePlaceholder}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none min-h-[44px]"
                />
              </div>

              <div>
                <label
                  htmlFor="new-prof-role"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  {t.profiles.roleLabel}
                </label>
                <input
                  id="new-prof-role"
                  type="text"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  placeholder={t.profiles.rolePlaceholder}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none min-h-[44px]"
                />
              </div>
            </form>

            <div className="px-5 pt-4 pb-safe-footer border-t border-slate-100 bg-white grid grid-cols-2 md:flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setCreatingNew(false)}
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[48px] md:min-h-[42px]"
              >
                {t.profiles.cancel}
              </button>
              <button
                type="submit"
                form="create-profile-form"
                disabled={submittingNew || !newName.trim()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 min-h-[48px] md:min-h-[42px]"
              >
                <Plus className="w-4 h-4" />
                <span>{submittingNew ? t.profiles.creating : t.profiles.createProfile}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Profile Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteTargetProfile)}
        title={t.confirm.deleteProfileTitle}
        description={t.confirm.deleteProfileDesc}
        itemLabel={deleteTargetProfile?.name}
        loading={deletingProfile}
        onConfirm={handleConfirmDeleteProfile}
        onCancel={() => {
          if (!deletingProfile) setDeleteTargetProfile(null);
        }}
      />

      {/* Remove Skill Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(removeSkillTarget)}
        title={t.confirm.removeSkillTitle}
        description={t.confirm.removeSkillDesc}
        itemLabel={removeSkillTarget || undefined}
        onConfirm={confirmRemoveSkill}
        onCancel={() => setRemoveSkillTarget(null)}
      />
    </div>
  );
};
