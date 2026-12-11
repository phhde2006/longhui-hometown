export type VerificationStatus = 'verified' | 'multi-source-diff' | 'pending-verification';

export type SceneId =
  | 'cloud-longhui'
  | 'huayao-mountain'
  | 'tantou-paper-fire'
  | 'valley-echo'
  | 'weiyuan-world'
  | 'human-longhui';

export interface CulturalRecord {
  id: string;
  title: string;
  region: string;
  category: '自然地理' | '非遗技艺' | '历史人物' | '民族民俗' | '人间风物' | '方言声景';
  summary: string;
  body: string;
  visualRef: string; // 程序化渲染标识或授权图源说明
  sourceName: string;
  sourceUrl: string;
  updatedAt: string;
  verificationStatus: VerificationStatus;
  verificationNote?: string;
  license: string;
}

export interface SceneMeta {
  id: SceneId;
  index: number;
  code: string;
  stageLabel: string;
  cnTitle: string;
  enTitle: string;
  poeticSubtitle: string;
  locationTag: string;
  elevation: string;
  coordinates: string;
  themeColor: string;
  secondaryColor: string;
  fogColor: string;
  ambientLight: string;
  introQuote: string;
  culturalNotes: CulturalRecord[];
  labId?: 'stitch' | 'print' | 'sound' | 'map';
  labLabel?: string;
}

export interface MemoryItem {
  id: string;
  type: 'stitch' | 'print' | 'sound' | 'landscape' | 'history' | 'life';
  typeLabel: string;
  title: string;
  region: string;
  note: string;
  accentColor: string;
  previewDataUrl?: string;
  collectedAt: string;
  isDigitalCreation?: boolean;
}
