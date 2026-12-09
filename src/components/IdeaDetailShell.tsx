import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ClipboardCheck,
  Layers,
  LayoutGrid,
  MessageSquare,
  Network,
  Star,
  User,
  X,
} from 'lucide-react';
import { resolveFounderContextForIdea } from '../storage';
import type {
  AppPreferences,
  IdeaDetailTab,
  IdeaProfileContext,
  IdeaRecord,
  NamedFounderProfile,
} from '../types';
import { GeminiChatPanel } from './GeminiChatPanel';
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
  onNewIdea,
  onOpenProfileBuilder,
}) => {
  const [profileSheetOpen, setProfileSheetOpen] = useState(false);

  const { founderProfile, contextLabel, matchedProfiles } = useMemo(
    () =>
      resolveFounderContextForIdea(
        idea,
        allProfiles,
        preferences.strictConstraintsInAi
      ),
    [idea, allProfiles, preferences.strictConstraintsInAi]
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
      label: 'Mind Map',
      meta: `${idea.mindMap.nodes.length} nodes`,
      icon: <Network className="w-4 h-4" />,
    },
    {
      id: 'validation',
      label: 'Validation',
      meta: idea.validationReport
        ? `${idea.validationReport.overallScore}/100`
        : `${skillsDone}/${skillsTotal} skills`,
      icon: <ClipboardCheck className="w-4 h-4" />,
    },
    {
      id: 'canvas',
      label: 'Lean Canvas',
      meta: idea.leanCanvas ? 'Ready' : 'Not built',
      icon: <LayoutGrid className="w-4 h-4" />,
    },
    {
      id: 'chat',
      label: 'Gemini AI',
      meta: `${(idea.chatHistory || []).length} msgs`,
      icon: <MessageSquare className="w-4 h-4" />,
    },
  ];

  const applyProfileContext = (next: IdeaProfileContext) => {
    onUpdateIdea({
      ...idea,
      profileContext: next,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSelectCombineAll = () => {
    applyProfileContext({
      mode: 'combine_all',
      selectedProfileIds: allProfiles.map((p) => p.id),
      label: `All Profiles (${allProfiles.length})`,
    });
    setProfileSheetOpen(false);
  };

  const handleSelectSingleProfile = (prof: NamedFounderProfile) => {
    applyProfileContext({
      mode: 'single',
      selectedProfileIds: [prof.id],
      label: prof.name,
    });
    setProfileSheetOpen(false);
  };

  const handleToggleProfile = (prof: NamedFounderProfile) => {
    const currentIds =
      idea.profileContext?.mode === 'combine_all'
        ? allProfiles.map((p) => p.id)
        : matchedProfiles.map((p) => p.id);

    const nextIds = currentIds.includes(prof.id)
      ? currentIds.length > 1
        ? currentIds.filter((id) => id !== prof.id)
        : currentIds
      : [...currentIds, prof.id];

    const picked = allProfiles.filter((p) => nextIds.includes(p.id));
    applyProfileContext({
      mode: picked.length === allProfiles.length && allProfiles.length > 1 ? 'combine_all' : picked.length > 1 ? 'custom' : 'single',
      selectedProfileIds: picked.map((p) => p.id),
      label:
        picked.length === allProfiles.length && allProfiles.length > 1
          ? `All Profiles (${picked.length})`
          : picked.length > 1
            ? `Combined (${picked.length})`
            : picked[0]?.name || 'Default Profile',
    });
  };

  return (
    <div className="flex flex-1 flex-col md:flex-row min-h-[calc(100vh-48px)] md:min-h-[calc(100vh-64px)]">
      {/* Desktop Left-Side Idea Detail Menu */}
      <aside
        className="hidden md:flex md:w-64 lg:w-68 shrink-0 flex-col border-r border-slate-200 bg-white"
        aria-label="Idea Detail Navigation"
      >
        <div className="p-4 border-b border-slate-100">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors min-h-[32px]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All Ideas</span>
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
            Idea Workspace
          </p>
          {menuItems.map((item) => {
            const isActive = activeSection === item.id;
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
                    {item.icon}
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
              <span className="text-[11px] font-medium text-slate-500">Founder Context</span>
              <button
                type="button"
                onClick={() => setProfileSheetOpen(true)}
                className="text-[11px] font-semibold text-blue-600 hover:text-blue-700"
              >
                Switch
              </button>
            </div>
            <p className="font-semibold text-slate-900 truncate flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span className="truncate">{contextLabel}</span>
            </p>
            <p className="text-[11px] text-slate-500 font-mono tabular-nums">
              {founderProfile.skills.length} skills active
            </p>
          </div>

          <div className="flex items-center justify-between text-slate-500">
            <span>Skillset Ready</span>
            <span className="font-mono font-semibold text-slate-800 tabular-nums">
              {skillsDone}/{skillsTotal}
            </span>
          </div>
          {idea.validationReport && (
            <div className="flex items-center justify-between text-slate-500">
              <span>AI Verdict</span>
              <span
                className={`font-semibold ${
                  idea.validationReport.verdict === 'WORKS'
                    ? 'text-emerald-700'
                    : idea.validationReport.verdict === 'NEEDS_PIVOT'
                      ? 'text-amber-700'
                      : 'text-red-700'
                }`}
              >
                {idea.validationReport.verdict.replace(/_/g, ' ')}
              </span>
            </div>
          )}
        </div>
      </aside>

      {/* Main Idea Detail Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Mobile Profile Context Strip (non-sticky so viewport stays open) */}
        <div className="md:hidden bg-slate-100/80 border-b border-slate-200 px-4 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 text-xs">
            <Layers className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span className="text-slate-500 shrink-0">Profile:</span>
            <span className="font-semibold text-slate-900 truncate">{contextLabel}</span>
          </div>
          <button
            type="button"
            onClick={() => setProfileSheetOpen(true)}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 px-2 py-1 rounded-md bg-white border border-slate-200 shrink-0 min-h-[32px]"
          >
            Switch
          </button>
        </div>

        <div className="flex-1 min-w-0">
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
              onNewIdea={onNewIdea}
              onBackHome={onBackHome}
              onProceedToCanvas={() => onSelectSection('canvas')}
            />
          )}

          {activeSection === 'canvas' && (
            <LeanCanvasView
              idea={idea}
              founderProfile={founderProfile}
              onUpdateIdea={onUpdateIdea}
              onNewIdea={onNewIdea}
              onBackHome={onBackHome}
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
            className="flex flex-col items-center justify-center h-full min-h-[44px] text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="text-[10px] font-medium tracking-tight mt-0.5">Ideas</span>
          </button>

          {menuItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`flex flex-col items-center justify-center h-full min-h-[44px] transition-colors ${
                  isActive ? 'text-blue-600' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.icon}
                <span className="text-[10px] font-medium tracking-tight mt-0.5 truncate max-w-[64px]">
                  {item.id === 'mindmap'
                    ? 'Map'
                    : item.id === 'validation'
                      ? 'Validate'
                      : item.id === 'canvas'
                        ? 'Canvas'
                        : 'Gemini AI'}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Switch Profile Context Bottom Sheet / Modal */}
      {profileSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Switch Founder Profile Context"
          onClick={(e) => {
            if (e.target === e.currentTarget) setProfileSheetOpen(false);
          }}
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 sm:p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="sm:hidden flex justify-center -mt-2">
              <div className="w-10 h-1.5 rounded-full bg-slate-300" />
            </div>

            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Founder Profile Context
                </h3>
                <p className="text-xs text-slate-500">
                  Select a specific profile or combine all profiles for this idea.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProfileSheetOpen(false)}
                className="p-2 -mr-2 text-slate-400 hover:text-slate-700 min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label="Close profile switcher"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {allProfiles.length === 0 ? (
              <div className="py-4 text-center space-y-3">
                <p className="text-sm text-slate-600">
                  You haven&apos;t created any profiles yet.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setProfileSheetOpen(false);
                    onOpenProfileBuilder();
                  }}
                  className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-medium text-white min-h-[44px]"
                >
                  Open Profile Builder
                </button>
              </div>
            ) : (
              <div className="space-y-2.5 overflow-y-auto flex-1">
                {allProfiles.length > 1 && (
                  <button
                    type="button"
                    onClick={handleSelectCombineAll}
                    className={`w-full flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors min-h-[56px] ${
                      idea.profileContext?.mode === 'combine_all'
                        ? 'border-blue-600 bg-blue-50/70'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Layers className="w-4 h-4 text-blue-600 shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          Combine All Profiles ({allProfiles.length})
                        </p>
                        <p className="text-xs text-slate-500">
                          Merge all skills, experience &amp; passions together
                        </p>
                      </div>
                    </div>
                    {idea.profileContext?.mode === 'combine_all' && (
                      <Check className="w-4 h-4 text-blue-600 shrink-0" />
                    )}
                  </button>
                )}

                {allProfiles.map((prof) => {
                  const isSelected = matchedProfiles.some((m) => m.id === prof.id);
                  return (
                    <div
                      key={prof.id}
                      className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 min-h-[56px] ${
                        isSelected
                          ? 'border-blue-500 bg-white ring-1 ring-blue-500/20'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectSingleProfile(prof)}
                        className="flex-1 min-w-0 text-left"
                      >
                        <div className="flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="text-sm font-semibold text-slate-900 truncate">
                            {prof.name}
                          </span>
                          {prof.isDefault && (
                            <Star className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {prof.roleLabel || `${prof.skills.length} skills`}
                        </p>
                      </button>

                      {allProfiles.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleToggleProfile(prof)}
                          aria-label={`Toggle ${prof.name}`}
                          className={`h-7 w-7 rounded-lg border flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-300 bg-white text-transparent'
                          }`}
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setProfileSheetOpen(false);
                  onOpenProfileBuilder();
                }}
                className="text-xs font-medium text-blue-600 hover:text-blue-700 min-h-[40px]"
              >
                Manage in Profile Builder
              </button>
              <button
                type="button"
                onClick={() => setProfileSheetOpen(false)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white min-h-[40px]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
