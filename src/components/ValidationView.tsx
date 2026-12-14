import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  GitBranch,
  HelpCircle,
  Loader2,
  MessageSquarePlus,
  Plus,
  RefreshCw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
  XCircle,
} from 'lucide-react';
import { applyPivotToIdea, compileValidationReport, generateValidationQuestions } from '../api';
import { useI18n } from '../i18n';
import { createId, createNewIdeaRecord, layoutChildNodes } from '../storage';
import type {
  FounderProfile,
  IdeaRecord,
  RequiredSkillItem,
  UserPreference,
  VerdictType,
} from '../types';
import { InfoButton } from './InfoButton';
import { RequiredSkillsPanel } from './RequiredSkillsPanel';
import { useToast } from './ToastContext';

const VERDICT_STYLE: Record<
  VerdictType,
  { badgeClass: string; borderClass: string; bgClass: string; icon: React.ReactNode }
> = {
  WORKS: {
    badgeClass: 'text-emerald-800',
    borderClass: 'border-emerald-200',
    bgClass: 'bg-emerald-50/70',
    icon: <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />,
  },
  NEEDS_PIVOT: {
    badgeClass: 'text-amber-800',
    borderClass: 'border-amber-200',
    bgClass: 'bg-amber-50/70',
    icon: <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0" />,
  },
  DOES_NOT_WORK: {
    badgeClass: 'text-red-800',
    borderClass: 'border-red-200',
    bgClass: 'bg-red-50/70',
    icon: <XCircle className="w-6 h-6 text-red-600 shrink-0" />,
  },
};

interface ValidationViewProps {
  idea: IdeaRecord | null;
  founderProfile: FounderProfile;
  onUpdateIdea: (updated: IdeaRecord) => void;
  onCreatePivotedIdea?: (newIdea: IdeaRecord) => Promise<void>;
  onPivotAppliedNavigate?: () => void;
  onNewIdea: () => void;
  onBackHome: () => void;
  onProceedToCanvas: () => void;
}

