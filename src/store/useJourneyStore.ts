import { create } from 'zustand';
import { MemoryItem, SceneId } from '../data/types';
import { SCENES } from '../data/scenes';

const MEMORY_STORAGE_KEY = 'longhui_hometown_memories_v1';

export type LabModalId = 'stitch' | 'print' | 'sound' | 'map' | null;
export type QualityTier = 'high' | 'medium' | 'low';
export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';
export type VisualEngineMode = '3d-ac' | 'cinema-d';

function detectSharedWorkId(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const work = (params.get('work') || '').trim();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(work) ? work : null;
}

function detectInitialVisualEngine(): VisualEngineMode {
  if (typeof window === 'undefined') return 'cinema-d';
  const params = new URLSearchParams(window.location.search);
  const raw = (params.get('view') || params.get('mode') || '').toLowerCase();
  if (raw === '3d' || raw === 'ac' || raw === '3d-ac') {
    return '3d-ac';
  }
  if (raw === 'cinema' || raw === 'd' || raw === 'depth' || raw === 'cinema-d') {
    return 'cinema-d';
  }
  return 'cinema-d';
}

function loadSavedMemories(): MemoryItem[] {
  try {
    const raw = localStorage.getItem(MEMORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistMemories(items: MemoryItem[]): boolean {
  try {
    localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

function detectInitialQuality(): QualityTier {
  if (typeof window === 'undefined') return 'high';
  const isMobile = window.innerWidth < 768;
  const cores = navigator.hardwareConcurrency || 4;
  if (isMobile || cores <= 4) return 'medium';
  return 'high';
}

function detectReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface JourneyState {
  // 开场与叙事导航
  hasEnteredWorld: boolean;
  activeScene: SceneId;
  sceneDepthProgress: number; // 0..1 滚轮推进场景纵深
  activeLab: LabModalId;
  memoryDrawerOpen: boolean;
  sourceModalOpen: boolean;
  communityModalOpen: boolean;
  communityInitialTab: 'guestbook' | 'gallery';
  sharedWorkIdFromUrl: string | null;
  totalHomecomings: number | null;
  isTransitioning: boolean;
  narrativeCollapsed: boolean;
  seasonGalleryCollapsed: boolean;

  // 场景内部交互状态
  selectedMotifId: string;
  selectedTantouPlateIndex: number;
  weiyuanPageIndex: number;
  weiyuanWorldMode: 'ancient' | 'modern';
  season: SeasonId;
  pointerNdc: { x: number; y: number };

  // 音频控制（首页默认静音）
  isMuted: boolean;
  masterVolume: number;
  ambientEnabled: boolean;
  sceneVolumes: Record<SceneId, number>;
  activeSoundPresetId: 'xuefeng-dawn' | 'wuwa-motif' | 'zishui-night' | null;
  micActive: boolean;
  micError: string | null;

  // 性能与适配
  quality: QualityTier;
  visualEngine: VisualEngineMode;
  reducedMotion: boolean;
  webglFallback: boolean;
  pageVisible: boolean;

  // 我的隆回记忆（localStorage 持久化）
  memories: MemoryItem[];
  lastCollectedToast: string | null;

  // Actions
  enterWorld: () => void;
  setActiveScene: (id: SceneId) => void;
  stepScene: (delta: 1 | -1) => void;
  setSceneDepthProgress: (value: number) => void;
  adjustSceneDepth: (delta: number) => void;
  setActiveLab: (lab: LabModalId) => void;
  setMemoryDrawerOpen: (open: boolean) => void;
  setSourceModalOpen: (open: boolean) => void;
  openCommunityModal: (tab?: 'guestbook' | 'gallery') => void;
  closeCommunityModal: () => void;
  setSharedWorkIdFromUrl: (id: string | null) => void;
  setTotalHomecomings: (count: number | null) => void;
  showToast: (message: string) => void;
  setNarrativeCollapsed: (collapsed: boolean) => void;
  setSeasonGalleryCollapsed: (collapsed: boolean) => void;
  toggleImmersiveView: () => void;
  setSelectedMotifId: (id: string) => void;
  setSelectedTantouPlateIndex: (idx: number) => void;
  setWeiyuanPageIndex: (idx: number) => void;
  setWeiyuanWorldMode: (mode: 'ancient' | 'modern') => void;
  setSeason: (season: SeasonId) => void;
  setPointerNdc: (x: number, y: number) => void;

  setIsMuted: (muted: boolean) => void;
  setMasterVolume: (vol: number) => void;
  setAmbientEnabled: (enabled: boolean) => void;
  setSceneVolume: (sceneId: SceneId, vol: number) => void;
  setActiveSoundPresetId: (id: 'xuefeng-dawn' | 'wuwa-motif' | 'zishui-night' | null) => void;
  setMicState: (active: boolean, error?: string | null) => void;

  setQuality: (tier: QualityTier) => void;
  setVisualEngine: (mode: VisualEngineMode) => void;
  setReducedMotion: (val: boolean) => void;
  setWebglFallback: (val: boolean) => void;
  setPageVisible: (val: boolean) => void;

  addMemory: (item: Omit<MemoryItem, 'id' | 'collectedAt'>) => void;
  removeMemory: (id: string) => void;
  clearMemories: () => void;
  restoreMemories: (raw: string) => string;
  clearToast: () => void;
}

const DEFAULT_SCENE_VOLUMES: Record<SceneId, number> = {
  'cloud-longhui': 0.72,
  'huayao-mountain': 0.68,
  'tantou-paper-fire': 0.75,
  'valley-echo': 0.85,
  'weiyuan-world': 0.66,
  'human-longhui': 0.7,
};

export const useJourneyStore = create<JourneyState>((set, get) => ({
  hasEnteredWorld: false,
  activeScene: 'cloud-longhui',
  sceneDepthProgress: 0.12,
  activeLab: null,
  memoryDrawerOpen: false,
  sourceModalOpen: false,
  communityModalOpen: false,
  communityInitialTab: 'guestbook',
  sharedWorkIdFromUrl: detectSharedWorkId(),
  totalHomecomings: null,
  isTransitioning: false,
  narrativeCollapsed: false,
  seasonGalleryCollapsed: false,

  selectedMotifId: 'rock-flower',
  selectedTantouPlateIndex: 0,
  weiyuanPageIndex: 0,
  weiyuanWorldMode: 'ancient',
  season: 'autumn',
  pointerNdc: { x: 0, y: 0 },

  isMuted: true, // PART 07 硬性要求：首页默认静音
  masterVolume: 0.75,
  ambientEnabled: true,
  sceneVolumes: DEFAULT_SCENE_VOLUMES,
  activeSoundPresetId: null,
  micActive: false,
  micError: null,

  quality: detectInitialQuality(),
  visualEngine: detectInitialVisualEngine(),
  reducedMotion: detectReducedMotion(),
  webglFallback: false,
  pageVisible: true,

  memories: loadSavedMemories(),
  lastCollectedToast: null,

  enterWorld: () => set({ hasEnteredWorld: true }),

  setActiveScene: (id) => {
    if (get().activeScene === id) return;
    set({
      activeScene: id,
      sceneDepthProgress: 0.15,
      isTransitioning: true,
    });
    window.setTimeout(() => {
      set({ isTransitioning: false });
    }, 650);
  },

  stepScene: (delta) => {
    const currentIdx = SCENES.findIndex((s) => s.id === get().activeScene);
    const nextIdx = Math.max(0, Math.min(SCENES.length - 1, currentIdx + delta));
    if (nextIdx !== currentIdx) {
      get().setActiveScene(SCENES[nextIdx].id);
    }
  },

  setSceneDepthProgress: (value) => set({ sceneDepthProgress: Math.max(0, Math.min(1, value)) }),

  adjustSceneDepth: (delta) => {
    const next = Math.max(0, Math.min(1, get().sceneDepthProgress + delta));
    set({ sceneDepthProgress: next });
  },

  setActiveLab: (lab) => set({ activeLab: lab }),
  setMemoryDrawerOpen: (open) => set({ memoryDrawerOpen: open }),
  setSourceModalOpen: (open) => set({ sourceModalOpen: open }),
  openCommunityModal: (tab = 'guestbook') =>
    set({
      communityModalOpen: true,
      communityInitialTab: tab,
      memoryDrawerOpen: false,
      sourceModalOpen: false,
      activeLab: null,
    }),
  closeCommunityModal: () => set({ communityModalOpen: false }),
  setSharedWorkIdFromUrl: (id) => set({ sharedWorkIdFromUrl: id }),
  setTotalHomecomings: (count) => set({ totalHomecomings: count }),
  showToast: (message) => set({ lastCollectedToast: message }),
  setNarrativeCollapsed: (collapsed) => set({ narrativeCollapsed: collapsed }),
  setSeasonGalleryCollapsed: (collapsed) => set({ seasonGalleryCollapsed: collapsed }),
  toggleImmersiveView: () => {
    const state = get();
    const shouldCollapse =
      !state.narrativeCollapsed ||
      (state.activeScene === 'human-longhui' && !state.seasonGalleryCollapsed);
    set({
      narrativeCollapsed: shouldCollapse,
      seasonGalleryCollapsed: shouldCollapse,
    });
  },
  setSelectedMotifId: (id) => set({ selectedMotifId: id }),
  setSelectedTantouPlateIndex: (idx) => set({ selectedTantouPlateIndex: Math.max(0, Math.min(3, idx)) }),
  setWeiyuanPageIndex: (idx) => set({ weiyuanPageIndex: Math.max(0, Math.min(3, idx)) }),
  setWeiyuanWorldMode: (mode) => set({ weiyuanWorldMode: mode }),
  setSeason: (season) => set({ season }),
  setPointerNdc: (x, y) => set({ pointerNdc: { x, y } }),

  setIsMuted: (muted) => set({ isMuted: muted }),
  setMasterVolume: (vol) => set({ masterVolume: Math.max(0, Math.min(1, vol)) }),
  setAmbientEnabled: (enabled) => set({ ambientEnabled: enabled }),
  setSceneVolume: (sceneId, vol) =>
    set((state) => ({
      sceneVolumes: {
        ...state.sceneVolumes,
        [sceneId]: Math.max(0, Math.min(1, vol)),
      },
    })),
  setActiveSoundPresetId: (id) => set({ activeSoundPresetId: id }),
  setMicState: (active, error = null) => set({ micActive: active, micError: error }),

  setQuality: (tier) => set({ quality: tier }),
  setVisualEngine: (mode) => {
    set({ visualEngine: mode });
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('view', mode === 'cinema-d' ? 'cinema' : '3d');
        window.history.replaceState({}, '', url.toString());
      } catch {
        // 忽略受限环境
      }
    }
  },
  setReducedMotion: (val) => set({ reducedMotion: val }),
  setWebglFallback: (val) => set({ webglFallback: val }),
  setPageVisible: (val) => set({ pageVisible: val }),

  addMemory: (item) => {
    const existing = get().memories;
    // 防止重复收藏同名非创作类文化卡片
    if (!item.isDigitalCreation && existing.some((m) => m.title === item.title && m.type === item.type)) {
      set({ lastCollectedToast: `「${item.title}」已在你的隆回记忆中` });
      return;
    }
    if (existing.length >= 16) {
      set({ lastCollectedToast: '行囊已满（16 件）。请先导出并移除旧作品，再收藏。' });
      return;
    }
    const nextItem: MemoryItem = {
      ...item,
      id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      collectedAt: new Date().toLocaleString('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    const nextList = [nextItem, ...existing];
    const saved = persistMemories(nextList);
    set({
      memories: nextList,
      lastCollectedToast: saved
        ? `已收入记忆行囊：「${item.title}」`
        : `已暂存「${item.title}」，但浏览器本地空间已满，刷新前请先导出或清理旧记忆`,
    });
  },

  removeMemory: (id) => {
    const nextList = get().memories.filter((m) => m.id !== id);
    if (!persistMemories(nextList)) {
      set({ lastCollectedToast: '移除失败，原记录已保留。请检查本地存储。' });
      return;
    }
    set({ memories: nextList });
  },

  restoreMemories: (raw) => {
    const invalid = '无法读取这份备份，请选择从记忆行囊导出的 JSON 文件。';
    try {
      const data = JSON.parse(raw);
      if (data?.version !== 1 || !Array.isArray(data.memories) || data.memories.length > 16)
        return invalid;
      const existing = get().memories;
      const additions: MemoryItem[] = [];
      for (const m of data.memories) {
        if (
          !m ||
          !['id', 'typeLabel', 'title', 'region', 'note', 'collectedAt', 'accentColor'].every(
            (k) => typeof m[k] === 'string' && m[k].length <= 4096,
          ) ||
          !/^mem-\d+-[a-z0-9]+$/.test(m.id) ||
          !/^#[\da-f]{6}$/i.test(m.accentColor) ||
          !['stitch', 'print', 'sound', 'landscape', 'history', 'life'].includes(m.type) ||
          (m.previewDataUrl !== undefined &&
            (typeof m.previewDataUrl !== 'string' ||
              !/^data:image\/(?:jpeg|webp|png);base64,[a-z0-9+/]+=*$/i.test(m.previewDataUrl)))
        )
          return invalid;
        if (
          [...existing, ...additions].some(
            (item) =>
              item.id === m.id ||
              (!m.isDigitalCreation && m.type === item.type && m.title === item.title),
          )
        )
          continue;
        const { id, type, typeLabel, title, region, note, collectedAt, accentColor, previewDataUrl } = m;
        additions.push({
          id,
          type,
          typeLabel,
          title,
          region,
          note,
          collectedAt,
          accentColor,
          previewDataUrl,
          isDigitalCreation: m.isDigitalCreation === true,
        });
      }
      if (!additions.length) return '备份中没有新作品。';
      const next = [...existing, ...additions];
      if (next.length > 16) return `还需腾出 ${next.length - 16} 个位置，未更改行囊。`;
      if (!persistMemories(next)) return '本机存储空间不足或不可用，未更改行囊。';
      set({ memories: next });
      return `已恢复 ${additions.length} 件，保留原有收藏。`;
    } catch {
      return invalid;
    }
  },

  clearMemories: () => {
    if (!persistMemories([])) {
      set({ lastCollectedToast: '清空失败，原记录已保留。请检查本地存储。' });
      return;
    }
    set({ memories: [] });
  },

  clearToast: () => set({ lastCollectedToast: null }),
}));
