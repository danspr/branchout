import React, { useEffect, useMemo, useState } from 'react';
import { Check, Layers, Loader2, Sparkles, Star, User, X } from 'lucide-react';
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
    setCombineAll(false);
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        // Keep at least one selected if possible, or allow switching
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== id);
      }
      return [...prev, id];
    });
  };

  const handleSelectSingle = (id: string) => {
    setCombineAll(false);
    setSelectedIds([id]);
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
      setError('Please enter both an idea title and a short description.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const profileContext: IdeaProfileContext = {
        mode: combineAll
          ? 'combine_all'
          : effectiveProfiles.length > 1
            ? 'custom'
            : 'single',
        selectedProfileIds: effectiveProfiles.map((p) => p.id),
        label: combineAll
          ? `All Profiles (${effectiveProfiles.length})`
          : effectiveProfiles.length > 1
            ? `Combined (${effectiveProfiles.length})`
            : effectiveProfiles[0]?.name || 'No Profile',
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
      setError(err instanceof Error ? err.message : 'Failed to initialize idea.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-idea-heading"
    >
      <div className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl max-h-[92vh] flex flex-col">
        {/* Mobile drag handle affordance */}
        <div className="sm:hidden pt-2.5 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>

        <div className="px-5 sm:px-6 pt-3 sm:pt-5 pb-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
          <div>
            <h2 id="new-idea-heading" className="text-lg font-bold text-slate-900">
              New Business Idea
            </h2>
            <p className="text-xs text-slate-500">
              Describe your concept and pick which Founder Profile(s) to evaluate against.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 -mr-2 text-slate-400 hover:text-slate-700 rounded-lg min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 overflow-y-auto space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="idea-title" className="block text-xs font-semibold text-slate-700 mb-1">
              Idea Name / Concept Title
            </label>
            <input
              id="idea-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Automated Quote Copilot for Independent Electricians"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none min-h-[44px]"
            />
          </div>

          <div>
            <label htmlFor="idea-summary" className="block text-xs font-semibold text-slate-700 mb-1">
              What Problem Does It Solve &amp; How?
            </label>
            <textarea
              id="idea-summary"
              rows={3}
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Describe the core product, service, or workflow you want to validate."
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none leading-relaxed"
            />
          </div>

          <div>
            <label htmlFor="idea-market" className="block text-xs font-semibold text-slate-700 mb-1">
              Target Customer Segment (Optional)
            </label>
            <input
              id="idea-market"
              type="text"
              value={targetMarket}
              onChange={(e) => setTargetMarket(e.target.value)}
              placeholder="e.g., Solo residential contractors doing $150k–$800k/year"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none min-h-[44px]"
            />
          </div>

          {/* Founder Profile Selector */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  Founder Profile Preference
                </p>
                <p className="text-[11px] text-slate-500">
                  Pick a profile or select all to combine every skill &amp; experience you saved.
                </p>
              </div>
              {profiles.length > 1 && (
                <button
                  type="button"
                  onClick={handleToggleCombineAll}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors shrink-0 min-h-[36px] ${
                    combineAll
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{combineAll ? 'All Selected' : 'Select All'}</span>
                </button>
              )}
            </div>

            {profiles.length === 0 ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 flex items-center justify-between gap-3">
                <p className="text-xs text-amber-900">
                  No profiles built yet. Create one in Profile Builder for tailored AI validation.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenProfileBuilder();
                  }}
                  className="shrink-0 rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800 min-h-[36px]"
                >
                  Open Builder
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-0.5">
                  {profiles.map((prof) => {
                    const isPicked = combineAll || selectedIds.includes(prof.id);
                    return (
                      <div
                        key={prof.id}
                        className={`rounded-xl border p-2.5 transition-all flex items-start justify-between gap-2 ${
                          isPicked
                            ? 'border-blue-500 bg-white ring-1 ring-blue-500/20'
                            : 'border-slate-200 bg-white/70 hover:bg-white'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectSingle(prof.id)}
                          className="flex-1 min-w-0 text-left"
                        >
                          <div className="flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="text-xs font-semibold text-slate-900 truncate">
                              {prof.name}
                            </span>
                            {prof.isDefault && (
                              <Star className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                            {prof.roleLabel || `${prof.skills.length} skills`}
                          </p>
                        </button>

                        {profiles.length > 1 && (
                          <button
                            type="button"
                            onClick={() => toggleProfileId(prof.id)}
                            aria-label={`Include ${prof.name}`}
                            className={`h-6 w-6 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                              isPicked
                                ? 'border-blue-600 bg-blue-600 text-white'
                                : 'border-slate-300 bg-white text-transparent hover:border-slate-400'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1">
                  <span>
                    Active context:{' '}
                    <strong className="text-slate-900">
                      {combineAll
                        ? `Combined All (${profiles.length} profiles)`
                        : effectiveProfiles.map((p) => p.name).join(' + ')}
                    </strong>
                  </span>
                  <span className="font-mono tabular-nums text-blue-700 font-medium">
                    {mergedPreview.skills.length} skills merged
                  </span>
                </div>
              </>
            )}
          </div>

          <label className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={autoExpand}
              onChange={(e) => setAutoExpand(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
            />
            <span className="text-xs text-slate-700 leading-relaxed">
              <strong className="font-semibold text-slate-900">
                Auto-map strategies &amp; required skills with Gemini
              </strong>{' '}
              — Automatically generate 6 branches plus the required skillset checklist matched to your selected profile(s).
            </span>
          </label>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[44px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition-colors min-h-[44px]"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Mapping Idea...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Create &amp; Map Idea</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
