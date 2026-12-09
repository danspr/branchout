import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { sendIdeaChatMessage } from '../api';
import { createId, layoutChildNodes } from '../storage';
import type {
  FounderProfile,
  IdeaChatMessage,
  IdeaChatSuggestedBranch,
  IdeaRecord,
} from '../types';

interface GeminiChatPanelProps {
  idea: IdeaRecord;
  founderProfile: FounderProfile;
  contextLabel: string;
  onUpdateIdea: (updated: IdeaRecord) => void;
  onOpenMindMap: () => void;
}

const STARTER_PROMPTS = [
  'Can I build and test an MVP in 14 days using my current skills?',
  'What is my biggest blind spot or missing required skill right now?',
  'Suggest 3 low-budget customer acquisition experiments tailored to me.',
  'How could I pivot this concept for higher margins or faster traction?',
];

export const GeminiChatPanel: React.FC<GeminiChatPanelProps> = ({
  idea,
  founderProfile,
  contextLabel,
  onUpdateIdea,
  onOpenMindMap,
}) => {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const messages = idea.chatHistory || [];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading]);

  const handleSend = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    setError(null);
    const userMsg: IdeaChatMessage = {
      id: createId('msg'),
      role: 'user',
      text: trimmed,
      createdAt: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    onUpdateIdea({
      ...idea,
      chatHistory: nextHistory,
      updatedAt: new Date().toISOString(),
    });
    setInput('');
    setLoading(true);

    try {
      const res = await sendIdeaChatMessage({
        idea: {
          title: idea.title,
          summary: idea.summary,
          targetMarket: idea.targetMarket,
        },
        founderProfile,
        nodes: idea.mindMap.nodes,
        requiredSkills: idea.requiredSkills || [],
        validationReport: idea.validationReport,
        leanCanvas: idea.leanCanvas,
        history: messages.map((m) => ({ role: m.role, text: m.text })),
        message: trimmed,
      });

      const modelMsg: IdeaChatMessage = {
        id: createId('msg'),
        role: 'model',
        text: res.reply,
        suggestedBranches: res.suggestedBranches || [],
        createdAt: new Date().toISOString(),
      };

      onUpdateIdea({
        ...idea,
        chatHistory: [...nextHistory, modelMsg],
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach Gemini AI. Check GEMINI_API_KEY configuration.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleAddBranchToMap = (branch: IdeaChatSuggestedBranch) => {
    const exists = idea.mindMap.nodes.some(
      (n) => n.label.trim().toLowerCase() === branch.label.trim().toLowerCase()
    );
    if (exists) return;

    const root =
      idea.mindMap.nodes.find((n) => n.parentId === null) || idea.mindMap.nodes[0];
    if (!root) return;

    const { addedNodes, addedEdges } = layoutChildNodes(root, idea.mindMap.nodes, [
      {
        label: branch.label,
        details: branch.details,
        category: branch.category,
        aiGenerated: true,
      },
    ]);

    onUpdateIdea({
      ...idea,
      mindMap: {
        nodes: [...idea.mindMap.nodes, ...addedNodes],
        edges: [...idea.mindMap.edges, ...addedEdges],
      },
      updatedAt: new Date().toISOString(),
    });
  };

  const handleClearChat = () => {
    onUpdateIdea({
      ...idea,
      chatHistory: [],
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-5 sm:py-8 pb-24 md:pb-8 flex flex-col min-h-[calc(100vh-140px)] md:min-h-[calc(100vh-88px)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-blue-600 mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Interactive Gemini AI Strategist · {contextLabel}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Brainstorm &amp; Strategy Chat
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Ask Gemini AI anything about <strong>{idea.title}</strong>. Replies adapt to your
            profile, required skills, and mind map.
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={handleClearChat}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0 min-h-[40px]"
          >
            <Trash2 className="w-3.5 h-3.5 text-slate-400" />
            <span>Clear Chat</span>
          </button>
        )}
      </div>

      {/* Conversation Area */}
      <div className="flex-1 py-5 space-y-4 overflow-y-auto">
        {messages.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 space-y-5">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                  Start a live strategy session with Gemini AI
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                  Gemini already knows your active profile ({founderProfile.skills.length} skills),
                  mind map ({idea.mindMap.nodes.length} nodes), and required skillset checklist.
                  Tap a starter prompt or type your own question below.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={loading}
                  onClick={() => handleSend(prompt)}
                  className="text-left rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs sm:text-sm font-medium text-slate-800 hover:border-blue-400 hover:bg-blue-50/50 active:scale-[0.98] transition-all min-h-[52px]"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[92%] sm:max-w-[82%] rounded-2xl p-4 ${
                      isUser
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-900'
                    }`}
                  >
                    <p
                      className={`text-[11px] font-semibold mb-1.5 ${
                        isUser ? 'text-slate-300' : 'text-blue-600'
                      }`}
                    >
                      {isUser ? 'You' : 'Gemini AI Strategist'}
                    </p>
                    <div className="text-sm leading-relaxed whitespace-pre-wrap">
                      {msg.text}
                    </div>

                    {!isUser &&
                      Array.isArray(msg.suggestedBranches) &&
                      msg.suggestedBranches.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-slate-500">
                              Suggested Mind Map Branches
                            </span>
                            <button
                              type="button"
                              onClick={onOpenMindMap}
                              className="text-[11px] font-medium text-blue-600 hover:text-blue-700"
                            >
                              View Map
                            </button>
                          </div>

                          <div className="space-y-2">
                            {msg.suggestedBranches.map((branch, idx) => {
                              const alreadyAdded = idea.mindMap.nodes.some(
                                (n) =>
                                  n.label.trim().toLowerCase() ===
                                  branch.label.trim().toLowerCase()
                              );
                              return (
                                <div
                                  key={`${msg.id}-b-${idx}`}
                                  className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                                >
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-slate-900">
                                      {branch.label}
                                    </p>
                                    <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                                      {branch.details}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={alreadyAdded}
                                    onClick={() => handleAddBranchToMap(branch)}
                                    className={`inline-flex items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium shrink-0 min-h-[38px] transition-colors ${
                                      alreadyAdded
                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                        : 'bg-slate-900 text-white hover:bg-slate-800'
                                    }`}
                                  >
                                    {alreadyAdded ? (
                                      <>
                                        <Check className="w-3.5 h-3.5" />
                                        <span>On Map</span>
                                      </>
                                    ) : (
                                      <>
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>Add to Map</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                  </div>
                </div>
              );
            })}

            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 inline-flex items-center gap-2 text-xs text-slate-600">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                  <span>Gemini AI is analyzing your idea and profile...</span>
                </div>
              </div>
            )}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {error && (
        <div className="mb-3 rounded-xl border border-red-200 bg-red-50 p-3 flex items-start gap-2.5 text-xs text-red-800">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend(input);
        }}
        className="sticky bottom-16 md:bottom-4 bg-white rounded-2xl border border-slate-300 p-2 shadow-sm flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Gemini AI about strategy, skills, pricing, or pivots..."
          aria-label="Message Gemini AI Strategist"
          className="flex-1 bg-transparent px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none min-h-[44px]"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs sm:text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 active:scale-[0.98] transition-all shrink-0 min-h-[44px]"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
          <span className="hidden sm:inline">Ask Gemini</span>
        </button>
      </form>
    </div>
  );
};
