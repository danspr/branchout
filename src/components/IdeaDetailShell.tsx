import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ClipboardCheck,
  Layers,
  LayoutGrid,
  Loader2,
  MessageSquare,
  Network,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { resolveFounderContextForIdea } from '../storage';
import type {
  AppPreferences,
  IdeaDetailTab,
  IdeaRecord,
  NamedFounderProfile,
} from '../types';
import { useAiTasks } from './AiTaskContext';
import { GeminiChatPanel } from './GeminiChatPanel';
import { InfoButton } from './InfoButton';
import { IdeaProfilePickerModal } from './IdeaProfilePickerModal';
import { LeanCanvasView } from './LeanCanvasView';
import { MindMapWorkspace } from './MindMapWorkspace';
import { ValidationView } from './ValidationView';

interface IdeaDetailShellProps {
  idea: IdeaRecord;
  activeSection: IdeaDetailTab;
  allProfiles: NamedFounderProfile[];
  preferences: AppPreferences;
  onSelectSection: (section: IdeaDetailTab) => void;
  onBackHome: () => void;
  onUpdateIdea: (updated: IdeaRecord) => void;
  onCreatePivotedIdea: (newIdea: IdeaRecord) => Promise<void>;
  onNewIdea: () => void;
  onOpenProfileBuilder: () => void;
}

