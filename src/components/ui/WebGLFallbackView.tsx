import React from 'react';
import { SCENE_MAP } from '../../data/scenes';
import { useJourneyStore } from '../../store/useJourneyStore';

/**
 * WebGL 不可用或用户手动切换省电平面模式时的优雅水墨降级视图
 * 保证所有六大文化叙事、五大原创交互实验室（Canvas/SVG/Map/Audio）仍可 100% 正常使用
 */
export const WebGLFallbackView: React.FC = () => {
  const activeScene = useJourneyStore((s) => s.activeScene);
  const meta = SCENE_MAP[activeScene];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1,
        background: `radial-gradient(ellipse 80% 70% at 62% 38%, ${meta.secondaryColor}55 0%, ${meta.fogColor} 65%, #0d1012 100%)`,
        overflow: 'hidden',
      }}
      aria-label="隆回水墨平面降级景观背景"
    >
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        style={{ width: '100%', height: '100%', opacity: 0.72 }}
      >
        <defs>
          <linearGradient id="m1" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={meta.themeColor} stopOpacity="0.32" />
            <stop offset="100%" stopColor="#121618" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id="m2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={meta.secondaryColor} stopOpacity="0.65" />
            <stop offset="100%" stopColor="#0f1315" stopOpacity="0.98" />
          </linearGradient>
        </defs>
        <circle cx="1060" cy="240" r="110" fill={meta.themeColor} opacity="0.22" />
        <path
          d="M0 540 Q280 340 560 470 T1120 390 T1440 480 L1440 900 L0 900 Z"
          fill="url(#m1)"
        />
        <path
          d="M0 640 Q320 490 680 610 T1440 550 L1440 900 L0 900 Z"
          fill="url(#m2)"
        />
        <path
          d="M0 740 Q460 660 880 730 T1440 690 L1440 900 L0 900 Z"
          fill="#111517"
        />
      </svg>

      <div
        style={{
          position: 'fixed',
          top: 72,
          left: 20,
          fontSize: 11,
          color: 'var(--mist)',
          background: 'rgba(15, 19, 21, 0.72)',
          border: '1px solid rgba(233,225,208,0.16)',
          padding: '4px 10px',
        }}
      >
        当前运行于水墨平面降级模式（全部五大交互实验室、音频与时空地图照常可用）
      </div>
    </div>
  );
};
