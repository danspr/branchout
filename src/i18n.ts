import React, { createContext, useContext } from 'react';
import type {
  AppLanguage,
  NodeCategory,
  QuestionCategory,
  RequiredSkillCategory,
  UserPreference,
  VerdictType,
} from './types';

export const TRANSLATIONS = {
  en: {
    brandName: 'BranchOut',
    languageName: 'English',
    languageLabel: 'Language',
    common: {
      cancel: 'Cancel',
      save: 'Save Changes',
      confirmDelete: 'Delete',
      reset: 'Discard',
      unsavedChanges: 'Unsaved changes',
    },
    confirm: {
      deleteIdeaTitle: 'Delete Business Idea?',
      deleteIdeaDesc:
        'This will permanently remove this idea along with its Mind Map, Validation Report, Lean Canvas, and Chat history.',
      deleteProfileTitle: 'Delete Founder Profile?',
      deleteProfileDesc:
        'This profile will be permanently removed from your saved founder personas.',
      removeSkillTitle: 'Remove Skill?',
      removeSkillDesc: 'Remove this skill from your profile draft?',
      deleteBranchTitle: 'Delete Mind Map Branch?',
      deleteBranchDesc:
        'This will remove this branch and all child nodes connected underneath it.',
      deleteRequiredSkillTitle: 'Delete Required Skill?',
      deleteRequiredSkillDesc:
        'Remove this skill requirement from your checklist?',
      clearChatTitle: 'Clear Strategy Chat?',
      clearChatDesc:
        'All conversation messages for this idea will be permanently cleared.',
      restoreReplaceTitle: 'Restore Backup & Replace Workspace?',
      restoreReplaceDesc:
        'This will overwrite your current profiles and ideas with the contents of the selected backup file.',
      restoreReplaceConfirm: 'Restore Backup',
    },
    toast: {
      signedIn: 'Signed in successfully.',
      accountCreated: 'Account created successfully.',
      loggedOut: 'You have been logged out.',
      languageUpdated: 'Language updated.',
      ideaCreated: 'New business idea created.',
      ideaDeleted: 'Business idea deleted.',
      sampleLoaded: 'Sample profile and idea loaded.',
      noteSaved: 'Idea note saved.',
      preferenceUpdated: 'Idea preference updated.',
      profilesSaved: 'Founder profile context updated.',
      profileCreated: 'New founder profile created.',
      profileSaved: 'Profile changes saved.',
      profileDuplicated: 'Profile duplicated.',
      profileDefaultSet: 'Default profile updated.',
      profileDeleted: 'Founder profile deleted.',
      skillAdded: 'Skill added to profile draft.',
      skillRemoved: 'Skill removed from profile draft.',
      nodeSaved: 'Mind Map node saved.',
      childAdded: 'New sub-node added to Mind Map.',
      branchDeleted: 'Mind Map branch deleted.',
      autoMapDone: 'Mind Map branches generated with Gemini.',
      nodeExpanded: 'Mind Map branch expanded with Gemini.',
      categoryOptionsAdded: 'Selected category options added to Mind Map.',
      pivotIdeaCreated: 'New pivoted idea created with full analysis.',
      pivotIdeaUpdated: 'Existing idea updated with comprehensive pivot strategy.',
      reqSkillsGenerated: 'Required skillset updated with Gemini.',
      reqSkillAdded: 'Required skill added to checklist.',
      reqSkillToggled: 'Skill readiness updated.',
      reqSkillDeleted: 'Required skill deleted.',
      questionsGenerated: 'Validation questions generated.',
      answerSaved: 'Validation answer saved.',
      reportCompiled: 'Validation verdict report compiled.',
      canvasGenerated: 'Business Lean Canvas updated.',
      canvasBlockSaved: 'Lean Canvas block saved.',
      markdownCopied: 'Lean Canvas copied as Markdown.',
      branchAddedFromChat: 'Branch added to Mind Map.',
      chatCleared: 'Strategy chat cleared.',
      settingsSaved: 'Application settings saved.',
      dbSyncedDisk: 'Database synced cleanly to disk.',
      syncExported: 'Workspace sync file downloaded.',
      syncMerged: 'Workspace synced & merged successfully.',
      syncRestored: 'Workspace restored from backup.',
      syncInvalidFile: 'Invalid sync file. Please select a valid BranchOut sync JSON.',
    },
    nav: {
      home: 'Home',
      profiles: 'Profile Builder',
      newIdea: 'New Idea',
      settings: 'Application Settings',
      logout: 'Log Out',
      accountMenu: 'Account menu',
      mobileHome: 'Home',
      mobileNewIdea: 'New Idea',
      mobileProfiles: 'Profiles',
      mobileSettings: 'Settings',
      workspaceNotice: 'Workspace notice',
    },
    auth: {
      signInHeading: 'Sign in to your venture workspace',
      registerHeading: 'Create your founder account',
      subtitle:
        'Keep your business mind maps, skill-fit validation reports, and Lean Canvases synced to your account.',
      signInTab: 'Sign In',
      registerTab: 'Create Account',
      fullName: 'Full Name',
      fullNamePlaceholder: 'Alex Rivera',
      email: 'Email Address',
      emailPlaceholder: 'founder@example.com',
      password: 'Password',
      passwordPlaceholderRegister: 'At least 6 characters',
      passwordPlaceholderLogin: 'Enter your password',
      hidePassword: 'Hide password',
      showPassword: 'Show password',
      signingIn: 'Signing in...',
      creatingAccount: 'Creating account...',
      authFailed: 'Authentication failed.',
    },
    home: {
      welcomeBack: 'Welcome back',
      title: 'Idea History & Portfolio',
      subtitle:
        'Select any idea to open its Mind Map, Validation Report, and Lean Canvas, or start a new one.',
      trySample: 'Try Sample Idea',
      loadSample: 'Load Sample Idea',
      newIdea: 'New Idea',
      totalIdeas: 'Total Ideas',
      worksForMe: 'Works for Me',
      needsPivot: 'Needs Pivot',
      profileIncompleteTitle: 'Founder Profile not configured yet:',
      profileIncompleteDesc:
        'Build one or more profiles in Profile Builder so Gemini can evaluate whether each idea fits your skills.',
      openProfileBuilder: 'Open Profile Builder',
      searchPlaceholder: 'Search saved ideas, markets, or profiles...',
      clearSearch: 'Clear search',
      filterAll: 'All',
      filterWorks: 'Works',
      filterPivot: 'Pivot',
      filterDrop: 'Drop',
      filterUnmarked: 'Unmarked',
      emptyTitle: 'No ideas saved yet',
      emptyFilteredTitle: 'No matching ideas found',
      emptyDesc:
        'Click "New Idea" to start brainstorming with an interactive mind map, required skillset checklist, and Lean Canvas.',
      emptyFilteredDesc: 'Try clearing your search query or switching filter tabs.',
      createFirstIdea: 'Create First Idea',
      nodes: 'nodes',
      skills: 'skills',
      notValidated: 'Not validated',
      aiLabel: 'AI',
      notePlaceholder: 'Add personal reflection or preference note...',
      mindMap: 'Mind Map',
      validation: 'Validation',
      leanCanvas: 'Lean Canvas',
      geminiAi: 'Gemini AI',
      hideNote: 'Hide Note',
      note: 'Note',
      preference: 'Preference',
      deleteIdea: 'Delete idea',
      editNote: 'Edit Note',
      addNote: 'Add Note',
      noteModalTitle: 'Idea Note',
      saveNote: 'Save Note',
      editProfilesHint: 'Manage profiles for this idea',
      addProfileTag: 'Assign Profiles',
      prefLabels: {
        unmarked: 'Unmarked',
        works: 'Works for Me',
        pivot: 'Needs Pivot',
        not_viable: 'Not Viable',
      } as Record<UserPreference, string>,
    },
    profiles: {
      kicker: 'Profile Builder · Multiple Founder Personas',
      title: 'Build your skill & experience profiles',
      subtitle:
        'Create one or more detailed profiles (e.g. Technical Builder, Industry Operator, Creative Strategist). When adding a new idea, choose a single profile or combine all of them.',
      saved: 'Saved',
      loadSample: 'Load Sample Profile',
      newProfile: 'New Profile',
      createNewTitle: 'Create New Founder Profile',
      cancel: 'Cancel',
      profileName: 'Profile Name',
      profileNamePlaceholder: 'e.g., Full-Stack AI Engineer',
      roleLabel: 'Specialty / Role Tag (Optional)',
      rolePlaceholder: 'e.g., SaaS Architecture & Automation',
      creating: 'Creating...',
      createProfile: 'Create Profile',
      yourProfiles: 'Your Profiles',
      swipeToSwitch: 'Swipe to switch',
      skillsCount: 'skills',
      ready: 'ready',
      complete: 'complete',
      emptyTitle: 'Create your first Founder Profile',
      emptyDesc:
        'Add your skills, experience, passion, and constraints. You can build separate profiles for different domains and combine them when launching new ideas.',
      createFirstProfile: 'Create First Profile',
      savedProfiles: 'Saved Profiles',
      add: 'Add',
      defaultBadge: 'Default',
      startNewIdeaWithProfile: 'Start New Idea with Profile',
      backToHistory: 'Back to Idea History',
      allSections: 'All Sections',
      identity: 'Identity',
      skillsTab: 'Skills',
      experienceTab: 'Experience',
      passionTab: 'Passion',
      limitsTab: 'Limits',
      identityTitle: 'Profile Identity',
      identityDesc:
        'Name this persona so you can pick it—or combine all profiles—when creating an idea.',
      setDefault: 'Set Default',
      duplicate: 'Duplicate',
      delete: 'Delete',
      profileTitle: 'Profile Title',
      profileTitlePlaceholder: 'e.g., Technical SaaS Founder',
      focusArea: 'Focus Area / Role Label',
      focusAreaPlaceholder: 'e.g., Engineering, B2B Sales, Retail Ops',
      coreSkills: 'Core Skills & Capabilities',
      added: 'added',
      coreSkillsDesc:
        'Add technical, commercial, operational, or domain skills covered by this profile.',
      skillInputPlaceholder: 'e.g., Full-Stack React, B2B Cold Outreach...',
      removeSkillHint: 'Tap to remove skill',
      quickAddSkills: 'Quick-add common skills',
      experienceTitle: 'Industry Experience & Track Record',
      experienceDesc:
        'Detail past roles, domains you know deeply, networks, and shipped projects.',
      experiencePlaceholder:
        'e.g., 6 years managing operations for regional retail clinics; built internal inventory dashboards and negotiated vendor contracts.',
      passionTitle: 'Passion & Long-Term Motivation',
      passionDesc:
        'Which customer problems or industries motivate you enough to persist for 2+ years?',
      passionPlaceholder:
        'e.g., Empowering independent local businesses with simple automation so owners spend less time on spreadsheets.',
      constraintsTitle: 'Time, Budget & Execution Constraints',
      constraintsDesc:
        'Specify available hours per week, starting capital, and solo vs. team setup.',
      constraintsPlaceholder:
        'e.g., Solo founder, 15 hours/week nights & weekends, $1,500 max upfront budget, bootstrapped.',
      createNewIdeaMobile: 'Create New Idea with Profile',
      saveProfile: 'Save Profile',
      discardChanges: 'Discard',
      backToProfiles: 'All Profiles',
      tapToEditHint: 'Tap a profile to view and edit details',
      suggestedSkills: [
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
      ],
    },
    newIdea: {
      heading: 'New Business Idea',
      subtitle:
        'Describe your concept and pick which Founder Profile(s) to evaluate against.',
      closeModal: 'Close modal',
      errorEmpty: 'Please enter both an idea title and a short description.',
      errorInit: 'Failed to initialize idea.',
      titleLabel: 'Idea Name / Concept Title',
      titlePlaceholder: 'e.g., Automated Quote Copilot for Independent Electricians',
      summaryLabel: 'What Problem Does It Solve & How?',
      summaryPlaceholder:
        'Describe the core product, service, or workflow you want to validate.',
      marketLabel: 'Target Customer Segment (Optional)',
      marketPlaceholder: 'e.g., Solo residential contractors doing $150k–$800k/year',
      profilePrefTitle: 'Founder Profile Selection',
      profilePrefDesc:
        'Select one or multiple profiles to combine their skills, experience, and passion.',
      allSelected: 'All Selected',
      selectAll: 'Select All',
      noProfilesNotice:
        'No profiles built yet. Create one in Profile Builder for tailored AI validation.',
      openBuilder: 'Open Builder',
      activeContext: 'Active context',
      combinedAll: 'Combined All',
      profilesWord: 'profiles',
      skillsMerged: 'skills merged',
      autoMapTitle: 'Auto-map strategies & required skills with Gemini',
      autoMapDesc:
        'Automatically generate 6 branches plus the required skillset checklist matched to your selected profile(s).',
      cancel: 'Cancel',
      mappingIdea: 'Mapping Idea...',
      createAndMap: 'Create & Map Idea',
    },
    ideaShell: {
      allIdeas: 'All Ideas',
      ideaWorkspace: 'Idea Workspace',
      mindMap: 'Mind Map',
      validation: 'Validation',
      leanCanvas: 'Lean Canvas',
      geminiAi: 'Gemini AI',
      ready: 'Ready',
      notBuilt: 'Not built',
      msgs: 'msgs',
      nodes: 'nodes',
      skills: 'skills',
      founderContext: 'Founder Context',
      switchBtn: 'Edit',
      skillsActive: 'skills active',
      skillsetReady: 'Skillset Ready',
      aiVerdict: 'AI Verdict',
      profileLabel: 'Profile',
      ideasTab: 'Ideas',
      mapTab: 'Map',
      validateTab: 'Validate',
      canvasTab: 'Canvas',
      aiTab: 'Gemini AI',
      modalTitle: 'Founder Profile Context',
      modalDesc: 'Select one or multiple profiles to combine for this idea.',
      profilesSelected: 'profiles selected',
      noProfiles: "You haven't created any profiles yet.",
      openProfileBuilder: 'Open Profile Builder',
      combineAllTitle: 'Combine All Profiles',
      combineAllDesc: 'Merge all skills, experience & passions together',
      manageProfiles: 'Manage in Profile Builder',
      saveProfiles: 'Save Selection',
      done: 'Done',
    },
    mindMap: {
      emptyTitle: 'No active business idea yet',
      emptyDesc:
        'Create a new business concept to open the interactive mind map and brainstorm strategies tailored to your founder skills.',
      createNewIdea: 'Create New Idea',
      ideas: 'Ideas',
      mindMap: 'Mind Map',
      nodes: 'nodes',
      canvas: 'Canvas',
      branches: 'Branches',
      skills: 'Skills',
      autoMap: 'Auto-Map',
      validate: 'Validate',
      tapBranchHint: 'Tap any branch to expand, pivot, or edit with AI',
      fromParent: 'from',
      aiExpandNode: 'AI Expand Node',
      inspectorTitle: 'Node Brainstorm & AI Prompts',
      founderFitInsight: 'Founder-Fit Insight',
      aiPromptLabel: 'AI Prompt on',
      aiPromptPlaceholder: 'e.g., How can I launch this in 2 weeks?',
      geminiQuickActions: 'Gemini Quick Actions',
      expandStrategies: 'Expand Strategies',
      useMySkills: 'Use My Skills',
      pivotConcept: 'Pivot Concept',
      stressTestRisks: 'Stress-Test Risks',
      nodeTitle: 'Node Title',
      branchType: 'Branch Type',
      detailsNotes: 'Details & Notes',
      addChild: 'Add Sub-Node',
      addPillar: 'Add Core Branch',
      saveNode: 'Save Node',
      deleteBranch: 'Delete Branch',
      newNoteLabel: 'New Strategy Note',
      newNoteDetails: 'Click Edit Node to customize details for this branch.',
      nodeTab: 'Node',
      promptAiTab: 'Prompt AI',
      editNode: 'Edit Node',
      previewModeLabel: 'Node Preview',
      parentContextLabel: 'Parent Branch',
      rootRoleLabel: 'Core Concept (main strategic pillars branch from here)',
      childRoleLabel: 'Child Branch (sub-nodes break down deeper tactics)',
      hierarchyImpactHint:
        'Adding from Core Concept creates a top-level pillar; adding from a child node creates a deeper sub-node underneath it. Both levels feed into AI Validation and Lean Canvas scoring.',
      noDetailsYet: 'No detailed notes added yet. Click Edit Node to add context.',
      categoryFilterAll: 'All',
      emptyFilterTitle: 'No nodes in this category yet',
      showAllCategories: 'Show All Categories',
      categoryOptionsBtn: 'Options by Category',
      categoryOptionsTitle: 'Generate Node Options by Category',
      categoryOptionsDesc:
        'Choose any category to generate 5 ideas with Gemini, then pick one or more to add.',
      generatingOptions: 'Generating options...',
      selectOptionsHint: 'Select one or more options to add:',
      selectAllOptions: 'Select All',
      clearSelection: 'Clear',
      addSelectedOptions: 'Add Selected',
      dismissOptions: 'Dismiss',
      zoomIn: 'Zoom in',
      zoomOut: 'Zoom out',
      fitToScreen: 'Fit to screen',
      bootstrapInsight:
        'Generated initial strategy branches and required skillset checklist matched against your profile.',
      requiredSkillsetTitle: 'Required Skillset',
      categories: {
        core: 'Core Concept',
        skill_leverage: 'Skill Advantage',
        strategy: 'Strategy',
        channel: 'Channel',
        monetization: 'Monetization',
        pivot: 'Pivot Angle',
        risk: 'Risk / Gap',
      } as Record<NodeCategory, string>,
    },
    skillsPanel: {
      checklistTitle: 'Required Skillset Checklist',
      doneWord: 'Done',
      notDoneWord: 'Not Done',
      heading: 'Skills Needed to Run This Idea',
      analyzing: 'Analyzing Skills...',
      generateBtn: 'Generate Required Skills',
      refreshBtn: 'Refresh Skills with AI',
      emptyTitle: 'No required skillset generated for this idea yet',
      emptyDesc:
        'Click "Generate Required Skills" so Gemini identifies the critical technical, sales, and operational skills needed—and check off what you already have ready.',
      matchesProfile: 'Matches your profile',
      addPlaceholder: 'Add custom required skill...',
      addSkillBtn: 'Add Skill',
      manualReason: 'Added manually to track execution readiness.',
      categories: {
        Technical: 'Technical',
        'Sales & Growth': 'Sales & Growth',
        Operations: 'Operations',
        'Domain & Compliance': 'Domain & Compliance',
        'Finance & Strategy': 'Finance & Strategy',
      } as Record<RequiredSkillCategory, string>,
      importance: {
        Critical: 'Critical',
        Important: 'Important',
        'Nice to Have': 'Nice to Have',
      } as Record<'Critical' | 'Important' | 'Nice to Have', string>,
    },
    validation: {
      emptyTitle: 'Select or create an idea first',
      emptyDesc:
        'Add a business idea to start the AI-guided validation Q&A and compile your founder-fit report.',
      createNewIdea: 'Create New Idea',
      ideas: 'Ideas',
      validation: 'Validation',
      answered: 'answered',
      founderSkillsActive: 'founder skills active',
      skillsetTab: 'Skillset',
      qaTab: 'Q&A',
      reportTab: 'Verdict Report',
      compiling: 'Compiling Report...',
      recompileBtn: 'Re-Compile Report',
      compileBtn: 'Compile Validation Report',
      noSkillsWarning:
        'Your Founder Profile currently has no skills listed. Adding your skills, experience, and passion in Profile Builder significantly improves verdict accuracy.',
      continueToQa: 'Continue to Validation Q&A',
      qaHeading: 'Targeted Refining Questions',
      qaDesc:
        'Answer Gemini’s questions to test critical assumptions before generating your verdict report.',
      generatingQuestions: 'Generating Questions...',
      generateQuestions: 'Generate Validation Questions',
      askDeeper: 'Ask Deeper Follow-Ups',
      noQuestionsTitle: 'No validation questions generated yet',
      noQuestionsDesc:
        'Gemini will examine your Mind Map alongside your Founder Profile to ask probing questions about skill fit, unit economics, and customer reach.',
      startInterview: 'Start AI Validation Interview',
      answeredBadge: 'Answered',
      pendingBadge: 'Pending',
      whyMatters: 'Why this matters',
      answerPlaceholder: 'Type your specific answer or tap one of the quick options above...',
      saveAnswer: 'Save Answer',
      answerQuestionTitle: 'Answer Question',
      tapToAnswerHint: 'Tap any question card to write or edit your answer',
      askFourMore: 'Ask 4 More Deepening Questions',
      compileFinal: 'Compile Final Verdict Report',
      noReportTitle: 'Validation report not compiled yet',
      noReportDesc:
        'Compile your report to get a clear Works / Needs Pivot / Does Not Work verdict combining market reality with your Founder Profile.',
      compileNow: 'Compile Validation Report Now',
      preferenceMark: 'Your Preference Mark',
      works: 'Works',
      pivot: 'Pivot',
      drop: 'Drop',
      metrics: {
        overall: 'Combined Viability',
        skillFit: 'Skill & Passion Fit',
        market: 'Market Opportunity',
        execution: 'Execution Readiness',
      },
      alignmentTitle: 'Founder Skill & Passion Alignment',
      strengthsTitle: 'Matching Strengths You Bring',
      gapsTitle: 'Critical Skill or Resource Gaps',
      passionSustainability: 'Passion Sustainability',
      riskAnalysisTitle: 'Risk Analysis',
      riskWord: 'Risk',
      mitigation: 'Mitigation',
      nextStepsTitle: 'Actionable Next Steps',
      successSignal: 'Success signal',
      pivotOptionsTitle: 'Strategic Pivot Options Tailored to Your Profile',
      buildLeanCanvas: 'Build Business Lean Canvas',
      pivotWorkflowBtn: 'Apply Pivot Strategy',
      pivotModalTitle: 'Execute Strategic Pivot',
      pivotModalDesc:
        'Select a recommended pivot angle or write your own, then create a brand-new pivoted idea or comprehensively update all data in this existing idea using prior analysis results.',
      pivotSelectLabel: 'Recommended Pivot Directions',
      pivotCustomLabel: 'Pivot Direction & Focus',
      pivotCustomPlaceholder:
        'Describe how you want to adjust the target customer, offer, pricing, or execution...',
      pivotCreateNewTitle: 'Create New Idea from Pivot',
      pivotCreateNewDesc:
        'Keeps the current idea in history and builds a comprehensive new pivoted idea with Mind Map, Required Skills, and Q&A grounded in your prior validation analysis.',
      pivotUpdateExistingTitle: 'Update All Data in Existing Idea',
      pivotUpdateExistingDesc:
        'Comprehensively rebuilds this idea’s concept, Mind Map, Required Skills, and Validation Q&A using the prior analysis findings.',
      pivotApplying: 'Generating comprehensive pivot with Gemini...',
      canvasBlockedTitle: 'Lean Canvas paused — validation indicates pivot or weak fit',
      canvasBlockedDesc:
        'Your current validation result or preference indicates this concept needs a pivot or is not viable yet. We recommend pivoting first, or you can confirm if you still want to build a Lean Canvas anyway.',
      canvasPromptTitle: 'Create Lean Canvas Despite Weak / Pivot Verdict?',
      canvasPromptDesc:
        'The validation result is not good and recommends a pivot. Generating a Lean Canvas now may lock in unvalidated assumptions. Do you still want to create it?',
      canvasPromptConfirm: 'Yes, Create Lean Canvas',
      canvasPromptPivotFirst: 'Pivot Idea First',
      qCategories: {
        skill_fit: 'Skill & Passion Fit',
        market: 'Market Demand',
        execution: 'Execution Feasibility',
        unit_economics: 'Unit Economics',
        risk: 'Risk & Bottlenecks',
      } as Record<QuestionCategory, string>,
      verdictLabels: {
        WORKS: 'Works · Strong Founder & Market Fit',
        NEEDS_PIVOT: 'Needs Pivot · Conditional Viability',
        DOES_NOT_WORK: 'Does Not Work · High Risk or Skill Mismatch',
      } as Record<VerdictType, string>,
      severity: {
        High: 'High',
        Medium: 'Medium',
        Low: 'Low',
      } as Record<'High' | 'Medium' | 'Low', string>,
    },
    canvas: {
      emptyTitle: 'No active idea selected',
      emptyDesc:
        'Create or open a business idea to generate a tailored 9-block Business Lean Canvas.',
      createNewIdea: 'Create New Idea',
      ideas: 'Ideas',
      title: 'Business Lean Canvas',
      copiedMarkdown: 'Copied Markdown',
      copyMarkdown: 'Copy Markdown',
      buildingCanvas: 'Building Canvas...',
      regenerate: 'Regenerate Lean Canvas',
      createCanvas: 'Create Lean Canvas',
      emptyCardTitle: 'Clarify your business direction with a Lean Canvas',
      emptyCardDesc:
        'Gemini synthesizes your mind map branches, validation report, and founder skills into a complete 9-block Lean Canvas—grounding your Unfair Advantage in your actual background.',
      generateBtn: 'Generate Business Lean Canvas',
      strategicDirection: 'Strategic Direction',
      refinePlaceholder: 'Ask AI to refine canvas (e.g., focus on B2B)',
      cancel: 'Cancel',
      save: 'Save Changes',
      editBlockTitle: 'Edit Lean Canvas Block',
      blocks: {
        problem: 'Problem',
        customerSegments: 'Customer Segments',
        uniqueValueProposition: 'Unique Value Proposition',
        solution: 'Solution',
        channels: 'Channels',
        revenueStreams: 'Revenue Streams',
        costStructure: 'Cost Structure',
        keyMetrics: 'Key Metrics',
        unfairAdvantage: 'Unfair Advantage (Your Edge)',
      },
    },
    chat: {
      kicker: 'Interactive Gemini AI Strategist',
      title: 'Brainstorm & Strategy Chat',
      subtitlePrefix: 'Ask Gemini AI anything about',
      subtitleSuffix: 'Replies adapt to your profile, required skills, and mind map.',
      clearChat: 'Clear Chat',
      emptyTitle: 'Start a live strategy session with Gemini AI',
      emptyDesc:
        'Gemini already knows your active profile, mind map, and required skillset checklist. Tap a starter prompt or type your own question below.',
      you: 'You',
      strategist: 'Gemini AI Strategist',
      suggestedBranches: 'Suggested Mind Map Branches',
      viewMap: 'View Map',
      onMap: 'On Map',
      addToMap: 'Add to Map',
      analyzing: 'Gemini AI is analyzing your idea and profile...',
      inputPlaceholder: 'Ask Gemini AI about strategy, skills, pricing, or pivots...',
      askGemini: 'Ask Gemini',
      starterPrompts: [
        'Can I build and test an MVP in 14 days using my current skills?',
        'What is my biggest blind spot or missing required skill right now?',
        'Suggest 3 low-budget customer acquisition experiments tailored to me.',
        'How could I pivot this concept for higher margins or faster traction?',
      ],
    },
    settings: {
      backToHistory: 'Back to Idea History',
      title: 'Application Settings',
      subtitle:
        'Configure language, default AI evaluation behavior, mobile workspace layout, and account preferences.',
      savedNotice: 'Preferences saved',
      signedInAccount: 'Signed In Account',
      profileBuilder: 'Profile Builder',
      logout: 'Log Out',
      languageSectionTitle: 'Application & AI Language',
      languageSectionDesc:
        'Switch the entire interface and Gemini AI outputs between English and Bahasa Indonesia.',
      langEnglishDesc: 'Interface, mind map prompts, and AI reports in English',
      langIndonesianDesc: 'Seluruh antarmuka, Mind Map, dan analisis AI dalam Bahasa Indonesia',
      aiSectionTitle: 'AI Brainstorming & Validation Preferences',
      defaultProfileTitle: 'Default Profile Selection for New Ideas',
      defaultProfileDesc:
        'Choose whether new ideas default to your primary profile or combine every profile you built.',
      useDefaultTitle: 'Use Default Profile',
      useDefaultDesc: 'Start with your marked default persona (you can switch per idea).',
      combineAllTitle: 'Combine All Profiles',
      combineAllDesc: 'Automatically merge all your saved skills, experience, and passions.',
      autoMapTitle: 'Auto-map Mind Map & Required Skills on Creation',
      autoMapDesc:
        'Pre-check the Gemini auto-generation option whenever you start a new idea.',
      strictConstraintsTitle: 'Enforce Time & Budget Constraints in AI Verdicts',
      strictConstraintsDesc:
        'Strictly weigh your weekly hours and budget limits when scoring feasibility.',
      mobileSectionTitle: 'Mobile & Interface Preferences',
      defaultMobileViewTitle: 'Default Mobile Mind Map View',
      defaultMobileViewDesc: 'Choose how Mind Maps open first on phone screens.',
      canvasTitle: 'Interactive Canvas',
      canvasDesc: 'Touch pan & zoom nodes',
      branchListTitle: 'Branch List',
      branchListDesc: 'One-handed card outline',
      compactCardsTitle: 'Compact Idea History Cards',
      compactCardsDesc:
        'Hide personal note fields on the Home list until you open an idea.',
      pwaTitle: 'Installable Mobile & Desktop PWA',
      pwaDesc:
        'Install BranchOut on your home screen for quick mobile brainstorming, mind mapping, and SQLite-synced idea validation.',
      saveSettings: 'Save Settings',
      discardChanges: 'Reset Changes',
      sync: {
        title: 'Database Sync & Backup',
        subtitle:
          'Keep your SQLite workspace synced across devices, local runs, or Docker rebuilds.',
        summaryPrefix: 'Stored in SQLite',
        profilesWord: 'profiles',
        ideasWord: 'ideas',
        syncDiskBtn: 'Sync Disk Now',
        syncingDisk: 'Syncing...',
        exportBtn: 'Export Sync File (.json)',
        exporting: 'Exporting...',
        mergeBtn: 'Sync & Merge File',
        merging: 'Syncing...',
        restoreBtn: 'Restore Backup (Replace)',
        restoring: 'Restoring...',
        mergeHint:
          'Sync & Merge compares timestamps so newer edits on either side are kept without overwriting your work.',
      },
    },
    pwa: {
      installApp: 'Install App',
      installIos: 'Install on iOS',
      iosTitle: 'Install BranchOut on iOS',
      iosStep1: 'Tap the Share icon in your Safari browser toolbar.',
      iosStep2: 'Scroll down and select Add to Home Screen.',
      iosStep3: 'Tap Add to launch BranchOut as a standalone mobile app.',
      gotIt: 'Got it',
      offlineBanner:
        'Offline mode — Mind maps, reports, and history remain saved locally. AI calls need internet.',
    },
    info: {
      meaningLabel: 'What this result & parameter means',
      configureLabel: 'What must be configured',
      scaleLabel: 'Point result guide',
      gotIt: 'Got it',
      openInfoPrefix: 'More info about',
      items: {
        founderContext: {
          badge: 'Configuration',
          title: 'Founder Context (Active Profiles)',
          meaning:
            'Defines which founder skills, industry experience, passion, and time/budget limits Gemini uses to score this idea and tailor Mind Map branches.',
          configure:
            'Click Edit to pick a single profile or combine multiple profiles for this idea. Make sure your profiles have skills, experience, passion, and constraints filled in Profile Builder.',
        },
        skillsetSummary: {
          badge: 'Point Result',
          title: 'Skillset Ready Ratio',
          meaning:
            'Shows how many required skills for this idea are already checked off as ready compared to the total skills identified.',
          configure:
            'Open Validation → Skillset (or Skills in Mind Map) to generate required skills, check off ones you already cover, or add missing custom skills.',
        },
        verdictSidebar: {
          badge: 'Point Result',
          title: 'AI Verdict Summary',
          meaning:
            'Displays the latest overall viability decision (Works, Needs Pivot, or Does Not Work) alongside the overall 0–100 score.',
          configure:
            'Complete your Founder Context, Required Skillset checklist, and Validation Q&A answers, then click Compile Validation Report in the Validation tab.',
        },
        mindMapWorkspace: {
          badge: 'Mind Map',
          title: 'Interactive Strategy Mind Map',
          meaning:
            'Maps out core product strategies, skill advantages, acquisition channels, monetization, pivots, and risks. All nodes feed directly into Validation scoring and Lean Canvas generation.',
          configure:
            'Use Auto-Map to generate initial branches, tap any node to expand or customize details, and check Skills before running Validation.',
        },
        mindMapActions: {
          badge: 'AI Brainstorming',
          title: 'Gemini Quick Actions & AI Prompt',
          meaning:
            'Generates 2–4 targeted child branches under the selected node using your active Founder Context and stores a Founder-Fit Insight explaining why those branches fit.',
          configure:
            'Select any node on the canvas or branch list first, optionally type a specific prompt, then tap one of the 4 Quick Actions or Send.',
        },
        mindMapNodeFields: {
          badge: 'Configuration',
          title: 'Node Parameters (Title, Category & Details)',
          meaning:
            'Branch Type classifies whether a node is a Skill Advantage, Strategy, Channel, Monetization, Pivot, or Risk/Gap so AI Validation weighs it accurately.',
          configure:
            'Edit the Node Title, pick the accurate Branch Type, add concrete specifics in Details & Notes, then click Save Node to apply changes.',
        },
        requiredSkills: {
          badge: 'Point Result & Config',
          title: 'Required Skillset Checklist',
          meaning:
            'Percentage shows execution readiness across technical, sales, operational, compliance, and finance skills needed to run this idea. Higher readiness directly boosts Execution Readiness and Skill Fit scores.',
          configure:
            'Click Generate Required Skills with AI, check every skill you or your selected profiles can cover, or manually add missing capabilities at the bottom.',
        },
        qaSection: {
          badge: 'Configuration',
          title: 'Targeted Validation Q&A',
          meaning:
            'Tests your riskiest assumptions on demand, unit economics, execution speed, and founder fit. Detailed answers prevent inflated or generic AI scores.',
          configure:
            'Generate Validation Questions, answer each card specifically (or select a quick option and customize it), and click Save Answer before compiling the report.',
        },
        verdictBanner: {
          badge: 'Point Result',
          title: 'AI Validation Verdict',
          meaning:
            'Summarizes whether this business idea is viable for you right now based on Combined Viability, Skill Fit, Market Opportunity, Execution Readiness, and your Q&A evidence.',
          scale:
            'Works (Strong Go): typically 75+ · Needs Pivot: 50–74 or key gap · Does Not Work: <50 or severe mismatch',
          configure:
            'Whenever you update Founder Profiles, Mind Map branches, Required Skills, or Q&A answers, click Re-Compile Report to recalculate your verdict.',
        },
        preferenceMark: {
          badge: 'Configuration',
          title: 'Your Preference Mark',
          meaning:
            'Records your personal founder decision (Works, Pivot, or Drop) regardless of the AI score. It updates the status tag and filter tabs on your Home portfolio.',
          configure:
            'Choose Works, Pivot, or Drop after reviewing the report so you can quickly filter winning ideas from your Idea History.',
        },
        scoreOverall: {
          badge: 'Point Result',
          title: 'Combined Viability Score (0–100)',
          meaning:
            'Blended headline score combining Skill & Passion Fit, Market Opportunity, and Execution Readiness into a single viability benchmark.',
          scale: '75–100 Strong Viability · 50–74 Conditional / Pivot · 0–49 High Risk',
          configure:
            'To raise or verify this score, strengthen your lowest sub-score: refine Mind Map pricing/channels, check off Required Skills, and give concrete Q&A answers, then Re-Compile.',
        },
        scoreSkillFit: {
          badge: 'Point Result',
          title: 'Skill & Passion Fit Score (0–100)',
          meaning:
            'Measures how strongly your active Founder Profile(s) match the required capabilities, industry experience, and long-term motivation needed for this idea.',
          scale: '75–100 Strong Edge · 50–74 Partial Match · 0–49 Major Skill Gap',
          configure:
            'Configure your Skills, Experience, and Passion in Profile Builder, or click Edit on Founder Context to combine complementary team profiles for this idea.',
        },
        scoreMarket: {
          badge: 'Point Result',
          title: 'Market Opportunity Score (0–100)',
          meaning:
            'Evaluates customer pain urgency, target market clarity, monetization strength, and competitive differentiation based on your concept, Mind Map, and Q&A answers.',
          scale: '75–100 Compelling Demand · 50–74 Moderate / Crowded · 0–49 Weak Demand',
          configure:
            'Clarify Target Customer Segment, expand Monetization and Channel branches in Mind Map, and provide concrete demand/pricing evidence in Q&A.',
        },
        scoreExecution: {
          badge: 'Point Result',
          title: 'Execution Readiness Score (0–100)',
          meaning:
            'Scores whether you can realistically launch and operate this idea within your checked Required Skills, weekly hours, and budget constraints.',
          scale: '75–100 Ready to Ship · 50–74 Needs Scope Trim · 0–49 Resource Blocked',
          configure:
            'Check off covered items in the Required Skillset checklist, set realistic Time & Budget Constraints in Profile Builder, and toggle strict constraints in Settings.',
        },
        skillAlignment: {
          badge: 'Point Result Analysis',
          title: 'Founder Skill & Passion Alignment',
          meaning:
            'Breaks down which profile strengths give you an unfair edge, which critical gaps could stall launch, and whether your motivation fits a 2+ year build.',
          configure:
            'Keep Profile Builder skills, experience, and passion detailed, and mark skills you already possess in Required Skillset before re-compiling.',
        },
        riskAnalysis: {
          badge: 'Point Result Analysis',
          title: 'Risk Analysis & Severity',
          meaning:
            'Highlights the top High, Medium, and Low execution or market risks detected across your Mind Map, missing skills, and unanswered assumptions.',
          configure:
            'Run Stress-Test Risks on key Mind Map nodes and address High-severity gaps in Validation Q&A, then re-compile to test updated mitigations.',
        },
        nextSteps: {
          badge: 'Action Plan',
          title: 'Actionable Next Steps',
          meaning:
            'Orders the fastest real-world validation experiments by timeframe along with the concrete success signal proving an assumption works.',
          configure:
            'Execute these steps in order and record findings inside Idea Notes or Validation Q&A before building a full product.',
        },
        pivotOptions: {
          badge: 'Strategy Guidance',
          title: 'Strategic Pivot Options',
          meaning:
            'Suggests higher-fit business models or niche segments tailored around your existing strengths if current scores show friction.',
          configure:
            'If your verdict is Needs Pivot or Does Not Work, pick a promising angle here and test it by adding a Pivot node in Mind Map or asking Gemini AI Chat.',
        },
        canvasDirection: {
          badge: 'Configuration',
          title: 'Strategic Direction & AI Refine',
          meaning:
            'Synthesizes your Mind Map, Validation Report, and Founder Context into one cohesive 9-block business model summary.',
          configure:
            'Build your Mind Map and Validation Report first for richer accuracy. Enter a focused instruction in the refine bar (e.g., B2B pricing or lower cost) to adjust all blocks.',
        },
        canvas_problem: {
          badge: 'Lean Canvas · 01',
          title: 'Problem',
          meaning:
            'Captures the top 1–3 painful, urgent problems your customers face today and how they currently work around them.',
          configure:
            'Click the edit icon to list specific, observable customer pains rather than vague feature wishes.',
        },
        canvas_customerSegments: {
          badge: 'Lean Canvas · 02',
          title: 'Customer Segments',
          meaning:
            'Defines exactly who pays and which narrow early-adopter niche will buy first before broader expansion.',
          configure:
            'Specify a concrete buyer profile (industry, role, size, or budget) so Channels and Pricing stay focused.',
        },
        canvas_uniqueValueProposition: {
          badge: 'Lean Canvas · 03',
          title: 'Unique Value Proposition',
          meaning:
            'A single clear promise explaining why your offer is meaningfully better and worth switching to right now.',
          configure:
            'Edit this block into one punchy headline focused on customer outcome rather than technical jargon.',
        },
        canvas_solution: {
          badge: 'Lean Canvas · 04',
          title: 'Solution',
          meaning:
            'Outlines the minimum set of capabilities or services required to solve each listed problem effectively.',
          configure:
            'Keep only MVP features you can realistically deliver with your current skills and budget constraints.',
        },
        canvas_channels: {
          badge: 'Lean Canvas · 05',
          title: 'Channels',
          meaning:
            'Lists the direct outbound, inbound, partnership, or community paths you will use to reach your first customers.',
          configure:
            'Configure channels that match your founder strengths (e.g., direct B2B outreach, local partnerships, or content).',
        },
        canvas_revenueStreams: {
          badge: 'Lean Canvas · 06',
          title: 'Revenue Streams',
          meaning:
            'Describes how the business makes money: pricing model, billing cadence, lifetime value, and gross margin drivers.',
          configure:
            'Include realistic pricing tiers or service fees aligned with what your target customer segment already spends.',
        },
        canvas_costStructure: {
          badge: 'Lean Canvas · 07',
          title: 'Cost Structure',
          meaning:
            'Summarizes fixed and variable costs—tools, customer acquisition, contractors, and time—needed to operate.',
          configure:
            'Verify total startup and monthly burn stays within the budget constraints configured in your Founder Profile.',
        },
        canvas_keyMetrics: {
          badge: 'Lean Canvas · 08',
          title: 'Key Metrics',
          meaning:
            'Tracks the 2–4 numbers that prove real traction (activation, retention, conversion, or monthly recurring revenue).',
          configure:
            'Replace vanity numbers like total pageviews with actionable conversion or repeat-usage metrics.',
        },
        canvas_unfairAdvantage: {
          badge: 'Lean Canvas · 09',
          title: 'Unfair Advantage (Your Edge)',
          meaning:
            'Highlights what competitors cannot easily copy or buy—grounded in your unique skills, insider network, or domain track record.',
          configure:
            'Make sure your Profile Builder Experience and Core Skills accurately capture your real advantages before generating.',
        },
        geminiChat: {
          badge: 'AI Context',
          title: 'Brainstorm & Strategy Chat Context',
          meaning:
            'Gemini AI automatically reads your active Founder Context, Mind Map nodes, Required Skillset status, Validation Report, and Lean Canvas to give grounded, idea-specific advice.',
          configure:
            'If advice feels off-target, switch or update your active Founder Context, add key nodes to your Mind Map, or ask Gemini to suggest new branches you can add with one tap.',
        },
      },
    },
  },
  id: {
    brandName: 'BranchOut',
    languageName: 'Bahasa Indonesia',
    languageLabel: 'Bahasa',
    common: {
      cancel: 'Batal',
      save: 'Simpan Perubahan',
      confirmDelete: 'Hapus',
      reset: 'Urungkan',
      unsavedChanges: 'Ada perubahan belum disimpan',
    },
    confirm: {
      deleteIdeaTitle: 'Hapus Ide Bisnis?',
      deleteIdeaDesc:
        'Tindakan ini akan menghapus ide beserta Mind Map, Laporan Validasi, Lean Canvas, dan riwayat obrolannya secara permanen.',
      deleteProfileTitle: 'Hapus Profil Founder?',
      deleteProfileDesc:
        'Profil ini akan dihapus secara permanen dari daftar profil founder Anda.',
      removeSkillTitle: 'Hapus Skill?',
      removeSkillDesc: 'Hapus skill ini dari draf profil Anda?',
      deleteBranchTitle: 'Hapus Cabang Mind Map?',
      deleteBranchDesc:
        'Cabang ini beserta seluruh sub-node di bawahnya akan dihapus.',
      deleteRequiredSkillTitle: 'Hapus Skill Wajib?',
      deleteRequiredSkillDesc:
        'Hapus skill ini dari checklist kesiapan ide?',
      clearChatTitle: 'Hapus Riwayat Obrolan?',
      clearChatDesc:
        'Seluruh pesan diskusi strategi untuk ide ini akan dihapus secara permanen.',
      restoreReplaceTitle: 'Pulihkan Backup & Ganti Workspace?',
      restoreReplaceDesc:
        'Tindakan ini akan menimpa seluruh profil dan ide Anda saat ini dengan isi file backup yang dipilih.',
      restoreReplaceConfirm: 'Pulihkan Backup',
    },
    toast: {
      signedIn: 'Berhasil masuk ke akun.',
      accountCreated: 'Akun berhasil dibuat.',
      loggedOut: 'Anda telah keluar dari akun.',
      languageUpdated: 'Bahasa berhasil diperbarui.',
      ideaCreated: 'Ide bisnis baru berhasil dibuat.',
      ideaDeleted: 'Ide bisnis berhasil dihapus.',
      sampleLoaded: 'Profil dan contoh ide berhasil dimuat.',
      noteSaved: 'Catatan ide berhasil disimpan.',
      preferenceUpdated: 'Preferensi ide diperbarui.',
      profilesSaved: 'Pilihan profil founder berhasil disimpan.',
      profileCreated: 'Profil founder baru berhasil dibuat.',
      profileSaved: 'Perubahan profil berhasil disimpan.',
      profileDuplicated: 'Profil berhasil diduplikasi.',
      profileDefaultSet: 'Profil utama berhasil diperbarui.',
      profileDeleted: 'Profil founder berhasil dihapus.',
      skillAdded: 'Skill ditambahkan ke draf profil.',
      skillRemoved: 'Skill dihapus dari draf profil.',
      nodeSaved: 'Node Mind Map berhasil disimpan.',
      childAdded: 'Sub-node baru ditambahkan ke Mind Map.',
      branchDeleted: 'Cabang Mind Map berhasil dihapus.',
      autoMapDone: 'Cabang Mind Map berhasil dibuat dengan Gemini.',
      nodeExpanded: 'Cabang Mind Map diperluas dengan Gemini.',
      categoryOptionsAdded: 'Opsi kategori terpilih berhasil ditambahkan ke Mind Map.',
      pivotIdeaCreated: 'Ide baru hasil pivot berhasil dibuat lengkap dengan analisisnya.',
      pivotIdeaUpdated: 'Seluruh data ide diperbarui dengan strategi pivot yang menyeluruh.',
      reqSkillsGenerated: 'Daftar skill wajib diperbarui dengan Gemini.',
      reqSkillAdded: 'Skill wajib ditambahkan ke checklist.',
      reqSkillToggled: 'Status kesiapan skill diperbarui.',
      reqSkillDeleted: 'Skill wajib berhasil dihapus.',
      questionsGenerated: 'Pertanyaan validasi berhasil dibuat.',
      answerSaved: 'Jawaban validasi berhasil disimpan.',
      reportCompiled: 'Laporan verdict validasi berhasil disusun.',
      canvasGenerated: 'Business Lean Canvas berhasil diperbarui.',
      canvasBlockSaved: 'Blok Lean Canvas berhasil disimpan.',
      markdownCopied: 'Lean Canvas disalin sebagai Markdown.',
      branchAddedFromChat: 'Cabang ditambahkan ke Mind Map.',
      chatCleared: 'Obrolan strategi berhasil dihapus.',
      settingsSaved: 'Pengaturan aplikasi berhasil disimpan.',
      dbSyncedDisk: 'Database berhasil disinkronkan ke penyimpanan.',
      syncExported: 'File sinkronisasi workspace berhasil diunduh.',
      syncMerged: 'Workspace berhasil disinkronkan & digabungkan.',
      syncRestored: 'Workspace berhasil dipulihkan dari backup.',
      syncInvalidFile: 'File tidak valid. Pilih file JSON sinkronisasi BranchOut yang benar.',
    },
    nav: {
      home: 'Beranda',
      profiles: 'Profile Builder',
      newIdea: 'Ide Baru',
      settings: 'Pengaturan Aplikasi',
      logout: 'Keluar',
      accountMenu: 'Menu akun',
      mobileHome: 'Beranda',
      mobileNewIdea: 'Ide Baru',
      mobileProfiles: 'Profil',
      mobileSettings: 'Pengaturan',
      workspaceNotice: 'Notifikasi Workspace',
    },
    auth: {
      signInHeading: 'Masuk ke workspace bisnis Anda',
      registerHeading: 'Buat akun founder Anda',
      subtitle:
        'Simpan Mind Map bisnis, laporan validasi skill-fit, dan Lean Canvas secara tersinkron di akun Anda.',
      signInTab: 'Masuk',
      registerTab: 'Buat Akun',
      fullName: 'Nama Lengkap',
      fullNamePlaceholder: 'Budi Santoso',
      email: 'Alamat Email',
      emailPlaceholder: 'founder@contoh.com',
      password: 'Kata Sandi',
      passwordPlaceholderRegister: 'Minimal 6 karakter',
      passwordPlaceholderLogin: 'Masukkan kata sandi Anda',
      hidePassword: 'Sembunyikan kata sandi',
      showPassword: 'Tampilkan kata sandi',
      signingIn: 'Sedang masuk...',
      creatingAccount: 'Membuat akun...',
      authFailed: 'Autentikasi gagal.',
    },
    home: {
      welcomeBack: 'Selamat datang kembali',
      title: 'Riwayat Ide & Portofolio',
      subtitle:
        'Pilih salah satu ide untuk membuka Mind Map, Laporan Validasi, dan Lean Canvas, atau mulai ide baru.',
      trySample: 'Coba Contoh Ide',
      loadSample: 'Muat Contoh Ide',
      newIdea: 'Ide Baru',
      totalIdeas: 'Total Ide',
      worksForMe: 'Cocok untuk Saya',
      needsPivot: 'Perlu Pivot',
      profileIncompleteTitle: 'Profil Founder belum diatur:',
      profileIncompleteDesc:
        'Buat satu atau beberapa profil di Profile Builder agar Gemini dapat menilai kesesuaian setiap ide dengan skill Anda.',
      openProfileBuilder: 'Buka Profile Builder',
      searchPlaceholder: 'Cari ide tersimpan, target pasar, atau profil...',
      clearSearch: 'Hapus pencarian',
      filterAll: 'Semua',
      filterWorks: 'Cocok',
      filterPivot: 'Pivot',
      filterDrop: 'Drop',
      filterUnmarked: 'Belum Ditandai',
      emptyTitle: 'Belum ada ide tersimpan',
      emptyFilteredTitle: 'Tidak ada ide yang sesuai',
      emptyDesc:
        'Klik "Ide Baru" untuk mulai brainstorming dengan Mind Map interaktif, checklist skill wajib, dan Lean Canvas.',
      emptyFilteredDesc: 'Coba hapus kata kunci pencarian atau pilih tab filter lain.',
      createFirstIdea: 'Buat Ide Pertama',
      nodes: 'node',
      skills: 'skill',
      notValidated: 'Belum divalidasi',
      aiLabel: 'AI',
      notePlaceholder: 'Tambahkan catatan refleksi atau pertimbangan pribadi...',
      mindMap: 'Mind Map',
      validation: 'Validasi',
      leanCanvas: 'Lean Canvas',
      geminiAi: 'Gemini AI',
      hideNote: 'Sembunyikan Catatan',
      note: 'Catatan',
      preference: 'Preferensi',
      deleteIdea: 'Hapus ide',
      editNote: 'Edit Catatan',
      addNote: 'Tambah Catatan',
      noteModalTitle: 'Catatan Ide',
      saveNote: 'Simpan Catatan',
      editProfilesHint: 'Atur profil untuk ide ini',
      addProfileTag: 'Pilih Profil',
      prefLabels: {
        unmarked: 'Belum Ditandai',
        works: 'Cocok untuk Saya',
        pivot: 'Perlu Pivot',
        not_viable: 'Tidak Layak',
      } as Record<UserPreference, string>,
    },
    profiles: {
      kicker: 'Profile Builder · Multi-Profil Founder',
      title: 'Susun profil skill & pengalaman Anda',
      subtitle:
        'Buat satu atau beberapa profil secara terperinci (misalnya Technical Builder, Industry Operator, atau Creative Strategist). Saat menambah ide baru, pilih satu profil atau gabungkan semuanya.',
      saved: 'Tersimpan',
      loadSample: 'Muat Profil Contoh',
      newProfile: 'Profil Baru',
      createNewTitle: 'Buat Profil Founder Baru',
      cancel: 'Batal',
      profileName: 'Nama Profil',
      profileNamePlaceholder: 'cth., Full-Stack AI Engineer',
      roleLabel: 'Spesialisasi / Peran (Opsional)',
      rolePlaceholder: 'cth., Arsitektur SaaS & Otomasi',
      creating: 'Membuat...',
      createProfile: 'Buat Profil',
      yourProfiles: 'Daftar Profil Anda',
      swipeToSwitch: 'Geser untuk memilih',
      skillsCount: 'skill',
      ready: 'siap',
      complete: 'lengkap',
      emptyTitle: 'Buat Profil Founder pertama Anda',
      emptyDesc:
        'Tambahkan skill, pengalaman, passion, serta batasan waktu dan modal Anda. Anda dapat membuat beberapa profil untuk bidang berbeda lalu menggabungkannya saat membuat ide baru.',
      createFirstProfile: 'Buat Profil Pertama',
      savedProfiles: 'Profil Tersimpan',
      add: 'Tambah',
      defaultBadge: 'Utama',
      startNewIdeaWithProfile: 'Mulai Ide Baru dengan Profil Ini',
      backToHistory: 'Kembali ke Riwayat Ide',
      allSections: 'Semua Bagian',
      identity: 'Identitas',
      skillsTab: 'Skill',
      experienceTab: 'Pengalaman',
      passionTab: 'Passion',
      limitsTab: 'Batasan',
      identityTitle: 'Identitas Profil',
      identityDesc:
        'Beri nama profil ini agar mudah dipilih—atau digabungkan—saat Anda membuat ide baru.',
      setDefault: 'Jadikan Utama',
      duplicate: 'Duplikat',
      delete: 'Hapus',
      profileTitle: 'Nama Profil',
      profileTitlePlaceholder: 'cth., Technical SaaS Founder',
      focusArea: 'Bidang Fokus / Peran',
      focusAreaPlaceholder: 'cth., Engineering, B2B Sales, Operasional Ritel',
      coreSkills: 'Skill & Kapabilitas Inti',
      added: 'ditambahkan',
      coreSkillsDesc:
        'Tambahkan skill teknis, komersial, operasional, maupun pengetahuan industri yang Anda kuasai.',
      skillInputPlaceholder: 'cth., Full-Stack React, B2B Cold Outreach...',
      removeSkillHint: 'Ketuk untuk menghapus skill',
      quickAddSkills: 'Tambah cepat skill umum',
      experienceTitle: 'Pengalaman Industri & Rekam Jejak',
      experienceDesc:
        'Jelaskan peran Anda sebelumnya, industri yang Anda kuasai, jejaring, serta proyek yang pernah dirilis.',
      experiencePlaceholder:
        'cth., 6 tahun mengelola operasional klinik ritel; membangun dashboard inventaris internal dan menangani negosiasi vendor.',
      passionTitle: 'Passion & Motivasi Jangka Panjang',
      passionDesc:
        'Masalah pelanggan atau industri apa yang membuat Anda bersemangat untuk bertahan lebih dari 2 tahun?',
      passionPlaceholder:
        'cth., Memberdayakan UMKM lokal dengan otomasi sederhana agar pemilik usaha tidak terjebak pekerjaan manual di spreadsheet.',
      constraintsTitle: 'Batasan Waktu, Modal & Eksekusi',
      constraintsDesc:
        'Sebutkan jam kerja yang tersedia per minggu, modal awal, serta skema kerja solo atau bersama tim.',
      constraintsPlaceholder:
        'cth., Solo founder, 15 jam/minggu di malam & akhir pekan, modal awal maks Rp20 juta, bootstrap.',
      createNewIdeaMobile: 'Buat Ide Baru dengan Profil Ini',
      saveProfile: 'Simpan Profil',
      discardChanges: 'Urungkan',
      backToProfiles: 'Semua Profil',
      tapToEditHint: 'Ketuk profil untuk melihat dan mengedit detailnya',
      suggestedSkills: [
        'Software Engineering',
        'B2B Sales',
        'Digital Marketing',
        'Operasional & Logistik',
        'Product Design',
        'Financial Modeling',
        'Content & Community',
        'Customer Discovery',
        'AI & Automation',
        'Supply Chain',
      ],
    },
    newIdea: {
      heading: 'Ide Bisnis Baru',
      subtitle:
        'Jelaskan konsep bisnis Anda dan pilih Profil Founder yang akan dijadikan acuan evaluasi.',
      closeModal: 'Tutup',
      errorEmpty: 'Mohon isi judul ide beserta deskripsi singkatnya.',
      errorInit: 'Gagal membuat ide baru.',
      titleLabel: 'Nama Ide / Judul Konsep',
      titlePlaceholder: 'cth., Copilot Penawaran Otomatis untuk Teknisi Listrik Mandiri',
      summaryLabel: 'Masalah Apa yang Diselesaikan & Bagaimana Solusinya?',
      summaryPlaceholder:
        'Jelaskan produk inti, layanan, atau workflow yang ingin Anda validasi.',
      marketLabel: 'Target Segmen Pelanggan (Opsional)',
      marketPlaceholder: 'cth., Kontraktor residensial skala kecil dengan omzet Rp1–5 miliar/tahun',
      profilePrefTitle: 'Pilihan Profil Founder',
      profilePrefDesc:
        'Pilih satu atau beberapa profil untuk menggabungkan skill, pengalaman, dan passion Anda.',
      allSelected: 'Semua Terpilih',
      selectAll: 'Pilih Semua',
      noProfilesNotice:
        'Belum ada profil. Buat profil di Profile Builder agar validasi AI lebih akurat.',
      openBuilder: 'Buka Profile Builder',
      activeContext: 'Konteks aktif',
      combinedAll: 'Gabungan Semua',
      profilesWord: 'profil',
      skillsMerged: 'skill digabung',
      autoMapTitle: 'Auto-map strategi & skill wajib dengan Gemini',
      autoMapDesc:
        'Buat 6 cabang strategi awal beserta checklist skill wajib yang disesuaikan dengan profil pilihan Anda.',
      cancel: 'Batal',
      mappingIdea: 'Memetakan Ide...',
      createAndMap: 'Buat & Petakan Ide',
    },
    ideaShell: {
      allIdeas: 'Semua Ide',
      ideaWorkspace: 'Workspace Ide',
      mindMap: 'Mind Map',
      validation: 'Validasi',
      leanCanvas: 'Lean Canvas',
      geminiAi: 'Gemini AI',
      ready: 'Siap',
      notBuilt: 'Belum dibuat',
      msgs: 'pesan',
      nodes: 'node',
      skills: 'skill',
      founderContext: 'Konteks Founder',
      switchBtn: 'Atur',
      skillsActive: 'skill aktif',
      skillsetReady: 'Kesiapan Skillset',
      aiVerdict: 'Verdict AI',
      profileLabel: 'Profil',
      ideasTab: 'Ide',
      mapTab: 'Map',
      validateTab: 'Validasi',
      canvasTab: 'Canvas',
      aiTab: 'Gemini AI',
      modalTitle: 'Konteks Profil Founder',
      modalDesc: 'Pilih satu atau beberapa profil untuk digabungkan pada ide ini.',
      profilesSelected: 'profil dipilih',
      noProfiles: 'Anda belum membuat profil apa pun.',
      openProfileBuilder: 'Buka Profile Builder',
      combineAllTitle: 'Gabungkan Semua Profil',
      combineAllDesc: 'Satukan seluruh skill, pengalaman & passion Anda',
      manageProfiles: 'Kelola di Profile Builder',
      saveProfiles: 'Simpan Pilihan',
      done: 'Selesai',
    },
    mindMap: {
      emptyTitle: 'Belum ada ide bisnis aktif',
      emptyDesc:
        'Buat konsep bisnis baru untuk membuka Mind Map interaktif dan melakukan brainstorming strategi sesuai skill Anda.',
      createNewIdea: 'Buat Ide Baru',
      ideas: 'Ide',
      mindMap: 'Mind Map',
      nodes: 'node',
      canvas: 'Canvas',
      branches: 'Cabang',
      skills: 'Skill',
      autoMap: 'Auto-Map',
      validate: 'Validasi',
      tapBranchHint: 'Ketuk cabang mana saja untuk memperluas, melakukan pivot, atau mengedit dengan AI',
      fromParent: 'dari',
      aiExpandNode: 'Perluas Node AI',
      inspectorTitle: 'Brainstorm Node & Prompt AI',
      founderFitInsight: 'Insight Kecocokan Founder',
      aiPromptLabel: 'Prompt AI untuk',
      aiPromptPlaceholder: 'cth., Bagaimana cara meluncurkan ini dalam 2 minggu?',
      geminiQuickActions: 'Aksi Cepat Gemini',
      expandStrategies: 'Perluas Strategi',
      useMySkills: 'Manfaatkan Skill Saya',
      pivotConcept: 'Pivot Konsep',
      stressTestRisks: 'Uji Risiko',
      nodeTitle: 'Judul Node',
      branchType: 'Kategori Cabang',
      detailsNotes: 'Detail & Catatan',
      addChild: 'Tambah Sub-Node',
      addPillar: 'Tambah Cabang Pilar',
      saveNode: 'Simpan Node',
      deleteBranch: 'Hapus Cabang',
      newNoteLabel: 'Catatan Strategi Baru',
      newNoteDetails: 'Klik Edit Node untuk mengubah detail cabang ini.',
      nodeTab: 'Node',
      promptAiTab: 'Prompt AI',
      editNode: 'Edit Node',
      previewModeLabel: 'Pratinjau Node',
      parentContextLabel: 'Cabang Induk',
      rootRoleLabel: 'Konsep Inti Utama (pilar strategis utama bercabang dari sini)',
      childRoleLabel: 'Cabang Turunan (sub-node merinci taktik lebih spesifik)',
      hierarchyImpactHint:
        'Menambah dari Konsep Inti membuat pilar strategi utama; menambah dari cabang anak membuat sub-node detail di bawahnya. Kedua level ikut dianalisis di Validasi AI dan Lean Canvas.',
      noDetailsYet: 'Belum ada catatan detail. Klik Edit Node untuk menambahkan catatan.',
      categoryFilterAll: 'Semua',
      emptyFilterTitle: 'Belum ada node pada kategori ini',
      showAllCategories: 'Tampilkan Semua Kategori',
      categoryOptionsBtn: 'Opsi per Kategori',
      categoryOptionsTitle: 'Buat Opsi Node per Kategori',
      categoryOptionsDesc:
        'Pilih salah satu kategori untuk membuat 5 opsi dengan Gemini, lalu centang satu atau beberapa untuk ditambahkan.',
      generatingOptions: 'Membuat opsi...',
      selectOptionsHint: 'Pilih satu atau beberapa opsi untuk ditambahkan:',
      selectAllOptions: 'Pilih Semua',
      clearSelection: 'Hapus Pilihan',
      addSelectedOptions: 'Tambahkan Terpilih',
      dismissOptions: 'Tutup',
      zoomIn: 'Perbesar',
      zoomOut: 'Perkecil',
      fitToScreen: 'Sesuaikan layar',
      bootstrapInsight:
        'Berhasil menyusun cabang strategi awal dan checklist skill wajib sesuai profil Anda.',
      requiredSkillsetTitle: 'Skillset yang Dibutuhkan',
      categories: {
        core: 'Konsep Inti',
        skill_leverage: 'Keunggulan Skill',
        strategy: 'Strategi',
        channel: 'Channel',
        monetization: 'Monetisasi',
        pivot: 'Opsi Pivot',
        risk: 'Risiko / Gap',
      } as Record<NodeCategory, string>,
    },
    skillsPanel: {
      checklistTitle: 'Checklist Skill Wajib',
      doneWord: 'Siap',
      notDoneWord: 'Belum Siap',
      heading: 'Skill yang Dibutuhkan untuk Ide Ini',
      analyzing: 'Menganalisis Skill...',
      generateBtn: 'Buat Daftar Skill',
      refreshBtn: 'Perbarui dengan AI',
      emptyTitle: 'Belum ada checklist skill wajib untuk ide ini',
      emptyDesc:
        'Klik "Buat Daftar Skill" agar Gemini memetakan skill teknis, sales, dan operasional yang krusial—lalu tandai mana yang sudah Anda kuasai.',
      matchesProfile: 'Sesuai profil Anda',
      addPlaceholder: 'Tambah skill wajib secara manual...',
      addSkillBtn: 'Tambah',
      manualReason: 'Ditambahkan manual untuk memantau kesiapan eksekusi.',
      categories: {
        Technical: 'Teknis',
        'Sales & Growth': 'Sales & Growth',
        Operations: 'Operasional',
        'Domain & Compliance': 'Domain & Kepatuhan',
        'Finance & Strategy': 'Keuangan & Strategi',
      } as Record<RequiredSkillCategory, string>,
      importance: {
        Critical: 'Kritis',
        Important: 'Penting',
        'Nice to Have': 'Nice to Have',
      } as Record<'Critical' | 'Important' | 'Nice to Have', string>,
    },
    validation: {
      emptyTitle: 'Pilih atau buat ide terlebih dahulu',
      emptyDesc:
        'Tambahkan ide bisnis untuk memulai sesi tanya jawab validasi AI dan menyusun laporan kecocokan founder.',
      createNewIdea: 'Buat Ide Baru',
      ideas: 'Ide',
      validation: 'Validasi',
      answered: 'terjawab',
      founderSkillsActive: 'skill founder aktif',
      skillsetTab: 'Skillset',
      qaTab: 'Tanya Jawab',
      reportTab: 'Laporan Verdict',
      compiling: 'Menyusun Laporan...',
      recompileBtn: 'Susun Ulang Laporan',
      compileBtn: 'Susun Laporan Validasi',
      noSkillsWarning:
        'Profil Founder Anda belum memiliki daftar skill. Menambahkan skill, pengalaman, dan passion di Profile Builder akan meningkatkan akurasi evaluasi secara signifikan.',
      continueToQa: 'Lanjut ke Tanya Jawab Validasi',
      qaHeading: 'Pertanyaan Pendalaman Terarah',
      qaDesc:
        'Jawab pertanyaan dari Gemini untuk menguji asumsi penting sebelum menyusun laporan verdict.',
      generatingQuestions: 'Membuat Pertanyaan...',
      generateQuestions: 'Buat Pertanyaan Validasi',
      askDeeper: 'Ajukan Pertanyaan Lanjutan',
      noQuestionsTitle: 'Belum ada pertanyaan validasi',
      noQuestionsDesc:
        'Gemini akan meninjau Mind Map beserta Profil Founder Anda untuk mengajukan pertanyaan tajam seputar skill-fit, unit economics, dan jangkauan pasar.',
      startInterview: 'Mulai Sesi Validasi AI',
      answeredBadge: 'Terjawab',
      pendingBadge: 'Menunggu',
      whyMatters: 'Mengapa ini penting',
      answerPlaceholder: 'Ketik jawaban spesifik Anda atau pilih salah satu opsi cepat di atas...',
      saveAnswer: 'Simpan Jawaban',
      answerQuestionTitle: 'Jawab Pertanyaan',
      tapToAnswerHint: 'Ketuk kartu pertanyaan untuk menulis atau mengedit jawaban',
      askFourMore: 'Ajukan 4 Pertanyaan Pendalaman Lagi',
      compileFinal: 'Susun Laporan Verdict Akhir',
      noReportTitle: 'Laporan validasi belum disusun',
      noReportDesc:
        'Susun laporan untuk memperoleh verdict yang jelas—Cocok, Perlu Pivot, atau Tidak Layak—berdasarkan realitas pasar dan Profil Founder Anda.',
      compileNow: 'Susun Laporan Validasi Sekarang',
      preferenceMark: 'Preferensi Anda',
      works: 'Cocok',
      pivot: 'Pivot',
      drop: 'Drop',
      metrics: {
        overall: 'Skor Kelayakan Total',
        skillFit: 'Kesesuaian Skill & Passion',
        market: 'Peluang Pasar',
        execution: 'Kesiapan Eksekusi',
      },
      alignmentTitle: 'Keselarasan Skill & Passion Founder',
      strengthsTitle: 'Kekuatan Utama yang Anda Miliki',
      gapsTitle: 'Gap Skill atau Sumber Daya Kritis',
      passionSustainability: 'Konsistensi Minat Jangka Panjang',
      riskAnalysisTitle: 'Analisis Risiko',
      riskWord: 'Risiko',
      mitigation: 'Mitigasi',
      nextStepsTitle: 'Langkah Tindak Lanjut Konkret',
      successSignal: 'Indikator keberhasilan',
      pivotOptionsTitle: 'Opsi Pivot Strategis Sesuai Profil Anda',
      buildLeanCanvas: 'Susun Business Lean Canvas',
      pivotWorkflowBtn: 'Terapkan Strategi Pivot',
      pivotModalTitle: 'Eksekusi Pivot Strategis',
      pivotModalDesc:
        'Pilih arah pivot yang disarankan atau tulis sendiri, lalu buat ide baru yang menyeluruh atau perbarui seluruh data ide ini berdasarkan hasil analisis sebelumnya.',
      pivotSelectLabel: 'Arah Pivot yang Disarankan',
      pivotCustomLabel: 'Arah & Fokus Pivot',
      pivotCustomPlaceholder:
        'Jelaskan bagaimana Anda ingin menyesuaikan segmen pelanggan, produk, harga, atau eksekusi...',
      pivotCreateNewTitle: 'Buat Ide Baru dari Pivot Ini',
      pivotCreateNewDesc:
        'Ide lama tetap tersimpan di riwayat, dan ide baru dibuat lengkap dengan Mind Map, Skill Wajib, serta Tanya Jawab berdasarkan hasil validasi sebelumnya.',
      pivotUpdateExistingTitle: 'Perbarui Semua Data Ide Ini',
      pivotUpdateExistingDesc:
        'Memperbarui judul, ringkasan, Mind Map, Skill Wajib, dan Tanya Jawab pada ide ini secara menyeluruh berdasarkan hasil analisis sebelumnya.',
      pivotApplying: 'Menyusun pivot menyeluruh dengan Gemini...',
      canvasBlockedTitle: 'Lean Canvas ditunda — hasil validasi menyarankan pivot atau belum layak',
      canvasBlockedDesc:
        'Verdict atau preferensi saat ini menunjukkan ide perlu pivot atau belum cukup kuat. Disarankan melakukan pivot terlebih dahulu, atau konfirmasi jika Anda tetap ingin membuat Lean Canvas.',
      canvasPromptTitle: 'Tetap Buat Lean Canvas Meski Hasil Perlu Pivot?',
      canvasPromptDesc:
        'Hasil validasi saat ini kurang baik dan menyarankan pivot. Membuat Lean Canvas sekarang berisiko mengunci asumsi yang belum teruji. Apakah Anda tetap ingin membuatnya?',
      canvasPromptConfirm: 'Ya, Tetap Buat Lean Canvas',
      canvasPromptPivotFirst: 'Pivot Ide Dulu',
      qCategories: {
        skill_fit: 'Kesesuaian Skill & Passion',
        market: 'Permintaan Pasar',
        execution: 'Kelayakan Eksekusi',
        unit_economics: 'Unit Economics',
        risk: 'Risiko & Hambatan',
      } as Record<QuestionCategory, string>,
      verdictLabels: {
        WORKS: 'Cocok · Kesesuaian Founder & Pasar Kuat',
        NEEDS_PIVOT: 'Perlu Pivot · Layak dengan Penyesuaian',
        DOES_NOT_WORK: 'Tidak Layak · Risiko Tinggi atau Gap Skill Terlalu Besar',
      } as Record<VerdictType, string>,
      severity: {
        High: 'Tinggi',
        Medium: 'Sedang',
        Low: 'Rendah',
      } as Record<'High' | 'Medium' | 'Low', string>,
    },
    canvas: {
      emptyTitle: 'Belum ada ide aktif yang dipilih',
      emptyDesc:
        'Buat atau buka ide bisnis untuk menyusun Business Lean Canvas 9 blok yang disesuaikan dengan profil Anda.',
      createNewIdea: 'Buat Ide Baru',
      ideas: 'Ide',
      title: 'Business Lean Canvas',
      copiedMarkdown: 'Markdown Tersalin',
      copyMarkdown: 'Salin Markdown',
      buildingCanvas: 'Menyusun Canvas...',
      regenerate: 'Buat Ulang Lean Canvas',
      createCanvas: 'Buat Lean Canvas',
      emptyCardTitle: 'Perjelas arah bisnis Anda dengan Lean Canvas',
      emptyCardDesc:
        'Gemini merangkum cabang Mind Map, laporan validasi, dan skill founder Anda menjadi Lean Canvas 9 blok—dengan Unfair Advantage yang berpijak pada latar belakang Anda.',
      generateBtn: 'Buat Business Lean Canvas',
      strategicDirection: 'Arah Strategis',
      refinePlaceholder: 'Minta AI menyempurnakan canvas (cth., fokus ke segmen B2B)',
      cancel: 'Batal',
      save: 'Simpan Perubahan',
      editBlockTitle: 'Edit Blok Lean Canvas',
      blocks: {
        problem: 'Masalah',
        customerSegments: 'Customer Segments',
        uniqueValueProposition: 'Unique Value Proposition',
        solution: 'Solusi',
        channels: 'Channels',
        revenueStreams: 'Revenue Streams',
        costStructure: 'Cost Structure',
        keyMetrics: 'Key Metrics',
        unfairAdvantage: 'Unfair Advantage (Keunggulan Anda)',
      },
    },
    chat: {
      kicker: 'Gemini AI Strategist Interaktif',
      title: 'Diskusi & Strategi Bisnis',
      subtitlePrefix: 'Tanyakan apa saja kepada Gemini AI mengenai',
      subtitleSuffix:
        'Jawaban akan disesuaikan dengan profil, skill wajib, dan Mind Map Anda.',
      clearChat: 'Hapus Obrolan',
      emptyTitle: 'Mulai sesi strategi langsung bersama Gemini AI',
      emptyDesc:
        'Gemini sudah memahami profil aktif, Mind Map, dan checklist skill wajib Anda. Pilih contoh prompt atau ketik pertanyaan Anda sendiri di bawah ini.',
      you: 'Anda',
      strategist: 'Gemini AI Strategist',
      suggestedBranches: 'Saran Cabang Mind Map',
      viewMap: 'Lihat Mind Map',
      onMap: 'Sudah di Map',
      addToMap: 'Tambah ke Map',
      analyzing: 'Gemini AI sedang menganalisis ide dan profil Anda...',
      inputPlaceholder: 'Tanyakan ke Gemini AI soal strategi, skill, pricing, atau pivot...',
      askGemini: 'Tanya Gemini',
      starterPrompts: [
        'Bisakah saya membangun dan menguji MVP dalam 14 hari dengan skill saya saat ini?',
        'Apa blind spot terbesar atau skill wajib yang paling kurang saat ini?',
        'Sarankan 3 eksperimen customer acquisition berbiaya rendah yang sesuai dengan profil saya.',
        'Bagaimana cara mem-pivot konsep ini agar margin lebih tinggi atau traksi lebih cepat?',
      ],
    },
    settings: {
      backToHistory: 'Kembali ke Riwayat Ide',
      title: 'Pengaturan Aplikasi',
      subtitle:
        'Atur bahasa, preferensi evaluasi AI, tampilan mobile, dan akun Anda.',
      savedNotice: 'Preferensi disimpan',
      signedInAccount: 'Akun Terhubung',
      profileBuilder: 'Profile Builder',
      logout: 'Keluar',
      languageSectionTitle: 'Bahasa Aplikasi & AI',
      languageSectionDesc:
        'Ubah bahasa seluruh antarmuka dan hasil analisis Gemini AI antara Bahasa Inggris dan Bahasa Indonesia.',
      langEnglishDesc: 'Antarmuka, prompt Mind Map, dan laporan AI dalam Bahasa Inggris',
      langIndonesianDesc: 'Seluruh antarmuka, Mind Map, dan analisis AI dalam Bahasa Indonesia',
      aiSectionTitle: 'Preferensi Brainstorming & Validasi AI',
      defaultProfileTitle: 'Pilihan Profil Default untuk Ide Baru',
      defaultProfileDesc:
        'Tentukan apakah ide baru otomatis menggunakan profil utama atau menggabungkan semua profil Anda.',
      useDefaultTitle: 'Gunakan Profil Utama',
      useDefaultDesc: 'Mulai dengan profil utama Anda (tetap dapat diganti per ide).',
      combineAllTitle: 'Gabungkan Semua Profil',
      combineAllDesc: 'Otomatis menggabungkan seluruh skill, pengalaman, dan passion Anda.',
      autoMapTitle: 'Auto-Map Mind Map & Skill Wajib saat Membuat Ide',
      autoMapDesc:
        'Aktifkan opsi pembuatan otomatis oleh Gemini AI setiap kali Anda memulai ide baru.',
      strictConstraintsTitle: 'Terapkan Batasan Waktu & Modal dalam Verdict AI',
      strictConstraintsDesc:
        'Pertimbangkan jam kerja mingguan dan batas modal Anda secara ketat saat menilai kelayakan.',
      mobileSectionTitle: 'Preferensi Mobile & Antarmuka',
      defaultMobileViewTitle: 'Tampilan Awal Mind Map di Mobile',
      defaultMobileViewDesc: 'Pilih tampilan awal Mind Map saat dibuka di layar ponsel.',
      canvasTitle: 'Canvas Interaktif',
      canvasDesc: 'Geser & zoom node dengan sentuhan',
      branchListTitle: 'Daftar Cabang',
      branchListDesc: 'Ringkasan kartu praktis satu tangan',
      compactCardsTitle: 'Kartu Riwayat Ide Ringkas',
      compactCardsDesc:
        'Sembunyikan kolom catatan pribadi di Beranda hingga Anda membuka ide.',
      pwaTitle: 'Installable PWA untuk Mobile & Desktop',
      pwaDesc:
        'Pasang BranchOut di home screen Anda untuk brainstorming cepat, Mind Map interaktif, dan validasi ide yang tersinkron.',
      saveSettings: 'Simpan Pengaturan',
      discardChanges: 'Reset Perubahan',
      sync: {
        title: 'Sinkronisasi & Backup Database',
        subtitle:
          'Jaga data SQLite Anda tetap tersinkron antar perangkat, environment lokal, maupun saat rebuild Docker.',
        summaryPrefix: 'Tersimpan di SQLite',
        profilesWord: 'profil',
        ideasWord: 'ide',
        syncDiskBtn: 'Sinkronkan ke Disk',
        syncingDisk: 'Menyinkronkan...',
        exportBtn: 'Ekspor File Sync (.json)',
        exporting: 'Mengekspor...',
        mergeBtn: 'Sync & Gabung File',
        merging: 'Menyinkronkan...',
        restoreBtn: 'Pulihkan Backup (Timpa)',
        restoring: 'Memulihkan...',
        mergeHint:
          'Sync & Gabung membandingkan waktu pembaruan sehingga perubahan terbaru tetap terjaga tanpa menimpa progres Anda.',
      },
    },
    pwa: {
      installApp: 'Install Aplikasi',
      installIos: 'Install di iOS',
      iosTitle: 'Install BranchOut di iOS',
      iosStep1: 'Ketuk ikon Share (Bagikan) di bilah alat browser Safari Anda.',
      iosStep2: 'Gulir ke bawah lalu pilih Add to Home Screen (Tambahkan ke Layar Utama).',
      iosStep3: 'Ketuk Add (Tambah) untuk menjalankan BranchOut sebagai aplikasi mandiri.',
      gotIt: 'Mengerti',
      offlineBanner:
        'Mode offline — Mind Map, laporan, dan riwayat tetap tersimpan lokal. Fitur AI membutuhkan koneksi internet.',
    },
    info: {
      meaningLabel: 'Arti Parameter & Hasil',
      configureLabel: 'Yang Perlu Dikonfigurasi',
      scaleLabel: 'Panduan Skor',
      gotIt: 'Mengerti',
      openInfoPrefix: 'Info mengenai',
      items: {
        founderContext: {
          badge: 'Konfigurasi',
          title: 'Konteks Founder (Profil Aktif)',
          meaning:
            'Menentukan kombinasi skill, pengalaman industri, passion, serta batasan waktu/modal yang dipakai Gemini untuk menilai ide ini dan menyusun Mind Map.',
          configure:
            'Ketuk Atur untuk memilih satu profil atau menggabungkan beberapa profil. Pastikan skill, pengalaman, passion, dan batasan sudah diisi lengkap di Profile Builder.',
        },
        skillsetSummary: {
          badge: 'Hasil Poin',
          title: 'Rasio Kesiapan Skillset',
          meaning:
            'Menunjukkan jumlah skill wajib yang sudah Anda tandai siap dibandingkan total skill yang dibutuhkan untuk menjalankan ide ini.',
          configure:
            'Buka Validasi → Skillset (atau Skill di Mind Map) untuk membuat daftar skill wajib, mencentang skill yang sudah Anda kuasai, atau menambah skill secara manual.',
        },
        verdictSidebar: {
          badge: 'Hasil Poin',
          title: 'Ringkasan Verdict AI',
          meaning:
            'Menampilkan keputusan kelayakan terbaru (Cocok, Perlu Pivot, atau Tidak Layak) beserta skor total 0–100.',
          configure:
            'Lengkapi Konteks Founder, Checklist Skill Wajib, dan jawaban Tanya Jawab Validasi, lalu klik Susun Laporan Validasi di tab Validasi.',
        },
        mindMapWorkspace: {
          badge: 'Mind Map',
          title: 'Mind Map Strategi Interaktif',
          meaning:
            'Memetakan strategi produk inti, keunggulan skill, channel akuisisi, monetisasi, opsi pivot, dan risiko. Seluruh node langsung menjadi bahan penilaian Validasi dan Lean Canvas.',
          configure:
            'Gunakan Auto-Map untuk membuat cabang awal, ketuk node mana saja untuk memperluas atau mengubah detail, dan lengkapi daftar Skill sebelum memulai Validasi.',
        },
        mindMapActions: {
          badge: 'Brainstorming AI',
          title: 'Aksi Cepat Gemini & Prompt AI',
          meaning:
            'Membuat 2–4 sub-cabang terarah di bawah node terpilih sesuai Konteks Founder aktif, sekaligus menampilkan Insight Kecocokan Founder.',
          configure:
            'Pilih salah satu node pada canvas atau daftar cabang terlebih dahulu, ketik prompt khusus jika perlu, lalu pilih salah satu dari 4 Aksi Cepat atau Kirim.',
        },
        mindMapNodeFields: {
          badge: 'Konfigurasi',
          title: 'Parameter Node (Judul, Kategori & Detail)',
          meaning:
            'Kategori Cabang menandai apakah node berupa Keunggulan Skill, Strategi, Channel, Monetisasi, Opsi Pivot, atau Risiko/Gap agar analisis AI lebih akurat.',
          configure:
            'Ubah Judul Node, pilih Kategori Cabang yang tepat, lengkapi Detail & Catatan, lalu tekan Simpan Node untuk menyimpan perubahan.',
        },
        requiredSkills: {
          badge: 'Hasil Poin & Konfigurasi',
          title: 'Checklist Skill Wajib',
          meaning:
            'Persentase ini menunjukkan kesiapan eksekusi dari sisi teknis, sales, operasional, kepatuhan, dan keuangan. Persentase yang lebih tinggi langsung meningkatkan skor Kesiapan Eksekusi dan Skill Fit.',
          configure:
            'Klik Buat Daftar Skill dengan AI, centang setiap skill yang sudah dikuasai oleh Anda atau profil pilihan, atau tambahkan skill wajib secara manual di bagian bawah.',
        },
        qaSection: {
          badge: 'Konfigurasi',
          title: 'Tanya Jawab Validasi Terarah',
          meaning:
            'Menguji asumsi paling kritis terkait permintaan pasar, unit economics, kecepatan eksekusi, dan kecocokan founder agar skor AI realistis dan tidak generik.',
          configure:
            'Buat Pertanyaan Validasi, isi jawaban yang spesifik pada tiap kartu (atau pilih opsi cepat lalu sesuaikan), dan klik Simpan Jawaban sebelum menyusun laporan.',
        },
        verdictBanner: {
          badge: 'Hasil Poin',
          title: 'Verdict Validasi AI',
          meaning:
            'Menyimpulkan apakah ide bisnis ini layak dijalankan sekarang berdasarkan gabungan Skor Kelayakan Total, Kesesuaian Skill, Peluang Pasar, Kesiapan Eksekusi, dan jawaban Tanya Jawab.',
          scale:
            'Cocok: umumnya 75+ · Perlu Pivot: 50–74 atau ada gap penting · Tidak Layak: <50 atau mismatch berat',
          configure:
            'Setiap kali Anda memperbarui Profil Founder, cabang Mind Map, Skill Wajib, atau jawaban Tanya Jawab, klik Susun Ulang Laporan untuk menghitung ulang verdict.',
        },
        preferenceMark: {
          badge: 'Konfigurasi',
          title: 'Penanda Preferensi Anda',
          meaning:
            'Mencatat keputusan pribadi Anda sebagai founder (Cocok, Pivot, atau Drop) terlepas dari skor AI. Status ini tampil di kartu dan filter Beranda.',
          configure:
            'Pilih Cocok, Pivot, atau Drop setelah membaca laporan agar Anda mudah memfilter ide potensial di Riwayat Ide.',
        },
        scoreOverall: {
          badge: 'Hasil Poin',
          title: 'Skor Kelayakan Total (0–100)',
          meaning:
            'Skor gabungan utama yang merangkum Kesesuaian Skill & Passion, Peluang Pasar, serta Kesiapan Eksekusi menjadi satu angka tolok ukur.',
          scale: '75–100 Sangat Layak · 50–74 Layak dengan Pivot · 0–49 Risiko Tinggi',
          configure:
            'Untuk meningkatkan atau menguji skor ini, perkuat sub-skor terendah Anda: pertajam monetisasi/channel di Mind Map, centang Skill Wajib, dan lengkapi jawaban Tanya Jawab lalu Susun Ulang.',
        },
        scoreSkillFit: {
          badge: 'Hasil Poin',
          title: 'Skor Kesesuaian Skill & Passion (0–100)',
          meaning:
            'Mengukur seberapa kuat Profil Founder aktif Anda selaras dengan kapabilitas yang dibutuhkan, pengalaman industri, dan motivasi jangka panjang untuk ide ini.',
          scale: '75–100 Keunggulan Kuat · 50–74 Cukup Selaras · 0–49 Gap Skill Besar',
          configure:
            'Lengkapi Skill, Pengalaman, dan Passion di Profile Builder, atau ketuk Atur pada Konteks Founder untuk menggabungkan beberapa profil tim yang saling melengkapi.',
        },
        scoreMarket: {
          badge: 'Hasil Poin',
          title: 'Skor Peluang Pasar (0–100)',
          meaning:
            'Menilai urgensi masalah pelanggan, kejelasan target segmen, kekuatan monetisasi, dan diferensiasi berdasarkan konsep ide, Mind Map, serta jawaban Tanya Jawab.',
          scale: '75–100 Permintaan Kuat · 50–74 Moderat / Kompetitif · 0–49 Pasar Lemah',
          configure:
            'Perjelas Target Segmen Pelanggan, perluas cabang Monetisasi dan Channel di Mind Map, serta sertakan bukti permintaan/harga yang konkret di Tanya Jawab.',
        },
        scoreExecution: {
          badge: 'Hasil Poin',
          title: 'Skor Kesiapan Eksekusi (0–100)',
          meaning:
            'Menilai apakah Anda realistis meluncurkan dan menjalankan ide ini sesuai Skill Wajib yang sudah dicentang, jam kerja mingguan, dan batasan modal.',
          scale: '75–100 Siap Eksekusi · 50–74 Perlu Penyederhanaan · 0–49 Terkendala Sumber Daya',
          configure:
            'Centang skill yang sudah siap di Checklist Skill Wajib, atur Batasan Waktu & Modal yang realistis di Profile Builder, dan atur mode batasan ketat di Pengaturan.',
        },
        skillAlignment: {
          badge: 'Analisis Hasil Poin',
          title: 'Keselarasan Skill & Passion Founder',
          meaning:
            'Merinci kekuatan profil yang menjadi keunggulan Anda, gap skill atau sumber daya kritis yang berpotensi menghambat peluncuran, serta ketahanan motivasi 2+ tahun ke depan.',
          configure:
            'Pastikan data skill, pengalaman, dan passion di Profile Builder terisi detail, lalu tandai skill yang sudah siap pada Checklist Skill Wajib sebelum menyusun ulang laporan.',
        },
        riskAnalysis: {
          badge: 'Analisis Hasil Poin',
          title: 'Analisis Risiko & Tingkat Keparahan',
          meaning:
            'Menampilkan risiko eksekusi dan pasar tingkat Tinggi, Sedang, dan Rendah yang terdeteksi dari Mind Map, skill yang belum siap, maupun asumsi yang belum terjawab.',
          configure:
            'Jalankan Uji Risiko pada node penting di Mind Map dan jawab kekhawatiran berisiko Tinggi di Tanya Jawab Validasi, lalu susun ulang laporan untuk melihat mitigasinya.',
        },
        nextSteps: {
          badge: 'Rencana Aksi',
          title: 'Langkah Tindak Lanjut Konkret',
          meaning:
            'Mengurutkan eksperimen validasi nyata paling cepat berdasarkan rentang waktu beserta indikator keberhasilan untuk membuktikan asumsi bisnis.',
          configure:
            'Jalankan langkah-langkah ini secara berurutan dan catat temuannya di Catatan Ide atau Tanya Jawab Validasi sebelum membangun produk penuh.',
        },
        pivotOptions: {
          badge: 'Panduan Strategi',
          title: 'Opsi Pivot Strategis',
          meaning:
            'Menyarankan model bisnis atau segmen niche alternatif yang lebih sesuai dengan kekuatan profil Anda bila skor saat ini masih terkendala.',
          configure:
            'Jika verdict menunjukkan Perlu Pivot atau Tidak Layak, pilih opsi paling menjanjikan di sini lalu uji dengan menambah node Pivot di Mind Map atau berdiskusi di Gemini AI.',
        },
        canvasDirection: {
          badge: 'Konfigurasi',
          title: 'Arah Strategis & Penyempurnaan AI',
          meaning:
            'Merangkum Mind Map, Laporan Validasi, dan Konteks Founder menjadi satu ringkasan model bisnis 9 blok yang selaras.',
          configure:
            'Susun Mind Map dan Laporan Validasi terlebih dahulu agar hasilnya lebih tajam. Ketik arahan khusus di kolom penyempurnaan (mis. fokus B2B atau tekan biaya) untuk memperbarui seluruh blok.',
        },
        canvas_problem: {
          badge: 'Lean Canvas · 01',
          title: 'Masalah (Problem)',
          meaning:
            'Merangkum 1–3 masalah paling mendesak yang dialami pelanggan saat ini beserta solusi sementara yang mereka pakai.',
          configure:
            'Klik ikon edit untuk menuliskan masalah nyata yang bisa diamati langsung, bukan sekadar daftar fitur.',
        },
        canvas_customerSegments: {
          badge: 'Lean Canvas · 02',
          title: 'Customer Segments',
          meaning:
            'Menjelaskan siapa pihak yang membayar dan segmen early-adopter spesifik mana yang paling cepat membeli di tahap awal.',
          configure:
            'Tentukan profil pembeli yang konkret (industri, peran, skala usaha, atau daya beli) agar strategi Channel dan harga tetap fokus.',
        },
        canvas_uniqueValueProposition: {
          badge: 'Lean Canvas · 03',
          title: 'Unique Value Proposition',
          meaning:
            'Satu janji utama yang jelas tentang mengapa solusi Anda jauh lebih bernilai dan layak dipilih pelanggan sekarang juga.',
          configure:
            'Edit blok ini menjadi satu kalimat kuat yang menonjolkan hasil nyata bagi pelanggan, bukan istilah teknis yang rumit.',
        },
        canvas_solution: {
          badge: 'Lean Canvas · 04',
          title: 'Solusi (Solution)',
          meaning:
            'Menjabarkan kapabilitas atau layanan minimum yang diperlukan untuk menyelesaikan setiap masalah utama secara efektif.',
          configure:
            'Pertahankan fitur MVP saja yang realistis dieksekusi dengan skill dan batasan modal Anda saat ini.',
        },
        canvas_channels: {
          badge: 'Lean Canvas · 05',
          title: 'Channels',
          meaning:
            'Mencantumkan jalur akuisisi langsung, konten, kemitraan, atau komunitas untuk menjangkau pelanggan pertama Anda.',
          configure:
            'Pilih channel yang sesuai dengan kekuatan profil Anda (mis. B2B outreach langsung, kemitraan lokal, atau konten edukasi).',
        },
        canvas_revenueStreams: {
          badge: 'Lean Canvas · 06',
          title: 'Revenue Streams',
          meaning:
            'Menjelaskan cara bisnis menghasilkan pendapatan: skema harga, frekuensi tagihan, nilai pelanggan, dan pendorong margin.',
          configure:
            'Masukkan tier harga atau biaya layanan yang realistis sesuai anggaran yang biasa dikeluarkan target segmen Anda.',
        },
        canvas_costStructure: {
          badge: 'Lean Canvas · 07',
          title: 'Cost Structure',
          meaning:
            'Merangkum komponen biaya tetap dan variabel—alat operasional, akuisisi pelanggan, tenaga bantuan, dan waktu—untuk menjalankan bisnis.',
          configure:
            'Pastikan estimasi biaya awal dan pengeluaran bulanan tetap berada dalam batas modal di Profil Founder Anda.',
        },
        canvas_keyMetrics: {
          badge: 'Lean Canvas · 08',
          title: 'Key Metrics',
          meaning:
            'Melacak 2–4 angka utama yang membuktikan traksi nyata (aktivasi, retensi, konversi berbayar, atau pendapatan berulang).',
          configure:
            'Ganti metrik semu seperti jumlah kunjungan semata dengan metrik konversi dan penggunaan berulang yang terukur.',
        },
        canvas_unfairAdvantage: {
          badge: 'Lean Canvas · 09',
          title: 'Unfair Advantage (Keunggulan Anda)',
          meaning:
            'Menyoroti keunggulan yang sulit ditiru atau dibeli kompetitor—berakar dari skill unik, jejaring industri, atau rekam jejak Anda.',
          configure:
            'Pastikan bagian Pengalaman dan Skill Inti di Profile Builder terisi lengkap sebelum menyusun canvas agar keunggulan Anda akurat.',
        },
        geminiChat: {
          badge: 'Konteks AI',
          title: 'Konteks Diskusi & Strategi Gemini AI',
          meaning:
            'Gemini AI otomatis membaca Konteks Founder aktif, node Mind Map, status Skill Wajib, Laporan Validasi, dan Lean Canvas untuk memberi saran yang spesifik pada ide Anda.',
          configure:
            'Jika arah saran terasa kurang pas, ubah Konteks Founder aktif, perbarui cabang Mind Map, atau minta Gemini menyarankan cabang baru untuk langsung ditambahkan ke Map.',
        },
      },
    },
  },
} as const;

export type TranslationDict = (typeof TRANSLATIONS)['en'];

interface I18nContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  t: TranslationDict;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'en',
  setLang: () => {},
  t: TRANSLATIONS.en,
});

export const I18nProvider: React.FC<{
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  children: React.ReactNode;
}> = ({ lang, setLang, children }) => {
  const t = (TRANSLATIONS[lang] ?? TRANSLATIONS.en) as TranslationDict;
  return React.createElement(
    I18nContext.Provider,
    { value: { lang, setLang, t } },
    children
  );
};

export function useI18n() {
  return useContext(I18nContext);
}