export const IdeaDetailShell: React.FC<IdeaDetailShellProps> = ({
  idea,
  activeSection,
  allProfiles,
  preferences,
  onSelectSection,
  onBackHome,
  onUpdateIdea,
  onCreatePivotedIdea,
  onNewIdea,
  onOpenProfileBuilder,
}) => {
  const { lang, t } = useI18n();
  const { getTaskForIdea } = useAiTasks();
  const [profileSheetOpen, setProfileSheetOpen] = useState(false);
  const [confirmedWeakCanvasKey, setConfirmedWeakCanvasKey] = useState<string | null>(null);
  const currentWeakCanvasKey = `${idea.id}:${idea.validationReport?.generatedAt ?? 'none'}:${idea.userPreference ?? 'none'}`;
  const activeTask = getTaskForIdea(idea.id);
  const isBusy = Boolean(activeTask);

  const { founderProfile, contextLabel, matchedProfiles } = useMemo(
    () =>
      resolveFounderContextForIdea(
        idea,
        allProfiles,
        preferences.strictConstraintsInAi,
        lang
      ),
    [idea, allProfiles, preferences.strictConstraintsInAi, lang]
  );

  const skillsDone = (idea.requiredSkills || []).filter((s) => s.userCompleted).length;
  const skillsTotal = (idea.requiredSkills || []).length;

  const menuItems: {
    id: IdeaDetailTab;
    label: string;
    meta: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'mindmap',
      label: t.ideaShell.mindMap,
      meta: `${idea.mindMap.nodes.length} ${t.ideaShell.nodes}`,
      icon: <Network className="w-4 h-4" />,
    },
    {
      id: 'validation',
      label: t.ideaShell.validation,
      meta: idea.validationReport
        ? `${idea.validationReport.overallScore}/100`
        : `${skillsDone}/${skillsTotal} ${t.ideaShell.skills}`,
      icon: <ClipboardCheck className="w-4 h-4" />,
    },
    {
      id: 'canvas',
      label: t.ideaShell.leanCanvas,
      meta: idea.leanCanvas ? t.ideaShell.ready : t.ideaShell.notBuilt,
      icon: <LayoutGrid className="w-4 h-4" />,
    },
    {
      id: 'chat',
      label: t.ideaShell.geminiAi,
      meta: `${(idea.chatHistory || []).length} ${t.ideaShell.msgs}`,
      icon: <MessageSquare className="w-4 h-4" />,
    },
  ];

  const isMindMap = activeSection === 'mindmap';

  return (
    <div
      className={`flex flex-1 flex-col md:flex-row w-full max-w-full ${
        isMindMap
          ? 'min-h-0 overflow-hidden pb-[calc(3.5rem+1px+env(safe-area-inset-bottom,0px))] md:pb-0'
          : 'overflow-x-clip min-h-[calc(100dvh-48px)] md:min-h-[calc(100dvh-64px)]'
      }`}
    >
      {/* Desktop Left-Side Idea Detail Menu */}
      <aside
        className={`hidden md:flex md:w-64 lg:w-68 shrink-0 flex-col border-r border-slate-200 bg-white ${
          isMindMap ? 'min-h-0 overflow-y-auto' : ''
        }`}
        aria-label="Idea Detail Navigation"
      >
        <div className="p-4 border-b border-slate-100">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors min-h-[32px]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t.ideaShell.allIdeas}</span>
          </button>

          <h2 className="mt-2.5 text-sm font-bold text-slate-900 leading-snug line-clamp-2">
            {idea.title}
          </h2>
          {idea.targetMarket && (
            <p className="mt-1 text-xs text-slate-500 line-clamp-2">{idea.targetMarket}</p>
          )}
        </div>

        <nav className="p-3 space-y-1 flex-1">
          <p className="px-2.5 pb-1 text-[11px] font-medium text-slate-400">
            {t.ideaShell.ideaWorkspace}
          </p>
          {menuItems.map((item) => {
            const isActive = activeSection === item.id;
            const isTaskSection = activeTask?.section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm transition-colors min-h-[44px] ${
                  isActive
                    ? 'bg-slate-900 text-white font-medium'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <span className={isActive ? 'text-blue-300' : 'text-slate-400'}>
                    {isTaskSection ? (
                      <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                    ) : (
                      item.icon
                    )}
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                <span
                  className={`font-mono text-[11px] tabular-nums shrink-0 ${
                    isActive ? 'text-slate-300' : 'text-slate-400'
                  }`}
                >
                  {item.meta}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Active Profile Context + Summary */}
        <div className="p-4 border-t border-slate-100 space-y-3 text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                <span>{t.ideaShell.founderContext}</span>
                <InfoButton info={t.info.items.founderContext} tone="subtle" />
              </span>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setProfileSheetOpen(true)}
                className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-45"
              >
                {t.ideaShell.switchBtn}
              </button>
            </div>
            <p className="font-semibold text-slate-900 flex items-center gap-1.5 min-w-0">
              <Layers className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span className="truncate">{contextLabel}</span>
            </p>
            {matchedProfiles.length > 1 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {matchedProfiles.map((prof) => (
                  <span
                    key={prof.id}
                    className="inline-block max-w-full truncate rounded-md bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-700"
                  >
                    {prof.name}
                  </span>
                ))}
              </div>
            )}
            <p className="text-[11px] text-slate-500 font-mono tabular-nums">
              {founderProfile.skills.length} {t.ideaShell.skillsActive}
            </p>
          </div>

          <div className="flex items-center justify-between text-slate-500">
            <span className="inline-flex items-center gap-1">
              <span>{t.ideaShell.skillsetReady}</span>
              <InfoButton info={t.info.items.skillsetSummary} tone="subtle" />
            </span>
            <span className="font-mono font-semibold text-slate-800 tabular-nums">
              {skillsDone}/{skillsTotal}
            </span>
          </div>
          {idea.validationReport && (
            <div className="flex items-center justify-between text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span>{t.ideaShell.aiVerdict}</span>
                <InfoButton info={t.info.items.verdictSidebar} tone="subtle" />
              </span>
              <span
                className={`font-semibold ${
                  idea.validationReport.verdict === 'WORKS'
                    ? 'text-emerald-700'
                    : idea.validationReport.verdict === 'NEEDS_PIVOT'
                      ? 'text-amber-700'
                      : 'text-red-700'
                }`}
              >
                {t.validation.verdictLabels[idea.validationReport.verdict].split(' · ')[0]}
              </span>
            </div>
          )}
        </div>
      </aside>

      {/* Main Idea Detail Viewport */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col">
        {/* Compact Mobile Profile Context Strip (non-sticky so viewport stays open) */}
        <div className="md:hidden shrink-0 bg-slate-100/80 border-b border-slate-200 px-3 py-1.5 flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0 text-xs">
            <Layers className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span className="text-slate-500 shrink-0">{t.ideaShell.profileLabel}:</span>
            <span className="font-semibold text-slate-900 truncate">{contextLabel}</span>
            <InfoButton info={t.info.items.founderContext} tone="subtle" />
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => setProfileSheetOpen(true)}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-45 px-2.5 py-1 rounded-lg bg-white border border-slate-200 shrink-0 min-h-[34px] active:scale-[0.97] transition-all"
          >
            {t.ideaShell.switchBtn}
          </button>
        </div>

        <div className={`flex-1 min-w-0 ${isMindMap ? 'min-h-0 flex flex-col overflow-hidden' : ''}`}>
          {activeSection === 'mindmap' && (
            <MindMapWorkspace
              idea={idea}
              founderProfile={founderProfile}
              initialMobileView={preferences.defaultMobileMapView}
              onUpdateIdea={onUpdateIdea}
              onNewIdea={onNewIdea}
              onBackHome={onBackHome}
              onProceedToValidation={() => onSelectSection('validation')}
            />
          )}

          {activeSection === 'validation' && (
            <ValidationView
              idea={idea}
              founderProfile={founderProfile}
              onUpdateIdea={onUpdateIdea}
              onCreatePivotedIdea={onCreatePivotedIdea}
              onPivotAppliedNavigate={() => onSelectSection('mindmap')}
              onNewIdea={onNewIdea}
              onBackHome={onBackHome}
              onProceedToCanvas={() => {
                setConfirmedWeakCanvasKey(currentWeakCanvasKey);
                onSelectSection('canvas');
              }}
            />
          )}

          {activeSection === 'canvas' && (
            <LeanCanvasView
              idea={idea}
              founderProfile={founderProfile}
              onUpdateIdea={onUpdateIdea}
              onNewIdea={onNewIdea}
              onBackHome={onBackHome}
              onGoToValidation={() => onSelectSection('validation')}
              skipWeakPrompt={confirmedWeakCanvasKey === currentWeakCanvasKey}
            />
          )}

          {activeSection === 'chat' && (
            <GeminiChatPanel
              idea={idea}
              founderProfile={founderProfile}
              contextLabel={contextLabel}
              onUpdateIdea={onUpdateIdea}
              onOpenMindMap={() => onSelectSection('mindmap')}
            />
          )}
        </div>
      </div>

      {/* Mobile Bottom Idea Detail Menu */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
        aria-label="Mobile Idea Detail Navigation"
      >
        <div className="grid grid-cols-5 h-14 items-center">
          <button
            type="button"
            onClick={onBackHome}
            className="flex flex-col items-center justify-center h-full min-h-[44px] text-slate-500 hover:text-slate-900 active:scale-[0.96] transition-all"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="text-[10px] font-medium tracking-tight mt-0.5 truncate max-w-[60px]">{t.ideaShell.ideasTab}</span>
          </button>

          {menuItems.map((item) => {
            const isActive = activeSection === item.id;
            const isTaskSection = activeTask?.section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`flex flex-col items-center justify-center h-full min-h-[44px] active:scale-[0.96] transition-all ${
                  isActive ? 'text-blue-600' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {isTaskSection ? (
                  <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
                ) : (
                  item.icon
                )}
                <span className="text-[10px] font-medium tracking-tight mt-0.5 truncate max-w-[64px]">
                  {item.id === 'mindmap'
                    ? t.ideaShell.mapTab
                    : item.id === 'validation'
                      ? t.ideaShell.validateTab
                      : item.id === 'canvas'
                        ? t.ideaShell.canvasTab
                        : t.ideaShell.aiTab}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <IdeaProfilePickerModal
        isOpen={profileSheetOpen && !isBusy}
        idea={idea}
        allProfiles={allProfiles}
        strictConstraintsInAi={preferences.strictConstraintsInAi}
        onClose={() => setProfileSheetOpen(false)}
        onUpdateIdea={onUpdateIdea}
        onOpenProfileBuilder={onOpenProfileBuilder}
      />
    </div>
  );
};
