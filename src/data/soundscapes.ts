export interface SoundPreset {
  id: 'xuefeng-dawn' | 'wuwa-motif' | 'zishui-night';
  title: string;
  region: string;
  subtitle: string;
  lyricsRef: string;
  synthesisNote: string;
  audioTypeLabel: string;
  /** 人声气鸣三共振峰远山和声频点（仅作为真实竹笛/自然声场的空灵衬底） */
  melody: Array<{ freq: number; dur: number; slideTo?: number; accent?: boolean }>;
  windGain: number;
  streamGain: number;
  birdGain: number;
  fluteGain: number;
  flutePlaybackRate: number;
  formantVocalGain: number;
  sourceUrl: string;
  licenseNote: string;
}

export const SOUND_PRESETS: SoundPreset[] = [
  {
    id: 'wuwa-motif',
    title: '《呜哇山歌 · 竹笛起兴与远山回响》',
    region: '虎形山瑶族乡 · 草原村 / 崇木凼',
    subtitle: '真实 CC0 竹笛实录 + 三共振峰“呜—哇”远山气声共鸣 + 峡谷卷积混响（非原声田野实录）',
    lyricsRef: '田野歌词参考：“清早起来赶路来，大路赶着小路来。呜哇——”（湖南大学设计学院调研记录）',
    synthesisNote:
      '以 Wikimedia Commons CC0 真实中国竹笛采样与森林山风为主体，叠加三共振峰（F1/F2/F3）“呜[u]→哇[a]”气鸣声道共鸣与 3.2 秒立体声高山峡谷脉冲响应混响；如需体验原生态花瑶山歌人声，可直接通过下方入口导入本地授权音频。',
    audioTypeLabel: 'CC0 真实竹笛 + 峡谷声道混响',
    melody: [
      { freq: 392.0, dur: 1.4, slideTo: 440.0 },
      { freq: 523.25, dur: 1.85, slideTo: 659.25, accent: true },
      { freq: 659.25, dur: 2.2, slideTo: 523.25, accent: true },
      { freq: 440.0, dur: 1.65, slideTo: 392.0 },
      { freq: 587.33, dur: 2.0, slideTo: 783.99, accent: true },
      { freq: 523.25, dur: 2.35, slideTo: 440.0 },
    ],
    windGain: 0.42,
    streamGain: 0.08,
    birdGain: 0.16,
    fluteGain: 0.72,
    flutePlaybackRate: 1.0,
    formantVocalGain: 0.24,
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:DiZi_Chinese_Flute_Sample.ogg',
    licenseNote: '竹笛实录：Gorgoroth6669 (CC0)；山风：Gravity Sound (CC BY 4.0)',
  },
  {
    id: 'xuefeng-dawn',
    title: '《雪峰晨风与崇木凼画眉》',
    region: '白马山 — 崇木凼千年古树林',
    subtitle: '100% 真实自然声实录混音（松林山风 + 东方画眉鸟鸣 + 远山竹笛残响）',
    lyricsRef: '地貌背景：海拔 1,380–1,781 米高寒台地，云雾穿林、千年古木荫蔽、画眉清啼。',
    synthesisNote:
      '全部采用开源合规真实田野录音（森林风声与画眉鸟鸣），经高山峡谷立体声卷积混响柔化后实时输入 64-bin FFT 驱动三维山谷粒子起伏。',
    audioTypeLabel: '真实自然录音混音',
    melody: [],
    windGain: 0.56,
    streamGain: 0.14,
    birdGain: 0.68,
    fluteGain: 0.22,
    flutePlaybackRate: 1.04,
    formantVocalGain: 0,
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Upbeat_huamei_bird_calling.oga',
    licenseNote: '画眉鸟鸣：Jidanni (CC0)；森林山风：Gravity Sound (CC BY 4.0)',
  },
  {
    id: 'zishui-night',
    title: '《资水夜泊与纸槽溪声》',
    region: '滩头古镇 — 魏源湖资水上游',
    subtitle: '真实山涧流水实录 + 降调低音洞箫感竹笛峡谷回荡',
    lyricsRef: '人文背景：滩头古镇昔日“村村有槽坊，处处闻纸香”，溪水彻夜冲刷竹浆与青石老街。',
    synthesisNote:
      '融合 CC0 真实溪水潺潺实录、轻柔夜风及降速降调的醇厚竹笛低音（经双声道峡谷脉冲响应混响延展），呈现温润清幽的资水夜色。',
    audioTypeLabel: '真实溪水 + 醇厚笛声',
    melody: [],
    windGain: 0.26,
    streamGain: 0.66,
    birdGain: 0,
    fluteGain: 0.52,
    flutePlaybackRate: 0.78,
    formantVocalGain: 0,
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:363120_fractalstudios_water-trickle.wav',
    licenseNote: '山涧溪水：FractalStudios (CC0)；竹笛采样：Gorgoroth6669 (CC0)',
  },
];
