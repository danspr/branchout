import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckSquare,
  Compass,
  DollarSign,
  Edit3,
  Filter,
  GitBranch,
  Layers,
  List,
  Loader2,
  Maximize2,
  Plus,
  Send,
  Sparkles,
  Square,
  Trash2,
  Wrench,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { bootstrapMindMap, expandMindMapNode, generateCategoryOptions } from '../api';
import { useI18n } from '../i18n';
import { createId, layoutChildNodes } from '../storage';
import type { FounderProfile, IdeaRecord, MindMapNode, NodeCategory, RequiredSkillItem } from '../types';
import { ConfirmDialog } from './ConfirmDialog';
import { InfoButton } from './InfoButton';
import { useToast } from './ToastContext';

const CATEGORY_META: Record<
  NodeCategory,
  { border: string; bg: string; text: string; edgeColor: string }
> = {
  core: {
    border: 'border-slate-900',
    bg: 'bg-slate-900 text-white',
    text: 'text-blue-300',
    edgeColor: '#64748B',
  },
  skill_leverage: {
    border: 'border-blue-300',
    bg: 'bg-white text-slate-900',
    text: 'text-blue-700',
    edgeColor: '#2563EB',
  },
  strategy: {
    border: 'border-slate-300',
    bg: 'bg-white text-slate-900',
    text: 'text-slate-700',
    edgeColor: '#475569',
  },
  channel: {
    border: 'border-cyan-300',
    bg: 'bg-white text-slate-900',
    text: 'text-cyan-700',
    edgeColor: '#0891B2',
  },
  monetization: {
    border: 'border-emerald-300',
    bg: 'bg-white text-slate-900',
    text: 'text-emerald-700',
    edgeColor: '#059669',
  },
  pivot: {
    border: 'border-violet-300',
    bg: 'bg-white text-slate-900',
    text: 'text-violet-700',
    edgeColor: '#7C3AED',
  },
  risk: {
    border: 'border-amber-300',
    bg: 'bg-white text-slate-900',
    text: 'text-amber-700',
    edgeColor: '#D97706',
  },
};

const BRANCH_CATEGORIES: Exclude<NodeCategory, 'core'>[] = [
  'skill_leverage',
  'strategy',
  'channel',
  'monetization',
  'pivot',
  'risk',
];

const ALL_CATEGORIES: NodeCategory[] = ['core', ...BRANCH_CATEGORIES];

interface CategoryOptionCandidate {
  id: string;
  label: string;
  details: string;
  category: Exclude<NodeCategory, 'core'>;
}

interface MindMapWorkspaceProps {
  idea: IdeaRecord | null;
  founderProfile: FounderProfile;
  initialMobileView?: 'canvas' | 'list';
  onUpdateIdea: (updated: IdeaRecord) => void;
  onNewIdea: () => void;
  onBackHome: () => void;
  onProceedToValidation: () => void;
}

