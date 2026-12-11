import React, { useState } from 'react';
import { Sliders, Volume2, VolumeX, Wind } from 'lucide-react';
import { useJourneyStore } from '../../store/useJourneyStore';
import { SCENE_MAP } from '../../data/scenes';

export const AudioControlDock: React.FC = () => {
  const [expanded, setExpanded] = useState(false);

  const isMuted = useJourneyStore((s) => s.isMuted);
  const setIsMuted = useJourneyStore((s) => s.setIsMuted);
  const masterVolume = useJourneyStore((s) => s.masterVolume);
  const setMasterVolume = useJourneyStore((s) => s.setMasterVolume);
  const ambientEnabled = useJourneyStore((s) => s.ambientEnabled);
  const setAmbientEnabled = useJourneyStore((s) => s.setAmbientEnabled);
  const activeScene = useJourneyStore((s) => s.activeScene);
  const sceneVolumes = useJourneyStore((s) => s.sceneVolumes);
  const setSceneVolume = useJourneyStore((s) => s.setSceneVolume);

  const sceneMeta = SCENE_MAP[activeScene];
  const currentSceneVol = sceneVolumes[activeScene] ?? 0.7;

  return (
    <div style={{ position: 'relative' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <button
          type="button"
          onClick={() => setIsMuted(!isMuted)}
          className="btn-editorial"
          style={{ padding: '7px 11px', fontSize: 12 }}
          aria-label={isMuted ? '开启声音' : '全局静音'}
          title={isMuted ? '当前已静音，点击开启程序化环境声景' : '点击静音'}
        >
          {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} color="#D9B47E" />}
          <span className="desktop-only">{isMuted ? '静音中' : '声景开'}</span>
        </button>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="btn-editorial"
          style={{ padding: '7px 9px' }}
          aria-label="展开详细音量与环境音面板"
          title="调节总音量、环境音与当前场景音量"
        >
          <Sliders size={14} />
        </button>
      </div>

      {expanded && (
        <div
          className="ink-panel"
          style={{
            position: 'absolute',
            top: 'calc(100% + 10px)',
            right: 0,
            width: 268,
            padding: 14,
            zIndex: 55,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="font-cn-serif" style={{ fontSize: 13, letterSpacing: '0.08em' }}>
              隆回声景控制台
            </span>
            <button
              type="button"
              onClick={() => setIsMuted(!isMuted)}
              style={{
                fontSize: 11,
                padding: '3px 8px',
                border: '1px solid rgba(233,225,208,0.25)',
                background: isMuted ? 'transparent' : 'rgba(184,59,50,0.45)',
                color: 'var(--xuan)',
                cursor: 'pointer',
              }}
            >
              {isMuted ? '取消静音' : '一键静音'}
            </button>
          </div>

          <label style={{ fontSize: 11, color: 'var(--mist)', display: 'block' }}>
            全局总音量：{Math.round(masterVolume * 100)}%
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={masterVolume}
              onChange={(e) => {
                setMasterVolume(Number(e.target.value));
                if (isMuted && Number(e.target.value) > 0) setIsMuted(false);
              }}
              style={{ width: '100%', accentColor: '#D9B47E', marginTop: 5 }}
            />
          </label>

          <label style={{ fontSize: 11, color: 'var(--mist)', display: 'block' }}>
            当前章节「{sceneMeta.cnTitle}」音量：{Math.round(currentSceneVol * 100)}%
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={currentSceneVol}
              onChange={(e) => setSceneVolume(activeScene, Number(e.target.value))}
              style={{ width: '100%', accentColor: '#B83B32', marginTop: 5 }}
            />
          </label>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, color: 'var(--xuan-dim)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Wind size={13} /> 山风溪流环境底声
            </span>
            <button
              type="button"
              onClick={() => setAmbientEnabled(!ambientEnabled)}
              style={{
                padding: '3px 9px',
                fontSize: 11,
                border: '1px solid rgba(233,225,208,0.26)',
                background: ambientEnabled ? 'rgba(53,76,66,0.65)' : 'transparent',
                color: 'var(--xuan)',
                cursor: 'pointer',
              }}
            >
              {ambientEnabled ? '已开启' : '已关闭'}
            </button>
          </div>

          <div style={{ fontSize: 10, color: 'var(--mist)', lineHeight: 1.5, borderTop: '1px solid rgba(233,225,208,0.1)', paddingTop: 8 }}>
            声明：当前为 Web Audio 程序化合成环境声景与音律意象，非受版权保护的隆回实地录音。
          </div>
        </div>
      )}
    </div>
  );
};