export const ValidationView: React.FC<ValidationViewProps> = ({
  idea,
  founderProfile,
  onUpdateIdea,
  onCreatePivotedIdea,
  onPivotAppliedNavigate,
  onNewIdea,
  onBackHome,
  onProceedToCanvas,
}) => {
  const { lang, t } = useI18n();
  const { notify } = useToast();
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [loadingReport, setLoadingReport] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSubView, setActiveSubView] = useState<'skills' | 'qa' | 'report'>(
    idea?.validationReport ? 'report' : 'skills'
  );

  // Explicit Save Answer draft state (desktop cards)
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string>>({});

  // Mobile full-screen Answer Question modal state (separates list from editing on mobile)
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [modalAnswerDraft, setModalAnswerDraft] = useState('');

  // Pivot execution modal & Lean Canvas confirmation prompt state
  const [showPivotModal, setShowPivotModal] = useState(false);
  const [pivotDirection, setPivotDirection] = useState('');
  const [pivotLoadingMode, setPivotLoadingMode] = useState<'new' | 'update' | null>(null);
  const [pivotError, setPivotError] = useState<string | null>(null);
  const [showCanvasPromptModal, setShowCanvasPromptModal] = useState(false);

  useEffect(() => {
    if (!idea) return;
    setDraftAnswers((prev) => {
      const next: Record<string, string> = {};
      for (const q of idea.qaSession.questions) {
        next[q.id] = prev[q.id] !== undefined ? prev[q.id] : q.answer;
      }
      return next;
    });
  }, [idea?.id, idea?.qaSession.questions.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const editingQuestion = useMemo(
    () => idea?.qaSession.questions.find((q) => q.id === editingQuestionId) ?? null,
    [idea, editingQuestionId]
  );

  if (!idea) {
    return (
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-16 text-center">
        <div className="rounded-xl border border-slate-200 bg-white p-8 sm:p-12">
          <ClipboardCheck className="w-10 h-10 text-blue-600 mx-auto mb-4" />
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">{t.validation.emptyTitle}</h2>
          <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
            {t.validation.emptyDesc}
          </p>
          <button
            type="button"
            onClick={onNewIdea}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors min-h-[44px]"
          >
            <span>{t.validation.createNewIdea}</span>
          </button>
        </div>
      </div>
    );
  }

  const questions = idea.qaSession.questions;
  const answeredCount = questions.filter((q) => q.answer.trim().length > 0).length;
  const requiredSkills = idea.requiredSkills || [];
  const skillsDoneCount = requiredSkills.filter((s) => s.userCompleted).length;
  const report = idea.validationReport;

  const handleGenerateQuestions = async () => {
    setError(null);
    setLoadingQuestions(true);
    try {
      const res = await generateValidationQuestions({
        idea: { title: idea.title, summary: idea.summary, targetMarket: idea.targetMarket },
        founderProfile,
        nodes: idea.mindMap.nodes,
        requiredSkills,
        existingQuestions: questions,
        language: lang,
      });

      const newQuestions = res.questions.map((q) => ({
        id: createId('q'),
        question: q.question,
        rationale: q.rationale,
        category: q.category,
        suggestedOptions: q.suggestedOptions || [],
        answer: '',
      }));

      onUpdateIdea({
        ...idea,
        updatedAt: new Date().toISOString(),
        qaSession: {
          questions: [...questions, ...newQuestions],
        },
      });
      setActiveSubView('qa');
      notify(t.toast.questionsGenerated);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate validation questions.';
      setError(msg);
      notify(msg, 'error');
    } finally {
      setLoadingQuestions(false);
    }
  };

  const handleSaveAnswer = (questionId: string, answerText: string) => {
    onUpdateIdea({
      ...idea,
      updatedAt: new Date().toISOString(),
      qaSession: {
        questions: questions.map((q) => (q.id === questionId ? { ...q, answer: answerText } : q)),
      },
    });
    setDraftAnswers((prev) => ({ ...prev, [questionId]: answerText }));
    notify(t.toast.answerSaved);
  };

  const openMobileAnswerModal = (questionId: string, currentAnswer: string) => {
    setEditingQuestionId(questionId);
    setModalAnswerDraft(currentAnswer);
  };

  const handleSaveModalAnswer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingQuestion) return;
    handleSaveAnswer(editingQuestion.id, modalAnswerDraft);
    setEditingQuestionId(null);
    setModalAnswerDraft('');
  };

  const handleCompileReport = async () => {
    setError(null);
    setLoadingReport(true);
    try {
      const res = await compileValidationReport({
        idea: { title: idea.title, summary: idea.summary, targetMarket: idea.targetMarket },
        founderProfile,
        nodes: idea.mindMap.nodes,
        requiredSkills,
        questions,
        language: lang,
      });

      onUpdateIdea({
        ...idea,
        updatedAt: new Date().toISOString(),
        validationReport: {
          ...res,
          generatedAt: new Date().toISOString(),
        },
      });
      setActiveSubView('report');
      notify(t.toast.reportCompiled);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to compile validation report.';
      setError(msg);
      notify(msg, 'error');
    } finally {
      setLoadingReport(false);
    }
  };

  const openPivotModal = () => {
    setPivotError(null);
    if (!pivotDirection.trim() && report?.pivotRecommendations?.length) {
      setPivotDirection(report.pivotRecommendations[0]);
    }
    setShowPivotModal(true);
  };

  const handleSetPreference = (pref: UserPreference) => {
    onUpdateIdea({
      ...idea,
      userPreference: pref,
      updatedAt: new Date().toISOString(),
    });
    notify(t.toast.preferenceUpdated);
    if (pref === 'pivot') {
      openPivotModal();
    }
  };

  const handleRequestProceedToCanvas = () => {
    const isPivotOrWeak = Boolean(
      (report && (report.verdict === 'NEEDS_PIVOT' || report.verdict === 'DOES_NOT_WORK')) ||
        idea.userPreference === 'pivot' ||
        idea.userPreference === 'not_viable'
    );
    if (isPivotOrWeak && !idea.leanCanvas) {
      setShowCanvasPromptModal(true);
      return;
    }
    onProceedToCanvas();
  };

  const handleExecutePivot = async (mode: 'new' | 'update') => {
    const direction = pivotDirection.trim();
    if (!direction) return;
    setPivotError(null);
    setPivotLoadingMode(mode);
    try {
      const res = await applyPivotToIdea({
        idea: { title: idea.title, summary: idea.summary, targetMarket: idea.targetMarket },
        founderProfile,
        nodes: idea.mindMap.nodes,
        requiredSkills,
        questions,
        validationReport: report,
        pivotDirection: direction,
        language: lang,
      });

      const baseRecord = createNewIdeaRecord({
        title: res.title || `${idea.title} (Pivot)`,
        summary: res.summary || idea.summary,
        targetMarket: res.targetMarket || idea.targetMarket,
        profileContext: idea.profileContext ?? null,
      });

      const rootNode = baseRecord.mindMap.nodes[0];
      const { addedNodes, addedEdges } = layoutChildNodes(
        rootNode,
        baseRecord.mindMap.nodes,
        (res.nodes || []).map((n) => ({ ...n, aiGenerated: true }))
      );

      const newRequiredSkills: RequiredSkillItem[] = (res.requiredSkills || []).map((s) => ({
        id: createId('req'),
        skill: s.skill,
        category: s.category,
        importance: s.importance,
        whyNeeded: s.whyNeeded,
        matchedWithProfile: s.matchedWithProfile,
        userCompleted: Boolean(s.matchedWithProfile),
      }));

      const newQuestions = (res.questions || []).map((q) => ({
        id: createId('q'),
        question: q.question,
        rationale: q.rationale,
        category: q.category,
        suggestedOptions: q.suggestedOptions || [],
        answer: '',
      }));

      const pivotNote = res.pivotRationale
        ? `${res.pivotRationale}${report ? ` (Prior score: ${report.overallScore}/100)` : ''}`
        : direction;

      if (mode === 'new' && onCreatePivotedIdea) {
        const newPivotedIdea: IdeaRecord = {
          ...baseRecord,
          userNotes: pivotNote,
          requiredSkills: newRequiredSkills,
          mindMap: {
            nodes: [...baseRecord.mindMap.nodes, ...addedNodes],
            edges: [...baseRecord.mindMap.edges, ...addedEdges],
          },
          qaSession: {
            questions: newQuestions,
          },
        };
        await onCreatePivotedIdea(newPivotedIdea);
        setShowPivotModal(false);
        notify(t.toast.pivotIdeaCreated);
      } else {
        const updatedIdea: IdeaRecord = {
          ...idea,
          title: baseRecord.title,
          summary: baseRecord.summary,
          targetMarket: baseRecord.targetMarket,
          updatedAt: new Date().toISOString(),
          userPreference: 'unmarked',
          userNotes: idea.userNotes.trim() ? `${pivotNote}\n\n---\n${idea.userNotes}` : pivotNote,
          requiredSkills: newRequiredSkills,
          mindMap: {
            nodes: [...baseRecord.mindMap.nodes, ...addedNodes],
            edges: [...baseRecord.mindMap.edges, ...addedEdges],
          },
          qaSession: {
            questions: newQuestions,
          },
          validationReport: null,
          leanCanvas: null,
        };
        onUpdateIdea(updatedIdea);
        setShowPivotModal(false);
        notify(t.toast.pivotIdeaUpdated);
        onPivotAppliedNavigate?.();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to apply pivot.';
      setPivotError(msg);
      notify(msg, 'error');
    } finally {
      setPivotLoadingMode(null);
    }
  };

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl px-4 sm:px-6 py-6 sm:py-10 pb-24 md:pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1.5">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t.validation.ideas}</span>
            </button>
            <span aria-hidden="true">/</span>
            <span>{t.validation.validation}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{answeredCount}/{questions.length} {t.validation.answered}</span>
            <span aria-hidden="true">·</span>
            <span>{founderProfile.skills.length} {t.validation.founderSkillsActive}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 truncate">
            {idea.title}
          </h1>
        </div>

        {/* Segmented Sub-View Switcher + Primary Compile Action */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 shrink-0">
          <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setActiveSubView('skills')}
              className={`px-2 sm:px-3 py-1.5 text-xs font-medium rounded-lg transition-colors text-center truncate min-h-[42px] sm:min-h-[36px] ${
                activeSubView === 'skills'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.validation.skillsetTab} ({skillsDoneCount}/{requiredSkills.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveSubView('qa')}
              className={`px-2 sm:px-3 py-1.5 text-xs font-medium rounded-lg transition-colors text-center truncate min-h-[42px] sm:min-h-[36px] ${
                activeSubView === 'qa'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.validation.qaTab} ({questions.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveSubView('report')}
              className={`px-2 sm:px-3 py-1.5 text-xs font-medium rounded-lg transition-colors text-center truncate min-h-[42px] sm:min-h-[36px] ${
                activeSubView === 'report'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.validation.reportTab}
            </button>
          </div>

          <button
            type="button"
            disabled={loadingReport}
            onClick={handleCompileReport}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 min-h-[44px] sm:min-h-[40px]"
          >
            {loadingReport ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{t.validation.compiling}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>{report ? t.validation.recompileBtn : t.validation.compileBtn}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 flex items-start gap-3 text-sm text-red-800">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Warning if Founder Profile has no skills yet */}
      {founderProfile.skills.length === 0 && (
        <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs sm:text-sm text-amber-900">
          {t.validation.noSkillsWarning}
        </div>
      )}

      {/* SUBVIEW 0: Required Skillset Checklist */}
      {activeSubView === 'skills' && (
        <div className="mt-8 space-y-5">
          <RequiredSkillsPanel
            idea={idea}
            founderProfile={founderProfile}
            onUpdateIdea={onUpdateIdea}
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setActiveSubView('qa')}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors min-h-[44px]"
            >
              <span>{t.validation.continueToQa}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* SUBVIEW 1: Validation Q&A */}
      {activeSubView === 'qa' && (
        <div className="mt-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-lg font-semibold text-slate-900">
                  {t.validation.qaHeading}
                </h2>
                <InfoButton info={t.info.items.qaSection} />
              </div>
              <p className="text-sm text-slate-600">
                {t.validation.qaDesc}
              </p>
            </div>
            <button
              type="button"
              disabled={loadingQuestions}
              onClick={handleGenerateQuestions}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              {loadingQuestions ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                  <span>{t.validation.generatingQuestions}</span>
                </>
              ) : (
                <>
                  <MessageSquarePlus className="w-4 h-4 text-blue-600" />
                  <span>
                    {questions.length === 0 ? t.validation.generateQuestions : t.validation.askDeeper}
                  </span>
                </>
              )}
            </button>
          </div>

          {questions.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 sm:p-12 text-center">
              <HelpCircle className="w-9 h-9 text-slate-400 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-slate-900">
                {t.validation.noQuestionsTitle}
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 max-w-lg mx-auto">
                {t.validation.noQuestionsDesc}
              </p>
              <button
                type="button"
                disabled={loadingQuestions}
                onClick={handleGenerateQuestions}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 transition-colors min-h-[44px]"
              >
                {loadingQuestions ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>{t.validation.startInterview}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Mobile Question List ONLY (tap card -> full-screen modal to answer, no inline form in list) */}
              <div className="md:hidden space-y-3">
                <p className="text-xs text-slate-500">{t.validation.tapToAnswerHint}</p>
                {questions.map((q, idx) => {
                  const hasAnswer = q.answer.trim().length > 0;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => openMobileAnswerModal(q.id, q.answer)}
                      className="w-full text-left rounded-2xl border border-slate-200 bg-white p-4 active:scale-[0.98] transition-all flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                          <span className="font-mono font-semibold text-slate-700">
                            {String(idx + 1).padStart(2, '0')}. {t.validation.qCategories[q.category]}
                          </span>
                          <span
                            className={`font-semibold shrink-0 ${
                              hasAnswer ? 'text-emerald-700' : 'text-amber-600'
                            }`}
                          >
                            {hasAnswer ? t.validation.answeredBadge : t.validation.pendingBadge}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-slate-900 leading-snug">
                          {q.question}
                        </p>
                        {hasAnswer ? (
                          <p className="mt-2 rounded-lg bg-emerald-50/70 border border-emerald-200/70 px-3 py-2 text-xs text-slate-800 line-clamp-2">
                            {q.answer}
                          </p>
                        ) : (
                          <p className="mt-1.5 text-xs text-blue-600 font-medium">
                            {t.validation.answerQuestionTitle} →
                          </p>
                        )}
                      </div>
                      <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 mt-1" />
                    </button>
                  );
                })}
              </div>

              {/* Desktop Q&A Cards with Explicit Save Answer button (no auto-save) */}
              <div className="hidden md:block space-y-4">
                {questions.map((q, idx) => {
                  const draftValue = draftAnswers[q.id] !== undefined ? draftAnswers[q.id] : q.answer;
                  const isChanged = draftValue !== q.answer;
                  return (
                    <div
                      key={q.id}
                      className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-2">
                        <span className="font-mono font-semibold text-slate-700">
                          {String(idx + 1).padStart(2, '0')}. {t.validation.qCategories[q.category]}
                        </span>
                        <span className={q.answer.trim() ? 'text-emerald-700 font-medium' : 'text-slate-400'}>
                          {q.answer.trim() ? t.validation.answeredBadge : t.validation.pendingBadge}
                        </span>
                      </div>

                      <h3 className="text-base font-semibold text-slate-900 leading-snug">
                        {q.question}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                        {t.validation.whyMatters}: {q.rationale}
                      </p>

                      {q.suggestedOptions.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {q.suggestedOptions.map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() =>
                                setDraftAnswers((prev) => ({ ...prev, [q.id]: opt }))
                              }
                              className={`rounded-lg border px-3 py-2 text-xs text-left transition-colors min-h-[40px] ${
                                draftValue === opt
                                  ? 'border-blue-600 bg-blue-50 text-blue-900 font-medium'
                                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      )}

                      <textarea
                        rows={2}
                        value={draftValue}
                        onChange={(e) =>
                          setDraftAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        placeholder={t.validation.answerPlaceholder}
                        className="mt-3 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none leading-relaxed"
                      />

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-amber-700">
                          {isChanged ? t.common.unsavedChanges : ''}
                        </span>
                        <button
                          type="button"
                          disabled={!isChanged}
                          onClick={() => handleSaveAnswer(q.id, draftValue)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-45 transition-colors min-h-[38px]"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{t.validation.saveAnswer}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  disabled={loadingQuestions}
                  onClick={handleGenerateQuestions}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[44px]"
                >
                  <MessageSquarePlus className="w-4 h-4" />
                  <span>{t.validation.askFourMore}</span>
                </button>

                <button
                  type="button"
                  disabled={loadingReport}
                  onClick={handleCompileReport}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition-colors min-h-[44px]"
                >
                  {loadingReport ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  <span>{t.validation.compileFinal}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBVIEW 2: Validation Report */}
      {activeSubView === 'report' && (
        <div className="mt-8 space-y-8">
          {!report ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 sm:p-12 text-center">
              <ClipboardCheck className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <h3 className="text-lg font-semibold text-slate-900">
                {t.validation.noReportTitle}
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 max-w-lg mx-auto">
                {t.validation.noReportDesc}
              </p>
              <button
                type="button"
                disabled={loadingReport}
                onClick={handleCompileReport}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors min-h-[44px]"
              >
                {loadingReport ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>{t.validation.compileNow}</span>
              </button>
            </div>
          ) : (
            <>
              {/* Verdict Banner */}
              <section
                className={`rounded-xl border p-6 ${VERDICT_STYLE[report.verdict].borderClass} ${
                  VERDICT_STYLE[report.verdict].bgClass
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                  <div className="flex items-start gap-3.5">
                    {VERDICT_STYLE[report.verdict].icon}
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p
                          className={`text-xs font-semibold ${VERDICT_STYLE[report.verdict].badgeClass}`}
                        >
                          {t.validation.verdictLabels[report.verdict]}
                        </p>
                        <InfoButton info={t.info.items.verdictBanner} />
                      </div>
                      <h2 className="mt-1 text-xl sm:text-2xl font-bold text-slate-900 text-balance">
                        {report.verdictHeadline}
                      </h2>
                      <p className="mt-2 text-sm text-slate-700 leading-relaxed max-w-3xl">
                        {report.executiveSummary}
                      </p>
                    </div>
                  </div>

                  {/* Personal Preference Quick Mark */}
                  <div className="w-full lg:w-auto shrink-0 rounded-xl border border-slate-200/80 bg-white p-3.5">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <p className="text-xs font-medium text-slate-500">
                        {t.validation.preferenceMark}
                      </p>
                      <InfoButton info={t.info.items.preferenceMark} tone="subtle" />
                    </div>
                    <div className="grid grid-cols-3 sm:inline-flex items-center gap-1.5 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={() => handleSetPreference('works')}
                        className={`inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors min-h-[44px] sm:min-h-[36px] ${
                          idea.userPreference === 'works'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{t.validation.works}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetPreference('pivot')}
                        className={`inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors min-h-[44px] sm:min-h-[36px] ${
                          idea.userPreference === 'pivot'
                            ? 'bg-amber-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        <span className="truncate">{t.validation.pivot}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetPreference('not_viable')}
                        className={`inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors min-h-[44px] sm:min-h-[36px] ${
                          idea.userPreference === 'not_viable'
                            ? 'bg-red-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        <ThumbsDown className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{t.validation.drop}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* 4-Column Score Strip */}
              <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    label: t.validation.metrics.overall,
                    value: report.overallScore,
                    info: t.info.items.scoreOverall,
                  },
                  {
                    label: t.validation.metrics.skillFit,
                    value: report.skillFitScore,
                    info: t.info.items.scoreSkillFit,
                  },
                  {
                    label: t.validation.metrics.market,
                    value: report.marketViabilityScore,
                    info: t.info.items.scoreMarket,
                  },
                  {
                    label: t.validation.metrics.execution,
                    value: report.executionReadinessScore,
                    info: t.info.items.scoreExecution,
                  },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <p className="text-xs font-medium text-slate-500 leading-snug">{metric.label}</p>
                      <InfoButton info={metric.info} tone="subtle" className="-mt-0.5 -mr-1" />
                    </div>
                    <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold text-slate-900 tabular-nums">
                      {metric.value}
                      <span className="text-sm font-normal text-slate-400">/100</span>
                    </p>
                  </div>
                ))}
              </section>

              {/* Founder Skill Alignment */}
              <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-lg font-semibold text-slate-900">
                    {t.validation.alignmentTitle}
                  </h3>
                  <InfoButton info={t.info.items.skillAlignment} />
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  {report.skillAlignmentAnalysis.founderAdvantageSummary}
                </p>

                <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-6 pt-5 border-t border-slate-100">
                  <div>
                    <h4 className="text-xs font-semibold text-emerald-700 mb-2.5">
                      {t.validation.strengthsTitle}
                    </h4>
                    <ul className="space-y-2">
                      {report.skillAlignmentAnalysis.matchingStrengths.map((item, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold text-red-700 mb-2.5">
                      {t.validation.gapsTitle}
                    </h4>
                    <ul className="space-y-2">
                      {report.skillAlignmentAnalysis.criticalGaps.map((item, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100">
                  <p className="text-xs font-semibold text-slate-700">{t.validation.passionSustainability}</p>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                    {report.skillAlignmentAnalysis.passionSustainability}
                  </p>
                </div>
              </section>

              {/* Risk Analysis + Next Steps */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                  <div className="flex items-center gap-1.5 mb-4">
                    <h3 className="text-lg font-semibold text-slate-900">{t.validation.riskAnalysisTitle}</h3>
                    <InfoButton info={t.info.items.riskAnalysis} />
                  </div>
                  <div className="divide-y divide-slate-100">
                    {report.riskAnalysis.map((r, i) => (
                      <div key={i} className="py-3.5 first:pt-0 last:pb-0">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-sm font-semibold text-slate-900">{r.risk}</span>
                          <span
                            className={`text-xs font-mono font-medium shrink-0 ${
                              r.severity === 'High'
                                ? 'text-red-700'
                                : r.severity === 'Medium'
                                  ? 'text-amber-700'
                                  : 'text-slate-600'
                            }`}
                          >
                            {t.validation.severity[r.severity]} {t.validation.riskWord}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                          {t.validation.mitigation}: {r.mitigation}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                  <div className="flex items-center gap-1.5 mb-4">
                    <h3 className="text-lg font-semibold text-slate-900">
                      {t.validation.nextStepsTitle}
                    </h3>
                    <InfoButton info={t.info.items.nextSteps} />
                  </div>
                  <div className="divide-y divide-slate-100">
                    {report.actionableNextSteps.map((s, i) => (
                      <div key={i} className="py-3.5 first:pt-0 last:pb-0">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-mono text-xs font-semibold text-blue-600">
                            {String(i + 1).padStart(2, '0')} · {s.timeframe}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-slate-900">{s.step}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {t.validation.successSignal}: {s.expectedOutcome}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              {/* Pivot Recommendations & Next Workspace CTA */}
              <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2 flex-1">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-base font-semibold text-slate-900">
                      {t.validation.pivotOptionsTitle}
                    </h3>
                    <InfoButton info={t.info.items.pivotOptions} />
                  </div>
                  <ul className="space-y-1.5 text-sm text-slate-600">
                    {report.pivotRecommendations.map((p, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="font-mono text-xs text-slate-400 mt-0.5">
                          0{i + 1}
                        </span>
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={openPivotModal}
                    className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-h-[44px] ${
                      report.verdict !== 'WORKS' || idea.userPreference === 'pivot'
                        ? 'bg-amber-600 text-white hover:bg-amber-700'
                        : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <GitBranch className="w-4 h-4 shrink-0" />
                    <span>{t.validation.pivotWorkflowBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleRequestProceedToCanvas}
                    className={`inline-flex items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-h-[44px] ${
                      report.verdict === 'WORKS' && idea.userPreference !== 'pivot' && idea.userPreference !== 'not_viable'
                        ? 'bg-slate-900 text-white hover:bg-slate-800'
                        : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{t.validation.buildLeanCanvas}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </div>
              </section>
            </>
          )}
        </div>
      )}

      {/* Full-Screen Answer Question Modal (mobile list -> separate detail modal) */}
      {editingQuestion && (
        <div
          className="fixed inset-0 z-50 flex items-stretch md:items-center justify-center bg-slate-950/50 backdrop-blur-xs md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.validation.answerQuestionTitle}
        >
          <div className="w-full h-dvh md:h-auto md:max-w-lg md:max-h-[88dvh] bg-white md:rounded-2xl md:border md:border-slate-200 md:shadow-2xl flex flex-col">
            <div className="px-5 pt-safe-modal pb-3 md:pt-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <span className="text-xs font-semibold text-blue-600">
                  {t.validation.qCategories[editingQuestion.category]}
                </span>
                <h2 className="text-base font-bold text-slate-900 truncate">
                  {t.validation.answerQuestionTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingQuestionId(null)}
                className="p-2 -mr-2 text-slate-400 hover:text-slate-700 rounded-lg min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
                aria-label={t.common.cancel}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              id="answer-question-form"
              onSubmit={handleSaveModalAnswer}
              className="flex-1 p-5 sm:p-6 overflow-y-auto overscroll-contain space-y-4"
            >
              <div>
                <h3 className="text-base font-semibold text-slate-900 leading-snug">
                  {editingQuestion.question}
                </h3>
                <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                  {t.validation.whyMatters}: {editingQuestion.rationale}
                </p>
              </div>

              {editingQuestion.suggestedOptions.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {editingQuestion.suggestedOptions.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setModalAnswerDraft(opt)}
                      className={`rounded-xl border px-3 py-2 text-xs text-left transition-colors min-h-[44px] ${
                        modalAnswerDraft === opt
                          ? 'border-blue-600 bg-blue-50 text-blue-900 font-medium'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}

              <div>
                <textarea
                  rows={5}
                  autoFocus
                  value={modalAnswerDraft}
                  onChange={(e) => setModalAnswerDraft(e.target.value)}
                  placeholder={t.validation.answerPlaceholder}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none leading-relaxed"
                />
              </div>
            </form>

            <div className="px-5 pt-4 pb-safe-footer border-t border-slate-100 bg-white grid grid-cols-2 md:flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setEditingQuestionId(null)}
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[48px] md:min-h-[42px]"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                form="answer-question-form"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 active:scale-[0.98] transition-all min-h-[48px] md:min-h-[42px]"
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>{t.validation.saveAnswer}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pivot Execution Modal (Create New Idea vs Update Existing Idea comprehensively) */}
      {showPivotModal && (
        <div
          className="fixed inset-0 z-50 flex items-stretch md:items-center justify-center bg-slate-950/50 backdrop-blur-xs md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.validation.pivotModalTitle}
          onClick={(e) => {
            if (e.target === e.currentTarget && !pivotLoadingMode) setShowPivotModal(false);
          }}
        >
          <div className="w-full h-dvh md:h-auto md:max-w-2xl md:max-h-[90dvh] bg-white md:rounded-2xl md:border md:border-slate-200 md:shadow-2xl flex flex-col">
            <div className="px-5 pt-safe-modal pb-3 md:pt-5 border-b border-slate-100 flex items-start justify-between gap-3 shrink-0">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  {t.validation.pivotModalTitle}
                </h2>
                <p className="mt-0.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {t.validation.pivotModalDesc}
                </p>
              </div>
              <button
                type="button"
                disabled={!!pivotLoadingMode}
                onClick={() => setShowPivotModal(false)}
                className="p-2 -mr-2 text-slate-400 hover:text-slate-700 rounded-lg min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0 disabled:opacity-40"
                aria-label={t.common.cancel}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6 space-y-4">
              {pivotError && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs sm:text-sm text-red-800">
                  {pivotError}
                </div>
              )}

              {report && report.pivotRecommendations.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-700">
                    {t.validation.pivotSelectLabel}
                  </p>
                  <div className="space-y-2">
                    {report.pivotRecommendations.map((rec, idx) => {
                      const active = pivotDirection.trim() === rec.trim();
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={!!pivotLoadingMode}
                          onClick={() => setPivotDirection(rec)}
                          className={`w-full text-left rounded-xl border p-3 text-xs sm:text-sm transition-colors flex items-start gap-2.5 ${
                            active
                              ? 'border-amber-500 bg-amber-50/70 text-slate-900 font-medium'
                              : 'border-slate-200 bg-slate-50/60 text-slate-700 hover:bg-slate-100/70'
                          }`}
                        >
                          <span className="font-mono text-xs text-amber-700 font-semibold mt-0.5 shrink-0">
                            0{idx + 1}
                          </span>
                          <span className="leading-relaxed">{rec}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="pivot-direction-input"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  {t.validation.pivotCustomLabel}
                </label>
                <textarea
                  id="pivot-direction-input"
                  rows={3}
                  disabled={!!pivotLoadingMode}
                  value={pivotDirection}
                  onChange={(e) => setPivotDirection(e.target.value)}
                  placeholder={t.validation.pivotCustomPlaceholder}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none leading-relaxed"
                />
              </div>

              {pivotLoadingMode && (
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 flex items-center gap-2.5 text-xs sm:text-sm text-blue-900">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
                  <span>{t.validation.pivotApplying}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {onCreatePivotedIdea && (
                  <button
                    type="button"
                    disabled={!!pivotLoadingMode || !pivotDirection.trim()}
                    onClick={() => handleExecutePivot('new')}
                    className="rounded-xl border border-blue-200 bg-blue-50/60 hover:bg-blue-100/70 p-4 text-left transition-colors disabled:opacity-50 space-y-1.5"
                  >
                    <div className="flex items-center gap-2 text-sm font-bold text-blue-950">
                      {pivotLoadingMode === 'new' ? (
                        <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
                      ) : (
                        <Plus className="w-4 h-4 text-blue-600 shrink-0" />
                      )}
                      <span>{t.validation.pivotCreateNewTitle}</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {t.validation.pivotCreateNewDesc}
                    </p>
                  </button>
                )}

                <button
                  type="button"
                  disabled={!!pivotLoadingMode || !pivotDirection.trim()}
                  onClick={() => handleExecutePivot('update')}
                  className="rounded-xl border border-amber-200 bg-amber-50/60 hover:bg-amber-100/70 p-4 text-left transition-colors disabled:opacity-50 space-y-1.5"
                >
                  <div className="flex items-center gap-2 text-sm font-bold text-amber-950">
                    {pivotLoadingMode === 'update' ? (
                      <Loader2 className="w-4 h-4 animate-spin text-amber-600 shrink-0" />
                    ) : (
                      <RefreshCw className="w-4 h-4 text-amber-600 shrink-0" />
                    )}
                    <span>{t.validation.pivotUpdateExistingTitle}</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {t.validation.pivotUpdateExistingDesc}
                  </p>
                </button>
              </div>
            </div>

            <div className="px-5 pt-3 pb-safe-footer border-t border-slate-100 bg-white flex items-center justify-end shrink-0">
              <button
                type="button"
                disabled={!!pivotLoadingMode}
                onClick={() => setShowPivotModal(false)}
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px] disabled:opacity-50"
              >
                {t.common.cancel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Prompt when User Requests Lean Canvas Despite Weak / Pivot Result */}
      {showCanvasPromptModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.validation.canvasPromptTitle}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCanvasPromptModal(false);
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
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setShowCanvasPromptModal(false);
                  openPivotModal();
                }}
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px]"
              >
                {t.validation.canvasPromptPivotFirst}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCanvasPromptModal(false);
                  onProceedToCanvas();
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-amber-700 min-h-[44px]"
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
