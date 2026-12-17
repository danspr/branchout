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
import { useI18n } from '../i18n';
import { createId, layoutChildNodes } from '../storage';
import type {
  FounderProfile,
  IdeaChatMessage,
  IdeaChatSuggestedBranch,
  IdeaRecord,
} from '../types';
import { useAiTasks } from './AiTaskContext';
import { ConfirmDialog } from './ConfirmDialog';
import { InfoButton } from './InfoButton';
import { useToast } from './ToastContext';

interface GeminiChatPanelProps {
  idea: IdeaRecord;
  founderProfile: FounderProfile;
  contextLabel: string;
  onUpdateIdea: (updated: IdeaRecord) => void;
  onOpenMindMap: () => void;
}

export const GeminiChatPanel: React.FC<GeminiChatPanelProps> = ({
  idea,
  founderProfile,
  contextLabel,
  onUpdateIdea,
  onOpenMindMap,
}) => {
  const { lang, t } = useI18n();
  const { notify } = useToast();
  const { getTaskForIdea, errorsByIdea, clearIdeaError, runSendChatMessage } = useAiTasks();
  const [input, setInput] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  const activeTask = getTaskForIdea(idea.id);
  const isBusy = Boolean(activeTask);
  const loading = activeTask?.kind === 'chat';
  const error = errorsByIdea[idea.id] ?? null;

  const messages = idea.chatHistory || [];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading]);

  const handleSend = (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isBusy) return;

    clearIdeaError(idea.id);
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

    const started = runSendChatMessage({
      idea,
      founderProfile,
      historyBeforeUserMsg: messages.map((m) => ({ role: m.role, text: m.text })),
      nextHistoryWithUserMsg: nextHistory,
      message: trimmed,
      lang,
    });
    if (started) {
      notify(t.backgroundAi.startedNotice, 'info');
    }
  };

  const handleAddBranchToMap = (branch: IdeaChatSuggestedBranch) => {
    if (isBusy) return;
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
    notify(t.toast.branchAddedFromChat);
  };

  const handleConfirmClearChat = () => {
    if (isBusy) return;
    onUpdateIdea({
      ...idea,
      chatHistory: [],
      updatedAt: new Date().toISOString(),
    });
    setConfirmClearOpen(false);
    notify(t.toast.chatCleared);
  };

  return (
    <div className="mx-auto w-full min-w-0 max-w-4xl px-4 sm:px-6 py-4 sm:py-8 pb-24 md:pb-8 flex flex-col min-h-[calc(100dvh-154px)] md:min-h-[calc(100dvh-88px)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-medium text-blue-600 mb-1">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t.chat.kicker} · {contextLabel}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              {t.chat.title}
            </h1>
            <InfoButton info={t.info.items.geminiChat} />
          </div>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {t.chat.subtitlePrefix} <strong>{idea.title}</strong>. {t.chat.subtitleSuffix}
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => setConfirmClearOpen(true)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 shrink-0 min-h-[44px] sm:min-h-[40px]"
          >
            <Trash2 className="w-3.5 h-3.5 text-slate-400" />
            <span>{t.chat.clearChat}</span>
          </button>
        )}
      </div>

      {isBusy && activeTask && (
        <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/75 px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-blue-950">
          <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="font-semibold">{t.backgroundAi.taskLabels[activeTask.kind]}</p>
            <p className="text-xs text-blue-900/85 mt-0.5 leading-relaxed">
              {t.backgroundAi.actionsLockedNotice}
            </p>
          </div>
        </div>
      )}

      {/* Conversation Area (uses single page scroll, no nested scrollbars) */}
      <div className="flex-1 py-5 space-y-4">
        {messages.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 space-y-5">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                  {t.chat.emptyTitle}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                  {t.chat.emptyDesc}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {t.chat.starterPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleSend(prompt)}
                  className="text-left rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs sm:text-sm font-medium text-slate-800 hover:border-blue-400 hover:bg-blue-50/50 disabled:opacity-50 active:scale-[0.98] transition-all min-h-[52px]"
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
                    className={`max-w-[92%] sm:max-w-[82%] min-w-0 rounded-2xl p-4 ${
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
                      {isUser ? t.chat.you : t.chat.strategist}
                    </p>
                    <div className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                      {msg.text}
                    </div>

                    {!isUser &&
                      Array.isArray(msg.suggestedBranches) &&
                      msg.suggestedBranches.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-slate-500">
                              {t.chat.suggestedBranches}
                            </span>
                            <button
                              type="button"
                              onClick={onOpenMindMap}
                              className="text-[11px] font-medium text-blue-600 hover:text-blue-700"
                            >
                              {t.chat.viewMap}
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
                                    disabled={alreadyAdded || isBusy}
                                    onClick={() => handleAddBranchToMap(branch)}
                                    className={`inline-flex items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium shrink-0 min-h-[38px] transition-colors disabled:opacity-50 ${
                                      alreadyAdded
                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                        : 'bg-slate-900 text-white hover:bg-slate-800'
                                    }`}
                                  >
                                    {alreadyAdded ? (
                                      <>
                                        <Check className="w-3.5 h-3.5" />
                                        <span>{t.chat.onMap}</span>
                                      </>
                                    ) : (
                                      <>
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>{t.chat.addToMap}</span>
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
                  <span>{t.chat.analyzing}</span>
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
        className="sticky bottom-[calc(3.75rem+env(safe-area-inset-bottom,0px))] md:bottom-4 bg-white rounded-2xl border border-slate-300 p-2 shadow-sm flex items-center gap-2 min-w-0"
      >
        <input
          type="text"
          disabled={isBusy}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t.chat.inputPlaceholder}
          aria-label={t.chat.strategist}
          className="flex-1 min-w-0 bg-transparent px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:opacity-50 min-h-[44px]"
        />
        <button
          type="submit"
          disabled={isBusy || !input.trim()}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs sm:text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 active:scale-[0.98] transition-all shrink-0 min-h-[44px]"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
          <span className="hidden sm:inline">{t.chat.askGemini}</span>
        </button>
      </form>

      <ConfirmDialog
        isOpen={confirmClearOpen}
        title={t.confirm.clearChatTitle}
        description={t.confirm.clearChatDesc}
        onConfirm={handleConfirmClearChat}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
};
