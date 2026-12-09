import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  Edit3,
  LayoutGrid,
  Loader2,
  Send,
  Sparkles,
} from 'lucide-react';
import { generateLeanCanvas } from '../api';
import type { FounderProfile, IdeaRecord, LeanCanvasModel } from '../types';

interface LeanCanvasViewProps {
  idea: IdeaRecord | null;
  founderProfile: FounderProfile;
  onUpdateIdea: (updated: IdeaRecord) => void;
  onNewIdea: () => void;
  onBackHome: () => void;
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

export const LeanCanvasView: React.FC<LeanCanvasViewProps> = ({
  idea,
  founderProfile,
  onUpdateIdea,
  onNewIdea,
  onBackHome,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refinePrompt, setRefinePrompt] = useState('');
  const [editingBlock, setEditingBlock] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [copied, setCopied] = useState(false);

  if (!idea) {
    return (
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-16 text-center">
        <div className="rounded-xl border border-slate-200 bg-white p-8 sm:p-12">
          <LayoutGrid className="w-10 h-10 text-blue-600 mx-auto mb-4" />
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">No active idea selected</h2>
          <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
            Create or open a business idea to generate a tailored 9-block Business Lean Canvas.
          </p>
          <button
            type="button"
            onClick={onNewIdea}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors min-h-[44px]"
          >
            <span>Create New Idea</span>
          </button>
        </div>
      </div>
    );
  }

  const canvas = idea.leanCanvas;

  const handleGenerate = async (refineInstruction?: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await generateLeanCanvas({
        idea: { title: idea.title, summary: idea.summary, targetMarket: idea.targetMarket },
        founderProfile,
        nodes: idea.mindMap.nodes,
        requiredSkills: idea.requiredSkills || [],
        validationReport: idea.validationReport,
        currentCanvas: refineInstruction ? canvas : undefined,
        refineInstruction,
      });

      onUpdateIdea({
        ...idea,
        updatedAt: new Date().toISOString(),
        leanCanvas: {
          ...res,
          generatedAt: new Date().toISOString(),
        },
      });
      if (refineInstruction) setRefinePrompt('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate Lean Canvas.');
    } finally {
      setLoading(false);
    }
  };

  const startEditList = (key: ListBlockKey, items: string[]) => {
    setEditingBlock(key);
    setEditDraft(items.join('\n'));
  };

  const startEditString = (key: StringBlockKey, value: string) => {
    setEditingBlock(key);
    setEditDraft(value);
  };

  const saveEdit = () => {
    if (!canvas || !editingBlock) return;
    const next: LeanCanvasModel = { ...canvas };
    if (editingBlock === 'uniqueValueProposition' || editingBlock === 'unfairAdvantage') {
      next[editingBlock] = editDraft.trim();
    } else {
      const lines = editDraft
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      next[editingBlock as ListBlockKey] = lines;
    }
    onUpdateIdea({
      ...idea,
      updatedAt: new Date().toISOString(),
      leanCanvas: next,
    });
    setEditingBlock(null);
    setEditDraft('');
  };

