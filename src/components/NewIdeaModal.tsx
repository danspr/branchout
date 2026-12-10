import React, { useEffect, useMemo, useState } from 'react';
import { Check, Layers, Loader2, Sparkles, Star, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { mergeFounderProfiles } from '../storage';
import type { AppPreferences, IdeaProfileContext, NamedFounderProfile } from '../types';

interface NewIdeaModalProps {
  isOpen: boolean;
  profiles: NamedFounderProfile[];
  preferences: AppPreferences;
  onClose: () => void;
  onOpenProfileBuilder: () => void;
  onSubmit: (payload: {
    title: string;
    summary: string;
    targetMarket: string;
    autoExpand: boolean;
    profileContext: IdeaProfileContext;
    mergedProfile: ReturnType<typeof mergeFounderProfiles>;
  }) => Promise<void>;
}

export const NewIdeaModal: React.FC<NewIdeaModalProps> = ({
  isOpen,
  profiles,
  preferences,
  onClose,
  onOpenProfileBuilder,
  onSubmit,
}) => {
  const { t } = useI18n();
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [targetMarket, setTargetMarket] = useState('');
  const [autoExpand, setAutoExpand] = useState(preferences.defaultAutoExpand);
  const [combineAll, setCombineAll] = useState(
    preferences.defaultProfileMode === 'combine_all' && profiles.length > 1
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setAutoExpand(preferences.defaultAutoExpand);
    const shouldCombineAll =
      preferences.defaultProfileMode === 'combine_all' && profiles.length > 0;
    setCombineAll(shouldCombineAll);
    if (shouldCombineAll) {
      setSelectedIds(profiles.map((p) => p.id));
    } else {
      const def = profiles.find((p) => p.isDefault) || profiles[0];
      setSelectedIds(def ? [def.id] : []);
    }
  }, [isOpen, profiles, preferences]);

  // Lock background page scroll while modal is open so there is never nested/double scrolling
  useEffect(() => {
    if (!isOpen) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, submitting, onClose]);

  const effectiveProfiles = useMemo(() => {
    if (combineAll) return profiles;
    const picked = profiles.filter((p) => selectedIds.includes(p.id));
    if (picked.length > 0) return picked;
    const def = profiles.find((p) => p.isDefault) || profiles[0];
    return def ? [def] : [];
  }, [combineAll, profiles, selectedIds]);

  const mergedPreview = useMemo(
    () => mergeFounderProfiles(effectiveProfiles, preferences.strictConstraintsInAi),
    [effectiveProfiles, preferences.strictConstraintsInAi]
  );

  if (!isOpen) return null;

  const toggleProfileId = (id: string) => {
    const baseIds = combineAll ? profiles.map((p) => p.id) : selectedIds;
    const nextIds = baseIds.includes(id)
      ? baseIds.length > 1
        ? baseIds.filter((item) => item !== id)
        : baseIds
      : [...baseIds, id];

    const isAll = profiles.length > 1 && nextIds.length === profiles.length;
    setCombineAll(isAll);
    setSelectedIds(nextIds);
  };

  const handleToggleCombineAll = () => {
    if (combineAll) {
      setCombineAll(false);
      const def = profiles.find((p) => p.isDefault) || profiles[0];
      setSelectedIds(def ? [def.id] : []);
    } else {
      setCombineAll(true);
      setSelectedIds(profiles.map((p) => p.id));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !summary.trim()) {
      setError(t.newIdea.errorEmpty);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const isAllSelected = combineAll && profiles.length > 1;
      const profileContext: IdeaProfileContext = {
        mode: isAllSelected
          ? 'combine_all'
          : effectiveProfiles.length > 1
            ? 'custom'
            : 'single',
        selectedProfileIds: effectiveProfiles.map((p) => p.id),
        label: isAllSelected
          ? `${t.newIdea.combinedAll} (${effectiveProfiles.length})`
          : effectiveProfiles.length > 1
            ? effectiveProfiles.map((p) => p.name).join(' + ')
            : effectiveProfiles[0]?.name || t.profiles.profileName,
      };

      await onSubmit({
        title: title.trim(),
        summary: summary.trim(),
        targetMarket: targetMarket.trim(),
        autoExpand,
        profileContext,
        mergedProfile: mergedPreview,
      });
      setTitle('');
      setSummary('');
      setTargetMarket('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.newIdea.errorInit);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-white md:bg-slate-950/55 md:backdrop-blur-xs overflow-y-auto overscroll-contain md:flex md:items-center md:justify-center md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-idea-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="w-full min-h-dvh md:min-h-0 md:h-auto md:max-w-2xl bg-white md:rounded-2xl md:border md:border-slate-200 md:shadow-2xl md:max-h-[90dvh] flex flex-col md:overflow-hidden">
        {/* Sticky Clean Header */}
        <div className="sticky top-0 z-10 px-5 sm:px-7 pt-safe-modal pb-3.5 sm:pb-4 md:py-4 border-b border-slate-100 flex items-center justify-between gap-4 shrink-0 bg-white/95 backdrop-blur-md">
          <div className="min-w-0">
            <h2
              id="new-idea-heading"
              className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 truncate"
            >
              {t.newIdea.heading}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 line-clamp-1">
              {t.newIdea.subtitle}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-600 hover:text-slate-900 transition-colors min-h-[42px] min-w-[42px] flex items-center justify-center shrink-0"
            aria-label={t.newIdea.closeModal}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Single-Scroll Form Body on Mobile (overflow-y-auto only on desktop md+) */}
        <form
          id="new-idea-form"
          onSubmit={handleSubmit}
          className="flex-1 px-5 sm:px-7 py-5 sm:py-6 md:overflow-y-auto space-y-5"
        >
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm font-medium text-red-800"
            >
              {error}
            </div>
          )}

          {/* Core Concept Fields */}
          <div className="space-y-4">
            <div>
              <label
                htmlFor="idea-title"
                className="block text-xs sm:text-sm font-semibold text-slate-800 mb-1.5"
              >
                {t.newIdea.titleLabel}
              </label>
              <input
                id="idea-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t.newIdea.titlePlaceholder}
                className="w-full rounded-xl border border-slate-300 bg-slate-50/40 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10 focus:outline-none transition-colors min-h-[44px]"
              />
            </div>

            <div>
              <label
                htmlFor="idea-summary"
                className="block text-xs sm:text-sm font-semibold text-slate-800 mb-1.5"
              >
                {t.newIdea.summaryLabel}
              </label>
              <textarea
                id="idea-summary"
                rows={3}
                required
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder={t.newIdea.summaryPlaceholder}
                className="w-full rounded-xl border border-slate-300 bg-slate-50/40 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10 focus:outline-none transition-colors leading-relaxed resize-none"
              />
            </div>

            <div>
              <label
                htmlFor="idea-market"
                className="block text-xs sm:text-sm font-semibold text-slate-800 mb-1.5"
              >
                {t.newIdea.marketLabel}
              </label>
              <input
                id="idea-market"
                type="text"
                value={targetMarket}
                onChange={(e) => setTargetMarket(e.target.value)}
                placeholder={t.newIdea.marketPlaceholder}
                className="w-full rounded-xl border border-slate-300 bg-slate-50/40 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10 focus:outline-none transition-colors min-h-[44px]"
              />
            </div>
          </div>

          {/* Founder Profile Selection */}
          <div className="pt-5 border-t border-slate-100 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-900">
                  {t.newIdea.profilePrefTitle}
                </h3>
                {profiles.length > 0 ? (
                  <p className="text-xs text-slate-500 mt-0.5">
                    <span>
                      {combineAll
                        ? `${t.newIdea.combinedAll} (${profiles.length})`
                        : effectiveProfiles.map((p) => p.name).join(' + ')}
                    </span>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span className="font-mono tabular-nums text-blue-700 font-medium">
                      {mergedPreview.skills.length} {t.newIdea.skillsMerged}
                    </span>
                  </p>
                ) : (
                  <p className="text-xs text-slate-500 mt-0.5">{t.newIdea.profilePrefDesc}</p>
                )}
              </div>

              {profiles.length > 1 && (
                <button
                  type="button"
                  onClick={handleToggleCombineAll}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                    combineAll
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{combineAll ? t.newIdea.allSelected : t.newIdea.selectAll}</span>
                </button>
              )}
            </div>

            {profiles.length === 0 ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs sm:text-sm text-amber-950 leading-relaxed">
                  {t.newIdea.noProfilesNotice}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenProfileBuilder();
                  }}
                  className="shrink-0 rounded-lg bg-amber-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800 whitespace-nowrap min-h-[40px]"
                >
                  {t.newIdea.openBuilder}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {profiles.map((prof) => {
                  const isPicked = combineAll || selectedIds.includes(prof.id);
                  return (
                    <button
                      key={prof.id}
                      type="button"
                      onClick={() => toggleProfileId(prof.id)}
                      aria-pressed={isPicked}
                      className={`rounded-xl border px-3.5 py-3 transition-all flex items-center justify-between gap-3 text-left min-h-[56px] active:scale-[0.99] ${
                        isPicked
                          ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600/15'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold text-slate-900 truncate">
                            {prof.name}
                          </span>
                          {prof.isDefault && (
                            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 truncate">
                          {prof.roleLabel
                            ? `${prof.roleLabel} · ${prof.skills.length} ${t.profiles.skillsCount}`
                            : `${prof.skills.length} ${t.profiles.skillsCount}`}
                        </p>
                      </div>

                      <span
                        className={`h-5 w-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          isPicked
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-300 bg-white text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Gemini Auto-Map Switch Row */}
          <div className="pt-5 border-t border-slate-100 pb-2">
            <button
              type="button"
              role="switch"
              aria-checked={autoExpand}
              onClick={() => setAutoExpand((v) => !v)}
              className="w-full flex items-center justify-between gap-4 text-left py-1 group min-h-[44px]"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                  {t.newIdea.autoMapTitle}
                </p>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  {t.newIdea.autoMapDesc}
                </p>
              </div>
              <span
                aria-hidden="true"
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  autoExpand ? 'bg-blue-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                    autoExpand ? 'translate-x-5.5' : 'translate-x-0.5'
                  }`}
                />
              </span>
            </button>
          </div>
        </form>

        {/* Bottom Action Bar with generous bottom space + proportional button sizes */}
        <div className="sticky bottom-0 z-10 md:static px-5 sm:px-7 pt-3.5 pb-safe-footer border-t border-slate-100 bg-white/95 backdrop-blur-md flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap min-h-[40px]"
          >
            {t.newIdea.cancel}
          </button>
          <button
            type="submit"
            form="new-idea-form"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 sm:px-5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 active:scale-[0.98] transition-all whitespace-nowrap min-h-[40px]"
          >
            {submitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>{t.newIdea.mappingIdea}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>{t.newIdea.createAndMap}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
