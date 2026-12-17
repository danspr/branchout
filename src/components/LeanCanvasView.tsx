import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Edit3,
  LayoutGrid,
  Loader2,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n';
import type { FounderProfile, IdeaRecord, LeanCanvasModel } from '../types';
import { useAiTasks } from './AiTaskContext';
import { InfoButton } from './InfoButton';
import { useToast } from './ToastContext';

interface LeanCanvasViewProps {
  idea: IdeaRecord | null;
  founderProfile: FounderProfile;
  onUpdateIdea: (updated: IdeaRecord) => void;
  onNewIdea: () => void;
  onBackHome: () => void;
  onGoToValidation?: () => void;
  skipWeakPrompt?: boolean;
}

type ListBlockKey =
  | 'problem'
  | 'solution'
  | 'keyMetrics'
  | 'channels'
  | 'customerSegments'
  | 'costStructure'
  | 'revenueStreams';

type StringBlockKey = 'uniqueValueProposition' | 'unfairAdvantage';
type AnyBlockKey = ListBlockKey | StringBlockKey;

export const LeanCanvasView: React.FC<LeanCanvasViewProps> = ({
  idea,
  founderProfile,
  onUpdateIdea,
  onNewIdea,
  onBackHome,
  onGoToValidation,
  skipWeakPrompt = false,
}) => {
  const { lang, t } = useI18n();
  const { notify } = useToast();
  const { getTaskForIdea, errorsByIdea, clearIdeaError, runGenerateLeanCanvas } = useAiTasks();
  const [refinePrompt, setRefinePrompt] = useState('');
  const [editingBlock, setEditingBlock] = useState<{
    key: AnyBlockKey;
    title: string;
    index: string;
  } | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [copied, setCopied] = useState(false);
  const [pendingGenerateInstruction, setPendingGenerateInstruction] = useState<string | null | undefined>(undefined);

  const activeTask = idea ? getTaskForIdea(idea.id) : null;
  const isBusy = Boolean(activeTask);
  const loading = activeTask?.kind === 'lean-canvas';
  const error = idea ? errorsByIdea[idea.id] ?? null : null;

  if (!idea) {
    return (
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-16 text-center">
        <div className="rounded-xl border border-slate-200 bg-white p-8 sm:p-12">
          <LayoutGrid className="w-10 h-10 text-blue-600 mx-auto mb-4" />
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">{t.canvas.emptyTitle}</h2>
          <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
            {t.canvas.emptyDesc}
          </p>
          <button
            type="button"
            onClick={onNewIdea}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors min-h-[44px]"
          >
            <span>{t.canvas.createNewIdea}</span>
          </button>
        </div>
      </div>
    );
  }

  const canvas = idea.leanCanvas;

  const isPivotOrWeakResult = Boolean(
    (idea.validationReport &&
      (idea.validationReport.verdict === 'NEEDS_PIVOT' ||
        idea.validationReport.verdict === 'DOES_NOT_WORK')) ||
      idea.userPreference === 'pivot' ||
      idea.userPreference === 'not_viable'
  );

  const handleGenerate = (refineInstruction?: string) => {
    if (isBusy) return;
    clearIdeaError(idea.id);
    const started = runGenerateLeanCanvas({
      idea,
      founderProfile,
      refineInstruction,
      lang,
    });
    if (started) {
      if (refineInstruction) setRefinePrompt('');
      notify(t.backgroundAi.startedNotice, 'info');
    }
  };

  const requestGenerate = (refineInstruction?: string) => {
    if (isBusy) return;
    if (isPivotOrWeakResult && !skipWeakPrompt && (!canvas || !refineInstruction)) {
      setPendingGenerateInstruction(refineInstruction ?? null);
      return;
    }
    handleGenerate(refineInstruction);
  };

  const startEditList = (index: string, title: string, key: ListBlockKey, items: string[]) => {
    if (isBusy) return;
    setEditingBlock({ key, title, index });
    setEditDraft(items.join('\n'));
  };

  const startEditString = (index: string, title: string, key: StringBlockKey, value: string) => {
    if (isBusy) return;
    setEditingBlock({ key, title, index });
    setEditDraft(value);
  };

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canvas || !editingBlock || isBusy) return;
    const next: LeanCanvasModel = { ...canvas };
    if (
      editingBlock.key === 'uniqueValueProposition' ||
      editingBlock.key === 'unfairAdvantage'
    ) {
      next[editingBlock.key] = editDraft.trim();
    } else {
      const lines = editDraft
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      next[editingBlock.key as ListBlockKey] = lines;
    }
    onUpdateIdea({
      ...idea,
      updatedAt: new Date().toISOString(),
      leanCanvas: next,
    });
    setEditingBlock(null);
    setEditDraft('');
    notify(t.toast.canvasBlockSaved);
  };

  const handleCopyMarkdown = async () => {
    if (!canvas) return;
    const md = [
      `# ${t.canvas.title}: ${idea.title}`,
      '',
      `${t.canvas.strategicDirection}: ${canvas.strategicDirectionSummary}`,
      '',
      `## 1. ${t.canvas.blocks.problem}\n${canvas.problem.map((x) => `- ${x}`).join('\n')}`,
      `## 2. ${t.canvas.blocks.customerSegments}\n${canvas.customerSegments.map((x) => `- ${x}`).join('\n')}`,
      `## 3. ${t.canvas.blocks.uniqueValueProposition}\n${canvas.uniqueValueProposition}`,
      `## 4. ${t.canvas.blocks.solution}\n${canvas.solution.map((x) => `- ${x}`).join('\n')}`,
      `## 5. ${t.canvas.blocks.channels}\n${canvas.channels.map((x) => `- ${x}`).join('\n')}`,
      `## 6. ${t.canvas.blocks.revenueStreams}\n${canvas.revenueStreams.map((x) => `- ${x}`).join('\n')}`,
      `## 7. ${t.canvas.blocks.costStructure}\n${canvas.costStructure.map((x) => `- ${x}`).join('\n')}`,
      `## 8. ${t.canvas.blocks.keyMetrics}\n${canvas.keyMetrics.map((x) => `- ${x}`).join('\n')}`,
      `## 9. ${t.canvas.blocks.unfairAdvantage}\n${canvas.unfairAdvantage}`,
    ].join('\n\n');

    await navigator.clipboard.writeText(md);
    setCopied(true);
    notify(t.toast.markdownCopied);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const blockInfoMap = {
    problem: t.info.items.canvas_problem,
    customerSegments: t.info.items.canvas_customerSegments,
    uniqueValueProposition: t.info.items.canvas_uniqueValueProposition,
    solution: t.info.items.canvas_solution,
    channels: t.info.items.canvas_channels,
    revenueStreams: t.info.items.canvas_revenueStreams,
    costStructure: t.info.items.canvas_costStructure,
    keyMetrics: t.info.items.canvas_keyMetrics,
    unfairAdvantage: t.info.items.canvas_unfairAdvantage,
  };

  const renderListBlock = (
    index: string,
    title: string,
    key: ListBlockKey,
    items: string[],
    className = ''
  ) => (
    <div className={`bg-white p-4 sm:p-5 flex flex-col justify-between border border-slate-200 ${className}`}>
      <div>
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <h3 className="text-xs font-semibold text-slate-900 min-w-0">
            <span className="font-mono text-slate-400 mr-1.5">{index}</span>
            {title}
          </h3>
          <div className="flex items-center gap-0.5 -mr-1.5 shrink-0">
            <InfoButton info={blockInfoMap[key]} tone="subtle" />
            <button
              type="button"
              disabled={isBusy}
              onClick={() => startEditList(index, title, key, items)}
              className="p-1.5 text-slate-400 hover:text-slate-700 disabled:opacity-40 rounded min-h-[36px] min-w-[36px] flex items-center justify-center"
              aria-label={title}
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <ul className="space-y-2 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
          {items.map((item, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="text-slate-400 select-none">•</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );

  const renderStringBlock = (
    index: string,
    title: string,
    key: StringBlockKey,
    value: string,
    className = ''
  ) => (
    <div className={`bg-white p-4 sm:p-5 flex flex-col justify-between border border-slate-200 ${className}`}>
      <div>
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <h3 className="text-xs font-semibold text-slate-900 min-w-0">
            <span className="font-mono text-slate-400 mr-1.5">{index}</span>
            {title}
          </h3>
          <div className="flex items-center gap-0.5 -mr-1.5 shrink-0">
            <InfoButton info={blockInfoMap[key]} tone="subtle" />
            <button
              type="button"
              disabled={isBusy}
              onClick={() => startEditString(index, title, key, value)}
              className="p-1.5 text-slate-400 hover:text-slate-700 disabled:opacity-40 rounded min-h-[36px] min-w-[36px] flex items-center justify-center"
              aria-label={title}
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed">{value}</p>
      </div>
    </div>
  );

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl px-4 sm:px-6 py-6 sm:py-10 pb-24 md:pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t.canvas.ideas}</span>
            </button>
            <span aria-hidden="true">/</span>
            <span>{t.canvas.title}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 truncate">
            {idea.title}
          </h1>
        </div>

        <div className={`grid ${canvas ? 'grid-cols-2' : 'grid-cols-1'} sm:flex sm:flex-wrap items-center gap-2.5 w-full sm:w-auto shrink-0`}>
          {canvas && (
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[44px] sm:min-h-[40px]"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate">{t.canvas.copiedMarkdown}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{t.canvas.copyMarkdown}</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            disabled={isBusy}
            onClick={() => requestGenerate()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition-colors min-h-[44px] sm:min-h-[40px]"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span className="truncate">{t.canvas.buildingCanvas}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{canvas ? t.canvas.regenerate : t.canvas.createCanvas}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {isBusy && activeTask && (
        <div className="mt-6 rounded-xl border border-blue-200 bg-blue-50/75 px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-blue-950">
          <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="font-semibold">{t.backgroundAi.taskLabels[activeTask.kind]}</p>
            <p className="text-xs text-blue-900/85 mt-0.5 leading-relaxed">
              {t.backgroundAi.actionsLockedNotice}
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 flex items-start gap-3 text-sm text-red-800">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {isPivotOrWeakResult && (
        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-950">{t.validation.canvasBlockedTitle}</p>
              <p className="mt-0.5 text-xs text-amber-900 leading-relaxed">
                {t.validation.canvasBlockedDesc}
              </p>
            </div>
          </div>
          {onGoToValidation && (
            <button
              type="button"
              onClick={onGoToValidation}
              className="inline-flex items-center justify-center rounded-lg border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100/60 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              {t.validation.canvasPromptPivotFirst}
            </button>
          )}
        </div>
      )}

      {!canvas ? (
        <div className="mt-8 rounded-xl border border-slate-200 bg-white p-8 sm:p-12 text-center">
          <LayoutGrid className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-slate-900">
            {t.canvas.emptyCardTitle}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 max-w-lg mx-auto">
            {t.canvas.emptyCardDesc}
          </p>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => requestGenerate()}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 transition-colors min-h-[44px]"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{t.canvas.generateBtn}</span>
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {/* Strategic Direction Summary & AI Refine Bar */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex-1">
              <div className="flex items-center gap-1.5 mb-1">
                <p className="text-xs font-semibold text-blue-600">{t.canvas.strategicDirection}</p>
                <InfoButton info={t.info.items.canvasDirection} tone="subtle" />
              </div>
              <p className="text-sm text-slate-800 leading-relaxed">
                {canvas.strategicDirectionSummary}
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!isBusy && refinePrompt.trim()) handleGenerate(refinePrompt.trim());
              }}
              className="flex gap-2 w-full lg:w-[400px] shrink-0 min-w-0"
            >
              <input
                type="text"
                disabled={isBusy}
                value={refinePrompt}
                onChange={(e) => setRefinePrompt(e.target.value)}
                placeholder={t.canvas.refinePlaceholder}
                className="flex-1 min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none disabled:bg-slate-50 disabled:opacity-60 min-h-[44px] sm:min-h-[40px]"
              />
              <button
                type="submit"
                disabled={isBusy || !refinePrompt.trim()}
                className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-3.5 text-white hover:bg-slate-800 disabled:opacity-50 transition-colors min-h-[44px] sm:min-h-[40px] min-w-[44px] shrink-0"
                aria-label={t.canvas.refinePlaceholder}
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </form>
          </div>

          {/* 9-Block Ash Maurya Lean Canvas Architectural Grid (read-only list; edits open full-screen-on-mobile modal) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-10 gap-3">
            {/* Col 1: Problem (2 cols, tall) */}
            {renderListBlock('01', t.canvas.blocks.problem, 'problem', canvas.problem, 'lg:col-span-2 lg:row-span-2 rounded-xl')}

            {/* Col 2 Top: Solution */}
            {renderListBlock('04', t.canvas.blocks.solution, 'solution', canvas.solution, 'lg:col-span-2 rounded-xl')}

            {/* Col 3: UVP (2 cols, tall) */}
            {renderStringBlock(
              '03',
              t.canvas.blocks.uniqueValueProposition,
              'uniqueValueProposition',
              canvas.uniqueValueProposition,
              'lg:col-span-2 lg:row-span-2 rounded-xl'
            )}

            {/* Col 4 Top: Unfair Advantage */}
            {renderStringBlock(
              '09',
              t.canvas.blocks.unfairAdvantage,
              'unfairAdvantage',
              canvas.unfairAdvantage,
              'lg:col-span-2 rounded-xl border-blue-200'
            )}

            {/* Col 5: Customer Segments (2 cols, tall) */}
            {renderListBlock(
              '02',
              t.canvas.blocks.customerSegments,
              'customerSegments',
              canvas.customerSegments,
              'lg:col-span-2 lg:row-span-2 rounded-xl'
            )}

            {/* Col 2 Bottom: Key Metrics */}
            {renderListBlock('08', t.canvas.blocks.keyMetrics, 'keyMetrics', canvas.keyMetrics, 'lg:col-span-2 rounded-xl')}

            {/* Col 4 Bottom: Channels */}
            {renderListBlock('05', t.canvas.blocks.channels, 'channels', canvas.channels, 'lg:col-span-2 rounded-xl')}

            {/* Bottom Row: Cost Structure (5 cols) + Revenue Streams (5 cols) */}
            {renderListBlock(
              '07',
              t.canvas.blocks.costStructure,
              'costStructure',
              canvas.costStructure,
              'md:col-span-1 lg:col-span-5 rounded-xl'
            )}
            {renderListBlock(
              '06',
              t.canvas.blocks.revenueStreams,
              'revenueStreams',
              canvas.revenueStreams,
              'md:col-span-1 lg:col-span-5 rounded-xl'
            )}
          </div>
        </div>
      )}

      {/* Full-Screen on Mobile Edit Block Modal */}
      {editingBlock && (
        <div
          className="fixed inset-0 z-50 flex items-stretch md:items-center justify-center bg-slate-950/50 backdrop-blur-xs md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.canvas.editBlockTitle}
        >
          <div className="w-full h-dvh md:h-auto md:max-w-lg md:max-h-[85dvh] bg-white md:rounded-2xl md:border md:border-slate-200 md:shadow-2xl flex flex-col">
            <div className="px-5 pt-safe-modal pb-3 md:pt-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <span className="text-xs font-mono font-semibold text-blue-600">
                  {editingBlock.index} · {t.canvas.editBlockTitle}
                </span>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                  {editingBlock.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingBlock(null)}
                className="p-2 -mr-2 text-slate-400 hover:text-slate-700 rounded-lg min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
                aria-label={t.canvas.cancel}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              id="edit-canvas-block-form"
              onSubmit={saveEdit}
              className="flex-1 p-5 sm:p-6 overflow-y-auto overscroll-contain flex flex-col"
            >
              <textarea
                rows={7}
                autoFocus
                value={editDraft}
                onChange={(e) => setEditDraft(e.target.value)}
                className="w-full flex-1 md:flex-none rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none leading-relaxed"
              />
            </form>

            <div className="px-5 pt-4 pb-safe-footer border-t border-slate-100 bg-white grid grid-cols-2 md:flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setEditingBlock(null)}
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[48px] md:min-h-[42px]"
              >
                {t.canvas.cancel}
              </button>
              <button
                type="submit"
                form="edit-canvas-block-form"
                disabled={isBusy}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 active:scale-[0.98] transition-all min-h-[48px] md:min-h-[42px]"
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>{t.canvas.save}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Prompt when Validation Verdict Recommends Pivot / Not Viable */}
      {pendingGenerateInstruction !== undefined && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.validation.canvasPromptTitle}
          onClick={(e) => {
            if (e.target === e.currentTarget) setPendingGenerateInstruction(undefined);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-amber-100 p-2.5 text-amber-700 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-bold text-slate-900">
                  {t.validation.canvasPromptTitle}
                </h2>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {t.validation.canvasPromptDesc}
                </p>
                {idea.validationReport && (
                  <p className="mt-2 font-mono text-xs font-semibold text-amber-800">
                    {t.validation.verdictLabels[idea.validationReport.verdict].split(' · ')[0]} ·{' '}
                    {idea.validationReport.overallScore}/100
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              {onGoToValidation ? (
                <button
                  type="button"
                  onClick={() => {
                    setPendingGenerateInstruction(undefined);
                    onGoToValidation();
                  }}
                  className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px]"
                >
                  {t.validation.canvasPromptPivotFirst}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setPendingGenerateInstruction(undefined)}
                  className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px]"
                >
                  {t.canvas.cancel}
                </button>
              )}
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  const inst = pendingGenerateInstruction ?? undefined;
                  setPendingGenerateInstruction(undefined);
                  handleGenerate(inst);
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50 min-h-[44px]"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{t.validation.canvasPromptConfirm}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
