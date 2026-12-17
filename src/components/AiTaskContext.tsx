import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  applyPivotToIdea,
  bootstrapMindMap,
  compileValidationReport,
  expandMindMapNode,
  generateCategoryOptions,
  generateLeanCanvas,
  generateRequiredSkills,
  generateValidationQuestions,
  sendIdeaChatMessage,
} from '../api';
import { useI18n } from '../i18n';
import { createId, createNewIdeaRecord, layoutChildNodes } from '../storage';
import type {
  AppLanguage,
  FounderProfile,
  IdeaChatMessage,
  IdeaDetailTab,
  IdeaRecord,
  MindMapNode,
  NodeCategory,
  RequiredSkillItem,
} from '../types';
import { useToast } from './ToastContext';

export type AiTaskKind =
  | 'bootstrap-new-idea'
  | 'bootstrap-map'
  | 'expand-node'
  | 'category-options'
  | 'required-skills'
  | 'validation-questions'
  | 'compile-report'
  | 'pivot-new'
  | 'pivot-update'
  | 'lean-canvas'
  | 'chat';

export interface BackgroundAiTask {
  id: string;
  ideaId: string;
  ideaTitle: string;
  kind: AiTaskKind;
  subKey?: string;
  section: IdeaDetailTab;
  nodeId?: string;
  startedAt: string;
}

export interface CategoryOptionCandidate {
  id: string;
  label: string;
  details: string;
  category: Exclude<NodeCategory, 'core'>;
}

export interface CategoryOptionsResult {
  targetNodeId: string;
  category: Exclude<NodeCategory, 'core'>;
  options: CategoryOptionCandidate[];
  strategicInsight: string | null;
}

export interface MindMapFocusRequest {
  ideaId: string;
  nodeId?: string;
  tab: 'node' | 'ai';
  seq: number;
}

export interface ValidationSubViewRequest {
  ideaId: string;
  subView: 'skills' | 'qa' | 'report';
  seq: number;
}

interface AiTaskContextValue {
  activeTasks: BackgroundAiTask[];
  hasAnyActiveTask: boolean;
  getTaskForIdea: (ideaId?: string | null) => BackgroundAiTask | null;
  isIdeaBusy: (ideaId?: string | null) => boolean;
  errorsByIdea: Record<string, string>;
  clearIdeaError: (ideaId: string) => void;
  categoryOptionsByIdea: Record<string, CategoryOptionsResult | undefined>;
  dismissCategoryOptions: (ideaId: string) => void;
  mindMapInsightsByIdea: Record<string, string | undefined>;
  mindMapFocusRequest: MindMapFocusRequest | null;
  validationSubViewRequest: ValidationSubViewRequest | null;
  runBootstrapNewIdea: (params: {
    idea: IdeaRecord;
    founderProfile: FounderProfile;
    autoExpand: boolean;
    lang: AppLanguage;
  }) => boolean;
  runBootstrapMindMap: (params: {
    idea: IdeaRecord;
    founderProfile: FounderProfile;
    lang: AppLanguage;
  }) => boolean;
  runExpandMindMapNode: (params: {
    idea: IdeaRecord;
    founderProfile: FounderProfile;
    selectedNode: MindMapNode;
    action: 'expand' | 'leverage_skills' | 'pivot' | 'stress_test' | 'custom';
    customPrompt?: string;
    lang: AppLanguage;
  }) => boolean;
  runGenerateCategoryOptions: (params: {
    idea: IdeaRecord;
    founderProfile: FounderProfile;
    selectedNode: MindMapNode;
    category: Exclude<NodeCategory, 'core'>;
    lang: AppLanguage;
  }) => boolean;
  runGenerateRequiredSkills: (params: {
    idea: IdeaRecord;
    founderProfile: FounderProfile;
    lang: AppLanguage;
  }) => boolean;
  runGenerateValidationQuestions: (params: {
    idea: IdeaRecord;
    founderProfile: FounderProfile;
    lang: AppLanguage;
  }) => boolean;
  runCompileValidationReport: (params: {
    idea: IdeaRecord;
    founderProfile: FounderProfile;
    lang: AppLanguage;
  }) => boolean;
  runApplyPivot: (params: {
    idea: IdeaRecord;
    founderProfile: FounderProfile;
    pivotDirection: string;
    mode: 'new' | 'update';
    lang: AppLanguage;
  }) => boolean;
  runGenerateLeanCanvas: (params: {
    idea: IdeaRecord;
    founderProfile: FounderProfile;
    refineInstruction?: string;
    lang: AppLanguage;
  }) => boolean;
  runSendChatMessage: (params: {
    idea: IdeaRecord;
    founderProfile: FounderProfile;
    historyBeforeUserMsg: Pick<IdeaChatMessage, 'role' | 'text'>[];
    nextHistoryWithUserMsg: IdeaChatMessage[];
    message: string;
    lang: AppLanguage;
  }) => boolean;
}

