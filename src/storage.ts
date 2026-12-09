import type {
  AppLanguage,
  AppPreferences,
  FounderProfile,
  IdeaProfileContext,
  IdeaRecord,
  MindMapEdge,
  MindMapNode,
  NamedFounderProfile,
  NodeCategory,
  RequiredSkillItem,
} from './types';

const PROFILE_KEY = 'branchout_founder_profile_v1';
const IDEAS_KEY = 'branchout_ideas_v1';
const ACTIVE_IDEA_KEY = 'branchout_active_idea_id_v1';
const LANGUAGE_KEY = 'branchout_language_v1';

export function loadCachedLanguage(): AppLanguage {
  try {
    const val = localStorage.getItem(LANGUAGE_KEY);
    return val === 'id' ? 'id' : 'en';
  } catch {
    return 'en';
  }
}

export function saveCachedLanguage(lang: AppLanguage): void {
  try {
    localStorage.setItem(LANGUAGE_KEY, lang);
  } catch {
    // ignore storage write errors
  }
}

export function createId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export const DEFAULT_FOUNDER_PROFILE: FounderProfile = {
  skills: [],
  experience: '',
  passion: '',
  constraints: '',
  updatedAt: new Date().toISOString(),
};

export const DEFAULT_APP_PREFERENCES: AppPreferences = {
  language: loadCachedLanguage(),
  defaultAutoExpand: true,
  defaultProfileMode: 'single',
  defaultMobileMapView: 'canvas',
  strictConstraintsInAi: true,
  compactHistoryCards: false,
};

export function mergeFounderProfiles(
  profiles: NamedFounderProfile[],
  strictConstraints = true
): FounderProfile {
  if (profiles.length === 0) {
    return DEFAULT_FOUNDER_PROFILE;
  }
  if (profiles.length === 1) {
    const p = profiles[0];
    return {
      skills: [...p.skills],
      experience: p.experience,
      passion: p.passion,
      constraints: strictConstraints ? p.constraints : 'Flexible / user-relaxed constraints',
      updatedAt: p.updatedAt,
    };
  }

  const skillSet = new Map<string, string>();
  for (const p of profiles) {
    for (const s of p.skills) {
      const key = s.trim().toLowerCase();
      if (key && !skillSet.has(key)) {
        skillSet.set(key, s.trim());
      }
    }
  }

  const formatCombinedSection = (getter: (p: NamedFounderProfile) => string) => {
    const parts = profiles
      .map((p) => {
        const val = getter(p).trim();
        return val ? `[${p.name}] ${val}` : '';
      })
      .filter(Boolean);
    return parts.join('\n');
  };

  return {
    skills: Array.from(skillSet.values()),
    experience: formatCombinedSection((p) => p.experience),
    passion: formatCombinedSection((p) => p.passion),
    constraints: strictConstraints
      ? formatCombinedSection((p) => p.constraints)
      : 'Flexible / user-relaxed constraints',
    updatedAt: new Date().toISOString(),
  };
}

export function resolveFounderContextForIdea(
  idea: IdeaRecord | null,
  allProfiles: NamedFounderProfile[],
  strictConstraints = true,
  lang: AppLanguage = 'en'
): {
  founderProfile: FounderProfile;
  contextLabel: string;
  matchedProfiles: NamedFounderProfile[];
} {
  if (allProfiles.length === 0) {
    return {
      founderProfile: DEFAULT_FOUNDER_PROFILE,
      contextLabel: lang === 'id' ? 'Belum ada profil' : 'No profile configured',
      matchedProfiles: [],
    };
  }

  const ctx = idea?.profileContext;
  let matched: NamedFounderProfile[] = [];

  if (ctx?.mode === 'combine_all') {
    matched = allProfiles;
  } else if (ctx && Array.isArray(ctx.selectedProfileIds) && ctx.selectedProfileIds.length > 0) {
    matched = allProfiles.filter((p) => ctx.selectedProfileIds.includes(p.id));
  }

  if (matched.length === 0) {
    const def = allProfiles.find((p) => p.isDefault) || allProfiles[0];
    matched = def ? [def] : [];
  }

  const isAll = ctx?.mode === 'combine_all' && matched.length === allProfiles.length && matched.length > 1;
  const contextLabel = isAll
    ? lang === 'id'
      ? `Semua Profil (${matched.length})`
      : `All Profiles (${matched.length})`
    : matched.length > 1
      ? matched.map((p) => p.name).join(' + ')
      : matched[0]?.name || (lang === 'id' ? 'Profil Utama' : 'Default Profile');

  return {
    founderProfile: mergeFounderProfiles(matched, strictConstraints),
    contextLabel,
    matchedProfiles: matched,
  };
}

