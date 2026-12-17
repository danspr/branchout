import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ClipboardCheck,
  Edit3,
  FolderOpen,
  Layers,
  LayoutGrid,
  Loader2,
  MessageSquare,
  Network,
  Plus,
  Search,
  Sparkles,
  StickyNote,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  UserCog,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { resolveFounderContextForIdea } from '../storage';
import type {
  AppPreferences,
  AuthUser,
  IdeaDetailTab,
  IdeaRecord,
  NamedFounderProfile,
  UserPreference,
} from '../types';
import { useAiTasks } from './AiTaskContext';
import { ConfirmDialog } from './ConfirmDialog';
import { IdeaProfilePickerModal } from './IdeaProfilePickerModal';
import { useToast } from './ToastContext';

interface HomeWorkspaceProps {
  user: AuthUser;
  founderProfiles: NamedFounderProfile[];
  preferences: AppPreferences;
  ideas: IdeaRecord[];
  activeIdeaId: string | null;
  onNewIdea: () => void;
  onOpenIdeaTab: (id: string, tab: IdeaDetailTab) => void;
  onUpdateIdea: (updated: IdeaRecord) => void;
  onDeleteIdea: (id: string) => Promise<void> | void;
  onLoadSample: () => Promise<void>;
  onOpenProfileBuilder: () => void;
}