const AiTaskContext = createContext<AiTaskContextValue | null>(null);

interface AiTaskProviderProps {
  ideas: IdeaRecord[];
  sessionResetKey: string;
  onApplyIdeaDirect: (updatedIdea: IdeaRecord) => Promise<void>;
  onCreateIdeaDirect: (newIdea: IdeaRecord) => Promise<IdeaRecord>;
  onNavigateToIdea: (ideaId: string, tab: IdeaDetailTab) => void;
  children: React.ReactNode;
}

function sendBrowserReadyNotification(title: string, body: string, onClick: () => void) {
  try {
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted' &&
      document.hidden
    ) {
      const notif = new Notification(title, { body });
      notif.onclick = () => {
        try {
          window.focus();
        } catch {
          // ignore focus errors
        }
        onClick();
        notif.close();
      };
    }
  } catch {
    // ignore unsupported Notification API errors
  }
}

export const AiTaskProvider: React.FC<AiTaskProviderProps> = ({
  ideas,
  sessionResetKey,
  onApplyIdeaDirect,
  onCreateIdeaDirect,
  onNavigateToIdea,
  children,
}) => {
  const { t } = useI18n();
  const { notify } = useToast();

  const [tasksByIdea, setTasksByIdea] = useState<Record<string, BackgroundAiTask>>({});
  const [errorsByIdea, setErrorsByIdea] = useState<Record<string, string>>({});
  const [categoryOptionsByIdea, setCategoryOptionsByIdea] = useState<
    Record<string, CategoryOptionsResult | undefined>
  >({});
  const [mindMapInsightsByIdea, setMindMapInsightsByIdea] = useState<
    Record<string, string | undefined>
  >({});
  const [mindMapFocusRequest, setMindMapFocusRequest] = useState<MindMapFocusRequest | null>(null);
  const [validationSubViewRequest, setValidationSubViewRequest] =
    useState<ValidationSubViewRequest | null>(null);

  const tasksByIdeaRef = useRef(tasksByIdea);
  tasksByIdeaRef.current = tasksByIdea;

  const latestIdeasRef = useRef(ideas);
  latestIdeasRef.current = ideas;

  const tRef = useRef(t);
  tRef.current = t;

  const sessionGenRef = useRef(0);
  const seqRef = useRef(1);

  useEffect(() => {
    sessionGenRef.current += 1;
    tasksByIdeaRef.current = {};
    setTasksByIdea({});
    setErrorsByIdea({});
    setCategoryOptionsByIdea({});
    setMindMapInsightsByIdea({});
    setMindMapFocusRequest(null);
    setValidationSubViewRequest(null);
  }, [sessionResetKey]);

  const clearIdeaError = useCallback((ideaId: string) => {
    setErrorsByIdea((prev) => {
      if (!(ideaId in prev)) return prev;
      const next = { ...prev };
      delete next[ideaId];
      return next;
    });
  }, []);

  const dismissCategoryOptions = useCallback((ideaId: string) => {
    setCategoryOptionsByIdea((prev) => {
      if (!prev[ideaId]) return prev;
      const next = { ...prev };
      delete next[ideaId];
      return next;
    });
  }, []);

  const getTaskForIdea = useCallback(
    (ideaId?: string | null): BackgroundAiTask | null => {
      if (!ideaId) return null;
      return tasksByIdea[ideaId] ?? null;
    },
    [tasksByIdea]
  );

  const isIdeaBusy = useCallback(
    (ideaId?: string | null): boolean => {
      if (!ideaId) return false;
      return Boolean(tasksByIdea[ideaId]);
    },
    [tasksByIdea]
  );

  const requestFocusMindMap = useCallback(
    (ideaId: string, tab: 'node' | 'ai', nodeId?: string) => {
      seqRef.current += 1;
      setMindMapFocusRequest({ ideaId, tab, nodeId, seq: seqRef.current });
      onNavigateToIdea(ideaId, 'mindmap');
    },
    [onNavigateToIdea]
  );

  const requestFocusValidation = useCallback(
    (ideaId: string, subView: 'skills' | 'qa' | 'report') => {
      seqRef.current += 1;
      setValidationSubViewRequest({ ideaId, subView, seq: seqRef.current });
      onNavigateToIdea(ideaId, 'validation');
    },
    [onNavigateToIdea]
  );

  const launchTask = useCallback(
    (
      taskMeta: Omit<BackgroundAiTask, 'id' | 'startedAt'>,
      work: () => Promise<{
        readyTitle?: string;
        onViewResult?: () => void;
      } | void>
    ): boolean => {
      if (tasksByIdeaRef.current[taskMeta.ideaId]) {
        return false;
      }

      const gen = sessionGenRef.current;
      const task: BackgroundAiTask = {
        ...taskMeta,
        id: createId('aitask'),
        startedAt: new Date().toISOString(),
      };

      tasksByIdeaRef.current = { ...tasksByIdeaRef.current, [task.ideaId]: task };
      setTasksByIdea((prev) => ({ ...prev, [task.ideaId]: task }));
      clearIdeaError(task.ideaId);

      void (async () => {
        try {
          const outcome = await work();
          if (sessionGenRef.current !== gen) return;

          const dict = tRef.current;
          const displayTitle = outcome?.readyTitle || task.ideaTitle;
          const readyMsg = dict.backgroundAi.readyToast[task.kind].replace('{title}', displayTitle);
          const viewAction =
            outcome?.onViewResult ?? (() => onNavigateToIdea(task.ideaId, task.section));

          notify(readyMsg, 'success', {
            durationMs: 6500,
            actionLabel: dict.backgroundAi.viewResult,
            onAction: viewAction,
          });
          sendBrowserReadyNotification(dict.brandName, readyMsg, viewAction);
        } catch (err) {
          if (sessionGenRef.current !== gen) return;
          const dict = tRef.current;
          const rawMsg = err instanceof Error ? err.message : 'AI request failed.';
          setErrorsByIdea((prev) => ({ ...prev, [task.ideaId]: rawMsg }));
          const failMsg = dict.backgroundAi.failedToast
            .replace('{title}', task.ideaTitle)
            .replace('{error}', rawMsg);
          notify(failMsg, 'error', { durationMs: 6500 });
        } finally {
          if (sessionGenRef.current === gen) {
            const nextMap = { ...tasksByIdeaRef.current };
            delete nextMap[task.ideaId];
            tasksByIdeaRef.current = nextMap;
            setTasksByIdea((prev) => {
              if (!(task.ideaId in prev)) return prev;
              const next = { ...prev };
              delete next[task.ideaId];
              return next;
            });
          }
        }
      })();

      return true;
    },
    [clearIdeaError, notify, onNavigateToIdea]
  );

  const runBootstrapNewIdea: AiTaskContextValue['runBootstrapNewIdea'] = useCallback(
    ({ idea, founderProfile, autoExpand, lang }) => {
      return launchTask(
        {
          ideaId: idea.id,
          ideaTitle: idea.title,
          kind: 'bootstrap-new-idea',
          subKey: 'bootstrap',
          section: 'mindmap',
        },
        async () => {
          if (autoExpand) {
            const result = await bootstrapMindMap(
              { title: idea.title, summary: idea.summary, targetMarket: idea.targetMarket },
              founderProfile,
              lang
            );
            const current = latestIdeasRef.current.find((i) => i.id === idea.id) || idea;
            const root =
              current.mindMap.nodes.find((n) => n.parentId === null) || current.mindMap.nodes[0];
            const { addedNodes, addedEdges } = root
              ? layoutChildNodes(
                  root,
                  current.mindMap.nodes,
                  (result.nodes || []).map((n) => ({ ...n, aiGenerated: true }))
                )
              : { addedNodes: [], addedEdges: [] };

            const requiredSkills: RequiredSkillItem[] = Array.isArray(result.requiredSkills)
              ? result.requiredSkills.map((s) => ({
                  id: createId('req'),
                  skill: s.skill,
                  category: s.category,
                  importance: s.importance,
                  whyNeeded: s.whyNeeded,
                  matchedWithProfile: s.matchedWithProfile,
                  userCompleted: Boolean(s.matchedWithProfile),
                }))
              : current.requiredSkills;

            await onApplyIdeaDirect({
              ...current,
              updatedAt: new Date().toISOString(),
              requiredSkills,
              mindMap: {
                nodes: [...current.mindMap.nodes, ...addedNodes],
                edges: [...current.mindMap.edges, ...addedEdges],
              },
            });
            setMindMapInsightsByIdea((prev) => ({
              ...prev,
              [idea.id]: tRef.current.mindMap.bootstrapInsight,
            }));
          } else {
            const skillRes = await generateRequiredSkills({
              idea: { title: idea.title, summary: idea.summary, targetMarket: idea.targetMarket },
              founderProfile,
              nodes: idea.mindMap.nodes,
              language: lang,
            });
            const current = latestIdeasRef.current.find((i) => i.id === idea.id) || idea;
            await onApplyIdeaDirect({
              ...current,
              updatedAt: new Date().toISOString(),
              requiredSkills: (skillRes.requiredSkills || []).map((s) => ({
                id: createId('req'),
                skill: s.skill,
                category: s.category,
                importance: s.importance,
                whyNeeded: s.whyNeeded,
                matchedWithProfile: s.matchedWithProfile,
                userCompleted: Boolean(s.matchedWithProfile),
              })),
            });
          }

          return {
            onViewResult: () => onNavigateToIdea(idea.id, autoExpand ? 'mindmap' : 'validation'),
          };
        }
      );
    },
    [launchTask, onApplyIdeaDirect, onNavigateToIdea]
  );

  const runBootstrapMindMap: AiTaskContextValue['runBootstrapMindMap'] = useCallback(
    ({ idea, founderProfile, lang }) => {
      return launchTask(
        {
          ideaId: idea.id,
          ideaTitle: idea.title,
          kind: 'bootstrap-map',
          subKey: 'bootstrap',
          section: 'mindmap',
        },
        async () => {
          const result = await bootstrapMindMap(
            { title: idea.title, summary: idea.summary, targetMarket: idea.targetMarket },
            founderProfile,
            lang
          );
          const current = latestIdeasRef.current.find((i) => i.id === idea.id) || idea;
          const root =
            current.mindMap.nodes.find((n) => n.parentId === null) || current.mindMap.nodes[0];
          if (!root) return;

          const { addedNodes, addedEdges } = layoutChildNodes(
            root,
            current.mindMap.nodes,
            (result.nodes || []).map((n) => ({ ...n, aiGenerated: true }))
          );

          const generatedSkills: RequiredSkillItem[] = Array.isArray(result.requiredSkills)
            ? result.requiredSkills.map((s) => ({
                id: createId('req'),
                skill: s.skill,
                category: s.category,
                importance: s.importance,
                whyNeeded: s.whyNeeded,
                matchedWithProfile: s.matchedWithProfile,
                userCompleted: Boolean(s.matchedWithProfile),
              }))
            : current.requiredSkills;

          await onApplyIdeaDirect({
            ...current,
            updatedAt: new Date().toISOString(),
            requiredSkills:
              current.requiredSkills && current.requiredSkills.length > 0
                ? current.requiredSkills
                : generatedSkills,
            mindMap: {
              nodes: [...current.mindMap.nodes, ...addedNodes],
              edges: [...current.mindMap.edges, ...addedEdges],
            },
          });

          setMindMapInsightsByIdea((prev) => ({
            ...prev,
            [idea.id]: tRef.current.mindMap.bootstrapInsight,
          }));

          return {
            onViewResult: () => onNavigateToIdea(idea.id, 'mindmap'),
          };
        }
      );
    },
    [launchTask, onApplyIdeaDirect, onNavigateToIdea]
  );

  const runExpandMindMapNode: AiTaskContextValue['runExpandMindMapNode'] = useCallback(
    ({ idea, founderProfile, selectedNode, action, customPrompt, lang }) => {
      return launchTask(
        {
          ideaId: idea.id,
          ideaTitle: idea.title,
          kind: 'expand-node',
          subKey: action,
          section: 'mindmap',
          nodeId: selectedNode.id,
        },
        async () => {
          const res = await expandMindMapNode({
            idea: { title: idea.title, summary: idea.summary, targetMarket: idea.targetMarket },
            founderProfile,
            selectedNode,
            allNodes: idea.mindMap.nodes,
            action,
            customPrompt: customPrompt?.trim() || undefined,
            language: lang,
          });

          const current = latestIdeasRef.current.find((i) => i.id === idea.id) || idea;
          const liveParent =
            current.mindMap.nodes.find((n) => n.id === selectedNode.id) || selectedNode;
          const { addedNodes, addedEdges } = layoutChildNodes(
            liveParent,
            current.mindMap.nodes,
            (res.children || []).map((c) => ({ ...c, aiGenerated: true }))
          );

          await onApplyIdeaDirect({
            ...current,
            updatedAt: new Date().toISOString(),
            mindMap: {
              nodes: [...current.mindMap.nodes, ...addedNodes],
              edges: [...current.mindMap.edges, ...addedEdges],
            },
          });

          if (res.strategicInsight) {
            setMindMapInsightsByIdea((prev) => ({
              ...prev,
              [idea.id]: res.strategicInsight,
            }));
          }

          return {
            onViewResult: () => requestFocusMindMap(idea.id, 'ai', liveParent.id),
          };
        }
      );
    },
    [launchTask, onApplyIdeaDirect, requestFocusMindMap]
  );

  const runGenerateCategoryOptions: AiTaskContextValue['runGenerateCategoryOptions'] = useCallback(
    ({ idea, founderProfile, selectedNode, category, lang }) => {
      return launchTask(
        {
          ideaId: idea.id,
          ideaTitle: idea.title,
          kind: 'category-options',
          subKey: `cat:${category}`,
          section: 'mindmap',
          nodeId: selectedNode.id,
        },
        async () => {
          const res = await generateCategoryOptions({
            idea: { title: idea.title, summary: idea.summary, targetMarket: idea.targetMarket },
            founderProfile,
            selectedNode,
            allNodes: idea.mindMap.nodes,
            category,
            language: lang,
          });

          const candidates: CategoryOptionCandidate[] = (res.options || []).map((opt, idx) => ({
            id: `opt_${Date.now()}_${idx}`,
            label: opt.label,
            details: opt.details,
            category,
          }));

          setCategoryOptionsByIdea((prev) => ({
            ...prev,
            [idea.id]: {
              targetNodeId: selectedNode.id,
              category,
              options: candidates,
              strategicInsight: res.strategicInsight || null,
            },
          }));

          if (res.strategicInsight) {
            setMindMapInsightsByIdea((prev) => ({
              ...prev,
              [idea.id]: res.strategicInsight,
            }));
          }

          return {
            onViewResult: () => requestFocusMindMap(idea.id, 'ai', selectedNode.id),
          };
        }
      );
    },
    [launchTask, requestFocusMindMap]
  );

  const runGenerateRequiredSkills: AiTaskContextValue['runGenerateRequiredSkills'] = useCallback(
    ({ idea, founderProfile, lang }) => {
      return launchTask(
        {
          ideaId: idea.id,
          ideaTitle: idea.title,
          kind: 'required-skills',
          subKey: 'skills',
          section: 'validation',
        },
        async () => {
          const res = await generateRequiredSkills({
            idea: { title: idea.title, summary: idea.summary, targetMarket: idea.targetMarket },
            founderProfile,
            nodes: idea.mindMap.nodes,
            language: lang,
          });

          const current = latestIdeasRef.current.find((i) => i.id === idea.id) || idea;
          const existingByLower = new Map(
            (current.requiredSkills || []).map((s) => [s.skill.toLowerCase(), s.userCompleted])
          );

          const nextSkills: RequiredSkillItem[] = (res.requiredSkills || []).map((item) => {
            const prevDone = existingByLower.get(item.skill.toLowerCase());
            return {
              id: createId('req'),
              skill: item.skill,
              category: item.category,
              importance: item.importance,
              whyNeeded: item.whyNeeded,
              matchedWithProfile: item.matchedWithProfile,
              userCompleted: prevDone !== undefined ? prevDone : Boolean(item.matchedWithProfile),
            };
          });

          await onApplyIdeaDirect({
            ...current,
            requiredSkills: nextSkills,
            updatedAt: new Date().toISOString(),
          });

          return {
            onViewResult: () => requestFocusValidation(idea.id, 'skills'),
          };
        }
      );
    },
    [launchTask, onApplyIdeaDirect, requestFocusValidation]
  );

  const runGenerateValidationQuestions: AiTaskContextValue['runGenerateValidationQuestions'] =
    useCallback(
      ({ idea, founderProfile, lang }) => {
        return launchTask(
          {
            ideaId: idea.id,
            ideaTitle: idea.title,
            kind: 'validation-questions',
            subKey: 'questions',
            section: 'validation',
          },
          async () => {
            const res = await generateValidationQuestions({
              idea: { title: idea.title, summary: idea.summary, targetMarket: idea.targetMarket },
              founderProfile,
              nodes: idea.mindMap.nodes,
              requiredSkills: idea.requiredSkills || [],
              existingQuestions: idea.qaSession.questions,
              language: lang,
            });

            const newQuestions = (res.questions || []).map((q) => ({
              id: createId('q'),
              question: q.question,
              rationale: q.rationale,
              category: q.category,
              suggestedOptions: q.suggestedOptions || [],
              answer: '',
            }));

            const current = latestIdeasRef.current.find((i) => i.id === idea.id) || idea;
            await onApplyIdeaDirect({
              ...current,
              updatedAt: new Date().toISOString(),
              qaSession: {
                questions: [...current.qaSession.questions, ...newQuestions],
              },
            });

            return {
              onViewResult: () => requestFocusValidation(idea.id, 'qa'),
            };
          }
        );
      },
      [launchTask, onApplyIdeaDirect, requestFocusValidation]
    );

  const runCompileValidationReport: AiTaskContextValue['runCompileValidationReport'] = useCallback(
    ({ idea, founderProfile, lang }) => {
      return launchTask(
        {
          ideaId: idea.id,
          ideaTitle: idea.title,
          kind: 'compile-report',
          subKey: 'report',
          section: 'validation',
        },
        async () => {
          const res = await compileValidationReport({
            idea: { title: idea.title, summary: idea.summary, targetMarket: idea.targetMarket },
            founderProfile,
            nodes: idea.mindMap.nodes,
            requiredSkills: idea.requiredSkills || [],
            questions: idea.qaSession.questions,
            language: lang,
          });

          const current = latestIdeasRef.current.find((i) => i.id === idea.id) || idea;
          await onApplyIdeaDirect({
            ...current,
            updatedAt: new Date().toISOString(),
            validationReport: {
              ...res,
              generatedAt: new Date().toISOString(),
            },
          });

          return {
            onViewResult: () => requestFocusValidation(idea.id, 'report'),
          };
        }
      );
    },
    [launchTask, onApplyIdeaDirect, requestFocusValidation]
  );

  const runApplyPivot: AiTaskContextValue['runApplyPivot'] = useCallback(
    ({ idea, founderProfile, pivotDirection, mode, lang }) => {
      return launchTask(
        {
          ideaId: idea.id,
          ideaTitle: idea.title,
          kind: mode === 'new' ? 'pivot-new' : 'pivot-update',
          subKey: `pivot:${mode}`,
          section: mode === 'new' ? 'mindmap' : 'mindmap',
        },
        async () => {
          const res = await applyPivotToIdea({
            idea: { title: idea.title, summary: idea.summary, targetMarket: idea.targetMarket },
            founderProfile,
            nodes: idea.mindMap.nodes,
            requiredSkills: idea.requiredSkills || [],
            questions: idea.qaSession.questions,
            validationReport: idea.validationReport,
            pivotDirection: pivotDirection.trim(),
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
            ? `${res.pivotRationale}${
                idea.validationReport ? ` (Prior score: ${idea.validationReport.overallScore}/100)` : ''
              }`
            : pivotDirection.trim();

          if (mode === 'new') {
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

            const saved = await onCreateIdeaDirect(newPivotedIdea);
            return {
              readyTitle: saved.title,
              onViewResult: () => onNavigateToIdea(saved.id, 'mindmap'),
            };
          } else {
            const current = latestIdeasRef.current.find((i) => i.id === idea.id) || idea;
            const updatedIdea: IdeaRecord = {
              ...current,
              title: baseRecord.title,
              summary: baseRecord.summary,
              targetMarket: baseRecord.targetMarket,
              updatedAt: new Date().toISOString(),
              userPreference: 'unmarked',
              userNotes: current.userNotes.trim()
                ? `${pivotNote}\n\n---\n${current.userNotes}`
                : pivotNote,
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

            await onApplyIdeaDirect(updatedIdea);
            return {
              readyTitle: updatedIdea.title,
              onViewResult: () => onNavigateToIdea(updatedIdea.id, 'mindmap'),
            };
          }
        }
      );
    },
    [launchTask, onApplyIdeaDirect, onCreateIdeaDirect, onNavigateToIdea]
  );

  const runGenerateLeanCanvas: AiTaskContextValue['runGenerateLeanCanvas'] = useCallback(
    ({ idea, founderProfile, refineInstruction, lang }) => {
      return launchTask(
        {
          ideaId: idea.id,
          ideaTitle: idea.title,
          kind: 'lean-canvas',
          subKey: refineInstruction ? 'refine' : 'generate',
          section: 'canvas',
        },
        async () => {
          const res = await generateLeanCanvas({
            idea: { title: idea.title, summary: idea.summary, targetMarket: idea.targetMarket },
            founderProfile,
            nodes: idea.mindMap.nodes,
            requiredSkills: idea.requiredSkills || [],
            validationReport: idea.validationReport,
            currentCanvas: refineInstruction ? idea.leanCanvas : undefined,
            refineInstruction,
            language: lang,
          });

          const current = latestIdeasRef.current.find((i) => i.id === idea.id) || idea;
          await onApplyIdeaDirect({
            ...current,
            updatedAt: new Date().toISOString(),
            leanCanvas: {
              ...res,
              generatedAt: new Date().toISOString(),
            },
          });

          return {
            onViewResult: () => onNavigateToIdea(idea.id, 'canvas'),
          };
        }
      );
    },
    [launchTask, onApplyIdeaDirect, onNavigateToIdea]
  );

  const runSendChatMessage: AiTaskContextValue['runSendChatMessage'] = useCallback(
    ({ idea, founderProfile, historyBeforeUserMsg, nextHistoryWithUserMsg, message, lang }) => {
      return launchTask(
        {
          ideaId: idea.id,
          ideaTitle: idea.title,
          kind: 'chat',
          subKey: 'chat',
          section: 'chat',
        },
        async () => {
          const res = await sendIdeaChatMessage({
            idea: { title: idea.title, summary: idea.summary, targetMarket: idea.targetMarket },
            founderProfile,
            nodes: idea.mindMap.nodes,
            requiredSkills: idea.requiredSkills || [],
            validationReport: idea.validationReport,
            leanCanvas: idea.leanCanvas,
            history: historyBeforeUserMsg,
            message,
            language: lang,
          });

          const modelMsg: IdeaChatMessage = {
            id: createId('msg'),
            role: 'model',
            text: res.reply,
            suggestedBranches: res.suggestedBranches || [],
            createdAt: new Date().toISOString(),
          };

          const current = latestIdeasRef.current.find((i) => i.id === idea.id) || idea;
          const baseHistory =
            current.chatHistory && current.chatHistory.length >= nextHistoryWithUserMsg.length
              ? current.chatHistory
              : nextHistoryWithUserMsg;

          await onApplyIdeaDirect({
            ...current,
            chatHistory: [...baseHistory, modelMsg],
            updatedAt: new Date().toISOString(),
          });

          return {
            onViewResult: () => onNavigateToIdea(idea.id, 'chat'),
          };
        }
      );
    },
    [launchTask, onApplyIdeaDirect, onNavigateToIdea]
  );

  const activeTasks = useMemo(() => Object.values(tasksByIdea), [tasksByIdea]);
  const hasAnyActiveTask = activeTasks.length > 0;

  const value = useMemo<AiTaskContextValue>(
    () => ({
      activeTasks,
      hasAnyActiveTask,
      getTaskForIdea,
      isIdeaBusy,
      errorsByIdea,
      clearIdeaError,
      categoryOptionsByIdea,
      dismissCategoryOptions,
      mindMapInsightsByIdea,
      mindMapFocusRequest,
      validationSubViewRequest,
      runBootstrapNewIdea,
      runBootstrapMindMap,
      runExpandMindMapNode,
      runGenerateCategoryOptions,
      runGenerateRequiredSkills,
      runGenerateValidationQuestions,
      runCompileValidationReport,
      runApplyPivot,
      runGenerateLeanCanvas,
      runSendChatMessage,
    }),
    [
      activeTasks,
      hasAnyActiveTask,
      getTaskForIdea,
      isIdeaBusy,
      errorsByIdea,
      clearIdeaError,
      categoryOptionsByIdea,
      dismissCategoryOptions,
      mindMapInsightsByIdea,
      mindMapFocusRequest,
      validationSubViewRequest,
      runBootstrapNewIdea,
      runBootstrapMindMap,
      runExpandMindMapNode,
      runGenerateCategoryOptions,
      runGenerateRequiredSkills,
      runGenerateValidationQuestions,
      runCompileValidationReport,
      runApplyPivot,
      runGenerateLeanCanvas,
      runSendChatMessage,
    ]
  );

  return <AiTaskContext.Provider value={value}>{children}</AiTaskContext.Provider>;
};

export function useAiTasks(): AiTaskContextValue {
  const ctx = useContext(AiTaskContext);
  if (!ctx) {
    throw new Error('useAiTasks must be used inside AiTaskProvider');
  }
  return ctx;
}