export function loadCachedProfile(): FounderProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return DEFAULT_FOUNDER_PROFILE;
    const parsed = JSON.parse(raw) as FounderProfile;
    return {
      skills: Array.isArray(parsed.skills) ? parsed.skills : [],
      experience: typeof parsed.experience === 'string' ? parsed.experience : '',
      passion: typeof parsed.passion === 'string' ? parsed.passion : '',
      constraints: typeof parsed.constraints === 'string' ? parsed.constraints : '',
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return DEFAULT_FOUNDER_PROFILE;
  }
}

export function cacheProfileLocally(profile: FounderProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore offline cache write failure
  }
}

export function loadCachedIdeas(): IdeaRecord[] {
  try {
    const raw = localStorage.getItem(IDEAS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => ({
      ...item,
      requiredSkills: Array.isArray(item.requiredSkills) ? item.requiredSkills : [],
    }));
  } catch {
    return [];
  }
}

export function cacheIdeasLocally(ideas: IdeaRecord[]): void {
  try {
    localStorage.setItem(IDEAS_KEY, JSON.stringify(ideas));
  } catch {
    // ignore
  }
}

export function loadCachedActiveIdeaId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_IDEA_KEY);
  } catch {
    return null;
  }
}

export function cacheActiveIdeaIdLocally(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(ACTIVE_IDEA_KEY, id);
    } else {
      localStorage.removeItem(ACTIVE_IDEA_KEY);
    }
  } catch {
    // ignore
  }
}

export function createNewIdeaRecord(input: {
  title: string;
  summary: string;
  targetMarket: string;
  profileContext?: IdeaProfileContext | null;
  requiredSkills?: RequiredSkillItem[];
}): IdeaRecord {
  const now = new Date().toISOString();
  const rootNode: MindMapNode = {
    id: createId('node'),
    parentId: null,
    label: input.title,
    details: input.summary,
    category: 'core',
    x: 600,
    y: 360,
    aiGenerated: false,
  };

  return {
    id: createId('idea'),
    title: input.title,
    summary: input.summary,
    targetMarket: input.targetMarket,
    createdAt: now,
    updatedAt: now,
    userPreference: 'unmarked',
    userNotes: '',
    profileContext: input.profileContext ?? null,
    requiredSkills: input.requiredSkills ?? [],
    mindMap: {
      nodes: [rootNode],
      edges: [],
    },
    qaSession: {
      questions: [],
    },
    validationReport: null,
    leanCanvas: null,
    chatHistory: [],
  };
}

/**
 * Places newly created child nodes around their parent node while avoiding collisions.
 */
export function layoutChildNodes(
  parentNode: MindMapNode,
  existingNodes: MindMapNode[],
  newItems: { label: string; details: string; category: NodeCategory; aiGenerated?: boolean }[]
): { addedNodes: MindMapNode[]; addedEdges: MindMapEdge[] } {
  const addedNodes: MindMapNode[] = [];
  const addedEdges: MindMapEdge[] = [];

  const root = existingNodes.find((n) => n.parentId === null) || parentNode;
  const baseAngle =
    parentNode.id === root.id
      ? -Math.PI / 2
      : Math.atan2(parentNode.y - root.y, parentNode.x - root.x);

  const count = newItems.length;
  const radius = parentNode.id === root.id ? 260 : 220;
  const arcSpan = parentNode.id === root.id ? Math.PI * 2 : Math.PI * 0.95;

  const occupied = [...existingNodes];

  newItems.forEach((item, index) => {
    let angle: number;
    if (parentNode.id === root.id) {
      angle = baseAngle + (index / Math.max(1, count)) * arcSpan;
    } else {
      const offset = count === 1 ? 0 : (index / (count - 1) - 0.5) * arcSpan;
      angle = baseAngle + offset;
    }

    let x = Math.round(parentNode.x + Math.cos(angle) * radius);
    let y = Math.round(parentNode.y + Math.sin(angle) * radius);

    for (let attempt = 0; attempt < 8; attempt++) {
      const tooClose = occupied.some(
        (other) => Math.abs(other.x - x) < 175 && Math.abs(other.y - y) < 88
      );
      if (!tooClose) break;
      angle += 0.28;
      const r = radius + attempt * 28;
      x = Math.round(parentNode.x + Math.cos(angle) * r);
      y = Math.round(parentNode.y + Math.sin(angle) * r);
    }

    const node: MindMapNode = {
      id: createId('node'),
      parentId: parentNode.id,
      label: item.label,
      details: item.details,
      category: item.category,
      x,
      y,
      aiGenerated: item.aiGenerated ?? true,
    };

    const edge: MindMapEdge = {
      id: createId('edge'),
      sourceId: parentNode.id,
      targetId: node.id,
    };

    occupied.push(node);
    addedNodes.push(node);
    addedEdges.push(edge);
  });

  return { addedNodes, addedEdges };
}

