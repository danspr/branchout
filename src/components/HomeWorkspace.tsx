import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  ClipboardCheck,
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
import type {
  AppPreferences,
  AuthUser,
  IdeaDetailTab,
  IdeaRecord,
  NamedFounderProfile,
  UserPreference,
} from '../types';

interface HomeWorkspaceProps {
  user: AuthUser;
  founderProfiles: NamedFounderProfile[];
  preferences: AppPreferences;
  ideas: IdeaRecord[];
  activeIdeaId: string | null;
  onNewIdea: () => void;
  onOpenIdeaTab: (id: string, tab: IdeaDetailTab) => void;
  onUpdateIdea: (updated: IdeaRecord) => void;
  onDeleteIdea: (id: string) => void;
  onLoadSample: () => Promise<void>;
  onOpenProfileBuilder: () => void;
}

const PREF_LABELS: Record<UserPreference, string> = {
  unmarked: 'Unmarked',
  works: 'Works for Me',
  pivot: 'Needs Pivot',
  not_viable: 'Not Viable',
};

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
  const [loadingSample, setLoadingSample] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | UserPreference>('all');
  const [expandedNotesIds, setExpandedNotesIds] = useState<Record<string, boolean>>({});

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
        return (
          item.title.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q) ||
          item.targetMarket.toLowerCase().includes(q) ||
          (item.profileContext?.label || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [ideas, search, filter]);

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

  const toggleNotes = (id: string) => {
    setExpandedNotesIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-5 sm:py-8 pb-28 md:pb-12 space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-blue-600 mb-1">
            Welcome back, {user.name}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Idea History &amp; Portfolio
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Select any idea to open its Mind Map, Validation Report, and Lean Canvas, or start a new one.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {ideas.length === 0 && (
            <button
              type="button"
              disabled={loadingSample}
              onClick={handleSample}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              {loadingSample ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              )}
              <span>Try Sample Idea</span>
            </button>
          )}

          <button
            type="button"
            onClick={onNewIdea}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            <span>New Idea</span>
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
              Total Ideas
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
              Works for Me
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
              Needs Pivot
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
            <strong>Founder Profile not configured yet:</strong> Build one or more profiles in
            Profile Builder so Gemini can evaluate whether each idea fits your skills.
          </p>
          <button
            type="button"
            onClick={onOpenProfileBuilder}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-amber-800 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
          >
            <UserCog className="w-3.5 h-3.5" />
            <span>Open Profile Builder</span>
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
            placeholder="Search saved ideas, markets, or profiles..."
            className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-10 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none min-h-[44px]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-700 min-h-[36px] min-w-[36px] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
          {(
            [
              { id: 'all', label: `All (${counts.all})` },
              { id: 'works', label: `Works (${counts.works})` },
              { id: 'pivot', label: `Pivot (${counts.pivot})` },
              { id: 'not_viable', label: `Drop (${counts.not_viable})` },
              { id: 'unmarked', label: `Unmarked (${counts.unmarked})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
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
            {ideas.length === 0 ? 'No ideas saved yet' : 'No matching ideas found'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
            {ideas.length === 0
              ? 'Click "New Idea" to start brainstorming with an interactive mind map, required skillset checklist, and Lean Canvas.'
              : 'Try clearing your search query or switching filter tabs.'}
          </p>
          {ideas.length === 0 && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onNewIdea}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors min-h-[44px]"
              >
                <Plus className="w-4 h-4" />
                <span>Create First Idea</span>
              </button>
              <button
                type="button"
                disabled={loadingSample}
                onClick={handleSample}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[44px]"
              >
                <Sparkles className="w-4 h-4 text-blue-600" />
                <span>Load Sample Idea</span>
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
              ? `${item.validationReport.verdict.replace(/_/g, ' ')} (${item.validationReport.overallScore}/100)`
              : 'Not validated';
            const updatedStr = new Date(item.updatedAt).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });
            const showNotes = !preferences.compactHistoryCards || Boolean(expandedNotesIds[item.id]);

            return (
              <article
                key={item.id}
                className={`rounded-2xl border bg-white p-4 sm:p-6 transition-colors ${
                  isActive ? 'border-blue-500 ring-1 ring-blue-500/20' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mb-1.5">
                      <span>{updatedStr}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {item.mindMap.nodes.length} nodes
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {skillsDone}/{skillsTotal} skills
                      </span>
                      {item.profileContext?.label && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-blue-700 font-medium">
                            <Layers className="w-3 h-3" />
                            <span>{item.profileContext.label}</span>
                          </span>
                        </>
                      )}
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
                        AI: {aiVerdictText}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenIdeaTab(item.id, 'mindmap')}
                      className="group text-left inline-flex items-center gap-1.5 text-base sm:text-lg font-semibold text-slate-900 hover:text-blue-700 transition-colors"
                    >
                      <span>{item.title}</span>
                      <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 shrink-0" />
                    </button>

                    <p className="mt-1 text-sm text-slate-600 leading-relaxed line-clamp-2">
                      {item.summary}
                    </p>

                    {showNotes && (
                      <div className="mt-3">
                        <input
                          type="text"
                          value={item.userNotes}
                          onChange={(e) =>
                            onUpdateIdea({
                              ...item,
                              userNotes: e.target.value,
                              updatedAt: new Date().toISOString(),
                            })
                          }
                          placeholder="Add personal reflection or preference note..."
                          aria-label={`Personal note for ${item.title}`}
                          className="w-full max-w-xl rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none min-h-[40px]"
                        />
                      </div>
                    )}

                    {/* Idea Detail Shortcut Buttons */}
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenIdeaTab(item.id, 'mindmap')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 active:scale-[0.98] transition-all min-h-[44px]"
                      >
                        <Network className="w-3.5 h-3.5" />
                        <span>Mind Map</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenIdeaTab(item.id, 'validation')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 active:scale-[0.98] transition-all min-h-[44px]"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5 text-blue-600" />
                        <span>Validation</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenIdeaTab(item.id, 'canvas')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 active:scale-[0.98] transition-all min-h-[44px]"
                      >
                        <LayoutGrid className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Lean Canvas</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenIdeaTab(item.id, 'chat')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2 text-xs font-medium text-blue-800 hover:bg-blue-100 active:scale-[0.98] transition-all min-h-[44px]"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
                        <span>Gemini AI</span>
                      </button>

                      {preferences.compactHistoryCards && (
                        <button
                          type="button"
                          onClick={() => toggleNotes(item.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 min-h-[44px]"
                        >
                          <StickyNote className="w-3.5 h-3.5 text-slate-500" />
                          <span>{showNotes ? 'Hide Note' : 'Note'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Preference Mark + Delete */}
                  <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-3 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-100 shrink-0">
                    <div>
                      <p className="text-[11px] font-medium text-slate-500 mb-1.5 lg:text-right">
                        Preference: {PREF_LABELS[item.userPreference]}
                      </p>
                      <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateIdea({
                              ...item,
                              userPreference:
                                item.userPreference === 'works' ? 'unmarked' : 'works',
                              updatedAt: new Date().toISOString(),
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors min-h-[40px] ${
                            item.userPreference === 'works'
                              ? 'bg-emerald-600 text-white'
                              : 'text-slate-700 hover:bg-white'
                          }`}
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                          <span>Works</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onUpdateIdea({
                              ...item,
                              userPreference:
                                item.userPreference === 'pivot' ? 'unmarked' : 'pivot',
                              updatedAt: new Date().toISOString(),
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors min-h-[40px] ${
                            item.userPreference === 'pivot'
                              ? 'bg-amber-600 text-white'
                              : 'text-slate-700 hover:bg-white'
                          }`}
                        >
                          <span>Pivot</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onUpdateIdea({
                              ...item,
                              userPreference:
                                item.userPreference === 'not_viable' ? 'unmarked' : 'not_viable',
                              updatedAt: new Date().toISOString(),
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors min-h-[40px] ${
                            item.userPreference === 'not_viable'
                              ? 'bg-red-600 text-white'
                              : 'text-slate-700 hover:bg-white'
                          }`}
                        >
                          <ThumbsDown className="w-3.5 h-3.5" />
                          <span>Drop</span>
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteIdea(item.id)}
                      className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2.5 text-slate-400 hover:text-red-600 hover:border-red-200 transition-colors min-h-[44px] min-w-[44px]"
                      aria-label={`Delete ${item.title}`}
                      title="Delete idea"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
