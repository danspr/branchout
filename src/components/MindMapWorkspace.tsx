import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckSquare,
  Compass,
  DollarSign,
  GitBranch,
  Layers,
  List,
  Loader2,
  Maximize2,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Wrench,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { bootstrapMindMap, expandMindMapNode } from '../api';
import { createId, layoutChildNodes } from '../storage';
import type { FounderProfile, IdeaRecord, MindMapNode, NodeCategory, RequiredSkillItem } from '../types';
import { RequiredSkillsPanel } from './RequiredSkillsPanel';

const CATEGORY_META: Record<
  NodeCategory,
  { label: string; border: string; bg: string; text: string; edgeColor: string }
> = {
  core: {
    label: 'Core Concept',
    border: 'border-slate-900',
    bg: 'bg-slate-900 text-white',
    text: 'text-blue-300',
    edgeColor: '#64748B',
  },
  skill_leverage: {
    label: 'Skill Advantage',
    border: 'border-blue-300',
    bg: 'bg-white text-slate-900',
    text: 'text-blue-700',
    edgeColor: '#2563EB',
  },
  strategy: {
    label: 'Strategy',
    border: 'border-slate-300',
    bg: 'bg-white text-slate-900',
    text: 'text-slate-700',
    edgeColor: '#475569',
  },
  channel: {
    label: 'Channel',
    border: 'border-cyan-300',
    bg: 'bg-white text-slate-900',
    text: 'text-cyan-700',
    edgeColor: '#0891B2',
  },
  monetization: {
    label: 'Monetization',
    border: 'border-emerald-300',
    bg: 'bg-white text-slate-900',
    text: 'text-emerald-700',
    edgeColor: '#059669',
  },
  pivot: {
    label: 'Pivot Angle',
    border: 'border-violet-300',
    bg: 'bg-white text-slate-900',
    text: 'text-violet-700',
    edgeColor: '#7C3AED',
  },
  risk: {
    label: 'Risk / Gap',
    border: 'border-amber-300',
    bg: 'bg-white text-slate-900',
    text: 'text-amber-700',
    edgeColor: '#D97706',
  },
};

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
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0.95);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [customPrompt, setCustomPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [lastInsight, setLastInsight] = useState<string | null>(null);
  const [showInspectorMobile, setShowInspectorMobile] = useState(false);
  const [showSkillsDrawer, setShowSkillsDrawer] = useState(false);
  const [mobileView, setMobileView] = useState<'canvas' | 'list'>(initialMobileView);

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

  const fitToView = () => {
    if (!idea || !containerRef.current || idea.mindMap.nodes.length === 0) return;
    const rect = containerRef.current.getBoundingClientRect();
    const xs = idea.mindMap.nodes.map((n) => n.x);
    const ys = idea.mindMap.nodes.map((n) => n.y);
    const minX = Math.min(...xs) - 140;
    const maxX = Math.max(...xs) + 140;
    const minY = Math.min(...ys) - 90;
    const maxY = Math.max(...ys) + 90;

    const mapW = Math.max(300, maxX - minX);
    const mapH = Math.max(240, maxY - minY);
    const nextZoom = Math.max(0.45, Math.min(1.15, Math.min(rect.width / mapW, rect.height / mapH) * 0.88));
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    setZoom(nextZoom);
    setPan({
      x: rect.width / 2 - centerX * nextZoom,
      y: rect.height / 2 - centerY * nextZoom,
    });
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fitToView();
    }, 60);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idea?.id]);

  const selectedNode = useMemo(() => {
    if (!idea || !selectedNodeId) return null;
    return idea.mindMap.nodes.find((n) => n.id === selectedNodeId) ?? null;
  }, [idea, selectedNodeId]);

  if (!idea) {
    return (
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-16 text-center">
        <div className="rounded-xl border border-slate-200 bg-white p-8 sm:p-12">
          <Compass className="w-10 h-10 text-blue-600 mx-auto mb-4" />
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">No active business idea yet</h2>
          <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
            Create a new business concept to open the interactive mind map and brainstorm strategies
            tailored to your founder skills.
          </p>
          <button
            type="button"
            onClick={onNewIdea}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Idea</span>
          </button>
        </div>
      </div>
    );
  }

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-mindmap-node="true"]')) return;
    dragRef.current = {
      type: 'pan',
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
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
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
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
    } else if (drag.type === 'node' && drag.nodeId) {
      const nextX = Math.round(drag.origX + dx / zoom);
      const nextY = Math.round(drag.origY + dy / zoom);
      onUpdateIdea({
        ...idea,
        updatedAt: new Date().toISOString(),
        mindMap: {
          ...idea.mindMap,
          nodes: idea.mindMap.nodes.map((n) =>
            n.id === drag.nodeId ? { ...n, x: nextX, y: nextY } : n
          ),
        },
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (drag.type === 'node' && drag.nodeId && !drag.moved) {
      setSelectedNodeId(drag.nodeId);
      setShowInspectorMobile(true);
    }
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
        founderProfile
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
      setLastInsight(
        'Generated initial strategy branches and required skillset checklist matched against your profile.'
      );
      window.setTimeout(fitToView, 80);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to generate mind map branches.');
    } finally {
      setAiLoading(null);
    }
  };

  const handleExpandAction = async (
    action: 'expand' | 'leverage_skills' | 'pivot' | 'stress_test' | 'custom'
  ) => {
    if (!selectedNode) return;
    if (action === 'custom' && !customPrompt.trim()) return;

    setAiError(null);
    setAiLoading(action);
    try {
      const res = await expandMindMapNode({
        idea: { title: idea.title, summary: idea.summary, targetMarket: idea.targetMarket },
        founderProfile,
        selectedNode,
        allNodes: idea.mindMap.nodes,
        action,
        customPrompt: customPrompt.trim() || undefined,
      });

      const { addedNodes, addedEdges } = layoutChildNodes(
        selectedNode,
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

      setLastInsight(res.strategicInsight);
      if (action === 'custom') setCustomPrompt('');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gemini expansion failed.');
    } finally {
      setAiLoading(null);
    }
  };

  const handleAddManualChild = () => {
    if (!selectedNode) return;
    const { addedNodes, addedEdges } = layoutChildNodes(selectedNode, idea.mindMap.nodes, [
      {
        label: 'New Strategy Note',
        details: 'Click to edit details for this branch.',
        category: 'strategy',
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
    if (addedNodes[0]) {
      setSelectedNodeId(addedNodes[0].id);
    }
  };

  const handleUpdateSelectedNode = (patch: Partial<MindMapNode>) => {
    if (!selectedNode) return;
    onUpdateIdea({
      ...idea,
      updatedAt: new Date().toISOString(),
      mindMap: {
        ...idea.mindMap,
        nodes: idea.mindMap.nodes.map((n) => (n.id === selectedNode.id ? { ...n, ...patch } : n)),
      },
    });
  };

  const handleDeleteBranch = (targetId: string) => {
    const node = idea.mindMap.nodes.find((n) => n.id === targetId);
    if (!node || node.parentId === null) return;

    // Collect descendants recursively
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
  };

  const inspectorBody = selectedNode ? (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
        <div>
          <span className={`text-xs font-medium ${CATEGORY_META[selectedNode.category].text}`}>
            {CATEGORY_META[selectedNode.category].label}
          </span>
          <h3 className="text-base font-semibold text-slate-900 leading-snug">
            Node Brainstorm & AI Prompts
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setShowInspectorMobile(false)}
          className="lg:hidden p-2 -mr-2 text-slate-500 hover:text-slate-900 min-h-[44px] min-w-[44px] flex items-center justify-center"
          aria-label="Close node inspector"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="mt-4 space-y-4 overflow-y-auto flex-1 pr-0.5">
        {aiError && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            {aiError}
          </div>
        )}

        {lastInsight && (
          <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-950 leading-relaxed">
            <span className="font-semibold text-blue-800">Founder-Fit Insight: </span>
            {lastInsight}
          </div>
        )}

        {/* Custom AI Prompt */}
        <div>
          <label htmlFor="node-ai-prompt" className="block text-xs font-semibold text-slate-700 mb-1.5">
            AI Prompt on "{selectedNode.label}"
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
              placeholder="e.g., How can I launch this in 2 weeks?"
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none min-h-[42px]"
            />
            <button
              type="button"
              disabled={!!aiLoading || !customPrompt.trim()}
              onClick={() => handleExpandAction('custom')}
              className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-3.5 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors min-h-[42px] min-w-[44px]"
              aria-label="Run custom AI prompt"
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
          <p className="text-xs font-semibold text-slate-700 mb-2">Gemini Quick Actions</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!!aiLoading}
              onClick={() => handleExpandAction('expand')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50 transition-colors min-h-[40px]"
            >
              {aiLoading === 'expand' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
              ) : (
                <GitBranch className="w-3.5 h-3.5 text-slate-600" />
              )}
              <span>Expand Strategies</span>
            </button>

            <button
              type="button"
              disabled={!!aiLoading}
              onClick={() => handleExpandAction('leverage_skills')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/60 px-3 py-2 text-xs font-medium text-blue-900 hover:bg-blue-100/70 disabled:opacity-50 transition-colors min-h-[40px]"
            >
              {aiLoading === 'leverage_skills' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
              ) : (
                <Wrench className="w-3.5 h-3.5 text-blue-600" />
              )}
              <span>Use My Skills</span>
            </button>

            <button
              type="button"
              disabled={!!aiLoading}
              onClick={() => handleExpandAction('pivot')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50 transition-colors min-h-[40px]"
            >
              {aiLoading === 'pivot' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-600" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-violet-600" />
              )}
              <span>Pivot Concept</span>
            </button>

            <button
              type="button"
              disabled={!!aiLoading}
              onClick={() => handleExpandAction('stress_test')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50 transition-colors min-h-[40px]"
            >
              {aiLoading === 'stress_test' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-600" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              )}
              <span>Stress-Test Risks</span>
            </button>
          </div>
        </div>

        {/* Edit Node Fields */}
        <div className="pt-3 border-t border-slate-100 space-y-3">
          <div>
            <label htmlFor="node-label" className="block text-xs font-medium text-slate-600 mb-1">
              Node Title
            </label>
            <input
              id="node-label"
              type="text"
              value={selectedNode.label}
              onChange={(e) => handleUpdateSelectedNode({ label: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none min-h-[40px]"
            />
          </div>

          {selectedNode.parentId !== null && (
            <div>
              <label htmlFor="node-cat" className="block text-xs font-medium text-slate-600 mb-1">
                Branch Type
              </label>
              <select
                id="node-cat"
                value={selectedNode.category}
                onChange={(e) =>
                  handleUpdateSelectedNode({ category: e.target.value as NodeCategory })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none min-h-[40px]"
              >
                <option value="strategy">Strategy</option>
                <option value="skill_leverage">Skill Advantage</option>
                <option value="channel">Channel</option>
                <option value="monetization">Monetization</option>
                <option value="pivot">Pivot Angle</option>
                <option value="risk">Risk / Gap</option>
              </select>
            </div>
          )}

          <div>
            <label htmlFor="node-details" className="block text-xs font-medium text-slate-600 mb-1">
              Details & Notes
            </label>
            <textarea
              id="node-details"
              rows={3}
              value={selectedNode.details}
              onChange={(e) => handleUpdateSelectedNode({ details: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none leading-relaxed"
            />
          </div>
        </div>
      </div>

      {/* Footer Node Controls */}
      <div className="pt-4 mt-4 border-t border-slate-200 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleAddManualChild}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[40px]"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Child</span>
        </button>

        {selectedNode.parentId !== null && (
          <button
            type="button"
            onClick={() => handleDeleteBranch(selectedNode.id)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100 transition-colors min-h-[40px]"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete Branch</span>
          </button>
        )}
      </div>
    </div>
  ) : null;

  return (
    <div className="flex flex-col h-[calc(100vh-108px)] md:h-[calc(100vh-64px)]">
      {/* Workspace Toolbar */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Ideas</span>
            </button>
            <span aria-hidden="true">/</span>
            <span>Mind Map</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{idea.mindMap.nodes.length} nodes</span>
          </div>
          <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
            {idea.title}
          </h1>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 sm:pb-0 shrink-0">
          {/* Mobile Canvas vs List Toggle */}
          <div className="lg:hidden inline-flex items-center rounded-lg bg-slate-100 p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileView('canvas')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors min-h-[34px] ${
                mobileView === 'canvas' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Canvas
            </button>
            <button
              type="button"
              onClick={() => setMobileView('list')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors min-h-[34px] ${
                mobileView === 'list' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Branches</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowSkillsDrawer(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
          >
            <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
            <span className="tabular-nums">
              Skills ({(idea.requiredSkills || []).filter((s) => s.userCompleted).length}/
              {(idea.requiredSkills || []).length})
            </span>
          </button>

          <button
            type="button"
            disabled={!!aiLoading}
            onClick={handleBootstrapMap}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
          >
            {aiLoading === 'bootstrap' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            )}
            <span>Auto-Map</span>
          </button>

          <button
            type="button"
            onClick={onProceedToValidation}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
          >
            <span>Validate</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Mobile Branch List View (when selected on small screens) */}
      {mobileView === 'list' && (
        <div className="lg:hidden flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50 pb-24">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Tap any branch to expand, pivot, or edit with AI</span>
            <span className="font-mono tabular-nums">{idea.mindMap.nodes.length} nodes</span>
          </div>
          {idea.mindMap.nodes.map((node) => {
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
                  <span className={`font-semibold ${meta.text}`}>{meta.label}</span>
                  {parent && (
                    <span className="text-slate-400 truncate max-w-[160px]">
                      from {parent.label}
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
          })}
        </div>
      )}

      {/* Main Split: Interactive Canvas + Desktop Inspector */}
      <div className={`${mobileView === 'list' ? 'hidden lg:flex' : 'flex'} flex-1 overflow-hidden relative`}>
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
            setZoom((z) => Math.max(0.4, Math.min(1.5, Number((z + delta).toFixed(2)))));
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
              {idea.mindMap.edges.map((edge) => {
                const src = idea.mindMap.nodes.find((n) => n.id === edge.sourceId);
                const tgt = idea.mindMap.nodes.find((n) => n.id === edge.targetId);
                if (!src || !tgt) return null;
                const midX = (src.x + tgt.x) / 2;
                const path = `M ${src.x} ${src.y} C ${midX} ${src.y}, ${midX} ${tgt.y}, ${tgt.x} ${tgt.y}`;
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
            {idea.mindMap.nodes.map((node) => {
              const meta = CATEGORY_META[node.category];
              const isSelected = node.id === selectedNodeId;
              const isRoot = node.parentId === null;
              return (
                <div
                  key={node.id}
                  data-mindmap-node="true"
                  onPointerDown={(e) => handleNodePointerDown(e, node)}
                  style={{
                    left: node.x,
                    top: node.y,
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
                      {meta.label}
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

          {/* Canvas Zoom / Fit Controls */}
          <div className="absolute bottom-4 left-4 flex items-center gap-1 rounded-lg border border-slate-200 bg-white/95 backdrop-blur-xs p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(2))))}
              className="p-2 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100 min-h-[36px] min-w-[36px] flex items-center justify-center"
              aria-label="Zoom out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="font-mono text-xs text-slate-600 px-1.5 tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
              className="p-2 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100 min-h-[36px] min-w-[36px] flex items-center justify-center"
              aria-label="Zoom in"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={fitToView}
              className="p-2 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100 min-h-[36px] min-w-[36px] flex items-center justify-center"
              aria-label="Fit mind map to screen"
              title="Fit to screen"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>

          {/* Mobile Node Inspector Trigger */}
          {selectedNode && !showInspectorMobile && (
            <button
              type="button"
              onClick={() => setShowInspectorMobile(true)}
              className="lg:hidden absolute bottom-4 right-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2.5 text-xs font-medium text-white shadow-lg min-h-[44px]"
            >
              <Sparkles className="w-4 h-4" />
              <span>AI Expand Node</span>
            </button>
          )}
        </div>

        {/* Desktop Side Inspector */}
        <aside className="hidden lg:block w-[360px] border-l border-slate-200 bg-white p-5 overflow-hidden">
          {inspectorBody}
        </aside>
      </div>

      {/* Mobile Bottom Sheet Inspector (works from both Canvas and Branch List views) */}
      {showInspectorMobile && selectedNode && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end bg-slate-950/45 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowInspectorMobile(false);
          }}
        >
          <div className="w-full max-h-[85vh] rounded-t-3xl bg-white p-5 pb-8 shadow-2xl border-t border-slate-200 flex flex-col">
            <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mb-3 shrink-0" />
            {inspectorBody}
          </div>
        </div>
      )}

      {/* Required Skillset Drawer / Modal */}
      {showSkillsDrawer && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Required Skillset Checklist"
        >
          <div className="w-full sm:max-w-2xl max-h-[86vh] rounded-t-3xl sm:rounded-xl bg-white p-5 sm:p-6 border border-slate-200 shadow-2xl flex flex-col">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 shrink-0">
              <h2 className="text-base font-bold text-slate-900">
                Required Skillset — {idea.title}
              </h2>
              <button
                type="button"
                onClick={() => setShowSkillsDrawer(false)}
                className="p-2 -mr-2 text-slate-400 hover:text-slate-700 rounded-lg min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label="Close skillset checklist"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-4 overflow-y-auto flex-1 pr-0.5">
              <RequiredSkillsPanel
                idea={idea}
                founderProfile={founderProfile}
                onUpdateIdea={onUpdateIdea}
                compact
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
