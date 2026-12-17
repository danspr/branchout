import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { createId } from '../storage';
import type {
  FounderProfile,
  IdeaRecord,
  RequiredSkillCategory,
  RequiredSkillItem,
} from '../types';
import { useAiTasks } from './AiTaskContext';
import { ConfirmDialog } from './ConfirmDialog';
import { InfoButton } from './InfoButton';
import { useToast } from './ToastContext';

interface RequiredSkillsPanelProps {
  idea: IdeaRecord;
  founderProfile: FounderProfile;
  onUpdateIdea: (updated: IdeaRecord) => void;
  compact?: boolean;
}

const SKILL_CATEGORIES: RequiredSkillCategory[] = [
  'Technical',
  'Sales & Growth',
  'Operations',
  'Domain & Compliance',
  'Finance & Strategy',
];

export const RequiredSkillsPanel: React.FC<RequiredSkillsPanelProps> = ({
  idea,
  founderProfile,
  onUpdateIdea,
  compact = false,
}) => {
  const { lang, t } = useI18n();
  const { notify } = useToast();
  const { getTaskForIdea, errorsByIdea, clearIdeaError, runGenerateRequiredSkills } = useAiTasks();
  const [newSkillText, setNewSkillText] = useState('');
  const [newSkillCategory, setNewSkillCategory] = useState<RequiredSkillCategory>('Technical');
  const [deleteTarget, setDeleteTarget] = useState<RequiredSkillItem | null>(null);

  const activeTask = getTaskForIdea(idea.id);
  const isBusy = Boolean(activeTask);
  const loading = activeTask?.kind === 'required-skills';
  const error = errorsByIdea[idea.id] ?? null;

  const skills = idea.requiredSkills || [];
  const doneCount = skills.filter((s) => s.userCompleted).length;
  const pct = skills.length > 0 ? Math.round((doneCount / skills.length) * 100) : 0;

  const handleGenerate = () => {
    if (isBusy) return;
    clearIdeaError(idea.id);
    const started = runGenerateRequiredSkills({
      idea,
      founderProfile,
      lang,
    });
    if (started) {
      notify(t.backgroundAi.startedNotice, 'info');
    }
  };

  const toggleSkillDone = (skillId: string) => {
    if (isBusy) return;
    onUpdateIdea({
      ...idea,
      requiredSkills: skills.map((s) =>
        s.id === skillId ? { ...s, userCompleted: !s.userCompleted } : s
      ),
      updatedAt: new Date().toISOString(),
    });
    notify(t.toast.reqSkillToggled, 'info');
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    const clean = newSkillText.trim();
    if (!clean) return;
    const item: RequiredSkillItem = {
      id: createId('req'),
      skill: clean,
      category: newSkillCategory,
      importance: 'Important',
      whyNeeded: t.skillsPanel.manualReason,
      matchedWithProfile: founderProfile.skills.some((s) =>
        s.toLowerCase().includes(clean.toLowerCase())
      ),
      userCompleted: false,
    };
    onUpdateIdea({
      ...idea,
      requiredSkills: [...skills, item],
      updatedAt: new Date().toISOString(),
    });
    setNewSkillText('');
    notify(t.toast.reqSkillAdded);
  };

  const handleConfirmDeleteSkill = () => {
    if (!deleteTarget || isBusy) return;
    onUpdateIdea({
      ...idea,
      requiredSkills: skills.filter((s) => s.id !== deleteTarget.id),
      updatedAt: new Date().toISOString(),
    });
    setDeleteTarget(null);
    notify(t.toast.reqSkillDeleted);
  };

  return (
    <div className={compact ? 'space-y-4' : 'rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5'}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>{t.skillsPanel.checklistTitle}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono font-semibold text-slate-800 tabular-nums">
              {doneCount}/{skills.length} {t.skillsPanel.doneWord} ({pct}%)
            </span>
          </div>
          <div className="flex items-center gap-1.5 mt-0.5">
            <h3 className="text-base sm:text-lg font-semibold text-slate-900">
              {t.skillsPanel.heading}
            </h3>
            <InfoButton info={t.info.items.requiredSkills} />
          </div>
        </div>

        <button
          type="button"
          disabled={isBusy}
          onClick={handleGenerate}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 min-h-[44px] sm:min-h-[38px]"
        >
          {loading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
              <span>{t.skillsPanel.analyzing}</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>{skills.length === 0 ? t.skillsPanel.generateBtn : t.skillsPanel.refreshBtn}</span>
            </>
          )}
        </button>
      </div>

      {isBusy && activeTask && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/75 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-blue-950">
          <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="font-semibold">{t.backgroundAi.taskLabels[activeTask.kind]}</p>
            <p className="text-blue-900/85 mt-0.5 leading-relaxed">
              {t.backgroundAi.actionsLockedNotice}
            </p>
          </div>
        </div>
      )}

      {/* Progress bar */}
      {skills.length > 0 && (
        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full bg-emerald-600 transition-all duration-200"
            style={{ width: `${pct}%` }}
          />
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 flex items-start gap-2 text-xs text-red-800">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {skills.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
          <p className="text-sm font-medium text-slate-800">
            {t.skillsPanel.emptyTitle}
          </p>
          <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
            {t.skillsPanel.emptyDesc}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
          {skills.map((item) => (
            <div
              key={item.id}
              className={`p-3.5 sm:p-4 flex items-start justify-between gap-3 transition-colors ${
                item.userCompleted ? 'bg-emerald-50/35' : 'bg-white'
              }`}
            >
              <button
                type="button"
                disabled={isBusy}
                onClick={() => toggleSkillDone(item.id)}
                className="flex items-start gap-3 text-left flex-1 min-w-0 min-h-[44px] disabled:opacity-60 disabled:cursor-not-allowed"
                aria-pressed={item.userCompleted}
              >
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                    item.userCompleted
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-300 bg-white text-transparent hover:border-slate-400'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 mb-0.5">
                    <span
                      className={
                        item.importance === 'Critical'
                          ? 'font-semibold text-red-700'
                          : item.importance === 'Important'
                            ? 'font-semibold text-amber-700'
                            : 'text-slate-600'
                      }
                    >
                      {t.skillsPanel.importance[item.importance]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{t.skillsPanel.categories[item.category]}</span>
                    {item.matchedWithProfile && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-blue-700 font-medium">{t.skillsPanel.matchesProfile}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className={item.userCompleted ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                      {item.userCompleted ? t.skillsPanel.doneWord : t.skillsPanel.notDoneWord}
                    </span>
                  </div>

                  <p className="text-sm font-semibold text-slate-900">
                    {item.skill}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                    {item.whyNeeded}
                  </p>
                </div>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => setDeleteTarget(item)}
                className="p-2 text-slate-400 hover:text-red-600 rounded-md min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label={item.skill}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Manual add custom required skill */}
      <form onSubmit={handleAddCustom} className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          disabled={isBusy}
          value={newSkillText}
          onChange={(e) => setNewSkillText(e.target.value)}
          placeholder={t.skillsPanel.addPlaceholder}
          className="flex-1 min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none disabled:bg-slate-50 disabled:opacity-60 min-h-[44px]"
        />
        <select
          disabled={isBusy}
          value={newSkillCategory}
          onChange={(e) => setNewSkillCategory(e.target.value as RequiredSkillCategory)}
          aria-label={t.skillsPanel.addSkillBtn}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700 focus:border-blue-600 focus:outline-none disabled:bg-slate-50 disabled:opacity-60 min-h-[44px]"
        >
          {SKILL_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {t.skillsPanel.categories[c]}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={isBusy || !newSkillText.trim()}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t.skillsPanel.addSkillBtn}</span>
        </button>
      </form>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title={t.confirm.deleteRequiredSkillTitle}
        description={t.confirm.deleteRequiredSkillDesc}
        itemLabel={deleteTarget?.skill}
        onConfirm={handleConfirmDeleteSkill}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