  const handleCopyMarkdown = async () => {
    if (!canvas) return;
    const md = [
      `# Lean Canvas: ${idea.title}`,
      '',
      `Strategic Direction: ${canvas.strategicDirectionSummary}`,
      '',
      `## 1. Problem\n${canvas.problem.map((x) => `- ${x}`).join('\n')}`,
      `## 2. Customer Segments\n${canvas.customerSegments.map((x) => `- ${x}`).join('\n')}`,
      `## 3. Unique Value Proposition\n${canvas.uniqueValueProposition}`,
      `## 4. Solution\n${canvas.solution.map((x) => `- ${x}`).join('\n')}`,
      `## 5. Channels\n${canvas.channels.map((x) => `- ${x}`).join('\n')}`,
      `## 6. Revenue Streams\n${canvas.revenueStreams.map((x) => `- ${x}`).join('\n')}`,
      `## 7. Cost Structure\n${canvas.costStructure.map((x) => `- ${x}`).join('\n')}`,
      `## 8. Key Metrics\n${canvas.keyMetrics.map((x) => `- ${x}`).join('\n')}`,
      `## 9. Unfair Advantage\n${canvas.unfairAdvantage}`,
    ].join('\n\n');

    await navigator.clipboard.writeText(md);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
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
          <h3 className="text-xs font-semibold text-slate-900">
            <span className="font-mono text-slate-400 mr-1.5">{index}</span>
            {title}
          </h3>
          <button
            type="button"
            onClick={() => startEditList(key, items)}
            className="p-1.5 -mr-1.5 text-slate-400 hover:text-slate-700 rounded min-h-[32px] min-w-[32px] flex items-center justify-center"
            aria-label={`Edit ${title}`}
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
        </div>

        {editingBlock === key ? (
          <div className="space-y-2">
            <textarea
              rows={4}
              value={editDraft}
              onChange={(e) => setEditDraft(e.target.value)}
              className="w-full rounded-md border border-blue-500 p-2 text-xs text-slate-900 focus:outline-none"
            />
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setEditingBlock(null)}
                className="px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100 rounded"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveEdit}
                className="px-2.5 py-1 text-xs font-medium bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                Save
              </button>
            </div>
          </div>
        ) : (
          <ul className="space-y-2 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
            {items.map((item, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="text-slate-400 select-none">•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}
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
          <h3 className="text-xs font-semibold text-slate-900">
            <span className="font-mono text-slate-400 mr-1.5">{index}</span>
            {title}
          </h3>
          <button
            type="button"
            onClick={() => startEditString(key, value)}
            className="p-1.5 -mr-1.5 text-slate-400 hover:text-slate-700 rounded min-h-[32px] min-w-[32px] flex items-center justify-center"
            aria-label={`Edit ${title}`}
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
        </div>

        {editingBlock === key ? (
          <div className="space-y-2">
            <textarea
              rows={4}
              value={editDraft}
              onChange={(e) => setEditDraft(e.target.value)}
              className="w-full rounded-md border border-blue-500 p-2 text-xs text-slate-900 focus:outline-none"
            />
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setEditingBlock(null)}
                className="px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100 rounded"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveEdit}
                className="px-2.5 py-1 text-xs font-medium bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                Save
              </button>
            </div>
          </div>
        ) : (
          <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed">{value}</p>
        )}
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6 sm:py-10 pb-24 md:pb-12">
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
              <span>Ideas</span>
            </button>
            <span aria-hidden="true">/</span>
            <span>Business Lean Canvas</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 truncate">
            {idea.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {canvas && (
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[40px]"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Copied Markdown</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Markdown</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => handleGenerate()}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition-colors min-h-[40px]"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Building Canvas...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>{canvas ? 'Regenerate Lean Canvas' : 'Create Lean Canvas'}</span>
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

      {!canvas ? (
        <div className="mt-8 rounded-xl border border-slate-200 bg-white p-8 sm:p-12 text-center">
          <LayoutGrid className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-slate-900">
            Clarify your business direction with a Lean Canvas
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 max-w-lg mx-auto">
            Gemini synthesizes your mind map branches, validation report, and founder skills into a
            complete 9-block Lean Canvas—grounding your Unfair Advantage in your actual background.
          </p>
          <button
            type="button"
            disabled={loading}
            onClick={() => handleGenerate()}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 transition-colors min-h-[44px]"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>Generate Business Lean Canvas</span>
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {/* Strategic Direction Summary & AI Refine Bar */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex-1">
              <p className="text-xs font-semibold text-blue-600 mb-1">Strategic Direction</p>
              <p className="text-sm text-slate-800 leading-relaxed">
                {canvas.strategicDirectionSummary}
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (refinePrompt.trim()) handleGenerate(refinePrompt.trim());
              }}
              className="flex gap-2 lg:w-[400px] shrink-0"
            >
              <input
                type="text"
                value={refinePrompt}
                onChange={(e) => setRefinePrompt(e.target.value)}
                placeholder="Ask AI to refine canvas (e.g., focus on B2B)"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none min-h-[40px]"
              />
              <button
                type="submit"
                disabled={loading || !refinePrompt.trim()}
                className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-3.5 text-white hover:bg-slate-800 disabled:opacity-50 transition-colors min-h-[40px] min-w-[44px]"
                aria-label="Refine Lean Canvas"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </form>
          </div>

          {/* 9-Block Ash Maurya Lean Canvas Architectural Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-10 gap-3">
            {/* Col 1: Problem (2 cols, tall) */}
            {renderListBlock('01', 'Problem', 'problem', canvas.problem, 'lg:col-span-2 lg:row-span-2 rounded-xl')}

            {/* Col 2 Top: Solution */}
            {renderListBlock('04', 'Solution', 'solution', canvas.solution, 'lg:col-span-2 rounded-xl')}

            {/* Col 3: UVP (2 cols, tall) */}
            {renderStringBlock(
              '03',
              'Unique Value Proposition',
              'uniqueValueProposition',
              canvas.uniqueValueProposition,
              'lg:col-span-2 lg:row-span-2 rounded-xl'
            )}

            {/* Col 4 Top: Unfair Advantage */}
            {renderStringBlock(
              '09',
              'Unfair Advantage (Your Edge)',
              'unfairAdvantage',
              canvas.unfairAdvantage,
              'lg:col-span-2 rounded-xl border-blue-200'
            )}

            {/* Col 5: Customer Segments (2 cols, tall) */}
            {renderListBlock(
              '02',
              'Customer Segments',
              'customerSegments',
              canvas.customerSegments,
              'lg:col-span-2 lg:row-span-2 rounded-xl'
            )}

            {/* Col 2 Bottom: Key Metrics */}
            {renderListBlock('08', 'Key Metrics', 'keyMetrics', canvas.keyMetrics, 'lg:col-span-2 rounded-xl')}

            {/* Col 4 Bottom: Channels */}
            {renderListBlock('05', 'Channels', 'channels', canvas.channels, 'lg:col-span-2 rounded-xl')}

            {/* Bottom Row: Cost Structure (5 cols) + Revenue Streams (5 cols) */}
            {renderListBlock(
              '07',
              'Cost Structure',
              'costStructure',
              canvas.costStructure,
              'md:col-span-1 lg:col-span-5 rounded-xl'
            )}
            {renderListBlock(
              '06',
              'Revenue Streams',
              'revenueStreams',
              canvas.revenueStreams,
              'md:col-span-1 lg:col-span-5 rounded-xl'
            )}
          </div>
        </div>
      )}
    </div>
  );
};
