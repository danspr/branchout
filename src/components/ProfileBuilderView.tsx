import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Check,
  Clock,
  Compass,
  Copy,
  Flame,
  Plus,
  Sparkles,
  Star,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import type { NamedFounderProfile } from '../types';

const SUGGESTED_SKILLS = [
  'Software Engineering',
  'B2B Sales',
  'Digital Marketing',
  'Operations & Logistics',
  'Product Design',
  'Financial Modeling',
  'Content & Community',
  'Customer Discovery',
  'AI & Automation',
  'Supply Chain',
];

interface ProfileBuilderViewProps {
  profiles: NamedFounderProfile[];
  onCreateProfile: (payload: {
    name: string;
    roleLabel: string;
    skills: string[];
    experience: string;
    passion: string;
    constraints: string;
    isDefault: boolean;
  }) => Promise<NamedFounderProfile>;
  onUpdateProfile: (updated: NamedFounderProfile) => void;
  onDeleteProfile: (id: string) => Promise<void>;
  onLoadSample: () => Promise<void>;
  onCreateIdea: () => void;
  onBackHome: () => void;
}

type MobileSectionFilter = 'all' | 'identity' | 'skills' | 'experience' | 'passion' | 'constraints';

export const ProfileBuilderView: React.FC<ProfileBuilderViewProps> = ({
  profiles,
  onCreateProfile,
  onUpdateProfile,
  onDeleteProfile,
  onLoadSample,
  onCreateIdea,
  onBackHome,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(
    () => (profiles.find((p) => p.isDefault) || profiles[0])?.id ?? null
  );
  const [skillInput, setSkillInput] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [creatingNew, setCreatingNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('');
  const [submittingNew, setSubmittingNew] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [mobileSection, setMobileSection] = useState<MobileSectionFilter>('all');

  useEffect(() => {
    if (profiles.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !profiles.some((p) => p.id === selectedId)) {
      const def = profiles.find((p) => p.isDefault) || profiles[0];
      setSelectedId(def.id);
    }
  }, [profiles, selectedId]);

  const activeProfile = profiles.find((p) => p.id === selectedId) ?? null;

  const flashSaved = () => {
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1600);
  };

  const updateField = <K extends keyof NamedFounderProfile>(
    key: K,
    value: NamedFounderProfile[K]
  ) => {
    if (!activeProfile) return;
    onUpdateProfile({
      ...activeProfile,
      [key]: value,
      updatedAt: new Date().toISOString(),
    });
    flashSaved();
  };

  const addSkill = (raw: string) => {
    if (!activeProfile) return;
    const clean = raw.trim();
    if (!clean) return;
    if (activeProfile.skills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSkillInput('');
      return;
    }
    updateField('skills', [...activeProfile.skills, clean]);
    setSkillInput('');
  };

  const removeSkill = (skill: string) => {
    if (!activeProfile) return;
    updateField(
      'skills',
      activeProfile.skills.filter((s) => s !== skill)
    );
  };

  const handleCreateNewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setSubmittingNew(true);
    try {
      const created = await onCreateProfile({
        name: newName.trim(),
        roleLabel: newRole.trim(),
        skills: [],
        experience: '',
        passion: '',
        constraints: '',
        isDefault: profiles.length === 0,
      });
      setSelectedId(created.id);
      setNewName('');
      setNewRole('');
      setCreatingNew(false);
    } finally {
      setSubmittingNew(false);
    }
  };

  const handleDuplicateProfile = async () => {
    if (!activeProfile) return;
    setSubmittingNew(true);
    try {
      const created = await onCreateProfile({
        name: `${activeProfile.name} (Copy)`,
        roleLabel: activeProfile.roleLabel,
        skills: [...activeProfile.skills],
        experience: activeProfile.experience,
        passion: activeProfile.passion,
        constraints: activeProfile.constraints,
        isDefault: false,
      });
      setSelectedId(created.id);
    } finally {
      setSubmittingNew(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteProfile(id);
    } finally {
      setDeletingId(null);
    }
  };

  const getCompleteness = (p: NamedFounderProfile) => {
    const checks = [
      p.skills.length > 0,
      p.experience.trim().length > 10,
      p.passion.trim().length > 10,
      p.constraints.trim().length > 5,
    ];
    return checks.filter(Boolean).length;
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-8 pb-28 md:pb-12 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-blue-600 mb-1">
            Profile Builder · Multiple Founder Personas
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Build your skill &amp; experience profiles
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
            Create one or more detailed profiles (e.g. Technical Builder, Industry Operator, Creative
            Strategist). When adding a new idea, choose a single profile or combine all of them.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
              <Check className="w-3.5 h-3.5" />
              Saved
            </span>
          )}
          <button
            type="button"
            onClick={onLoadSample}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            <span>Load Sample Profile</span>
          </button>
          <button
            type="button"
            onClick={() => setCreatingNew(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>New Profile</span>
          </button>
        </div>
      </div>

      {/* Inline Quick Create Profile Drawer */}
      {creatingNew && (
        <form
          onSubmit={handleCreateNewSubmit}
          className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Create New Founder Profile</h2>
            <button
              type="button"
              onClick={() => setCreatingNew(false)}
              className="p-2 text-slate-400 hover:text-slate-700 min-h-[40px] min-w-[40px] flex items-center justify-center"
              aria-label="Cancel new profile"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="new-prof-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Profile Name
              </label>
              <input
                id="new-prof-name"
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Full-Stack AI Engineer"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none min-h-[44px]"
              />
            </div>

            <div>
              <label htmlFor="new-prof-role" className="block text-xs font-semibold text-slate-700 mb-1">
                Specialty / Role Tag (Optional)
              </label>
              <input
                id="new-prof-role"
                type="text"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                placeholder="e.g., SaaS Architecture & Automation"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none min-h-[44px]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreatingNew(false)}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[44px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingNew || !newName.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60 min-h-[44px]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{submittingNew ? 'Creating...' : 'Create Profile'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Mobile Interactive Profile Switcher Carousel */}
      {profiles.length > 0 && (
        <div className="lg:hidden space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-medium">Your Profiles ({profiles.length})</span>
            <span>Swipe to switch</span>
          </div>
          <div className="flex gap-2.5 overflow-x-auto snap-x snap-mandatory pb-2">
            {profiles.map((p) => {
              const isSelected = p.id === activeProfile?.id;
              const score = getCompleteness(p);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedId(p.id)}
                  className={`snap-start shrink-0 w-56 rounded-2xl border p-3.5 text-left transition-all active:scale-[0.98] min-h-[76px] ${
                    isSelected
                      ? 'border-blue-600 bg-slate-900 text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-900 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold truncate">{p.name}</span>
                    {p.isDefault && (
                      <Star
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isSelected ? 'text-amber-300 fill-amber-300' : 'text-amber-500 fill-amber-500'
                        }`}
                      />
                    )}
                  </div>
                  <p
                    className={`mt-0.5 text-xs truncate ${
                      isSelected ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {p.roleLabel || `${p.skills.length} skills`}
                  </p>
                  <div className="mt-2.5 flex items-center justify-between text-[11px] font-mono tabular-nums">
                    <span className={isSelected ? 'text-blue-300' : 'text-slate-500'}>
                      {p.skills.length} skills
                    </span>
                    <span className={isSelected ? 'text-emerald-300' : 'text-slate-600'}>
                      {score}/4 ready
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {profiles.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-4">
          <Compass className="w-10 h-10 text-blue-600 mx-auto" />
          <div>
            <h2 className="text-lg font-bold text-slate-900">Create your first Founder Profile</h2>
            <p className="mt-1 text-sm text-slate-600 max-w-md mx-auto">
              Add your skills, experience, passion, and constraints. You can build separate profiles
              for different domains and combine them when launching new ideas.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setCreatingNew(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 min-h-[44px]"
            >
              <UserPlus className="w-4 h-4" />
              <span>Create First Profile</span>
            </button>
            <button
              type="button"
              onClick={onLoadSample}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px]"
            >
              <Sparkles className="w-4 h-4 text-blue-600" />
              <span>Load Sample Profile</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Desktop Left Profile Directory */}
          <aside className="hidden lg:block lg:col-span-4 space-y-4 lg:sticky lg:top-20">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  Saved Profiles ({profiles.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setCreatingNew(true)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>

              <div className="space-y-2">
                {profiles.map((p) => {
                  const isSelected = p.id === activeProfile?.id;
                  const score = getCompleteness(p);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedId(p.id)}
                      className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                        isSelected
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-900'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold truncate">{p.name}</span>
                        {p.isDefault && (
                          <span
                            className={`text-[10px] font-semibold uppercase tracking-wide ${
                              isSelected ? 'text-amber-300' : 'text-amber-700'
                            }`}
                          >
                            Default
                          </span>
                        )}
                      </div>
                      {p.roleLabel && (
                        <p
                          className={`mt-0.5 text-xs truncate ${
                            isSelected ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {p.roleLabel}
                        </p>
                      )}
                      <div className="mt-2 flex items-center justify-between text-[11px] font-mono tabular-nums">
                        <span className={isSelected ? 'text-blue-300' : 'text-slate-500'}>
                          {p.skills.length} skills
                        </span>
                        <span className={isSelected ? 'text-emerald-300' : 'text-slate-600'}>
                          {score}/4 complete
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
              <button
                type="button"
                onClick={onCreateIdea}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors min-h-[44px]"
              >
                <Plus className="w-4 h-4" />
                <span>Start New Idea with Profile</span>
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[44px]"
              >
                <span>Back to Idea History</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </aside>

          {/* Right: Active Profile Detailed Editor */}
          {activeProfile && (
            <div className="lg:col-span-8 space-y-5">
              {/* Mobile Interactive Section Jump Pills */}
              <div className="md:hidden flex items-center gap-1.5 overflow-x-auto pb-1">
                {(
                  [
                    { id: 'all', label: 'All Sections' },
                    { id: 'identity', label: 'Identity' },
                    { id: 'skills', label: `Skills (${activeProfile.skills.length})` },
                    { id: 'experience', label: 'Experience' },
                    { id: 'passion', label: 'Passion' },
                    { id: 'constraints', label: 'Limits' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMobileSection(tab.id)}
                    className={`px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 min-h-[40px] transition-colors ${
                      mobileSection === tab.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-700'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Profile Identity & Actions */}
              {(mobileSection === 'all' || mobileSection === 'identity') && (
                <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">Profile Identity</h2>
                      <p className="text-xs text-slate-500">
                        Name this persona so you can pick it—or combine all profiles—when creating an idea.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {!activeProfile.isDefault && (
                        <button
                          type="button"
                          onClick={() => updateField('isDefault', true)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 min-h-[38px]"
                        >
                          <Star className="w-3.5 h-3.5" />
                          <span>Set Default</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleDuplicateProfile}
                        disabled={submittingNew}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[38px]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Duplicate</span>
                      </button>
                      {profiles.length > 1 && (
                        <button
                          type="button"
                          disabled={deletingId === activeProfile.id}
                          onClick={() => handleDelete(activeProfile.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 min-h-[38px]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="prof-name" className="block text-xs font-semibold text-slate-700 mb-1">
                        Profile Title
                      </label>
                      <input
                        id="prof-name"
                        type="text"
                        value={activeProfile.name}
                        onChange={(e) => updateField('name', e.target.value)}
                        placeholder="e.g., Technical SaaS Founder"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none min-h-[44px]"
                      />
                    </div>

                    <div>
                      <label htmlFor="prof-role" className="block text-xs font-semibold text-slate-700 mb-1">
                        Focus Area / Role Label
                      </label>
                      <input
                        id="prof-role"
                        type="text"
                        value={activeProfile.roleLabel}
                        onChange={(e) => updateField('roleLabel', e.target.value)}
                        placeholder="e.g., Engineering, B2B Sales, Retail Ops"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none min-h-[44px]"
                      />
                    </div>
                  </div>
                </section>
              )}

              {/* Skills Card */}
              {(mobileSection === 'all' || mobileSection === 'skills') && (
                <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label htmlFor="skill-input" className="text-base font-semibold text-slate-900">
                      Core Skills &amp; Capabilities
                    </label>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {activeProfile.skills.length} added
                    </span>
                  </div>
                  <p className="text-sm text-slate-500 mb-4">
                    Add technical, commercial, operational, or domain skills covered by this profile.
                  </p>

                  <div className="flex gap-2">
                    <input
                      id="skill-input"
                      type="text"
                      value={skillInput}
                      onChange={(e) => setSkillInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ',') {
                          e.preventDefault();
                          addSkill(skillInput);
                        }
                      }}
                      placeholder="e.g., Full-Stack React, B2B Cold Outreach..."
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none min-h-[44px]"
                    />
                    <button
                      type="button"
                      onClick={() => addSkill(skillInput)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add</span>
                    </button>
                  </div>

                  {activeProfile.skills.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {activeProfile.skills.map((skill) => (
                        <button
                          key={skill}
                          type="button"
                          onClick={() => removeSkill(skill)}
                          className="group inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs font-medium text-blue-900 hover:bg-blue-100 transition-colors min-h-[38px]"
                          title="Tap to remove skill"
                        >
                          <span>{skill}</span>
                          <X className="w-3.5 h-3.5 text-blue-600 group-hover:text-blue-900" />
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="mt-5 pt-4 border-t border-slate-100">
                    <p className="text-xs font-medium text-slate-500 mb-2.5">Quick-add common skills</p>
                    <div className="flex flex-wrap gap-1.5">
                      {SUGGESTED_SKILLS.filter(
                        (s) => !activeProfile.skills.some((ps) => ps.toLowerCase() === s.toLowerCase())
                      ).map((skill) => (
                        <button
                          key={skill}
                          type="button"
                          onClick={() => addSkill(skill)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 hover:border-slate-300 hover:bg-slate-100 transition-colors min-h-[36px]"
                        >
                          <Plus className="w-3 h-3 text-slate-400" />
                          <span>{skill}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </section>
              )}

              {/* Experience */}
              {(mobileSection === 'all' || mobileSection === 'experience') && (
                <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                  <div className="flex items-center gap-2 mb-1">
                    <Briefcase className="w-4 h-4 text-slate-500" />
                    <label htmlFor="founder-experience" className="text-base font-semibold text-slate-900">
                      Industry Experience &amp; Track Record
                    </label>
                  </div>
                  <p className="text-sm text-slate-500 mb-3">
                    Detail past roles, domains you know deeply, networks, and shipped projects.
                  </p>
                  <textarea
                    id="founder-experience"
                    rows={4}
                    value={activeProfile.experience}
                    onChange={(e) => updateField('experience', e.target.value)}
                    placeholder="e.g., 6 years managing operations for regional retail clinics; built internal inventory dashboards and negotiated vendor contracts."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none leading-relaxed"
                  />
                </section>
              )}

              {/* Passion */}
              {(mobileSection === 'all' || mobileSection === 'passion') && (
                <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                  <div className="flex items-center gap-2 mb-1">
                    <Flame className="w-4 h-4 text-slate-500" />
                    <label htmlFor="founder-passion" className="text-base font-semibold text-slate-900">
                      Passion &amp; Long-Term Motivation
                    </label>
                  </div>
                  <p className="text-sm text-slate-500 mb-3">
                    Which customer problems or industries motivate you enough to persist for 2+ years?
                  </p>
                  <textarea
                    id="founder-passion"
                    rows={3}
                    value={activeProfile.passion}
                    onChange={(e) => updateField('passion', e.target.value)}
                    placeholder="e.g., Empowering independent local businesses with simple automation so owners spend less time on spreadsheets."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none leading-relaxed"
                  />
                </section>
              )}

              {/* Constraints */}
              {(mobileSection === 'all' || mobileSection === 'constraints') && (
                <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                  <div className="flex items-center gap-2 mb-1">
                    <Clock className="w-4 h-4 text-slate-500" />
                    <label htmlFor="founder-constraints" className="text-base font-semibold text-slate-900">
                      Time, Budget &amp; Execution Constraints
                    </label>
                  </div>
                  <p className="text-sm text-slate-500 mb-3">
                    Specify available hours per week, starting capital, and solo vs. team setup.
                  </p>
                  <textarea
                    id="founder-constraints"
                    rows={3}
                    value={activeProfile.constraints}
                    onChange={(e) => updateField('constraints', e.target.value)}
                    placeholder="e.g., Solo founder, 15 hours/week nights & weekends, $1,500 max upfront budget, bootstrapped."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none leading-relaxed"
                  />
                </section>
              )}

              {/* Mobile Quick Launch CTA */}
              <div className="lg:hidden pt-2">
                <button
                  type="button"
                  onClick={onCreateIdea}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 active:scale-[0.98] transition-all min-h-[48px]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create New Idea with Profile</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
