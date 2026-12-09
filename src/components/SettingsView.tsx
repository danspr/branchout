import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Layers,
  LogOut,
  Sliders,
  Smartphone,
  Sparkles,
  User,
  UserCog,
} from 'lucide-react';
import type { AppPreferences, AuthUser } from '../types';
import { PWAInstallButton } from './PWAControls';

interface SettingsViewProps {
  user: AuthUser;
  preferences: AppPreferences;
  profileCount: number;
  onChangePreferences: (updated: Partial<AppPreferences>) => void;
  onOpenProfileBuilder: () => void;
  onBackHome: () => void;
  onLogout: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  preferences,
  profileCount,
  onChangePreferences,
  onOpenProfileBuilder,
  onBackHome,
  onLogout,
}) => {
  const [savedNotice, setSavedNotice] = useState(false);

  const updatePref = <K extends keyof AppPreferences>(key: K, value: AppPreferences[K]) => {
    onChangePreferences({ [key]: value });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1600);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-6 sm:py-8 pb-28 md:pb-12 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 mb-2 min-h-[32px]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Idea History</span>
          </button>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Application Settings
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure default AI evaluation behavior, mobile workspace layout, and account preferences.
          </p>
        </div>

        {savedNotice && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 shrink-0">
            <Check className="w-3.5 h-3.5" />
            Preferences saved
          </span>
        )}
      </div>

      {/* Account Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white font-semibold text-sm">
            {user.name.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <User className="w-3.5 h-3.5" />
              <span>Signed In Account</span>
            </div>
            <p className="text-base font-semibold text-slate-900 truncate">{user.name}</p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenProfileBuilder}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[44px]"
          >
            <UserCog className="w-4 h-4 text-blue-600" />
            <span>Profile Builder ({profileCount})</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-100 transition-colors min-h-[44px]"
          >
            <LogOut className="w-4 h-4" />
            <span>Log Out</span>
          </button>
        </div>
      </section>

      {/* AI & Idea Defaults */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <Sparkles className="w-4 h-4 text-blue-600" />
          <h2 className="text-base font-semibold text-slate-900">
            AI Brainstorming &amp; Validation Preferences
          </h2>
        </div>

        {/* Default Profile Mode */}
        <div className="space-y-2.5">
          <div>
            <p className="text-sm font-medium text-slate-900">
              Default Profile Selection for New Ideas
            </p>
            <p className="text-xs text-slate-500">
              Choose whether new ideas default to your primary profile or combine every profile you built.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => updatePref('defaultProfileMode', 'single')}
              className={`rounded-xl border p-4 text-left transition-all min-h-[76px] ${
                preferences.defaultProfileMode === 'single'
                  ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600/20'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <p className="text-sm font-semibold text-slate-900">Use Default Profile</p>
              <p className="mt-0.5 text-xs text-slate-600">
                Start with your marked default persona (you can switch per idea).
              </p>
            </button>

            <button
              type="button"
              onClick={() => updatePref('defaultProfileMode', 'combine_all')}
              className={`rounded-xl border p-4 text-left transition-all min-h-[76px] ${
                preferences.defaultProfileMode === 'combine_all'
                  ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600/20'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-blue-600" />
                <p className="text-sm font-semibold text-slate-900">Combine All Profiles</p>
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                Automatically merge all your saved skills, experience, and passions.
              </p>
            </button>
          </div>
        </div>

        {/* Boolean Toggles */}
        <div className="divide-y divide-slate-100 border-t border-slate-100">
          <label className="flex items-center justify-between gap-4 py-4 cursor-pointer min-h-[60px]">
            <div>
              <p className="text-sm font-medium text-slate-900">
                Auto-map Mind Map &amp; Required Skills on Creation
              </p>
              <p className="text-xs text-slate-500">
                Pre-check the Gemini auto-generation option whenever you start a new idea.
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferences.defaultAutoExpand}
              onChange={(e) => updatePref('defaultAutoExpand', e.target.checked)}
              className="h-5 w-5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-4 py-4 cursor-pointer min-h-[60px]">
            <div>
              <p className="text-sm font-medium text-slate-900">
                Enforce Time &amp; Budget Constraints in AI Verdicts
              </p>
              <p className="text-xs text-slate-500">
                Strictly weigh your weekly hours and budget limits when scoring feasibility.
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferences.strictConstraintsInAi}
              onChange={(e) => updatePref('strictConstraintsInAi', e.target.checked)}
              className="h-5 w-5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 shrink-0"
            />
          </label>
        </div>
      </section>

      {/* Mobile & Workspace Preferences */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <Smartphone className="w-4 h-4 text-blue-600" />
          <h2 className="text-base font-semibold text-slate-900">
            Mobile &amp; Interface Preferences
          </h2>
        </div>

        <div className="space-y-2.5">
          <div>
            <p className="text-sm font-medium text-slate-900">
              Default Mobile Mind Map View
            </p>
            <p className="text-xs text-slate-500">
              Choose how Mind Maps open first on phone screens.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => updatePref('defaultMobileMapView', 'canvas')}
              className={`rounded-xl border p-3.5 text-left transition-all min-h-[64px] ${
                preferences.defaultMobileMapView === 'canvas'
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              <p className="text-xs sm:text-sm font-semibold">Interactive Canvas</p>
              <p
                className={`mt-0.5 text-[11px] ${
                  preferences.defaultMobileMapView === 'canvas' ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                Touch pan &amp; zoom nodes
              </p>
            </button>

            <button
              type="button"
              onClick={() => updatePref('defaultMobileMapView', 'list')}
              className={`rounded-xl border p-3.5 text-left transition-all min-h-[64px] ${
                preferences.defaultMobileMapView === 'list'
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              <p className="text-xs sm:text-sm font-semibold">Branch List</p>
              <p
                className={`mt-0.5 text-[11px] ${
                  preferences.defaultMobileMapView === 'list' ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                One-handed card outline
              </p>
            </button>
          </div>
        </div>

        <label className="flex items-center justify-between gap-4 pt-3 border-t border-slate-100 cursor-pointer min-h-[56px]">
          <div className="flex items-start gap-2.5">
            <Sliders className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-slate-900">Compact Idea History Cards</p>
              <p className="text-xs text-slate-500">
                Hide personal note fields on the Home list until you open an idea.
              </p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={preferences.compactHistoryCards}
            onChange={(e) => updatePref('compactHistoryCards', e.target.checked)}
            className="h-5 w-5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 shrink-0"
          />
        </label>
      </section>

      {/* Installable Mobile & Desktop PWA */}
      <section className="rounded-2xl border border-slate-200 bg-slate-900 text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-white">Installable Mobile &amp; Desktop PWA</h3>
          <p className="mt-1 text-xs text-slate-300 leading-relaxed max-w-lg">
            Install VentureAtlas on your home screen for quick mobile brainstorming, mind mapping,
            and SQLite-synced idea validation.
          </p>
        </div>
        <div className="shrink-0">
          <PWAInstallButton variant="card" />
        </div>
      </section>
    </div>
  );
};
