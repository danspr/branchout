import React, { useEffect, useMemo, useState } from 'react';
import { Check, Layers, Save, Star, User, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { mergeFounderProfiles, resolveFounderContextForIdea } from '../storage';
import type { IdeaProfileContext, IdeaRecord, NamedFounderProfile } from '../types';
import { useToast } from './ToastContext';

interface IdeaProfilePickerModalProps {
  isOpen: boolean;
  idea: IdeaRecord | null;
  allProfiles: NamedFounderProfile[];
  strictConstraintsInAi: boolean;
  onClose: () => void;
  onUpdateIdea: (updated: IdeaRecord) => void;
  onOpenProfileBuilder: () => void;
}

export const IdeaProfilePickerModal: React.FC<IdeaProfilePickerModalProps> = ({
  isOpen,
  idea,
  allProfiles,
  strictConstraintsInAi,
  onClose,
  onUpdateIdea,
  onOpenProfileBuilder,
}) => {
  const { lang, t } = useI18n();
  const { notify } = useToast();
  const [draftIds, setDraftIds] = useState<string[]>([]);
  const [draftCombineAll, setDraftCombineAll] = useState(false);

  const { matchedProfiles } = useMemo(() => {
    if (!idea) {
      return { matchedProfiles: [] as NamedFounderProfile[] };
    }
    return resolveFounderContextForIdea(idea, allProfiles, strictConstraintsInAi, lang);
  }, [idea, allProfiles, strictConstraintsInAi, lang]);

  useEffect(() => {
    if (!isOpen || !idea) return;
    const isAll =
      allProfiles.length > 1 &&
      (idea.profileContext?.mode === 'combine_all' ||
        matchedProfiles.length === allProfiles.length);
    setDraftCombineAll(isAll);
    setDraftIds(
      isAll ? allProfiles.map((p) => p.id) : matchedProfiles.map((p) => p.id)
    );
  }, [isOpen, idea, allProfiles, matchedProfiles]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const draftProfiles = useMemo(() => {
    if (draftCombineAll) return allProfiles;
    const picked = allProfiles.filter((p) => draftIds.includes(p.id));
    if (picked.length > 0) return picked;
    const def = allProfiles.find((p) => p.isDefault) || allProfiles[0];
    return def ? [def] : [];
  }, [allProfiles, draftCombineAll, draftIds]);

  const mergedPreview = useMemo(
    () => mergeFounderProfiles(draftProfiles, strictConstraintsInAi),
    [draftProfiles, strictConstraintsInAi]
  );

  if (!isOpen || !idea) return null;

  const handleToggleCombineAll = () => {
    if (draftCombineAll) {
      const def = allProfiles.find((p) => p.isDefault) || allProfiles[0];
      setDraftCombineAll(false);
      setDraftIds(def ? [def.id] : []);
      return;
    }
    setDraftCombineAll(true);
    setDraftIds(allProfiles.map((p) => p.id));
  };

  const handleToggleProfile = (prof: NamedFounderProfile) => {
    const baseIds = draftCombineAll ? allProfiles.map((p) => p.id) : draftIds;
    const nextIds = baseIds.includes(prof.id)
      ? baseIds.length > 1
        ? baseIds.filter((id) => id !== prof.id)
        : baseIds
      : [...baseIds, prof.id];

    const allPicked = allProfiles.length > 1 && nextIds.length === allProfiles.length;
    setDraftCombineAll(allPicked);
    setDraftIds(nextIds);
  };

  const handleSave = () => {
    if (draftProfiles.length === 0) {
      onClose();
      return;
    }
    const allPicked = draftProfiles.length === allProfiles.length && allProfiles.length > 1;
    const nextContext: IdeaProfileContext = {
      mode: allPicked ? 'combine_all' : draftProfiles.length > 1 ? 'custom' : 'single',
      selectedProfileIds: draftProfiles.map((p) => p.id),
      label: allPicked
        ? `${t.newIdea.combinedAll} (${draftProfiles.length})`
        : draftProfiles.length > 1
          ? draftProfiles.map((p) => p.name).join(' + ')
          : draftProfiles[0].name,
    };

    onUpdateIdea({
      ...idea,
      profileContext: nextContext,
      updatedAt: new Date().toISOString(),
    });
    notify(t.toast.profilesSaved);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch md:items-center justify-center bg-slate-950/50 backdrop-blur-xs md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.ideaShell.modalTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full h-dvh md:h-auto md:max-w-md bg-white md:rounded-2xl md:border md:border-slate-200 md:shadow-2xl md:max-h-[88dvh] flex flex-col">
        {/* Top bar */}
        <div className="px-5 pt-safe-modal pb-4 md:py-4 border-b border-slate-100 flex items-start justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-bold text-slate-900">
              {t.ideaShell.modalTitle}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {t.ideaShell.modalDesc}
            </p>
            <p className="text-xs font-medium text-slate-700 truncate mt-1">
              {idea.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 -mr-2 text-slate-400 hover:text-slate-700 min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
            aria-label={t.newIdea.closeModal}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 p-5 overflow-y-auto overscroll-contain space-y-3">
          {allProfiles.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-slate-600">{t.ideaShell.noProfiles}</p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenProfileBuilder();
                }}
                className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-medium text-white min-h-[44px]"
              >
                {t.ideaShell.openProfileBuilder}
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-2.5">
                {allProfiles.length > 1 && (
                  <button
                    type="button"
                    onClick={handleToggleCombineAll}
                    className={`w-full flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors min-h-[56px] ${
                      draftCombineAll
                        ? 'border-blue-600 bg-blue-50/70'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Layers className="w-4 h-4 text-blue-600 shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {t.ideaShell.combineAllTitle} ({allProfiles.length})
                        </p>
                        <p className="text-xs text-slate-500">
                          {t.ideaShell.combineAllDesc}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`h-6 w-6 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        draftCombineAll
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-300 bg-white text-transparent'
                      }`}
                    >
                      <Check className="w-4 h-4" />
                    </span>
                  </button>
                )}

                {allProfiles.map((prof) => {
                  const isSelected = draftCombineAll || draftIds.includes(prof.id);
                  return (
                    <button
                      key={prof.id}
                      type="button"
                      onClick={() => handleToggleProfile(prof)}
                      aria-pressed={isSelected}
                      className={`w-full rounded-xl border p-3.5 flex items-center justify-between gap-3 text-left transition-all min-h-[56px] ${
                        isSelected
                          ? 'border-blue-500 bg-white ring-1 ring-blue-500/20'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="text-sm font-semibold text-slate-900 truncate">
                            {prof.name}
                          </span>
                          {prof.isDefault && (
                            <Star className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {prof.roleLabel
                            ? `${prof.roleLabel} · ${prof.skills.length} ${t.ideaShell.skills}`
                            : `${prof.skills.length} ${t.ideaShell.skills}`}
                        </p>
                      </div>

                      <span
                        className={`h-6 w-6 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-300 bg-white text-transparent'
                        }`}
                      >
                        <Check className="w-4 h-4" />
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Active Multi-Profile Summary */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-600 truncate">
                  <strong className="text-slate-900">{draftProfiles.length}</strong>{' '}
                  {t.ideaShell.profilesSelected}
                </span>
                <span className="font-mono tabular-nums font-medium text-blue-700 shrink-0">
                  {mergedPreview.skills.length} {t.ideaShell.skillsActive}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenProfileBuilder();
                }}
                className="text-xs font-medium text-blue-600 hover:text-blue-700 min-h-[44px] inline-flex items-center"
              >
                {t.ideaShell.manageProfiles}
              </button>
            </>
          )}
        </div>

        {/* Bottom sticky action footer */}
        <div className="px-5 pt-4 pb-safe-footer border-t border-slate-100 bg-white grid grid-cols-2 md:flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[48px] md:min-h-[42px]"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 min-h-[48px] md:min-h-[42px]"
          >
            <Save className="w-4 h-4 shrink-0" />
            <span>{t.ideaShell.saveProfiles}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