export const MindMapWorkspace: React.FC<MindMapWorkspaceProps> = ({
  idea,
  founderProfile,
  initialMobileView = 'canvas',
  onUpdateIdea,
  onNewIdea,
  onBackHome,
  onProceedToValidation,
}) => {
  const { lang, t } = useI18n();
  const { notify } = useToast();
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0.95);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [customPrompt, setCustomPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [lastInsight, setLastInsight] = useState<string | null>(null);
  const [showInspectorMobile, setShowInspectorMobile] = useState(false);
  const [showMobileToolsSheet, setShowMobileToolsSheet] = useState(false);
  const [mobileView, setMobileView] = useState<'canvas' | 'list'>(initialMobileView);

  // Category filter state
  const [categoryFilter, setCategoryFilter] = useState<'all' | NodeCategory>('all');

  // Separated Inspector state: 'node' (Preview by default, Edit on button click) vs 'ai' (Prompt AI & Quick Actions)
  const [inspectorTab, setInspectorTab] = useState<'node' | 'ai'>('node');
  const [isEditingNode, setIsEditingNode] = useState(false);

  // Category Option Picker state inside Prompt AI
  const [activeOptionCategory, setActiveOptionCategory] = useState<Exclude<NodeCategory, 'core'> | null>(null);
  const [categoryOptions, setCategoryOptions] = useState<CategoryOptionCandidate[]>([]);
  const [selectedOptionIds, setSelectedOptionIds] = useState<Set<string>>(new Set());

  // Explicit Save draft state for Node Edit mode
  const [draftLabel, setDraftLabel] = useState('');
  const [draftCategory, setDraftCategory] = useState<NodeCategory>('strategy');
  const [draftDetails, setDraftDetails] = useState('');

  // Temporary drag position during canvas node drag (commit on pointerUp)
  const [draggingPos, setDraggingPos] = useState<{
    nodeId: string;
    x: number;
    y: number;
  } | null>(null);

  // Delete branch confirmation
  const [deleteBranchTarget, setDeleteBranchTarget] = useState<MindMapNode | null>(null);

  useEffect(() => {
    setMobileView(initialMobileView);
  }, [initialMobileView]);

  // Pointer drag state for nodes & canvas panning
  const dragRef = useRef<{
    type: 'node' | 'pan';
    nodeId?: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    if (!idea) {
      setSelectedNodeId(null);
      return;
    }
    const exists = idea.mindMap.nodes.some((n) => n.id === selectedNodeId);
    if (!exists) {
      const root = idea.mindMap.nodes.find((n) => n.parentId === null) || idea.mindMap.nodes[0];
      setSelectedNodeId(root?.id ?? null);
    }
  }, [idea, selectedNodeId]);

  const visibleNodes = useMemo(() => {
    if (!idea) return [];
    if (categoryFilter === 'all') return idea.mindMap.nodes;
    return idea.mindMap.nodes.filter((n) => n.category === categoryFilter);
  }, [idea, categoryFilter]);

  const visibleNodeIdSet = useMemo(
    () => new Set(visibleNodes.map((n) => n.id)),
    [visibleNodes]
  );

  const visibleEdges = useMemo(() => {
    if (!idea) return [];
    return idea.mindMap.edges.filter(
      (edge) => visibleNodeIdSet.has(edge.sourceId) && visibleNodeIdSet.has(edge.targetId)
    );
  }, [idea, visibleNodeIdSet]);

  const categoryCounts = useMemo(() => {
    const counts: Record<NodeCategory, number> = {
      core: 0,
      skill_leverage: 0,
      strategy: 0,
      channel: 0,
      monetization: 0,
      pivot: 0,
      risk: 0,
    };
    if (!idea) return counts;
    for (const node of idea.mindMap.nodes) {
      counts[node.category] = (counts[node.category] || 0) + 1;
    }
    return counts;
  }, [idea]);

  const selectedNode = useMemo(() => {
    if (!idea || !selectedNodeId) return null;
    return idea.mindMap.nodes.find((n) => n.id === selectedNodeId) ?? null;
  }, [idea, selectedNodeId]);

  const selectedParentNode = useMemo(() => {
    if (!idea || !selectedNode?.parentId) return null;
    return idea.mindMap.nodes.find((n) => n.id === selectedNode.parentId) ?? null;
  }, [idea, selectedNode]);

  // Reset to Preview mode whenever switching selected node
  useEffect(() => {
    if (!selectedNode) {
      setDraftLabel('');
      setDraftCategory('strategy');
      setDraftDetails('');
      setIsEditingNode(false);
      return;
    }
    setDraftLabel(selectedNode.label);
    setDraftCategory(selectedNode.category);
    setDraftDetails(selectedNode.details);
    setIsEditingNode(false);
    setCategoryOptions([]);
    setSelectedOptionIds(new Set());
    setActiveOptionCategory(null);
  }, [selectedNode?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const isNodeDirty = Boolean(
    selectedNode &&
      (draftLabel !== selectedNode.label ||
        draftCategory !== selectedNode.category ||
        draftDetails !== selectedNode.details)
  );

  const fitNodesToView = useCallback(
    (nodesToFit: MindMapNode[]) => {
      if (!containerRef.current || nodesToFit.length === 0) return;
      const rect = containerRef.current.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20) return;

      const xs = nodesToFit.map((n) => n.x);
      const ys = nodesToFit.map((n) => n.y);
      const minX = Math.min(...xs) - 140;
      const maxX = Math.max(...xs) + 140;
      const minY = Math.min(...ys) - 90;
      const maxY = Math.max(...ys) + 90;

      const mapW = Math.max(300, maxX - minX);
      const mapH = Math.max(240, maxY - minY);
      const nextZoom = Math.max(
        0.4,
        Math.min(1.25, Math.min(rect.width / mapW, rect.height / mapH) * 0.88)
      );
      const centerX = (minX + maxX) / 2;
      const centerY = (minY + maxY) / 2;

      setZoom(Number(nextZoom.toFixed(2)));
      setPan({
        x: Math.round(rect.width / 2 - centerX * nextZoom),
        y: Math.round(rect.height / 2 - centerY * nextZoom),
      });
    },
    []
  );

  const fitToView = useCallback(() => {
    if (!idea) return;
    const targets = visibleNodes.length > 0 ? visibleNodes : idea.mindMap.nodes;
    fitNodesToView(targets);
  }, [idea, visibleNodes, fitNodesToView]);

  const applyZoom = useCallback(
    (nextZoomRaw: number) => {
      const nextZoom = Math.max(0.4, Math.min(1.6, Number(nextZoomRaw.toFixed(2))));
      const el = containerRef.current;
      if (!el) {
        setZoom(nextZoom);
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20) {
        setZoom(nextZoom);
        return;
      }
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      setPan((prevPan) => {
        const worldX = (cx - prevPan.x) / zoom;
        const worldY = (cy - prevPan.y) / zoom;
        return {
          x: Math.round(cx - worldX * nextZoom),
          y: Math.round(cy - worldY * nextZoom),
        };
      });
      setZoom(nextZoom);
    },
    [zoom]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fitToView();
    }, 60);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idea?.id]);

  // Refit when switching back to canvas on mobile or changing category filter
  useEffect(() => {
    if (mobileView !== 'canvas') return;
    const timer = window.setTimeout(() => {
      fitToView();
    }, 50);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mobileView, categoryFilter]);

  // Keep selection visible when filtering categories
  const handleSelectCategoryFilter = (cat: 'all' | NodeCategory) => {
    setCategoryFilter(cat);
    if (!idea) return;
    const filtered =
      cat === 'all' ? idea.mindMap.nodes : idea.mindMap.nodes.filter((n) => n.category === cat);
    if (filtered.length > 0 && !filtered.some((n) => n.id === selectedNodeId)) {
      setSelectedNodeId(filtered[0].id);
    }
  };

  if (!idea) {
    return (
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-16 text-center">
        <div className="rounded-xl border border-slate-200 bg-white p-8 sm:p-12">
          <Compass className="w-10 h-10 text-blue-600 mx-auto mb-4" />
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">{t.mindMap.emptyTitle}</h2>
          <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
            {t.mindMap.emptyDesc}
          </p>
          <button
            type="button"
            onClick={onNewIdea}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            <span>{t.mindMap.createNewIdea}</span>
          </button>
        </div>
      </div>
    );
  }

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (
      target.closest(
        '[data-mindmap-node="true"], [data-canvas-control="true"], button, a, input, select, textarea'
      )
    ) {
      return;
    }
    dragRef.current = {
      type: 'pan',
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
      moved: false,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore pointer capture failures
    }
  };

  const handleNodePointerDown = (e: React.PointerEvent<HTMLDivElement>, node: MindMapNode) => {
    e.stopPropagation();
    dragRef.current = {
      type: 'node',
      nodeId: node.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: node.x,
      origY: node.y,
      moved: false,
    };
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore pointer capture failures
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.hypot(dx, dy) > 4) {
      drag.moved = true;
    }

    if (drag.type === 'pan') {
      setPan({ x: drag.origX + dx, y: drag.origY + dy });
    } else if (drag.type === 'node' && drag.nodeId && drag.moved) {
      const nextX = Math.round(drag.origX + dx / zoom);
      const nextY = Math.round(drag.origY + dy / zoom);
      setDraggingPos({ nodeId: drag.nodeId, x: nextX, y: nextY });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (drag.type === 'node' && drag.nodeId) {
      if (!drag.moved) {
        setSelectedNodeId(drag.nodeId);
        setInspectorTab('node');
        setIsEditingNode(false);
        setShowInspectorMobile(true);
      } else if (draggingPos && draggingPos.nodeId === drag.nodeId) {
        onUpdateIdea({
          ...idea,
          updatedAt: new Date().toISOString(),
          mindMap: {
            ...idea.mindMap,
            nodes: idea.mindMap.nodes.map((n) =>
              n.id === drag.nodeId ? { ...n, x: draggingPos.x, y: draggingPos.y } : n
            ),
          },
        });
      }
    }
    setDraggingPos(null);
    dragRef.current = null;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleBootstrapMap = async () => {
    const root = idea.mindMap.nodes.find((n) => n.parentId === null) || idea.mindMap.nodes[0];
    if (!root) return;
    setAiError(null);
    setAiLoading('bootstrap');
    try {
      const result = await bootstrapMindMap(
        { title: idea.title, summary: idea.summary, targetMarket: idea.targetMarket },
        founderProfile,
        lang
      );
      const { addedNodes, addedEdges } = layoutChildNodes(
        root,
        idea.mindMap.nodes,
        result.nodes.map((n) => ({ ...n, aiGenerated: true }))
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
        : idea.requiredSkills;

      onUpdateIdea({
        ...idea,
        updatedAt: new Date().toISOString(),
        requiredSkills:
          idea.requiredSkills && idea.requiredSkills.length > 0
            ? idea.requiredSkills
            : generatedSkills,
        mindMap: {
          nodes: [...idea.mindMap.nodes, ...addedNodes],
          edges: [...idea.mindMap.edges, ...addedEdges],
        },
      });
      setCategoryFilter('all');
      setLastInsight(t.mindMap.bootstrapInsight);
      notify(t.toast.autoMapDone);
      window.setTimeout(fitToView, 80);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate mind map branches.';
      setAiError(msg);
      notify(msg, 'error');
    } finally {
      setAiLoading(null);
    }
  };

  const handleExpandAction = async (
    action: 'expand' | 'leverage_skills' | 'pivot' | 'stress_test' | 'custom'
  ) => {
    if (!selectedNode) return;
    if (action === 'custom' && !customPrompt.trim()) return;

    const effectiveNode: MindMapNode = {
      ...selectedNode,
      label: draftLabel.trim() || selectedNode.label,
      category: selectedNode.parentId === null ? selectedNode.category : draftCategory,
      details: draftDetails,
    };

    setAiError(null);
    setAiLoading(action);
    try {
      const res = await expandMindMapNode({
        idea: { title: idea.title, summary: idea.summary, targetMarket: idea.targetMarket },
        founderProfile,
        selectedNode: effectiveNode,
        allNodes: idea.mindMap.nodes,
        action,
        customPrompt: customPrompt.trim() || undefined,
        language: lang,
      });

      const { addedNodes, addedEdges } = layoutChildNodes(
        effectiveNode,
        idea.mindMap.nodes,
        res.children.map((c) => ({ ...c, aiGenerated: true }))
      );

      onUpdateIdea({
        ...idea,
        updatedAt: new Date().toISOString(),
        mindMap: {
          nodes: [...idea.mindMap.nodes, ...addedNodes],
          edges: [...idea.mindMap.edges, ...addedEdges],
        },
      });

      if (categoryFilter !== 'all') {
        setCategoryFilter('all');
      }
      setLastInsight(res.strategicInsight);
      if (action === 'custom') setCustomPrompt('');
      notify(t.toast.nodeExpanded);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini expansion failed.';
      setAiError(msg);
      notify(msg, 'error');
    } finally {
      setAiLoading(null);
    }
  };

  const handleGenerateCategoryOptions = async (cat: Exclude<NodeCategory, 'core'>) => {
    if (!selectedNode) return;
    setAiError(null);
    setActiveOptionCategory(cat);
    setAiLoading(`cat:${cat}`);
    try {
      const res = await generateCategoryOptions({
        idea: { title: idea.title, summary: idea.summary, targetMarket: idea.targetMarket },
        founderProfile,
        selectedNode,
        allNodes: idea.mindMap.nodes,
        category: cat,
        language: lang,
      });

      const candidates: CategoryOptionCandidate[] = (res.options || []).map((opt, idx) => ({
        id: `opt_${Date.now()}_${idx}`,
        label: opt.label,
        details: opt.details,
        category: cat,
      }));
      setCategoryOptions(candidates);
      setSelectedOptionIds(new Set(candidates.slice(0, 1).map((c) => c.id)));
      if (res.strategicInsight) {
        setLastInsight(res.strategicInsight);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate category options.';
      setAiError(msg);
      notify(msg, 'error');
    } finally {
      setAiLoading(null);
    }
  };

  const toggleOptionSelected = (optId: string) => {
    setSelectedOptionIds((prev) => {
      const next = new Set(prev);
      if (next.has(optId)) {
        next.delete(optId);
      } else {
        next.add(optId);
      }
      return next;
    });
  };

  const handleAddSelectedCategoryOptions = () => {
    if (!selectedNode || selectedOptionIds.size === 0) return;
    const chosen = categoryOptions.filter((opt) => selectedOptionIds.has(opt.id));
    if (chosen.length === 0) return;

    const { addedNodes, addedEdges } = layoutChildNodes(
      selectedNode,
      idea.mindMap.nodes,
      chosen.map((opt) => ({
        label: opt.label,
        details: opt.details,
        category: opt.category,
        aiGenerated: true,
      }))
    );

    onUpdateIdea({
      ...idea,
      updatedAt: new Date().toISOString(),
      mindMap: {
        nodes: [...idea.mindMap.nodes, ...addedNodes],
        edges: [...idea.mindMap.edges, ...addedEdges],
      },
    });

    if (categoryFilter !== 'all' && activeOptionCategory && categoryFilter !== activeOptionCategory) {
      setCategoryFilter('all');
    }

    setCategoryOptions([]);
    setSelectedOptionIds(new Set());
    setActiveOptionCategory(null);
    notify(t.toast.categoryOptionsAdded);
  };

  const handleAddManualChild = () => {
    if (!selectedNode) return;
    const defaultChildCategory: Exclude<NodeCategory, 'core'> =
      selectedNode.category === 'core' ? 'strategy' : selectedNode.category;
    const { addedNodes, addedEdges } = layoutChildNodes(selectedNode, idea.mindMap.nodes, [
      {
        label: t.mindMap.newNoteLabel,
        details: t.mindMap.newNoteDetails,
        category: defaultChildCategory,
        aiGenerated: false,
      },
    ]);
    onUpdateIdea({
      ...idea,
      updatedAt: new Date().toISOString(),
      mindMap: {
        nodes: [...idea.mindMap.nodes, ...addedNodes],
        edges: [...idea.mindMap.edges, ...addedEdges],
      },
    });
    if (categoryFilter !== 'all' && categoryFilter !== defaultChildCategory) {
      setCategoryFilter('all');
    }
    if (addedNodes[0]) {
      setSelectedNodeId(addedNodes[0].id);
      setInspectorTab('node');
      window.setTimeout(() => setIsEditingNode(true), 0);
    }
    notify(t.toast.childAdded);
  };

  const handleSaveNode = () => {
    if (!selectedNode) return;
    const cleanLabel = draftLabel.trim() || selectedNode.label;
    onUpdateIdea({
      ...idea,
      updatedAt: new Date().toISOString(),
      mindMap: {
        ...idea.mindMap,
        nodes: idea.mindMap.nodes.map((n) =>
          n.id === selectedNode.id
            ? {
                ...n,
                label: cleanLabel,
                category: n.parentId === null ? n.category : draftCategory,
                details: draftDetails,
              }
            : n
        ),
      },
    });
    setDraftLabel(cleanLabel);
    setIsEditingNode(false);
    notify(t.toast.nodeSaved);
  };

  const handleCancelEdit = () => {
    if (selectedNode) {
      setDraftLabel(selectedNode.label);
      setDraftCategory(selectedNode.category);
      setDraftDetails(selectedNode.details);
    }
    setIsEditingNode(false);
  };

  const handleConfirmDeleteBranch = () => {
    if (!deleteBranchTarget) return;
    const targetId = deleteBranchTarget.id;
    const node = idea.mindMap.nodes.find((n) => n.id === targetId);
    if (!node || node.parentId === null) {
      setDeleteBranchTarget(null);
      return;
    }

    const toRemove = new Set<string>([targetId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const n of idea.mindMap.nodes) {
        if (n.parentId && toRemove.has(n.parentId) && !toRemove.has(n.id)) {
          toRemove.add(n.id);
          changed = true;
        }
      }
    }

    const remainingNodes = idea.mindMap.nodes.filter((n) => !toRemove.has(n.id));
    const remainingEdges = idea.mindMap.edges.filter(
      (edge) => !toRemove.has(edge.sourceId) && !toRemove.has(edge.targetId)
    );
    const root = remainingNodes.find((n) => n.parentId === null) || remainingNodes[0];

    onUpdateIdea({
      ...idea,
      updatedAt: new Date().toISOString(),
      mindMap: { nodes: remainingNodes, edges: remainingEdges },
    });
    setSelectedNodeId(root?.id ?? null);
    setDeleteBranchTarget(null);
    setShowInspectorMobile(false);
    notify(t.toast.branchDeleted);
  };

  const getNodeCoords = (node: MindMapNode) => {
    if (draggingPos && draggingPos.nodeId === node.id) {
      return { x: draggingPos.x, y: draggingPos.y };
    }
    return { x: node.x, y: node.y };
  };

  const inspectorBody = selectedNode ? (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 shrink-0">
        <div className="min-w-0">
          <span className={`text-xs font-medium ${CATEGORY_META[selectedNode.category].text}`}>
            {t.mindMap.categories[selectedNode.category]}
          </span>
          <h3 className="text-base font-semibold text-slate-900 leading-snug truncate">
            {selectedNode.label}
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setShowInspectorMobile(false)}
          className="lg:hidden p-2 -mr-2 text-slate-500 hover:text-slate-900 min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
          aria-label={t.newIdea.closeModal}
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Separated Mode Switcher: Node Preview/Edit vs Prompt AI Quick Actions */}
      <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 shrink-0">
        <button
          type="button"
          onClick={() => setInspectorTab('node')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors min-h-[38px] ${
            inspectorTab === 'node'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Layers className="w-3.5 h-3.5 shrink-0" />
          <span>{t.mindMap.nodeTab}</span>
        </button>
        <button
          type="button"
          onClick={() => setInspectorTab('ai')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors min-h-[38px] ${
            inspectorTab === 'ai'
              ? 'bg-white text-blue-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>{t.mindMap.promptAiTab}</span>
        </button>
      </div>

      {/* Body */}
      <div className="mt-4 space-y-4 overflow-y-auto overscroll-contain flex-1 pr-0.5">
        {inspectorTab === 'node' ? (
          isEditingNode ? (
            /* EDIT MODE */
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1">
                  <label htmlFor="node-label" className="block text-xs font-semibold text-slate-700">
                    {t.mindMap.nodeTitle}
                  </label>
                  <InfoButton info={t.info.items.mindMapNodeFields} tone="subtle" />
                </span>
                {isNodeDirty && (
                  <span className="text-[11px] font-semibold text-amber-700">
                    {t.common.unsavedChanges}
                  </span>
                )}
              </div>

              <input
                id="node-label"
                type="text"
                autoFocus
                value={draftLabel}
                onChange={(e) => setDraftLabel(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none min-h-[42px]"
              />

              {selectedNode.parentId !== null && (
                <div>
                  <label htmlFor="node-cat" className="block text-xs font-semibold text-slate-700 mb-1">
                    {t.mindMap.branchType}
                  </label>
                  <select
                    id="node-cat"
                    value={draftCategory}
                    onChange={(e) => setDraftCategory(e.target.value as NodeCategory)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none min-h-[42px]"
                  >
                    {BRANCH_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {t.mindMap.categories[cat]}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="node-details" className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.mindMap.detailsNotes}
                </label>
                <textarea
                  id="node-details"
                  rows={5}
                  value={draftDetails}
                  onChange={(e) => setDraftDetails(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors min-h-[44px]"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleSaveNode}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors min-h-[44px]"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{t.mindMap.saveNode}</span>
                </button>
              </div>
            </div>
          ) : (
            /* PREVIEW MODE (Default when clicking a node) */
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-slate-500">
                      {t.mindMap.previewModeLabel} · {t.mindMap.categories[selectedNode.category]}
                    </p>
                    <h4 className="mt-1 text-base font-bold text-slate-900 leading-snug">
                      {selectedNode.label}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsEditingNode(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors shrink-0 min-h-[38px]"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-blue-600" />
                    <span>{t.mindMap.editNode}</span>
                  </button>
                </div>

                <div className="pt-2 border-t border-slate-200/80 text-xs text-slate-600 space-y-1">
                  {selectedParentNode ? (
                    <p>
                      <span className="font-medium text-slate-700">{t.mindMap.parentContextLabel}: </span>
                      <span>{selectedParentNode.label}</span>
                    </p>
                  ) : null}
                  <p className="text-[11px] text-slate-500">
                    {selectedNode.parentId === null ? t.mindMap.rootRoleLabel : t.mindMap.childRoleLabel}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-200/80">
                  <p className="text-xs font-semibold text-slate-700 mb-1">
                    {t.mindMap.detailsNotes}
                  </p>
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {selectedNode.details.trim() ? selectedNode.details : t.mindMap.noDetailsYet}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs text-slate-600 leading-relaxed">
                {t.mindMap.hierarchyImpactHint}
              </div>

              <button
                type="button"
                onClick={() => setInspectorTab('ai')}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs font-semibold text-blue-900 hover:bg-blue-100/70 transition-colors min-h-[44px]"
              >
                <Sparkles className="w-4 h-4 text-blue-600" />
                <span>{t.mindMap.promptAiTab}</span>
              </button>
            </div>
          )
        ) : (
          /* PROMPT AI & QUICK ACTIONS TAB (Completely separated from Edit Node) */
          <div className="space-y-4">
            {aiError && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                {aiError}
              </div>
            )}

            {lastInsight && (
              <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-950 leading-relaxed">
                <span className="font-semibold text-blue-800">{t.mindMap.founderFitInsight}: </span>
                {lastInsight}
              </div>
            )}

            {/* Custom AI Prompt */}
            <div>
              <label htmlFor="node-ai-prompt" className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t.mindMap.aiPromptLabel} &ldquo;{selectedNode.label}&rdquo;
              </label>
              <div className="flex gap-2">
                <input
                  id="node-ai-prompt"
                  type="text"
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleExpandAction('custom');
                    }
                  }}
                  placeholder={t.mindMap.aiPromptPlaceholder}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none min-h-[42px]"
                />
                <button
                  type="button"
                  disabled={!!aiLoading || !customPrompt.trim()}
                  onClick={() => handleExpandAction('custom')}
                  className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-3.5 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors min-h-[42px] min-w-[44px]"
                  aria-label={t.mindMap.aiPromptLabel}
                >
                  {aiLoading === 'custom' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* One-Click Gemini Strategy Actions */}
            <div>
              <div className="flex items-center gap-1.5 mb-2">
                <p className="text-xs font-semibold text-slate-700">{t.mindMap.geminiQuickActions}</p>
                <InfoButton info={t.info.items.mindMapActions} tone="subtle" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!!aiLoading}
                  onClick={() => handleExpandAction('expand')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50 transition-colors min-h-[42px]"
                >
                  {aiLoading === 'expand' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 shrink-0" />
                  ) : (
                    <GitBranch className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  )}
                  <span className="truncate">{t.mindMap.expandStrategies}</span>
                </button>

                <button
                  type="button"
                  disabled={!!aiLoading}
                  onClick={() => handleExpandAction('leverage_skills')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/60 px-3 py-2 text-xs font-medium text-blue-900 hover:bg-blue-100/70 disabled:opacity-50 transition-colors min-h-[42px]"
                >
                  {aiLoading === 'leverage_skills' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 shrink-0" />
                  ) : (
                    <Wrench className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  )}
                  <span className="truncate">{t.mindMap.useMySkills}</span>
                </button>

                <button
                  type="button"
                  disabled={!!aiLoading}
                  onClick={() => handleExpandAction('pivot')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50 transition-colors min-h-[42px]"
                >
                  {aiLoading === 'pivot' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-600 shrink-0" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-violet-600 shrink-0" />
                  )}
                  <span className="truncate">{t.mindMap.pivotConcept}</span>
                </button>

                <button
                  type="button"
                  disabled={!!aiLoading}
                  onClick={() => handleExpandAction('stress_test')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50 transition-colors min-h-[42px]"
                >
                  {aiLoading === 'stress_test' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  )}
                  <span className="truncate">{t.mindMap.stressTestRisks}</span>
                </button>
              </div>
            </div>

            {/* Quick Action: Create New Option Nodes from All Categories */}
            <div className="pt-3 border-t border-slate-200 space-y-2.5">
              <div>
                <p className="text-xs font-semibold text-slate-800">
                  {t.mindMap.categoryOptionsTitle}
                </p>
                <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5">
                  {t.mindMap.categoryOptionsDesc}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {BRANCH_CATEGORIES.map((cat) => {
                  const isActiveCat = activeOptionCategory === cat;
                  const isBusy = aiLoading === `cat:${cat}`;
                  return (
                    <button
                      key={cat}
                      type="button"
                      disabled={!!aiLoading}
                      onClick={() => handleGenerateCategoryOptions(cat)}
                      className={`inline-flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors min-h-[38px] ${
                        isActiveCat
                          ? 'border-blue-600 bg-blue-50 text-blue-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      } disabled:opacity-50`}
                    >
                      <span className="truncate">{t.mindMap.categories[cat]}</span>
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 shrink-0" />
                      ) : (
                        <Plus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Multi-Select Option Picker Results */}
              {categoryOptions.length > 0 && activeOptionCategory && (
                <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      {t.mindMap.categories[activeOptionCategory]} · {t.mindMap.selectOptionsHint}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCategoryOptions([]);
                        setSelectedOptionIds(new Set());
                        setActiveOptionCategory(null);
                      }}
                      className="text-[11px] font-medium text-slate-500 hover:text-slate-800"
                    >
                      {t.mindMap.dismissOptions}
                    </button>
                  </div>

                  <div className="flex items-center gap-3 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setSelectedOptionIds(new Set(categoryOptions.map((o) => o.id)))}
                      className="font-semibold text-blue-600 hover:text-blue-700"
                    >
                      {t.mindMap.selectAllOptions}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedOptionIds(new Set())}
                      className="font-medium text-slate-500 hover:text-slate-800"
                    >
                      {t.mindMap.clearSelection}
                    </button>
                  </div>

                  <div className="space-y-2">
                    {categoryOptions.map((opt) => {
                      const checked = selectedOptionIds.has(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => toggleOptionSelected(opt.id)}
                          className={`w-full text-left rounded-lg border p-2.5 transition-colors flex items-start gap-2.5 ${
                            checked
                              ? 'border-blue-600 bg-white ring-1 ring-blue-600/20'
                              : 'border-slate-200 bg-white/90 hover:border-slate-300'
                          }`}
                        >
                          {checked ? (
                            <CheckSquare className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-slate-900 leading-snug">
                              {opt.label}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-600 leading-relaxed">
                              {opt.details}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={selectedOptionIds.size === 0}
                    onClick={handleAddSelectedCategoryOptions}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-45 transition-colors min-h-[42px]"
                  >
                    <Plus className="w-4 h-4 shrink-0" />
                    <span>
                      {t.mindMap.addSelectedOptions} ({selectedOptionIds.size})
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Footer Node Controls */}
      <div className="pt-4 mt-4 border-t border-slate-200 pb-safe-footer flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={handleAddManualChild}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[44px]"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{selectedNode.parentId === null ? t.mindMap.addPillar : t.mindMap.addChild}</span>
        </button>

        {selectedNode.parentId !== null && (
          <button
            type="button"
            onClick={() => setDeleteBranchTarget(selectedNode)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100 transition-colors min-h-[44px]"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t.mindMap.deleteBranch}</span>
          </button>
        )}
      </div>
    </div>
  ) : null;

  return (
    <div className="flex flex-col flex-1 min-h-0 h-full w-full min-w-0 overflow-hidden">
      {/* Mobile / Tablet Compact 1-Row Header (maximizes canvas space) */}
      <div className="lg:hidden bg-white border-b border-slate-200 px-3 py-1.5 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0 flex items-center gap-1.5 flex-1">
          <h1 className="text-sm font-semibold text-slate-900 truncate">{idea.title}</h1>
          <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
            · {visibleNodes.length}
            {categoryFilter !== 'all' ? `/${idea.mindMap.nodes.length}` : ''}
          </span>
          <InfoButton info={t.info.items.mindMapWorkspace} tone="subtle" />
        </div>

        <div className="inline-flex items-center rounded-lg bg-slate-100 p-0.5 shrink-0 min-h-[36px]">
          <button
            type="button"
            onClick={() => setMobileView('canvas')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap min-h-[32px] ${
              mobileView === 'canvas' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            {t.mindMap.canvas}
          </button>
          <button
            type="button"
            onClick={() => setMobileView('list')}
            className={`inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap min-h-[32px] ${
              mobileView === 'list' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            <List className="w-3.5 h-3.5 shrink-0" />
            <span>{t.mindMap.branches}</span>
          </button>
        </div>
      </div>

      {/* Desktop Workspace Toolbar */}
      <div className="hidden lg:flex bg-white border-b border-slate-200 px-6 py-2.5 items-center justify-between gap-3 shrink-0">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t.mindMap.ideas}</span>
            </button>
            <span aria-hidden="true">/</span>
            <span>{t.mindMap.mindMap}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {visibleNodes.length}
              {categoryFilter !== 'all' ? `/${idea.mindMap.nodes.length}` : ''} {t.mindMap.nodes}
            </span>
          </div>
          <div className="flex items-center gap-1.5 min-w-0">
            <h1 className="text-lg font-semibold text-slate-900 truncate">{idea.title}</h1>
            <InfoButton info={t.info.items.mindMapWorkspace} tone="subtle" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={!!aiLoading}
            onClick={handleBootstrapMap}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap min-h-[38px]"
          >
            {aiLoading === 'bootstrap' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 shrink-0" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            )}
            <span className="truncate">{t.mindMap.autoMap}</span>
          </button>

          <button
            type="button"
            onClick={onProceedToValidation}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap min-h-[38px]"
          >
            <span className="truncate">{t.mindMap.validate}</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      </div>

      {/* Desktop Category Filter Strip (mobile filters moved to bottom thumb dock & sheet) */}
      <div className="hidden lg:flex bg-slate-50/90 border-b border-slate-200 px-6 py-2 items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 shrink-0 mr-1">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
        </span>
        <button
          type="button"
          onClick={() => handleSelectCategoryFilter('all')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
            categoryFilter === 'all'
              ? 'bg-slate-900 text-white'
              : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'
          }`}
        >
          <span>{t.mindMap.categoryFilterAll}</span>
          <span className="font-mono text-[11px] opacity-80 tabular-nums">
            ({idea.mindMap.nodes.length})
          </span>
        </button>
        {ALL_CATEGORIES.map((cat) => {
          const count = categoryCounts[cat] || 0;
          const isActive = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => handleSelectCategoryFilter(cat)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              <span>{t.mindMap.categories[cat]}</span>
              <span className="font-mono text-[11px] opacity-80 tabular-nums">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Mobile Branch List View */}
      {mobileView === 'list' && (
        <div className="lg:hidden flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-4 space-y-3 bg-slate-50 pb-20 md:pb-12">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
            <span className="truncate">{t.mindMap.tapBranchHint}</span>
            <span className="font-mono tabular-nums shrink-0">
              {visibleNodes.length} {t.mindMap.nodes}
            </span>
          </div>
          {visibleNodes.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
              <p className="text-sm font-medium text-slate-700">{t.mindMap.emptyFilterTitle}</p>
              <button
                type="button"
                onClick={() => handleSelectCategoryFilter('all')}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white"
              >
                {t.mindMap.showAllCategories}
              </button>
            </div>
          ) : (
            visibleNodes.map((node) => {
              const meta = CATEGORY_META[node.category];
              const parent = node.parentId
                ? idea.mindMap.nodes.find((n) => n.id === node.parentId)
                : null;
              const isRoot = node.parentId === null;
              const isSelected = node.id === selectedNodeId;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => {
                    setSelectedNodeId(node.id);
                    setInspectorTab('node');
                    setIsEditingNode(false);
                    setShowInspectorMobile(true);
                  }}
                  className={`w-full text-left rounded-2xl border p-4 transition-all active:scale-[0.98] min-h-[68px] ${
                    isRoot
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : isSelected
                        ? 'border-blue-500 bg-white ring-1 ring-blue-500/20 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                    <span className={`font-semibold ${meta.text}`}>
                      {t.mindMap.categories[node.category]}
                    </span>
                    {parent && (
                      <span className="text-slate-400 truncate max-w-[160px]">
                        {t.mindMap.fromParent} {parent.label}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold">{node.label}</p>
                  {node.details && (
                    <p
                      className={`mt-1 text-xs leading-relaxed ${
                        isRoot ? 'text-slate-300' : 'text-slate-600'
                      }`}
                    >
                      {node.details}
                    </p>
                  )}
                </button>
              );
            })
          )}
        </div>
      )}

      {/* Main Split: Interactive Canvas + Desktop Inspector */}
      <div
        className={`${
          mobileView === 'list' ? 'hidden lg:flex' : 'flex'
        } flex-1 min-h-0 overflow-hidden relative`}
      >
        {/* Interactive Canvas */}
        <div
          ref={containerRef}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
            }
            const delta = e.deltaY > 0 ? -0.06 : 0.06;
            applyZoom(zoom + delta);
          }}
          className="flex-1 relative overflow-hidden mindmap-grid-bg touch-none select-none cursor-grab active:cursor-grabbing"
        >
          {/* Transformed World Layer */}
          <div
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: '0 0',
            }}
            className="absolute top-0 left-0 w-[2400px] h-[1800px]"
          >
            {/* SVG Edges */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none">
              {visibleEdges.map((edge) => {
                const src = visibleNodes.find((n) => n.id === edge.sourceId);
                const tgt = visibleNodes.find((n) => n.id === edge.targetId);
                if (!src || !tgt) return null;
                const srcPos = getNodeCoords(src);
                const tgtPos = getNodeCoords(tgt);
                const midX = (srcPos.x + tgtPos.x) / 2;
                const path = `M ${srcPos.x} ${srcPos.y} C ${midX} ${srcPos.y}, ${midX} ${tgtPos.y}, ${tgtPos.x} ${tgtPos.y}`;
                const strokeColor = CATEGORY_META[tgt.category]?.edgeColor || '#94A3B8';
                return (
                  <path
                    key={edge.id}
                    d={path}
                    fill="none"
                    stroke={strokeColor}
                    strokeOpacity={0.45}
                    strokeWidth={2.2}
                  />
                );
              })}
            </svg>

            {/* Draggable Nodes */}
            {visibleNodes.map((node) => {
              const meta = CATEGORY_META[node.category];
              const isSelected = node.id === selectedNodeId;
              const isRoot = node.parentId === null;
              const coords = getNodeCoords(node);
              return (
                <div
                  key={node.id}
                  data-mindmap-node="true"
                  onPointerDown={(e) => handleNodePointerDown(e, node)}
                  style={{
                    left: coords.x,
                    top: coords.y,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className={`absolute w-[220px] rounded-xl border p-3.5 cursor-pointer transition-shadow ${
                    meta.bg
                  } ${
                    isSelected
                      ? 'ring-2 ring-blue-600 ring-offset-2 border-blue-600 shadow-lg'
                      : `${meta.border} shadow-sm hover:shadow-md`
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className={`text-[11px] font-semibold ${meta.text}`}>
                      {t.mindMap.categories[node.category]}
                    </span>
                    {node.category === 'monetization' && (
                      <DollarSign className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    )}
                    {node.category === 'risk' && (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    )}
                    {node.category === 'skill_leverage' && (
                      <Wrench className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    )}
                    {node.category === 'core' && (
                      <Layers className="w-3.5 h-3.5 text-blue-300 shrink-0" />
                    )}
                  </div>
                  <p
                    className={`text-sm font-semibold leading-snug line-clamp-2 ${
                      isRoot ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    {node.label}
                  </p>
                  {node.details && (
                    <p
                      className={`mt-1 text-xs leading-relaxed line-clamp-2 ${
                        isRoot ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {node.details}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Empty Filter Overlay */}
          {visibleNodes.length === 0 && (
            <div
              data-canvas-control="true"
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute inset-0 flex items-center justify-center p-4 pointer-events-none"
            >
              <div className="pointer-events-auto rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-xs p-6 text-center shadow-sm max-w-xs">
                <p className="text-sm font-semibold text-slate-900">{t.mindMap.emptyFilterTitle}</p>
                <button
                  type="button"
                  onClick={() => handleSelectCategoryFilter('all')}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
                >
                  {t.mindMap.showAllCategories}
                </button>
              </div>
            </div>
          )}

          {/* Active Filter Chip on Mobile Canvas */}
          {categoryFilter !== 'all' && (
            <div
              data-canvas-control="true"
              onPointerDown={(e) => e.stopPropagation()}
              className="lg:hidden absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-white/95 backdrop-blur-xs pl-2.5 pr-1 py-1 text-xs font-medium text-blue-800 shadow-xs"
            >
              <button
                type="button"
                onClick={() => setShowMobileToolsSheet(true)}
                className="inline-flex items-center gap-1 min-h-[30px]"
              >
                <Filter className="w-3 h-3 text-blue-600 shrink-0" />
                <span>{t.mindMap.categories[categoryFilter]}</span>
                <span className="font-mono text-[11px] opacity-75 tabular-nums">
                  ({visibleNodes.length})
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectCategoryFilter('all')}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg min-h-[30px] min-w-[30px] flex items-center justify-center"
                aria-label={t.mindMap.showAllCategories}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Canvas Zoom / Fit Controls (top-right on mobile so bottom stays open for thumb dock; bottom-left on desktop) */}
          <div
            data-canvas-control="true"
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute top-2.5 right-2.5 lg:top-auto lg:right-auto lg:bottom-4 lg:left-4 z-10 flex items-center gap-0.5 rounded-xl border border-slate-200 bg-white/95 backdrop-blur-xs p-0.5 lg:p-1 shadow-sm"
          >
            <button
              type="button"
              onClick={() => applyZoom(zoom - 0.12)}
              className="p-1.5 lg:p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 min-h-[36px] min-w-[36px] lg:min-h-[40px] lg:min-w-[40px] flex items-center justify-center"
              aria-label={t.mindMap.zoomOut}
              title={t.mindMap.zoomOut}
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="font-mono text-[11px] lg:text-xs text-slate-600 px-1 lg:px-1.5 tabular-nums select-none">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => applyZoom(zoom + 0.12)}
              className="p-1.5 lg:p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 min-h-[36px] min-w-[36px] lg:min-h-[40px] lg:min-w-[40px] flex items-center justify-center"
              aria-label={t.mindMap.zoomIn}
              title={t.mindMap.zoomIn}
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={fitToView}
              className="p-1.5 lg:p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 min-h-[36px] min-w-[36px] lg:min-h-[40px] lg:min-w-[40px] flex items-center justify-center"
              aria-label={t.mindMap.fitToScreen}
              title={t.mindMap.fitToScreen}
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>

          {/* Mobile Thumb-Zone Floating Dock (Filter, Auto-Map + Selected Node AI) */}
          <div
            data-canvas-control="true"
            onPointerDown={(e) => e.stopPropagation()}
            className="lg:hidden absolute bottom-2.5 left-2.5 right-2.5 z-10 flex items-center justify-between gap-2 pointer-events-none"
          >
            <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-md p-1 shadow-lg overflow-x-auto no-scrollbar min-w-0">
              <button
                type="button"
                onClick={() => setShowMobileToolsSheet(true)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 min-h-[40px] transition-colors ${
                  categoryFilter !== 'all'
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Filter className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {categoryFilter === 'all'
                    ? t.mindMap.filterBtn
                    : t.mindMap.categories[categoryFilter]}
                </span>
              </button>

              <button
                type="button"
                disabled={!!aiLoading}
                onClick={handleBootstrapMap}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap shrink-0 min-h-[40px] transition-colors"
              >
                {aiLoading === 'bootstrap' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 shrink-0" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                )}
                <span>{t.mindMap.autoMap}</span>
              </button>
            </div>

            {selectedNode && !showInspectorMobile && (
              <button
                type="button"
                onClick={() => {
                  setInspectorTab('ai');
                  setIsEditingNode(false);
                  setShowInspectorMobile(true);
                }}
                className="pointer-events-auto inline-flex items-center gap-1.5 rounded-2xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg active:scale-[0.97] transition-all shrink-0 whitespace-nowrap min-h-[44px]"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{t.mindMap.inspectNode}</span>
              </button>
            )}
          </div>
        </div>

        {/* Desktop Side Inspector */}
        <aside className="hidden lg:block w-[370px] border-l border-slate-200 bg-white p-5 overflow-hidden">
          {inspectorBody}
        </aside>
      </div>

      {/* Full-Screen on Mobile Node Inspector Popup (centered dialog on tablet md..lg) */}
      {showInspectorMobile && selectedNode && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-stretch md:items-center justify-center bg-slate-950/50 backdrop-blur-xs md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.mindMap.inspectorTitle}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowInspectorMobile(false);
          }}
        >
          <div className="w-full h-dvh md:h-auto md:max-h-[88dvh] md:max-w-lg bg-white md:rounded-2xl pt-safe-modal px-5 pb-safe-footer md:p-5 md:border md:border-slate-200 md:shadow-2xl flex flex-col">
            {inspectorBody}
          </div>
        </div>
      )}

      {/* Mobile Thumb-Zone Floating Dock for Branches List Mode */}
      {mobileView === 'list' && (
        <div className="lg:hidden fixed bottom-[calc(3.75rem+env(safe-area-inset-bottom,0px))] md:bottom-4 left-3 right-3 z-30 flex items-center justify-center pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-md p-1 shadow-lg overflow-x-auto no-scrollbar max-w-full">
            <button
              type="button"
              onClick={() => setShowMobileToolsSheet(true)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 min-h-[40px] transition-colors ${
                categoryFilter !== 'all'
                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Filter className="w-3.5 h-3.5 shrink-0" />
              <span>
                {categoryFilter === 'all'
                  ? t.mindMap.filterBtn
                  : t.mindMap.categories[categoryFilter]}
              </span>
            </button>

            <button
              type="button"
              disabled={!!aiLoading}
              onClick={handleBootstrapMap}
              className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap shrink-0 min-h-[40px] transition-colors"
            >
              {aiLoading === 'bootstrap' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 shrink-0" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              )}
              <span>{t.mindMap.autoMap}</span>
            </button>

            <button
              type="button"
              onClick={onProceedToValidation}
              className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <span>{t.mindMap.validate}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>
      )}

      {/* Mobile Slide-Up Bottom Sheet: Category Filters & Map Tools */}
      {showMobileToolsSheet && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-xs md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.mindMap.filtersAndTools}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowMobileToolsSheet(false);
          }}
        >
          <div className="w-full md:max-w-lg rounded-t-3xl md:rounded-2xl bg-white px-5 pt-3 pb-safe-footer md:p-5 border-t md:border border-slate-200 shadow-2xl max-h-[85dvh] flex flex-col">
            <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mb-3 md:hidden shrink-0" />
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 shrink-0">
              <h2 className="text-base font-bold text-slate-900">{t.mindMap.filtersAndTools}</h2>
              <button
                type="button"
                onClick={() => setShowMobileToolsSheet(false)}
                className="p-2 -mr-2 text-slate-400 hover:text-slate-700 rounded-lg min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
                aria-label={t.newIdea.closeModal}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-5 overflow-y-auto overscroll-contain flex-1 pr-0.5">
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-2">
                  {t.mindMap.filterByCategory}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectCategoryFilter('all');
                      setShowMobileToolsSheet(false);
                    }}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors min-h-[44px] ${
                      categoryFilter === 'all'
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate">{t.mindMap.categoryFilterAll}</span>
                    <span className="font-mono text-[11px] opacity-80 tabular-nums">
                      {idea.mindMap.nodes.length}
                    </span>
                  </button>
                  {ALL_CATEGORIES.map((cat) => {
                    const count = categoryCounts[cat] || 0;
                    const isActive = categoryFilter === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          handleSelectCategoryFilter(cat);
                          setShowMobileToolsSheet(false);
                        }}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors min-h-[44px] ${
                          isActive
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span className="truncate">{t.mindMap.categories[cat]}</span>
                        <span className="font-mono text-[11px] opacity-80 tabular-nums">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-500 mb-2">
                  {t.mindMap.quickActions}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!!aiLoading}
                    onClick={() => {
                      setShowMobileToolsSheet(false);
                      handleBootstrapMap();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 min-h-[44px]"
                  >
                    <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="truncate">{t.mindMap.autoMap}</span>
                  </button>

                  {mobileView === 'canvas' && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMobileToolsSheet(false);
                        fitToView();
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50 min-h-[44px]"
                    >
                      <Maximize2 className="w-4 h-4 text-slate-600 shrink-0" />
                      <span className="truncate">{t.mindMap.fitToScreen}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileToolsSheet(false);
                      onProceedToValidation();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 min-h-[44px]"
                  >
                    <span className="truncate">{t.mindMap.validate}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteBranchTarget)}
        title={t.confirm.deleteBranchTitle}
        description={t.confirm.deleteBranchDesc}
        itemLabel={deleteBranchTarget?.label}
        onConfirm={handleConfirmDeleteBranch}
        onCancel={() => setDeleteBranchTarget(null)}
      />
    </div>
  );
};