export const HomeWorkspace: React.FC<HomeWorkspaceProps> = ({
  user,
  founderProfiles,
  preferences,
  ideas,
  activeIdeaId,
  onNewIdea,
  onOpenIdeaTab,
  onUpdateIdea,
  onDeleteIdea,
  onLoadSample,
  onOpenProfileBuilder,
}) => {
  const { lang, t } = useI18n();
  const { notify } = useToast();
  const { getTaskForIdea, isIdeaBusy } = useAiTasks();
  const [loadingSample, setLoadingSample] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | UserPreference>('all');
  const [editingProfileIdeaId, setEditingProfileIdeaId] = useState<string | null>(null);

  // Separate full-screen-on-mobile Edit Note Modal (replaces inline auto-saving note inputs)
  const [editingNoteIdeaId, setEditingNoteIdeaId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  // Confirmation modal for Delete Idea
  const [deleteTarget, setDeleteTarget] = useState<IdeaRecord | null>(null);
  const [deletingIdea, setDeletingIdea] = useState(false);

  const editingProfileIdea = useMemo(
    () => ideas.find((i) => i.id === editingProfileIdeaId) ?? null,
    [ideas, editingProfileIdeaId]
  );

  const editingNoteIdea = useMemo(
    () => ideas.find((i) => i.id === editingNoteIdeaId) ?? null,
    [ideas, editingNoteIdeaId]
  );

  const profileIncomplete =
    founderProfiles.length === 0 ||
    !founderProfiles.some(
      (p) => p.skills.length > 0 && p.experience.trim().length >= 5
    );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ideas
      .filter((item) => {
        if (filter !== 'all' && item.userPreference !== filter) return false;
        if (!q) return true;
        const resolved = resolveFounderContextForIdea(
          item,
          founderProfiles,
          preferences.strictConstraintsInAi,
          lang
        );
        return (
          item.title.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q) ||
          item.targetMarket.toLowerCase().includes(q) ||
          (item.profileContext?.label || '').toLowerCase().includes(q) ||
          resolved.contextLabel.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [ideas, search, filter, founderProfiles, preferences.strictConstraintsInAi, lang]);

  const counts = useMemo(
    () => ({
      all: ideas.length,
      works: ideas.filter((i) => i.userPreference === 'works').length,
      pivot: ideas.filter((i) => i.userPreference === 'pivot').length,
      not_viable: ideas.filter((i) => i.userPreference === 'not_viable').length,
      unmarked: ideas.filter((i) => i.userPreference === 'unmarked').length,
    }),
    [ideas]
  );

  const handleSample = async () => {
    setLoadingSample(true);
    try {
      await onLoadSample();
    } finally {
      setLoadingSample(false);
    }
  };

  const openNoteModal = (item: IdeaRecord) => {
    if (isIdeaBusy(item.id)) return;
    setEditingNoteIdeaId(item.id);
    setNoteDraft(item.userNotes || '');
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingNoteIdea || isIdeaBusy(editingNoteIdea.id)) return;
    onUpdateIdea({
      ...editingNoteIdea,
      userNotes: noteDraft.trim(),
      updatedAt: new Date().toISOString(),
    });
    notify(t.toast.noteSaved);
    setEditingNoteIdeaId(null);
    setNoteDraft('');
  };

  const handleSetPreference = (item: IdeaRecord, pref: UserPreference) => {
    if (isIdeaBusy(item.id)) return;
    onUpdateIdea({
      ...item,
      userPreference: item.userPreference === pref ? 'unmarked' : pref,
      updatedAt: new Date().toISOString(),
    });
    notify(t.toast.preferenceUpdated);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isIdeaBusy(deleteTarget.id)) return;
    setDeletingIdea(true);
    try {
      await onDeleteIdea(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeletingIdea(false);
    }
  };

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl px-4 sm:px-6 py-5 sm:py-8 pb-28 md:pb-12 space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="min-w-0">
          <p className="text-xs font-medium text-blue-600 mb-1">
            {t.home.welcomeBack}, {user.name}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {t.home.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {t.home.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {ideas.length === 0 && (
            <button
              type="button"
              disabled={loadingSample}
              onClick={handleSample}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              {loadingSample ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              )}
              <span>{t.home.trySample}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onNewIdea}
            className="hidden md:inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            <span>{t.home.newIdea}</span>
          </button>
        </div>
      </div>

      {/* Interactive Quick Portfolio Summary Strip */}
      {ideas.length > 0 && (
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`rounded-2xl border p-3 sm:p-4 text-left transition-all active:scale-[0.98] min-h-[68px] ${
              filter === 'all'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-900 hover:border-slate-300'
            }`}
          >
            <p
              className={`text-[11px] font-medium ${
                filter === 'all' ? 'text-slate-300' : 'text-slate-500'
              }`}
            >
              {t.home.totalIdeas}
            </p>
            <p className="mt-1 text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {counts.all}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setFilter(filter === 'works' ? 'all' : 'works')}
            className={`rounded-2xl border p-3 sm:p-4 text-left transition-all active:scale-[0.98] min-h-[68px] ${
              filter === 'works'
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-slate-200 bg-white text-slate-900 hover:border-emerald-300'
            }`}
          >
            <p
              className={`text-[11px] font-medium ${
                filter === 'works' ? 'text-emerald-100' : 'text-slate-500'
              }`}
            >
              {t.home.worksForMe}
            </p>
            <p
              className={`mt-1 text-xl sm:text-2xl font-bold font-mono tabular-nums ${
                filter === 'works' ? 'text-white' : 'text-emerald-700'
              }`}
            >
              {counts.works}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setFilter(filter === 'pivot' ? 'all' : 'pivot')}
            className={`rounded-2xl border p-3 sm:p-4 text-left transition-all active:scale-[0.98] min-h-[68px] ${
              filter === 'pivot'
                ? 'border-amber-600 bg-amber-600 text-white'
                : 'border-slate-200 bg-white text-slate-900 hover:border-amber-300'
            }`}
          >
            <p
              className={`text-[11px] font-medium ${
                filter === 'pivot' ? 'text-amber-100' : 'text-slate-500'
              }`}
            >
              {t.home.needsPivot}
            </p>
            <p
              className={`mt-1 text-xl sm:text-2xl font-bold font-mono tabular-nums ${
                filter === 'pivot' ? 'text-white' : 'text-amber-700'
              }`}
            >
              {counts.pivot}
            </p>
          </button>
        </div>
      )}

      {profileIncomplete && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-amber-950 leading-relaxed">
            <strong>{t.home.profileIncompleteTitle}</strong> {t.home.profileIncompleteDesc}
          </p>
          <button
            type="button"
            onClick={onOpenProfileBuilder}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-amber-800 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
          >
            <UserCog className="w-3.5 h-3.5" />
            <span>{t.home.openProfileBuilder}</span>
          </button>
        </div>
      )}

      {/* Search & Segmented Filter Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.home.searchPlaceholder}
            className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-10 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none min-h-[44px]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label={t.home.clearSearch}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-700 min-h-[36px] min-w-[36px] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
          {(
            [
              { id: 'all', label: `${t.home.filterAll} (${counts.all})` },
              { id: 'works', label: `${t.home.filterWorks} (${counts.works})` },
              { id: 'pivot', label: `${t.home.filterPivot} (${counts.pivot})` },
              { id: 'not_viable', label: `${t.home.filterDrop} (${counts.not_viable})` },
              { id: 'unmarked', label: `${t.home.filterUnmarked} (${counts.unmarked})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`flex-auto sm:flex-none text-center px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap min-h-[40px] ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Idea History List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 sm:p-12 text-center">
          <FolderOpen className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h2 className="text-base sm:text-lg font-semibold text-slate-900">
            {ideas.length === 0 ? t.home.emptyTitle : t.home.emptyFilteredTitle}
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
            {ideas.length === 0 ? t.home.emptyDesc : t.home.emptyFilteredDesc}
          </p>
          {ideas.length === 0 && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onNewIdea}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors min-h-[44px]"
              >
                <Plus className="w-4 h-4" />
                <span>{t.home.createFirstIdea}</span>
              </button>
              <button
                type="button"
                disabled={loadingSample}
                onClick={handleSample}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[44px]"
              >
                <Sparkles className="w-4 h-4 text-blue-600" />
                <span>{t.home.loadSample}</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const isActive = item.id === activeIdeaId;
            const skillsDone = (item.requiredSkills || []).filter((s) => s.userCompleted).length;
            const skillsTotal = (item.requiredSkills || []).length;
            const aiVerdictText = item.validationReport
              ? `${t.validation.verdictLabels[item.validationReport.verdict].split(' · ')[0]} (${item.validationReport.overallScore}/100)`
              : t.home.notValidated;
            const updatedStr = new Date(item.updatedAt).toLocaleDateString(
              lang === 'id' ? 'id-ID' : 'en-US',
              {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              }
            );
            const { contextLabel, matchedProfiles } = resolveFounderContextForIdea(
              item,
              founderProfiles,
              preferences.strictConstraintsInAi,
              lang
            );
            const hasNote = item.userNotes.trim().length > 0;
            const activeTask = getTaskForIdea(item.id);
            const isCardBusy = Boolean(activeTask);

            return (
              <article
                key={item.id}
                className={`rounded-2xl border bg-white p-4 sm:p-6 transition-colors ${
                  isCardBusy
                    ? 'border-blue-300 bg-blue-50/15'
                    : isActive
                      ? 'border-blue-500 ring-1 ring-blue-500/20'
                      : 'border-slate-200'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mb-1.5">
                      <span>{updatedStr}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {item.mindMap.nodes.length} {t.home.nodes}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {skillsDone}/{skillsTotal} {t.home.skills}
                      </span>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        disabled={isCardBusy}
                        onClick={() => setEditingProfileIdeaId(item.id)}
                        title={t.home.editProfilesHint}
                        className="inline-flex items-center gap-1 rounded-md border border-blue-200/80 bg-blue-50/70 px-2 py-0.5 text-blue-700 font-medium hover:bg-blue-100/80 disabled:opacity-50 transition-colors max-w-full min-h-[28px]"
                      >
                        <Layers className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          {founderProfiles.length > 0 ? contextLabel : t.home.addProfileTag}
                        </span>
                        {matchedProfiles.length > 1 && (
                          <span className="font-mono text-[10px] text-blue-600 shrink-0">
                            ({matchedProfiles.length})
                          </span>
                        )}
                      </button>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          item.validationReport?.verdict === 'WORKS'
                            ? 'text-emerald-700 font-medium'
                            : item.validationReport?.verdict === 'NEEDS_PIVOT'
                              ? 'text-amber-700 font-medium'
                              : item.validationReport?.verdict === 'DOES_NOT_WORK'
                                ? 'text-red-700 font-medium'
                                : 'text-slate-500'
                        }
                      >
                        {t.home.aiLabel}: {aiVerdictText}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenIdeaTab(item.id, 'mindmap')}
                      className="group w-full text-left block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-base sm:text-lg font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                          {item.title}
                        </span>
                        <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 shrink-0 mt-1" />
                      </div>
                      <p className="mt-1 text-sm text-slate-600 leading-relaxed line-clamp-2">
                        {item.summary}
                      </p>
                    </button>

                    {isCardBusy && activeTask && (
                      <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/80 px-3 py-2 text-xs text-blue-950">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 shrink-0" />
                        <span className="font-medium truncate">
                          {t.backgroundAi.taskLabels[activeTask.kind] || t.backgroundAi.busyCardLabel}
                        </span>
                      </div>
                    )}

                    {/* Read-only note preview (edits happen in full-screen modal, never inline) */}
                    {!preferences.compactHistoryCards && hasNote && (
                      <div className="mt-3 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs text-slate-700">
                        <StickyNote className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <p className="leading-relaxed line-clamp-2 break-words">{item.userNotes}</p>
                      </div>
                    )}

                    {/* Idea Detail Shortcut Buttons (Desktop / Tablet only; mobile opens card directly) */}
                    <div className="hidden md:flex flex-wrap items-center gap-2 mt-4">
                      <button
                        type="button"
                        onClick={() => onOpenIdeaTab(item.id, 'mindmap')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 active:scale-[0.98] transition-all min-h-[40px]"
                      >
                        <Network className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{t.home.mindMap}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenIdeaTab(item.id, 'validation')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 active:scale-[0.98] transition-all min-h-[40px]"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span className="truncate">{t.home.validation}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenIdeaTab(item.id, 'canvas')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 active:scale-[0.98] transition-all min-h-[40px]"
                      >
                        <LayoutGrid className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="truncate">{t.home.leanCanvas}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenIdeaTab(item.id, 'chat')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2 text-xs font-medium text-blue-800 hover:bg-blue-100 active:scale-[0.98] transition-all min-h-[40px]"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span className="truncate">{t.home.geminiAi}</span>
                      </button>

                      <button
                        type="button"
                        disabled={isCardBusy}
                        onClick={() => openNoteModal(item)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 min-h-[40px]"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span>{hasNote ? t.home.editNote : t.home.addNote}</span>
                      </button>
                    </div>
                  </div>

                  {/* Preference Mark (md+) + Note (mobile) + Delete */}
                  <div className="flex flex-row lg:flex-col items-center md:items-end justify-between gap-2 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-100 shrink-0">
                    <div className="hidden md:block flex-1 min-w-0 lg:flex-initial">
                      <p className="text-[11px] font-medium text-slate-500 mb-1.5 lg:text-right truncate">
                        {t.home.preference}: {t.home.prefLabels[item.userPreference]}
                      </p>
                      <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1">
                        <button
                          type="button"
                          disabled={isCardBusy}
                          onClick={() => handleSetPreference(item, 'works')}
                          className={`inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors min-h-[40px] disabled:opacity-50 ${
                            item.userPreference === 'works'
                              ? 'bg-emerald-600 text-white'
                              : 'text-slate-700 hover:bg-white'
                          }`}
                        >
                          <ThumbsUp className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{t.home.filterWorks}</span>
                        </button>

                        <button
                          type="button"
                          disabled={isCardBusy}
                          onClick={() => handleSetPreference(item, 'pivot')}
                          className={`inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors min-h-[40px] disabled:opacity-50 ${
                            item.userPreference === 'pivot'
                              ? 'bg-amber-600 text-white'
                              : 'text-slate-700 hover:bg-white'
                          }`}
                        >
                          <span className="truncate">{t.home.filterPivot}</span>
                        </button>

                        <button
                          type="button"
                          disabled={isCardBusy}
                          onClick={() => handleSetPreference(item, 'not_viable')}
                          className={`inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors min-h-[40px] disabled:opacity-50 ${
                            item.userPreference === 'not_viable'
                              ? 'bg-red-600 text-white'
                              : 'text-slate-700 hover:bg-white'
                          }`}
                        >
                          <ThumbsDown className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{t.home.filterDrop}</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex w-full md:w-auto items-center justify-between md:justify-end gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isCardBusy}
                        onClick={() => openNoteModal(item)}
                        className="md:hidden inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-50 transition-colors min-h-[40px] shrink-0"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span>{hasNote ? t.home.editNote : t.home.addNote}</span>
                      </button>

                      <button
                        type="button"
                        disabled={isCardBusy}
                        onClick={() => setDeleteTarget(item)}
                        className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2.5 text-slate-400 hover:text-red-600 hover:border-red-200 disabled:opacity-45 transition-colors min-h-[40px] min-w-[40px] md:min-h-[44px] md:min-w-[44px] shrink-0"
                        aria-label={`${t.home.deleteIdea}: ${item.title}`}
                        title={t.home.deleteIdea}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Full-Screen on Mobile Note Editor Modal */}
      {editingNoteIdea && (
        <div
          className="fixed inset-0 z-50 flex items-stretch md:items-center justify-center bg-slate-950/50 backdrop-blur-xs md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.home.noteModalTitle}
        >
          <div className="w-full h-dvh md:h-auto md:max-w-lg md:max-h-[85dvh] bg-white md:rounded-2xl md:border md:border-slate-200 md:shadow-2xl flex flex-col">
            <div className="px-5 pt-safe-modal pb-3 md:pt-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                  {t.home.noteModalTitle}
                </h2>
                <p className="text-xs text-slate-500 truncate mt-0.5">{editingNoteIdea.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingNoteIdeaId(null)}
                className="p-2 -mr-2 text-slate-400 hover:text-slate-700 rounded-lg min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
                aria-label={t.common.cancel}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              id="edit-note-form"
              onSubmit={handleSaveNote}
              className="flex-1 p-5 sm:p-6 overflow-y-auto overscroll-contain flex flex-col"
            >
              <label htmlFor="idea-note-textarea" className="block text-xs font-semibold text-slate-700 mb-2">
                {t.home.note}
              </label>
              <textarea
                id="idea-note-textarea"
                rows={6}
                autoFocus
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder={t.home.notePlaceholder}
                className="w-full flex-1 md:flex-none rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none leading-relaxed resize-none"
              />
            </form>

            <div className="px-5 pt-4 pb-safe-footer border-t border-slate-100 bg-white grid grid-cols-2 md:flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setEditingNoteIdeaId(null)}
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[48px] md:min-h-[42px]"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                form="edit-note-form"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 active:scale-[0.98] transition-all min-h-[48px] md:min-h-[42px]"
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>{t.home.saveNote}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <IdeaProfilePickerModal
        isOpen={Boolean(editingProfileIdea)}
        idea={editingProfileIdea}
        allProfiles={founderProfiles}
        strictConstraintsInAi={preferences.strictConstraintsInAi}
        onClose={() => setEditingProfileIdeaId(null)}
        onUpdateIdea={onUpdateIdea}
        onOpenProfileBuilder={onOpenProfileBuilder}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title={t.confirm.deleteIdeaTitle}
        description={t.confirm.deleteIdeaDesc}
        itemLabel={deleteTarget?.title}
        loading={deletingIdea}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!deletingIdea) setDeleteTarget(null);
        }}
      />
    </div>
  );
};
