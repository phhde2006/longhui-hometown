import { SceneId } from '../data/types';
import { SOUND_PRESETS, SoundPreset } from '../data/soundscapes';

type SampleKey = 'wind' | 'stream' | 'bird' | 'flute';

const SAMPLE_URLS: Record<SampleKey, string> = {
  wind: '/assets/audio/forest-wind.mp3',
  stream: '/assets/audio/mountain-stream.mp3',
  bird: '/assets/audio/huamei-birdsong.mp3',
  flute: '/assets/audio/dizi-bamboo-flute.mp3',
};

/**
 * 隆回数字故乡统一 Web Audio 声景与交互音效引擎（去电子化高保真版）
 * 核心特性：
 * 1. 首页默认静音，仅在用户主动操作后才初始化/恢复 AudioContext；
 * 2. 优先加载本地合规 CC0 / CC BY 真实自然与竹笛采样（山风、溪水、画眉鸟鸣、中国竹笛）；
 * 3. 全程经 3.2 秒立体声高山峡谷脉冲响应（ConvolverNode Canyon IR）塑造自然空灵群山回声；
 * 4. 废弃尖锐单三角波/正弦电子音，人声和声采用三共振峰（F1/F2/F3）“呜[u]→哇[a]”气鸣声道模型；
 * 5. 支持用户主动授权麦克风以及本地导入授权山歌音频文件直连驱动 3D 峡谷与声纹画布。
 */
class LonghuiSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private sceneGain: GainNode | null = null;
  private presetBusGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;

  // 真实高山峡谷立体声卷积混响 + 远山二次微弱回声
  private canyonConvolver: ConvolverNode | null = null;
  private reverbReturnGain: GainNode | null = null;
  private echoDelay: DelayNode | null = null;
  private echoFeedback: GainNode | null = null;

  // 真实采样缓冲与环境声循环轨
  private sampleBuffers: Partial<Record<SampleKey, AudioBuffer>> = {};
  private loadingSamples: Partial<Record<SampleKey, Promise<AudioBuffer | null>>> = {};
  private ambientWindGain: GainNode | null = null;
  private ambientStreamGain: GainNode | null = null;
  private ambientBirdGain: GainNode | null = null;
  private ambientStarted = false;

  // 兜底极轻柔和自然风噪（仅在真实 MP3 尚未加载完毕前提供平滑衬底）
  private fallbackNoiseGain: GainNode | null = null;
  private fallbackWindFilter: BiquadFilterNode | null = null;

  // 当前播放的预设音轨节点
  private presetNodes: AudioNode[] = [];
  private presetSources: AudioBufferSourceNode[] = [];
  private presetTimer: number | null = null;
  private activePreset: SoundPreset | null = null;

  // 用户本地导入音频播放
  private customAudioSource: AudioBufferSourceNode | null = null;
  private customAudioGain: GainNode | null = null;
  private customAudioName: string | null = null;

  // 麦克风流
  private micRequest = 0;
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micEchoGain: GainNode | null = null;

  // 柔和声带泛音波表与气声噪声缓存
  private softGlottalWave: PeriodicWave | null = null;
  private breathNoiseBuffer: AudioBuffer | null = null;

  // FFT 共享缓存（避免每帧 GC）
  private freqBins = new Uint8Array(64);
  private timeBins = new Uint8Array(64);
  private simulatedEnergy = 0;

  // 状态
  private muted = true;
  private masterVol = 0.78;
  private ambientOn = true;
  private currentSceneVol = 0.78;
  private currentScene: SceneId = 'cloud-longhui';
  private pausedByVisibility = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;

      this.sceneGain = this.ctx.createGain();
      this.sceneGain.gain.value = this.currentSceneVol;

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = this.ambientOn ? 0.42 : 0;

      this.presetBusGain = this.ctx.createGain();
      this.presetBusGain.gain.value = 0.92;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.58;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.84;

      // 构造 3.2 秒立体声高山峡谷自然反射脉冲响应（ConvolverNode）
      this.canyonConvolver = this.ctx.createConvolver();
      this.canyonConvolver.buffer = this.createCanyonImpulseResponse(this.ctx, 3.2);
      this.reverbReturnGain = this.ctx.createGain();
      this.reverbReturnGain.gain.value = 0.52;

      const reverbWarmFilter = this.ctx.createBiquadFilter();
      reverbWarmFilter.type = 'lowpass';
      reverbWarmFilter.frequency.value = 2900;

      this.canyonConvolver.connect(reverbWarmFilter);
      reverbWarmFilter.connect(this.reverbReturnGain);
      this.reverbReturnGain.connect(this.sceneGain);

      // 远山多拍轻柔回声（高切吸收模拟山谷空气散射）
      this.echoDelay = this.ctx.createDelay(1.8);
      this.echoDelay.delayTime.value = 0.48;
      this.echoFeedback = this.ctx.createGain();
      this.echoFeedback.gain.value = 0.32;

      const echoFilter = this.ctx.createBiquadFilter();
      echoFilter.type = 'lowpass';
      echoFilter.frequency.value = 1650;

      this.echoDelay.connect(echoFilter);
      echoFilter.connect(this.echoFeedback);
      this.echoFeedback.connect(this.echoDelay);
      echoFilter.connect(this.canyonConvolver);
      echoFilter.connect(this.sceneGain);

      // 总线汇聚
      this.ambientGain.connect(this.sceneGain);
      this.presetBusGain.connect(this.sceneGain);
      this.sfxGain.connect(this.sceneGain);
      this.sceneGain.connect(this.analyser);
      this.analyser.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // 创建柔和人声声带周期波与气声缓冲
      this.buildVocalSynthPrimitives(this.ctx);

      // 先启动极轻柔和兜底风声，同时异步加载真实自然采样并无缝切换
      this.startFallbackAmbient(this.ctx);
      void this.initRealAmbientTracks();
    }

    if (this.ctx.state === 'suspended' && !this.muted && !this.pausedByVisibility) {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  /** 程序化生成自然立体声高山峡谷多反射脉冲响应（早反射岩壁 + 柔和空气衰减尾音） */
  private createCanyonImpulseResponse(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * durationSec);
    const ir = ctx.createBuffer(2, len, sr);

    const earlyTaps = [
      { time: 0.042, gainL: 0.45, gainR: 0.25 },
      { time: 0.115, gainL: 0.28, gainR: 0.48 },
      { time: 0.235, gainL: 0.36, gainR: 0.22 },
      { time: 0.39, gainL: 0.18, gainR: 0.31 },
      { time: 0.62, gainL: 0.21, gainR: 0.16 },
    ];

    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const decay = Math.exp(-t * 2.15) * (1 - Math.exp(-t * 22));
        const white = Math.random() * 2 - 1;
        // 一阶低通模拟山谷空气对高频的自然吸收
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp * decay * 0.24;
      }
      for (const tap of earlyTaps) {
        const idx = Math.floor(tap.time * sr);
        if (idx < len - 120) {
          const amp = ch === 0 ? tap.gainL : tap.gainR;
          for (let k = 0; k < 64; k++) {
            const env = Math.sin((k / 64) * Math.PI);
            data[idx + k] += (Math.random() * 2 - 1) * amp * env * 0.18;
          }
        }
      }
    }
    return ir;
  }

  /** 构建柔和自然的人声声带周期波（高频快速衰减，杜绝电子方波/锯齿刺耳感）与气息白噪 */
  private buildVocalSynthPrimitives(ctx: AudioContext) {
    const harmonics = 18;
    const real = new Float32Array(harmonics);
    const imag = new Float32Array(harmonics);
    for (let k = 1; k < harmonics; k++) {
      // Rosenberg 声门脉冲近似：奇偶谐波平顺按 1/k^1.85 滚降
      imag[k] = 1.0 / Math.pow(k, 1.85);
    }
    this.softGlottalWave = ctx.createPeriodicWave(real, imag, { disableNormalization: false });

    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let prev = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      prev = prev * 0.68 + w * 0.32;
      d[i] = prev * 0.35;
    }
    this.breathNoiseBuffer = buf;
  }

  /** 兜底轻风（无电子低音嗡鸣，纯柔和风滤，待真实录音就绪后淡出至 0） */
  private startFallbackAmbient(ctx: AudioContext) {
    if (!this.ambientGain || !this.breathNoiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.breathNoiseBuffer;
    src.loop = true;

    this.fallbackWindFilter = ctx.createBiquadFilter();
    this.fallbackWindFilter.type = 'bandpass';
    this.fallbackWindFilter.frequency.value = 340;
    this.fallbackWindFilter.Q.value = 1.2;

    this.fallbackNoiseGain = ctx.createGain();
    this.fallbackNoiseGain.gain.value = 0.22;

    src.connect(this.fallbackWindFilter);
    this.fallbackWindFilter.connect(this.fallbackNoiseGain);
    this.fallbackNoiseGain.connect(this.ambientGain);
    src.start();
  }

  private async loadSample(key: SampleKey): Promise<AudioBuffer | null> {
    if (this.sampleBuffers[key]) return this.sampleBuffers[key]!;
    if (this.loadingSamples[key]) return this.loadingSamples[key]!;

    const ctx = this.ctx;
    if (!ctx) return null;

    const task = fetch(SAMPLE_URLS[key])
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.sampleBuffers[key] = decoded;
        return decoded;
      })
      .catch(() => null);

    this.loadingSamples[key] = task;
    return task;
  }

  /** 加载并平滑启动全站真实自然环境声（山风 / 溪水 / 画眉） */
  private async initRealAmbientTracks() {
    if (this.ambientStarted || !this.ctx || !this.ambientGain) return;
    this.ambientStarted = true;

    const [windBuf, streamBuf, birdBuf] = await Promise.all([
      this.loadSample('wind'),
      this.loadSample('stream'),
      this.loadSample('bird'),
    ]);
    // 预加载竹笛以实现零等待试听
    void this.loadSample('flute');

    if (!this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;

    const attachLoop = (buf: AudioBuffer | null, initGain: number): GainNode | null => {
      if (!buf || !this.ctx || !this.ambientGain) return null;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const g = this.ctx.createGain();
      g.gain.value = initGain;
      src.connect(g);
      g.connect(this.ambientGain);
      src.start(now);
      return g;
    };

    this.ambientWindGain = attachLoop(windBuf, 0);
    this.ambientStreamGain = attachLoop(streamBuf, 0);
    this.ambientBirdGain = attachLoop(birdBuf, 0);

    // 真实环境轨上线后，将兜底滤噪静默淡出
    if ((windBuf || streamBuf) && this.fallbackNoiseGain) {
      this.fallbackNoiseGain.gain.setTargetAtTime(0, now, 0.8);
    }

    this.applySceneAmbientMix();
  }

  private applySceneAmbientMix() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const mix: Record<SceneId, { wind: number; stream: number; bird: number }> = {
      'cloud-longhui': { wind: 0.48, stream: 0.12, bird: 0.18 },
      'huayao-mountain': { wind: 0.42, stream: 0.08, bird: 0.26 },
      'tantou-paper-fire': { wind: 0.16, stream: 0.48, bird: 0.06 },
      'valley-echo': { wind: 0.46, stream: 0.22, bird: 0.14 },
      'weiyuan-world': { wind: 0.34, stream: 0.18, bird: 0.04 },
      'human-longhui': { wind: 0.24, stream: 0.38, bird: 0.22 },
    };
    const m = mix[this.currentScene];
    if (this.ambientWindGain) this.ambientWindGain.gain.setTargetAtTime(m.wind, now, 0.7);
    if (this.ambientStreamGain) this.ambientStreamGain.gain.setTargetAtTime(m.stream, now, 0.7);
    if (this.ambientBirdGain) this.ambientBirdGain.gain.setTargetAtTime(m.bird, now, 0.7);
  }

  public syncAudioState(params: {
    muted: boolean;
    masterVolume: number;
    ambientEnabled: boolean;
    scene: SceneId;
    sceneVolume: number;
    pageVisible: boolean;
  }) {
    this.muted = params.muted;
    this.masterVol = params.masterVolume;
    this.ambientOn = params.ambientEnabled;
    this.currentScene = params.scene;
    this.currentSceneVol = params.sceneVolume;
    this.pausedByVisibility = !params.pageVisible;

    if (!this.muted && !this.pausedByVisibility) {
      this.ensureContext();
    }

    if (!this.ctx || !this.masterGain || !this.ambientGain || !this.sceneGain) return;
    const now = this.ctx.currentTime;

    const targetMaster = this.muted || this.pausedByVisibility ? 0 : this.masterVol;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(targetMaster, now, 0.14);

    this.sceneGain.gain.setTargetAtTime(this.currentSceneVol, now, 0.18);
    // 当播放预设声景或本地导入音频时，自动微降背景环境声避免浑浊
    const hasSolo = this.activePreset !== null || this.customAudioSource !== null;
    const ambientLevel = this.ambientOn ? (hasSolo ? 0.16 : 0.44) : 0;
    this.ambientGain.gain.setTargetAtTime(ambientLevel, now, 0.35);

    this.applySceneAmbientMix();

    if (this.pausedByVisibility && this.ctx.state === 'running') {
      void this.ctx.suspend();
    } else if (!this.pausedByVisibility && !this.muted && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private clearPresetPlayback() {
    if (this.presetTimer !== null) {
      window.clearTimeout(this.presetTimer);
      this.presetTimer = null;
    }
    this.presetSources.forEach((src) => {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // 已停止忽略
      }
    });
    this.presetSources = [];
    this.presetNodes.forEach((node) => {
      try {
        node.disconnect();
      } catch {
        // 忽略
      }
    });
    this.presetNodes = [];
    this.activePreset = null;
  }

  /**
   * 播放高保真去电子化预设声景：
   * 真实竹笛 / 画眉鸟鸣 / 溪水 / 山风 + 立体声峡谷卷积混响 + 柔和三共振峰“呜—哇”远山人声衬底
   */
  public playPreset(presetId: SoundPreset['id'] | null) {
    this.clearPresetPlayback();
    if (!presetId) return;

    this.stopUserLocalAudio();

    const preset = SOUND_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;

    const ctx = this.ensureContext();
    if (!ctx || !this.presetBusGain || !this.canyonConvolver || !this.echoDelay) return;
    if (ctx.state === 'suspended') void ctx.resume();

    this.activePreset = preset;

    void this.startPresetRealLayers(preset);

    // 若该预设包含“呜哇”远山气鸣共鸣层，以极其温润、低音量远山和声方式叠加在真实竹笛之后
    if (preset.formantVocalGain > 0 && preset.melody.length > 0) {
      let noteIdx = 0;
      const scheduleVocalResonance = () => {
        if (!this.activePreset || this.activePreset.id !== preset.id || !this.ctx) return;
        const note = preset.melody[noteIdx % preset.melody.length];
        this.triggerFormantVocalEcho(note, preset.formantVocalGain);
        this.simulatedEnergy = note.accent ? 0.82 : 0.46;
        noteIdx++;
        // 留出自然呼吸气口与峡谷回荡余韵
        this.presetTimer = window.setTimeout(
          scheduleVocalResonance,
          (note.dur + (note.accent ? 0.95 : 0.55)) * 1000,
        );
      };
      // 让真实竹笛先引出 1.1 秒，再缓起远山共鸣
      this.presetTimer = window.setTimeout(scheduleVocalResonance, 1100);
    }
  }

  private async startPresetRealLayers(preset: SoundPreset) {
    const ctx = this.ctx;
    if (!ctx || !this.presetBusGain || !this.canyonConvolver || !this.echoDelay) return;

    const [windBuf, streamBuf, birdBuf, fluteBuf] = await Promise.all([
      preset.windGain > 0 ? this.loadSample('wind') : Promise.resolve(null),
      preset.streamGain > 0 ? this.loadSample('stream') : Promise.resolve(null),
      preset.birdGain > 0 ? this.loadSample('bird') : Promise.resolve(null),
      preset.fluteGain > 0 ? this.loadSample('flute') : Promise.resolve(null),
    ]);

    // 防止等待期间用户已经切换或停止
    if (!this.activePreset || this.activePreset.id !== preset.id || !this.ctx) return;
    const now = this.ctx.currentTime;

    const mountLayer = (
      buf: AudioBuffer | null,
      targetGain: number,
      rate = 1.0,
      reverbSend = 0.25,
      echoSend = 0,
    ) => {
      if (!buf || targetGain <= 0 || !this.ctx || !this.presetBusGain) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.playbackRate.value = rate;

      const dryGain = this.ctx.createGain();
      dryGain.gain.setValueAtTime(0.0001, now);
      dryGain.gain.linearRampToValueAtTime(targetGain, now + 0.9);

      src.connect(dryGain);
      dryGain.connect(this.presetBusGain);

      if (reverbSend > 0 && this.canyonConvolver) {
        const send = this.ctx.createGain();
        send.gain.value = reverbSend;
        dryGain.connect(send);
        send.connect(this.canyonConvolver);
        this.presetNodes.push(send);
      }
      if (echoSend > 0 && this.echoDelay) {
        const eSend = this.ctx.createGain();
        eSend.gain.value = echoSend;
        dryGain.connect(eSend);
        eSend.connect(this.echoDelay);
        this.presetNodes.push(eSend);
      }

      src.start(now);
      this.presetSources.push(src);
      this.presetNodes.push(dryGain);
    };

    mountLayer(windBuf, preset.windGain, 1.0, 0.22, 0);
    mountLayer(streamBuf, preset.streamGain, 1.0, 0.18, 0);
    mountLayer(birdBuf, preset.birdGain, 1.0, 0.42, 0.15);
    mountLayer(fluteBuf, preset.fluteGain, preset.flutePlaybackRate, 0.65, 0.35);
  }

  /**
   * 三共振峰（F1/F2/F3）气鸣声道模型：
   * 模拟远处群山之间由“呜 [u]”柔滑开口到“哇 [a]”的空灵人声回响，绝无单三角波电子感
   */
  private triggerFormantVocalEcho(
    note: { freq: number; dur: number; slideTo?: number; accent?: boolean },
    level: number,
  ) {
    if (!this.ctx || !this.canyonConvolver || !this.echoDelay || !this.softGlottalWave) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const dur = note.dur;

    // 1. 柔和声带脉冲源 + 自然微幅延迟渐强颤音（5.3Hz Vibrato）
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(this.softGlottalWave);
    // 起始轻度从下方向上滑入，消除机械起音感
    osc.frequency.setValueAtTime(note.freq * 0.96, now);
    osc.frequency.exponentialRampToValueAtTime(note.freq, now + 0.16);
    if (note.slideTo) {
      osc.frequency.exponentialRampToValueAtTime(note.slideTo, now + dur * 0.72);
    }

    const vibrato = ctx.createOscillator();
    const vibDepth = ctx.createGain();
    vibrato.frequency.value = 5.2 + Math.random() * 0.6;
    vibDepth.gain.setValueAtTime(0.01, now);
    vibDepth.gain.linearRampToValueAtTime(note.freq * 0.014, now + dur * 0.55);
    vibrato.connect(vibDepth);
    vibDepth.connect(osc.frequency);

    // 2. 喉部气息气流声（消除电子合成的“塑料光滑感”）
    let breathSrc: AudioBufferSourceNode | null = null;
    const sourceMix = ctx.createGain();
    sourceMix.gain.value = 1.0;
    osc.connect(sourceMix);

    if (this.breathNoiseBuffer) {
      breathSrc = ctx.createBufferSource();
      breathSrc.buffer = this.breathNoiseBuffer;
      breathSrc.loop = true;
      const breathBp = ctx.createBiquadFilter();
      breathBp.type = 'bandpass';
      breathBp.frequency.value = 1450;
      breathBp.Q.value = 1.1;
      const breathGain = ctx.createGain();
      breathGain.gain.value = 0.24;
      breathSrc.connect(breathBp);
      breathBp.connect(breathGain);
      breathGain.connect(sourceMix);
    }

    // 3. 三组并联人类声道元音共振峰：由“呜 [u]”自然张口滑向“哇 [a]”
    const formants: Array<{ start: number; end: number; q: number; gain: number }> = [
      { start: 330, end: note.accent ? 710 : 540, q: 5.5, gain: 0.65 }, // F1
      { start: 780, end: note.accent ? 1180 : 980, q: 7.2, gain: 0.42 }, // F2
      { start: 2250, end: 2580, q: 8.5, gain: 0.14 }, // F3
    ];

    const voiceOut = ctx.createGain();
    const peak = level * (note.accent ? 1.15 : 0.78);
    voiceOut.gain.setValueAtTime(0.0001, now);
    voiceOut.gain.linearRampToValueAtTime(peak, now + 0.36);
    voiceOut.gain.exponentialRampToValueAtTime(peak * 0.62, now + dur * 0.76);
    voiceOut.gain.exponentialRampToValueAtTime(0.0004, now + dur + 0.35);

    for (const f of formants) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(f.start, now);
      bp.frequency.exponentialRampToValueAtTime(f.end, now + dur * 0.58);
      bp.Q.value = f.q;

      const fg = ctx.createGain();
      fg.gain.value = f.gain;
      sourceMix.connect(bp);
      bp.connect(fg);
      fg.connect(voiceOut);
    }

    // 主要送往高山峡谷立体声卷积混响与远山延迟，呈现“空山传响”而非贴脸合成器
    const drySend = ctx.createGain();
    drySend.gain.value = 0.28;
    const wetSend = ctx.createGain();
    wetSend.gain.value = 0.95;

    voiceOut.connect(drySend);
    if (this.presetBusGain) drySend.connect(this.presetBusGain);
    voiceOut.connect(wetSend);
    wetSend.connect(this.canyonConvolver);
    wetSend.connect(this.echoDelay);

    osc.start(now);
    vibrato.start(now);
    breathSrc?.start(now);
    osc.stop(now + dur + 0.4);
    vibrato.stop(now + dur + 0.4);
    breathSrc?.stop(now + dur + 0.4);
  }

  /** 导入并本地播放用户的真实授权山歌/乡音音频（不上传服务器，直连峡谷混响与 3D 频谱） */
  public async playUserLocalAudio(file: File): Promise<{ ok: boolean; name?: string; error?: string }> {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.presetBusGain || !this.canyonConvolver) {
        return { ok: false, error: '音频上下文初始化失败。' };
      }
      if (ctx.state === 'suspended') await ctx.resume();

      this.clearPresetPlayback();
      this.stopUserLocalAudio();

      const arrBuf = await file.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arrBuf);

      const src = ctx.createBufferSource();
      src.buffer = decoded;
      src.loop = true;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.85, ctx.currentTime + 0.45);

      const reverbSend = ctx.createGain();
      reverbSend.gain.value = 0.34;

      src.connect(gain);
      gain.connect(this.presetBusGain);
      gain.connect(reverbSend);
      reverbSend.connect(this.canyonConvolver);

      src.start();
      this.customAudioSource = src;
      this.customAudioGain = gain;
      this.customAudioName = file.name;
      return { ok: true, name: file.name };
    } catch {
      return {
        ok: false,
        error: '无法解码该音频文件，请选用常见 MP3 / WAV / OGG / M4A 格式的本地音频。',
      };
    }
  }

  public stopUserLocalAudio() {
    if (this.customAudioSource) {
      try {
        this.customAudioSource.stop();
        this.customAudioSource.disconnect();
      } catch {
        // 忽略
      }
      this.customAudioSource = null;
    }
    if (this.customAudioGain) {
      try {
        this.customAudioGain.disconnect();
      } catch {
        // 忽略
      }
      this.customAudioGain = null;
    }
    this.customAudioName = null;
  }

  public getCustomAudioName(): string | null {
    return this.customAudioName;
  }

  public async startMicrophone(): Promise<{ ok: boolean; error?: string; cancelled?: boolean }> {
    const request = ++this.micRequest;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return { ok: false, error: '当前浏览器不支持麦克风采集，请使用预设声景体验。' };
    }
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.echoDelay || !this.analyser || !this.canyonConvolver) {
        return { ok: false, error: '音频上下文初始化失败。' };
      }
      if (ctx.state === 'suspended') await ctx.resume();

      if (request !== this.micRequest) return { ok: false, cancelled: true };
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      if (request !== this.micRequest) {
        stream.getTracks().forEach((track) => track.stop());
        return { ok: false, cancelled: true };
      }
      this.disconnectInput();
      this.micStream = stream;
      this.micSource = ctx.createMediaStreamSource(stream);
      this.micEchoGain = ctx.createGain();
      this.micEchoGain.gain.value = 0.58;

      // 接入实时分析器 + 高山峡谷卷积混响与远山延迟回声
      this.micSource.connect(this.analyser);
      this.micSource.connect(this.micEchoGain);
      this.micEchoGain.connect(this.canyonConvolver);
      this.micEchoGain.connect(this.echoDelay);
      return { ok: true };
    } catch {
      if (request !== this.micRequest) return { ok: false, cancelled: true };
      this.disconnectInput();
      return {
        ok: false,
        error: '麦克风权限未授权或设备不可用。你仍可随时播放预设真实声景或导入本地山歌音频。',
      };
    }
  }

  public stopMicrophone() {
    this.micRequest++;
    this.disconnectInput();
  }
  private disconnectInput() {
    if (this.micSource) {
      this.micSource.disconnect();
      this.micSource = null;
    }
    if (this.micEchoGain) {
      this.micEchoGain.disconnect();
      this.micEchoGain = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
  }

  /** 挑花针脚柔和木框拨丝音（过滤成温润棉线拨弦质感） */
  public playStitchPluck(stepIndex = 0) {
    if (this.muted || this.pausedByVisibility) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const pentatonic = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
    const freq = pentatonic[Math.abs(stepIndex) % pentatonic.length];
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    lp.type = 'lowpass';
    lp.frequency.value = 1400;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.22);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.sfxGain);
    if (this.canyonConvolver) gain.connect(this.canyonConvolver);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  /** 滩头老梨木雕版按压闷响 + 棕刷刷纸纤维微响 */
  public playWoodblockPress(pressure = 0.7) {
    if (this.muted || this.pausedByVisibility) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    // 低频实木案台闷响
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118 + pressure * 32, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24 * Math.max(0.35, pressure), now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.22);

    // 棕刷过宣纸的细腻纤维摩擦声
    if (this.breathNoiseBuffer) {
      const brush = ctx.createBufferSource();
      brush.buffer = this.breathNoiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900, now);
      bp.frequency.linearRampToValueAtTime(1750, now + 0.14);
      bp.Q.value = 1.4;
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.001, now);
      bg.gain.linearRampToValueAtTime(0.16 * Math.max(0.4, pressure), now + 0.04);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      brush.connect(bp);
      bp.connect(bg);
      bg.connect(this.sfxGain);
      brush.start(now);
      brush.stop(now + 0.21);
    }
  }

  /** 古籍宣纸实体翻页三段式摩擦落纸音 */
  public playPageTurn() {
    if (this.muted || this.pausedByVisibility) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const length = Math.floor(ctx.sampleRate * 0.42);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);

    let prev = 0;
    for (let i = 0; i < length; i++) {
      const u = i / length;
      // 模拟起页微顿 -> 空中划风 -> 轻轻贴合书叠的三段自然包络
      const lift = Math.exp(-Math.pow((u - 0.18) / 0.12, 2)) * 0.85;
      const sweep = Math.exp(-Math.pow((u - 0.52) / 0.22, 2)) * 0.65;
      const settle = Math.exp(-Math.pow((u - 0.86) / 0.08, 2)) * 0.55;
      const env = lift + sweep + settle;
      const w = Math.random() * 2 - 1;
      prev = prev * 0.55 + w * 0.45;
      data[i] = prev * 0.2 * env;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(950, now + 0.36);
    filter.Q.value = 0.85;

    src.connect(filter);
    filter.connect(this.sfxGain);
    src.start(now);
  }

  public getFrequencyData(): Uint8Array {
    if (this.analyser && this.ctx && this.ctx.state === 'running' && (!this.muted || this.micActive())) {
      this.analyser.getByteFrequencyData(this.freqBins);
      return this.freqBins;
    }
    const t = performance.now() * 0.0018;
    for (let i = 0; i < this.freqBins.length; i++) {
      const wave =
        Math.sin(t + i * 0.22) * 14 + Math.cos(t * 1.4 - i * 0.13) * 10 + 24 + this.simulatedEnergy * 28;
      this.freqBins[i] = Math.max(4, Math.min(255, Math.floor(wave)));
    }
    this.simulatedEnergy *= 0.96;
    return this.freqBins;
  }

  public getTimeDomainData(): Uint8Array {
    if (this.analyser && this.ctx && this.ctx.state === 'running' && (!this.muted || this.micActive())) {
      this.analyser.getByteTimeDomainData(this.timeBins);
      return this.timeBins;
    }
    const t = performance.now() * 0.0025;
    for (let i = 0; i < this.timeBins.length; i++) {
      this.timeBins[i] = Math.floor(128 + Math.sin(t + i * 0.26) * 10);
    }
    return this.timeBins;
  }

  public getAverageEnergy(): number {
    const bins = this.getFrequencyData();
    let sum = 0;
    for (let i = 0; i < bins.length; i++) sum += bins[i];
    return sum / (bins.length * 255);
  }

  public micActive(): boolean {
    return this.micStream !== null;
  }
}

export const soundEngine = new LonghuiSoundEngine();