export function buildSampleProfileAndIdea(lang: AppLanguage = 'en'): {
  profile: NamedFounderProfile;
  idea: IdeaRecord;
} {
  const now = new Date().toISOString();
  const profileId = createId('prof');

  if (lang === 'id') {
    const profile: NamedFounderProfile = {
      id: profileId,
      name: 'Product & Ops Builder',
      roleLabel: 'SaaS & Otomasi UMKM',
      skills: ['React & TypeScript', 'Operasional B2B', 'Workflow Automation', 'Customer Discovery'],
      experience:
        '5 tahun membangun sistem logistik internal dan membantu bisnis jasa lokal mendigitalkan penjadwalan serta penagihan.',
      passion:
        'Menghilangkan pencatatan manual di spreadsheet bagi pelaku jasa dan teknisi independen agar mereka dapat fokus melayani pelanggan.',
      constraints: 'Solo founder, 15 jam/minggu di malam & akhir pekan, modal awal Rp20 juta.',
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    };

    const rootId = createId('node');
    const childSpecs: { label: string; details: string; category: NodeCategory; x: number; y: number }[] = [
      {
        label: 'Penjadwalan via WhatsApp',
        details: 'Memanfaatkan kebiasaan pelanggan dan teknisi menggunakan WhatsApp tanpa memaksa mereka mengunduh aplikasi baru.',
        category: 'skill_leverage',
        x: 600,
        y: 120,
      },
      {
        label: 'Fokus Teknisi AC & Plumbing',
        details: 'Mulai dari tim teknisi AC/pipa skala 2–8 orang yang sering kehilangan proyek karena terlambat mengirim penawaran.',
        category: 'strategy',
        x: 860,
        y: 230,
      },
      {
        label: 'Kemitraan Toko Sparepart',
        details: 'Distribusi melalui toko grosir suku cadang lokal dibandingkan iklan berbayar yang mahal.',
        category: 'channel',
        x: 860,
        y: 480,
      },
      {
        label: 'Langganan Rp350rb/bln per Tim',
        details: 'Skema harga flat sederhana yang langsung tertutup dari satu proyek servis yang terselamatkan.',
        category: 'monetization',
        x: 600,
        y: 600,
      },
      {
        label: 'Enggan Ganti Software Rumit',
        details: 'Kontraktor lapangan cenderung meninggalkan tools yang membutuhkan setup lebih dari 10 menit atau input data manual.',
        category: 'risk',
        x: 340,
        y: 480,
      },
      {
        label: 'Pivot: Pengingat Penawaran Otomatis',
        details: 'Alih-alih membangun CRM penuh, fokus hanya pada otomatisasi follow-up penawaran dan tautan invoice via WhatsApp.',
        category: 'pivot',
        x: 340,
        y: 230,
      },
    ];

    const nodes: MindMapNode[] = [
      {
        id: rootId,
        parentId: null,
        label: 'FieldFlow Penawaran & Servis',
        details:
          'Copilot penawaran harga cepat dan follow-up otomatis untuk tim servis AC & pipa independen.',
        category: 'core',
        x: 600,
        y: 360,
        aiGenerated: false,
      },
    ];
    const edges: MindMapEdge[] = [];

    for (const spec of childSpecs) {
      const id = createId('node');
      nodes.push({
        id,
        parentId: rootId,
        label: spec.label,
        details: spec.details,
        category: spec.category,
        x: spec.x,
        y: spec.y,
        aiGenerated: true,
      });
      edges.push({
        id: createId('edge'),
        sourceId: rootId,
        targetId: id,
      });
    }

    const requiredSkills: RequiredSkillItem[] = [
      {
        id: createId('req'),
        skill: 'Integrasi Web Full-Stack & WhatsApp API',
        category: 'Technical',
        importance: 'Critical',
        whyNeeded: 'Produk inti bergantung pada antarmuka penawaran cepat yang terhubung ke webhook WhatsApp.',
        matchedWithProfile: true,
        userCompleted: true,
      },
      {
        id: createId('req'),
        skill: 'Desain Workflow Operasional Lapangan',
        category: 'Operations',
        importance: 'Critical',
        whyNeeded: 'Harus mencerminkan cara teknisi menghitung biaya komponen dan jasa di lokasi dalam waktu kurang dari 60 detik.',
        matchedWithProfile: true,
        userCompleted: true,
      },
      {
        id: createId('req'),
        skill: 'Penjualan Langsung & Onboarding Jasa Lokal',
        category: 'Sales & Growth',
        importance: 'Critical',
        whyNeeded: 'Memerlukan kunjungan ke toko suku cadang dan demo langsung ke 20 tim teknisi pertama.',
        matchedWithProfile: true,
        userCompleted: true,
      },
      {
        id: createId('req'),
        skill: 'Kepatuhan WhatsApp Business & Payment Gateway',
        category: 'Domain & Compliance',
        importance: 'Important',
        whyNeeded: 'Pengingat otomatis memerlukan verifikasi WhatsApp Business serta tautan pembayaran QRIS/VA.',
        matchedWithProfile: false,
        userCompleted: false,
      },
      {
        id: createId('req'),
        skill: 'Kemitraan B2B (Distributor Sparepart)',
        category: 'Sales & Growth',
        importance: 'Important',
        whyNeeded: 'Menekan biaya akuisisi pelanggan melalui rujukan distributor alat teknik lokal.',
        matchedWithProfile: false,
        userCompleted: false,
      },
      {
        id: createId('req'),
        skill: 'Analitik Unit Economics & Retensi',
        category: 'Finance & Strategy',
        importance: 'Nice to Have',
        whyNeeded: 'Melacak ROI proyek yang terselamatkan untuk memperkuat alasan perpanjangan langganan bulanan.',
        matchedWithProfile: false,
        userCompleted: false,
      },
    ];

    const idea: IdeaRecord = {
      id: createId('idea'),
      title: 'FieldFlow Penawaran & Servis',
      summary:
        'Copilot penawaran harga cepat dan follow-up otomatis untuk tim servis AC & pipa independen.',
      targetMarket: 'Bisnis jasa AC & pipa independen (2–10 teknisi)',
      createdAt: now,
      updatedAt: now,
      userPreference: 'unmarked',
      userNotes: '',
      profileContext: {
        mode: 'single',
        selectedProfileIds: [profileId],
        label: profile.name,
      },
      requiredSkills,
      mindMap: { nodes, edges },
      qaSession: { questions: [] },
      validationReport: null,
      leanCanvas: null,
      chatHistory: [],
    };

    return { profile, idea };
  }

  const profile: NamedFounderProfile = {
    id: profileId,
    name: 'Product & Ops Builder',
    roleLabel: 'SaaS & Field Automation',
    skills: ['React & TypeScript', 'B2B Operations', 'Workflow Automation', 'Customer Discovery'],
    experience:
      '5 years building internal logistics tools and helping local service businesses digitize scheduling and invoicing.',
    passion:
      'Eliminating messy spreadsheet work for small independent tradespeople so they can focus on their craft.',
    constraints: 'Solo founder, 15 hrs/week nights & weekends, $1,500 initial budget.',
    isDefault: true,
    createdAt: now,
    updatedAt: now,
  };

  const rootId = createId('node');
  const childSpecs: { label: string; details: string; category: NodeCategory; x: number; y: number }[] = [
    {
      label: 'WhatsApp-First Dispatch',
      details: 'Leverage tradespeople’s existing WhatsApp habit instead of forcing another mobile login.',
      category: 'skill_leverage',
      x: 600,
      y: 120,
    },
    {
      label: 'HVAC & Plumbing Wedge',
      details: 'Start strictly with 2–8 person HVAC repair teams drowning in missed follow-up quotes.',
      category: 'strategy',
      x: 860,
      y: 230,
    },
    {
      label: 'Supply House Partnerships',
      details: 'Distribute via regional parts wholesalers rather than expensive Google Ads.',
      category: 'channel',
      x: 860,
      y: 480,
    },
    {
      label: '$49/mo Per Crew Flat Tier',
      details: 'Simple predictable pricing tied to recovered missed jobs (1 saved job pays for a year).',
      category: 'monetization',
      x: 600,
      y: 600,
    },
    {
      label: 'Low Software Switching Appetite',
      details: 'Field contractors abandon tools requiring >10 minutes of setup or manual data import.',
      category: 'risk',
      x: 340,
      y: 480,
    },
    {
      label: 'Pivot: Automated Quote Follow-Up Only',
      details: 'Instead of full CRM, only automate SMS/WhatsApp quote reminders and invoice links.',
      category: 'pivot',
      x: 340,
      y: 230,
    },
  ];

  const nodes: MindMapNode[] = [
    {
      id: rootId,
      parentId: null,
      label: 'FieldFlow Quote & Dispatch',
      details:
        'Lightweight job-quoting and automated follow-up copilot for independent HVAC & plumbing crews.',
      category: 'core',
      x: 600,
      y: 360,
      aiGenerated: false,
    },
  ];
  const edges: MindMapEdge[] = [];

  for (const spec of childSpecs) {
    const id = createId('node');
    nodes.push({
      id,
      parentId: rootId,
      label: spec.label,
      details: spec.details,
      category: spec.category,
      x: spec.x,
      y: spec.y,
      aiGenerated: true,
    });
    edges.push({
      id: createId('edge'),
      sourceId: rootId,
      targetId: id,
    });
  }

  const requiredSkills: RequiredSkillItem[] = [
    {
      id: createId('req'),
      skill: 'Full-Stack Web & WhatsApp API Integration',
      category: 'Technical',
      importance: 'Critical',
      whyNeeded: 'Core product relies on building a fast quoting interface connected to WhatsApp/SMS webhooks.',
      matchedWithProfile: true,
      userCompleted: true,
    },
    {
      id: createId('req'),
      skill: 'Field Service Operations Workflow Design',
      category: 'Operations',
      importance: 'Critical',
      whyNeeded: 'Must mirror how HVAC technicians price parts and labor on-site in under 60 seconds.',
      matchedWithProfile: true,
      userCompleted: true,
    },
    {
      id: createId('req'),
      skill: 'Direct Local Trades Sales & Onboarding',
      category: 'Sales & Growth',
      importance: 'Critical',
      whyNeeded: 'Requires walking into supply houses and calling contractors directly for the first 20 crews.',
      matchedWithProfile: true,
      userCompleted: true,
    },
    {
      id: createId('req'),
      skill: 'SMS Compliance & Payment Processing (Stripe/A2P)',
      category: 'Domain & Compliance',
      importance: 'Important',
      whyNeeded: 'Automated follow-up messaging requires A2P 10DLC registration and invoice payment links.',
      matchedWithProfile: false,
      userCompleted: false,
    },
    {
      id: createId('req'),
      skill: 'B2B Channel Partnerships (Wholesalers)',
      category: 'Sales & Growth',
      importance: 'Important',
      whyNeeded: 'Lowers acquisition cost by partnering with local HVAC supply distributors.',
      matchedWithProfile: false,
      userCompleted: false,
    },
    {
      id: createId('req'),
      skill: 'Unit Economics & Retention Analytics',
      category: 'Finance & Strategy',
      importance: 'Nice to Have',
      whyNeeded: 'Tracks recovered quote ROI per crew to justify $49/mo subscription renewal.',
      matchedWithProfile: false,
      userCompleted: false,
    },
  ];

  const idea: IdeaRecord = {
    id: createId('idea'),
    title: 'FieldFlow Quote & Dispatch',
    summary:
      'Lightweight job-quoting and automated follow-up copilot for independent HVAC & plumbing crews.',
    targetMarket: 'Independent local HVAC & plumbing businesses (2–10 technicians)',
    createdAt: now,
    updatedAt: now,
    userPreference: 'unmarked',
    userNotes: '',
    profileContext: {
      mode: 'single',
      selectedProfileIds: [profileId],
      label: profile.name,
    },
    requiredSkills,
    mindMap: { nodes, edges },
    qaSession: { questions: [] },
    validationReport: null,
    leanCanvas: null,
    chatHistory: [],
  };

  return { profile, idea };
}
