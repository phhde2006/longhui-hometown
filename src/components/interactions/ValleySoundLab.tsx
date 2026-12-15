import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Download,
  Mic,
  MicOff,
  Music2,
  Play,
  Square,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { SOUND_PRESETS } from '../../data/soundscapes';
import { soundEngine } from '../../audio/SoundEngine';
import { createMemoryThumbnail } from '../../utils/canvasThumbnail';
import { useJourneyStore } from '../../store/useJourneyStore';

export const ValleySoundLab: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const activePresetId = useJourneyStore((s) => s.activeSoundPresetId);
  const setActiveSoundPresetId = useJourneyStore((s) => s.setActiveSoundPresetId);
  const micActive = useJourneyStore((s) => s.micActive);
  const micError = useJourneyStore((s) => s.micError);
  const setMicState = useJourneyStore((s) => s.setMicState);
  const setIsMuted = useJourneyStore((s) => s.setIsMuted);
  const addMemory = useJourneyStore((s) => s.addMemory);

  const [peakEnergy, setPeakEnergy] = useState(0);
  const [customTrackName, setCustomTrackName] = useState<string | null>(soundEngine.getCustomAudioName());
  const [uploadError, setUploadError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 实时频谱山谷声纹画布（60FPS 与 Web Audio AnalyserNode 同步）
  useEffect(() => {
    let rafId = 0;
    const historyRings: Array<{ r: number; alpha: number; hue: string }> = [];

    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const freq = soundEngine.getFrequencyData();
          const timeData = soundEngine.getTimeDomainData();
          const avg = soundEngine.getAverageEnergy();

          setPeakEnergy((prev) => Math.max(avg, prev * 0.96));

          // 幽谷底色余晖拖影
          ctx.fillStyle = 'rgba(13, 21, 22, 0.24)';
          ctx.fillRect(0, 0, w, h);

          // 雪峰峡谷左右剪影
          ctx.fillStyle = 'rgba(26, 46, 44, 0.42)';
          ctx.beginPath();
          ctx.moveTo(0, h);
          ctx.lineTo(0, h * 0.42);
          ctx.lineTo(w * 0.28, h * 0.68);
          ctx.lineTo(w * 0.5, h * 0.78);
          ctx.lineTo(w * 0.74, h * 0.64);
          ctx.lineTo(w, h * 0.36);
          ctx.lineTo(w, h);
          ctx.closePath();
          ctx.fill();

          // 超过阈值时向山谷释放回声波纹
          if (avg > 0.22 && Math.random() < 0.24) {
            historyRings.push({
              r: 18,
              alpha: Math.min(0.85, avg * 1.45),
              hue: micActive ? '#E8B135' : customTrackName ? '#E28A5B' : '#7BC4B1',
            });
          }

          for (let i = historyRings.length - 1; i >= 0; i--) {
            const ring = historyRings[i];
            ring.r += 2.2 + avg * 3.8;
            ring.alpha *= 0.97;
            ctx.strokeStyle = ring.hue;
            ctx.globalAlpha = ring.alpha;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.ellipse(w / 2, h * 0.52, ring.r * 1.45, ring.r * 0.58, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
            if (ring.alpha < 0.02) historyRings.splice(i, 1);
          }

          // 频谱粒子光柱（镜像对称呈山峰状）
          const barCount = 48;
          const barW = (w - 80) / barCount;
          for (let i = 0; i < barCount; i++) {
            const val = (freq[i % freq.length] || 0) / 255;
            const barH = Math.max(4, val * (h * 0.48));
            const x = 40 + i * barW;
            const y = h * 0.52 - barH * 0.5;

            const grad = ctx.createLinearGradient(x, y, x, y + barH);
            grad.addColorStop(0, '#E2B26B');
            grad.addColorStop(0.5, '#72B8A6');
            grad.addColorStop(1, 'rgba(88, 140, 126, 0.15)');
            ctx.fillStyle = grad;
            ctx.fillRect(x, y, Math.max(2, barW - 3), barH);
          }

          // 时域高腔甩腔波形丝线
          ctx.strokeStyle = 'rgba(233, 225, 208, 0.85)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          for (let i = 0; i < timeData.length; i++) {
            const x = 32 + (i / (timeData.length - 1)) * (w - 64);
            const norm = (timeData[i] - 128) / 128;
            const y = h * 0.52 + norm * 85;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [micActive, customTrackName]);

  const handleTogglePreset = (id: 'xuefeng-dawn' | 'wuwa-motif' | 'zishui-night') => {
    setUploadError(null);
    if (activePresetId === id) {
      soundEngine.playPreset(null);
      setActiveSoundPresetId(null);
    } else {
      soundEngine.stopUserLocalAudio();
      setCustomTrackName(null);
      setIsMuted(false);
      soundEngine.playPreset(id);
      setActiveSoundPresetId(id);
    }
  };

  useEffect(() => {
    const release = () => {
      soundEngine.stopMicrophone();
      setMicState(false, null);
    };
    window.addEventListener('pagehide', release);
    return () => {
      window.removeEventListener('pagehide', release);
      release();
    };
  }, [setMicState]);
  const handleToggleMic = async () => {
    if (micActive) {
      soundEngine.stopMicrophone();
      setMicState(false, null);
      return;
    }
    setIsMuted(false);
    const res = await soundEngine.startMicrophone();
    if (res.cancelled) return;
    if (res.ok) {
      setMicState(true, null);
    } else {
      setMicState(false, res.error || '无法启用麦克风');
    }
  };

  const handleLocalFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setActiveSoundPresetId(null);
    setIsMuted(false);

    const res = await soundEngine.playUserLocalAudio(file);
    if (res.ok) {
      setCustomTrackName(res.name || file.name);
    } else {
      setUploadError(res.error || '音频解码失败');
    }
    e.target.value = '';
  };

  const handleStopCustomAudio = () => {
    soundEngine.stopUserLocalAudio();
    setCustomTrackName(null);
  };

  const captureAndExport = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = canvas.height + 54;
    const ctx = out.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#111b1c';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(canvas, 0, 0);
    ctx.fillStyle = '#E9E1D0';
    ctx.font = '14px "Noto Serif SC", serif';
    const label = micActive
      ? '我的山谷原声回声'
      : customTrackName
        ? '本地乡音'
        : '雪峰山自然实录与竹笛峡谷声景';
    ctx.fillText(`LONGHUI · 声纹数字创作 · ${label}`, 20, out.height - 20);
    const a = document.createElement('a');
    a.download = `longhui-valley-echo-${Date.now()}.png`;
    a.href = out.toDataURL('image/png');
    a.click();
  };

  const handleCollect = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const preset = SOUND_PRESETS.find((p) => p.id === activePresetId);
    addMemory({
      type: 'sound',
      typeLabel: '山谷回声纹',
      title: micActive
        ? '我的雪峰山谷人声回声'
        : customTrackName
          ? '我的本地乡音声纹'
          : preset
            ? preset.title
            : '雪峰峡谷静谧声纹',
      region: '虎形山大峡谷 · 旺溪瀑布',
      note: micActive
        ? '通过麦克风留存一段在雪峰山数字峡谷激荡的声纹回响。'
        : '经立体声山谷脉冲响应混响与 FFT 频谱定格的隆回声景视觉图谱。',
      accentColor: '#588C7E',
      previewDataUrl: createMemoryThumbnail(canvas),
      isDigitalCreation: true,
    });
  };

  return (
    <div
      className="modal-backdrop"
      style={{ background: 'rgba(8, 15, 16, 0.88)', backdropFilter: 'blur(12px)' }}
      role="dialog"
      aria-modal="true"
      aria-label="山谷声音实验室"
    >
      <div className="ink-panel custom-scroll modal-shell-md">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            marginBottom: 16,
            gap: 12,
          }}
        >
          <div>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 10,
                marginBottom: 6,
              }}
            >
              <span className="seal-stamp">交互三 · 高保真自然声景</span>
              <span style={{ fontSize: 12, color: 'var(--mist)' }}>
                真实自然/竹笛采样 · 3.2s 立体声峡谷卷积混响 · 支持导入本地授权山歌
              </span>
            </div>
            <h2 className="font-cn-serif" style={{ margin: 0, fontSize: 24, letterSpacing: '0.1em' }}>
              雪峰山谷声音实验室
            </h2>
          </div>
          <button
            type="button"
            data-dismiss
            onClick={onClose}
            className="btn-editorial"
            style={{ padding: '8px 12px', whiteSpace: 'nowrap', flexShrink: 0 }}
          >
            <X size={16} /> 关闭
          </button>
        </div>

        {/* 实时声纹主画布 */}
        <div
          style={{
            border: '1px solid rgba(114, 184, 166, 0.3)',
            marginBottom: 16,
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <canvas
            ref={canvasRef}
            width={880}
            height={320}
            style={{ width: '100%', height: 'auto', display: 'block' }}
          />
          <div
            style={{
              position: 'absolute',
              top: 12,
              left: 14,
              fontSize: 11,
              color: '#b8dcd0',
              background: 'rgba(12, 20, 21, 0.72)',
              padding: '4px 10px',
              border: '1px solid rgba(114,184,166,0.28)',
            }}
          >
            实时声场能量：{Math.round(peakEnergy * 100)}% · 立体声高山峡谷脉冲响应混响实时驱动三维地形
          </div>
        </div>

        {/* 预设声景选择 */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))',
            gap: 12,
            marginBottom: 16,
          }}
        >
          {SOUND_PRESETS.map((preset) => {
            const playing = activePresetId === preset.id;
            return (
              <div
                key={preset.id}
                style={{
                  padding: 14,
                  border: playing ? '1px solid #E2B26B' : '1px solid rgba(233,225,208,0.16)',
                  background: playing ? 'rgba(226,178,107,0.1)' : 'rgba(255,255,255,0.02)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div>
                  <div
                    style={{
                      display: 'inline-block',
                      fontSize: 10,
                      color: '#b8dcd0',
                      border: '1px solid rgba(114,184,166,0.35)',
                      padding: '1px 6px',
                      marginBottom: 6,
                    }}
                  >
                    {preset.audioTypeLabel}
                  </div>
                  <div className="font-cn-serif" style={{ fontSize: 15, fontWeight: 600 }}>
                    {preset.title}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--gold)', marginTop: 3 }}>{preset.region}</div>
                  <div style={{ fontSize: 11, color: 'var(--mist)', marginTop: 6, lineHeight: 1.55 }}>
                    {preset.lyricsRef}
                  </div>
                  <div
                    style={{
                      fontSize: 10,
                      color: 'rgba(184,220,208,0.75)',
                      marginTop: 5,
                      lineHeight: 1.5,
                    }}
                  >
                    {preset.licenseNote}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleTogglePreset(preset.id)}
                  className={playing ? 'btn-cinnabar' : 'btn-editorial'}
                  style={{ justifyContent: 'center', width: '100%' }}
                >
                  {playing ? <Square size={14} /> : <Play size={14} />}
                  {playing ? '停止播放' : '播放并驱动山谷'}
                </button>
              </div>
            );
          })}
        </div>

        {/* 本地授权原声山歌/乡音导入 + 麦克风交互双通道 */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
            gap: 12,
            marginBottom: 16,
          }}
        >
          {/* 1. 本地真实音频直连通道 */}
          <div
            style={{
              padding: 14,
              background: 'rgba(212, 165, 74, 0.08)',
              border: '1px solid rgba(212, 165, 74, 0.32)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div>
              <div
                className="font-cn-serif"
                style={{ fontSize: 14.5, display: 'flex', alignItems: 'center', gap: 7 }}
              >
                <Music2 size={15} color="#E2B26B" />
                导入本地授权山歌 / 隆回乡音原声
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--xuan-dim)', marginTop: 4, lineHeight: 1.6 }}>
                支持选入本地 MP3 / WAV / OGG / M4A
                音频（纯浏览器本地解码，绝不上传），实时送入雪峰峡谷立体声混响并驱动三维声纹山谷。
              </div>
              {customTrackName && (
                <div style={{ fontSize: 11.5, color: '#E2B26B', marginTop: 6 }}>
                  正在回荡：{customTrackName}
                </div>
              )}
              {uploadError && (
                <div style={{ fontSize: 11.5, color: '#f08a7e', marginTop: 6 }}>{uploadError}</div>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                onChange={handleLocalFileChange}
                style={{ display: 'none' }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-editorial"
                style={{ flex: 1, justifyContent: 'center', fontSize: 12 }}
              >
                <Upload size={14} /> 选择本地音频文件
              </button>
              {customTrackName && (
                <button
                  type="button"
                  onClick={handleStopCustomAudio}
                  className="btn-cinnabar"
                  style={{ padding: '8px 12px', fontSize: 12 }}
                >
                  <Square size={13} /> 停止
                </button>
              )}
            </div>
          </div>

          {/* 2. 麦克风山谷回声通道 */}
          <div
            style={{
              padding: 14,
              background: 'rgba(88, 140, 126, 0.1)',
              border: '1px solid rgba(88, 140, 126, 0.35)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div>
              <div
                className="font-cn-serif"
                style={{ fontSize: 14.5, display: 'flex', alignItems: 'center', gap: 7 }}
              >
                <Volume2 size={15} color="#7BC4B1" />
                对着隆回山谷喊一声，听见峡谷回声
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--xuan-dim)', marginTop: 4, lineHeight: 1.6 }}>
                仅在你主动点击授权后启用麦克风；声音在浏览器本地经高山峡谷卷积混响处理，不上传服务器。
              </div>
              {micError && (
                <div style={{ fontSize: 11.5, color: '#f08a7e', marginTop: 6 }}>{micError}</div>
              )}
            </div>

            <button
              type="button"
              onClick={handleToggleMic}
              className={micActive ? 'btn-cinnabar' : 'btn-editorial'}
              style={{ justifyContent: 'center', fontSize: 12 }}
            >
              {micActive ? <MicOff size={15} /> : <Mic size={15} />}
              {micActive ? '关闭麦克风回声' : '授权麦克风 · 开启山谷回声'}
            </button>
          </div>
        </div>

        {/* 底部保存 */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button type="button" className="btn-cinnabar" onClick={captureAndExport}>
            <Download size={15} /> 定格导出声纹画作 PNG
          </button>
          <button type="button" className="btn-editorial" onClick={handleCollect}>
            <BookmarkPlus size={15} /> 将此刻回声收入「我的隆回记忆」
          </button>
        </div>
      </div>
    </div>
  );
};
