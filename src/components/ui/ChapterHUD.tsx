import React, { useState } from 'react';
import {
  BookOpenCheck,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Eye,
  EyeOff,
  Film,
  Layers,
  Map,
  MessageSquareHeart,
} from 'lucide-react';
import { SCENES, SCENE_MAP } from '../../data/scenes';
import { QualityTier, VisualEngineMode, useJourneyStore } from '../../store/useJourneyStore';
import { AudioControlDock } from './AudioControlDock';

const DepthProgressBar: React.FC<{ color: string }> = ({ color }) => {
  const sceneDepthProgress = useJourneyStore((s) => s.sceneDepthProgress);
  return (
    <div style={{ width: 88, height: 2, background: 'rgba(233,225,208,0.2)', overflow: 'hidden' }}>
      <div
        style={{
          width: `${Math.round(sceneDepthProgress * 100)}%`,
          height: '100%',
          background: color,
          transition: 'width 0.18s ease',
        }}
      />
    </div>
  );
};

export const ChapterHUD: React.FC = () => {
  const activeScene = useJourneyStore((s) => s.activeScene);
  const setActiveScene = useJourneyStore((s) => s.setActiveScene);
  const stepScene = useJourneyStore((s) => s.stepScene);
  const memories = useJourneyStore((s) => s.memories);
  const setMemoryDrawerOpen = useJourneyStore((s) => s.setMemoryDrawerOpen);
  const setSourceModalOpen = useJourneyStore((s) => s.setSourceModalOpen);
  const openCommunityModal = useJourneyStore((s) => s.openCommunityModal);
  const totalHomecomings = useJourneyStore((s) => s.totalHomecomings);
  const setActiveLab = useJourneyStore((s) => s.setActiveLab);
  const quality = useJourneyStore((s) => s.quality);
  const setQuality = useJourneyStore((s) => s.setQuality);
  const visualEngine = useJourneyStore((s) => s.visualEngine);
  const setVisualEngine = useJourneyStore((s) => s.setVisualEngine);
  const webglFallback = useJourneyStore((s) => s.webglFallback);
  const setWebglFallback = useJourneyStore((s) => s.setWebglFallback);
  const reducedMotion = useJourneyStore((s) => s.reducedMotion);
  const setReducedMotion = useJourneyStore((s) => s.setReducedMotion);
  const narrativeCollapsed = useJourneyStore((s) => s.narrativeCollapsed);
  const seasonGalleryCollapsed = useJourneyStore((s) => s.seasonGalleryCollapsed);
  const toggleImmersiveView = useJourneyStore((s) => s.toggleImmersiveView);

  const [perfMenuOpen, setPerfMenuOpen] = useState(false);

  const currentMeta = SCENE_MAP[activeScene];
  const isImmersive =
    narrativeCollapsed && (activeScene !== 'human-longhui' || seasonGalleryCollapsed);
  const supportsDualEngine =
    activeScene === 'cloud-longhui' || activeScene === 'human-longhui';

  return (
    <>
      {/* 顶部电影边缘极简信息条（流式双行，保证移动端多行折行时双引擎切换器永不重叠） */}
      <header className="journey-header"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 30,
          padding: '14px 18px 8px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 10,
            width: '100%',
          }}
        >
        {/* 左上：朱砂印记 + 当前章节经纬 */}
        <div style={{ pointerEvents: 'auto', display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            type="button"
            onClick={() => setActiveScene('cloud-longhui')}
            className="seal-stamp"
            style={{ cursor: 'pointer', padding: '4px 7px', fontSize: 12 }}
            title="回到云上隆回序章"
          >
            隆回
          </button>
          <div>
            <div
              className="font-en-serif"
              style={{
                fontSize: 12,
                letterSpacing: '0.2em',
                color: 'var(--xuan)',
                opacity: 0.92,
                whiteSpace: 'nowrap',
              }}
            >
              LONGHUI · {currentMeta.code}
            </div>
            <div style={{ fontSize: 11, color: 'var(--mist)', letterSpacing: '0.06em', marginTop: 2 }}>
              {currentMeta.coordinates} · {currentMeta.elevation}
            </div>
          </div>
        </div>

        {/* 右上：纯净赏景 / 记忆行囊 / 时空地图 / 考据出处 / 性能与降级 / 声音控制台 */}
        <div
          style={{
            pointerEvents: 'auto',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
            justifyContent: 'flex-end',
          }}
        >
          <button
            type="button"
            className="btn-editorial"
            style={{
              padding: '7px 11px',
              fontSize: 12,
              borderColor: isImmersive ? currentMeta.themeColor : undefined,
              background: isImmersive ? 'rgba(217, 180, 126, 0.16)' : undefined,
            }}
            onClick={toggleImmersiveView}
            title={isImmersive ? '重新显示解说与导览面板（快捷键 H）' : '一键收起所有文字浮层，纯净观赏三维场景（快捷键 H）'}
          >
            {isImmersive ? <Eye size={14} color="#D9B47E" /> : <EyeOff size={14} />}
            <span className="desktop-only">{isImmersive ? '显示解说' : '纯净赏景'}</span>
          </button>
          <button
            type="button"
            className="btn-editorial"
            style={{ padding: '7px 11px', fontSize: 12 }}
            onClick={() => setActiveLab('map')}
            title="打开穿越隆回的时空地图"
          >
            <Map size={14} />
            <span className="desktop-only">时空地图</span>
          </button>

          <button
            type="button"
            className="btn-editorial"
            style={{ padding: '7px 11px', fontSize: 12, borderColor: 'rgba(217, 180, 126, 0.36)' }}
            onClick={() => openCommunityModal('guestbook')}
            title="进入山河留墨墙与云端非遗作品画廊"
          >
            <MessageSquareHeart size={14} color="#E8C178" />
            <span className="desktop-only">山河留墨</span>
            {totalHomecomings !== null && (
              <span style={{ color: '#E8C178', fontWeight: 600 }}>{totalHomecomings}</span>
            )}
          </button>

          <button
            type="button"
            className="btn-editorial"
            style={{ padding: '7px 11px', fontSize: 12 }}
            onClick={() => setMemoryDrawerOpen(true)}
            title="查看我的隆回记忆与生成纪念海报"
          >
            <Bookmark size={14} color={memories.length > 0 ? '#D9B47E' : undefined} />
            <span className="desktop-only">记忆行囊</span>
            <span style={{ color: '#D9B47E', fontWeight: 600 }}>{memories.length}</span>
          </button>

          <button
            type="button"
            className="btn-editorial"
            style={{ padding: '7px 11px', fontSize: 12 }}
            onClick={() => setSourceModalOpen(true)}
            title="查看隆回文化资料核实状态与出处清单"
          >
            <BookOpenCheck size={14} />
            <span className="desktop-only">考据出处</span>
          </button>

          {/* 画质与降级设置 */}
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className="btn-editorial"
              style={{ padding: '7px 10px', fontSize: 12 }}
              onClick={() => setPerfMenuOpen((v) => !v)}
              aria-label="画质与无障碍设置"
              title="调节三维渲染画质、减动效与水墨降级模式"
            >
              <Cpu size={14} />
            </button>
            {perfMenuOpen && (
              <div
                className="ink-panel"
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 10px)',
                  right: 0,
                  width: 240,
                  padding: 13,
                  zIndex: 55,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div className="font-cn-serif" style={{ fontSize: 12, color: 'var(--gold)' }}>
                  渲染画质与适配模式
                </div>
                <div style={{ display: 'flex', gap: 5 }}>
                  {(
                    [
                      ['high', '高画质'],
                      ['medium', '均衡'],
                      ['low', '省电'],
                    ] as Array<[QualityTier, string]>
                  ).map(([tier, label]) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setQuality(tier)}
                      style={{
                        flex: 1,
                        padding: '5px 0',
                        fontSize: 11,
                        border:
                          quality === tier ? '1px solid var(--gold)' : '1px solid rgba(233,225,208,0.2)',
                        background: quality === tier ? 'rgba(212,170,106,0.18)' : 'transparent',
                        color: 'var(--xuan)',
                        cursor: 'pointer',
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                  <div style={{ display: 'flex', gap: 5 }}>
                    {(
                      [
                        ['3d-ac', '实时三维'],
                        ['cinema-d', 'AI 画卷'],
                      ] as Array<[VisualEngineMode, string]>
                    ).map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setVisualEngine(mode)}
                        style={{
                          flex: 1,
                          padding: '5px 4px',
                          fontSize: 11,
                          border:
                            visualEngine === mode
                              ? '1px solid var(--gold)'
                              : '1px solid rgba(233,225,208,0.2)',
                          background:
                            visualEngine === mode ? 'rgba(212,170,106,0.2)' : 'transparent',
                          color: 'var(--xuan)',
                          cursor: 'pointer',
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setReducedMotion(!reducedMotion)}
                  style={{
                    padding: '6px 10px',
                    fontSize: 11,
                    textAlign: 'left',
                    border: '1px solid rgba(233,225,208,0.2)',
                    background: reducedMotion ? 'rgba(53,76,66,0.6)' : 'transparent',
                    color: 'var(--xuan)',
                    cursor: 'pointer',
                  }}
                >
                  减少动态效果：{reducedMotion ? '已开启' : '跟随系统/关'}
                </button>
                <button
                  type="button"
                  onClick={() => setWebglFallback(!webglFallback)}
                  style={{
                    padding: '6px 10px',
                    fontSize: 11,
                    textAlign: 'left',
                    border: '1px solid rgba(233,225,208,0.2)',
                    background: webglFallback ? 'rgba(184,59,50,0.45)' : 'transparent',
                    color: 'var(--xuan)',
                    cursor: 'pointer',
                  }}
                >
                  渲染模式：{webglFallback ? '水墨平面降级版' : '实时三维 WebGL'}
                </button>
              </div>
            )}
          </div>

          <AudioControlDock />
        </div>
        </div>

        {/* SCENE 01 & SCENE 06 专属：流式居中独立双视觉引擎切换器（实时 3D 造境 A+C ⇄ 航拍景深画卷 D） */}
        {supportsDualEngine && (
          <div style={{ display: 'flex', justifyContent: 'center', width: '100%', pointerEvents: 'none' }}>
            <div
              role="tablist"
              aria-label="场景独立视觉版本切换"
              style={{
                pointerEvents: 'auto',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '4px 5px',
                background: 'rgba(13, 17, 19, 0.82)',
                border: '1px solid rgba(233, 225, 208, 0.24)',
                backdropFilter: 'blur(12px)',
                boxShadow: '0 10px 28px rgba(0, 0, 0, 0.42)',
                maxWidth: '100%',
              }}
            >
              <button
                type="button"
                role="tab"
                aria-selected={visualEngine === '3d-ac'}
                onClick={() => setVisualEngine('3d-ac')}
                title="切换为可推进的三维场景"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '5px 10px',
                  fontSize: 11,
                  letterSpacing: '0.06em',
                  border:
                    visualEngine === '3d-ac'
                      ? `1px solid ${currentMeta.themeColor}`
                      : '1px solid transparent',
                  background:
                    visualEngine === '3d-ac' ? 'rgba(217, 180, 126, 0.22)' : 'transparent',
                  color: visualEngine === '3d-ac' ? '#F5EDE0' : 'rgba(233,225,208,0.65)',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.22s ease',
                }}
              >
                <Layers size={12} color={visualEngine === '3d-ac' ? '#E8C178' : undefined} />
                <span>实时三维</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={visualEngine === 'cinema-d'}
                onClick={() => setVisualEngine('cinema-d')}
                title="基于 AI 再创作图像的景深画卷"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '5px 10px',
                  fontSize: 11,
                  letterSpacing: '0.06em',
                  border:
                    visualEngine === 'cinema-d'
                      ? `1px solid ${currentMeta.themeColor}`
                      : '1px solid transparent',
                  background:
                    visualEngine === 'cinema-d' ? 'rgba(217, 180, 126, 0.22)' : 'transparent',
                  color: visualEngine === 'cinema-d' ? '#F5EDE0' : 'rgba(233,225,208,0.65)',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.22s ease',
                }}
              >
                <Film size={12} color={visualEngine === 'cinema-d' ? '#E8C178' : undefined} />
                <span>{activeScene==='human-longhui'?'四季':'云海'}画卷 · AI 再创作</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* 右侧电影章节纵尺 */}
      <nav
        className="chapter-rail" aria-label="六章导航"
        style={{
          position: 'fixed',
          right: 18,
          top: '50%',
          transform: 'translateY(-50%)',
          zIndex: 28,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: 14,
        }}
      >
        {SCENES.map((scene) => {
          const active = scene.id === activeScene;
          return (
            <button
              key={scene.id} aria-label={scene.cnTitle}
              type="button"
              onClick={() => setActiveScene(scene.id)}
              aria-current={active ? 'step' : undefined}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                background: 'none',
                border: 'none',
                padding: '3px 0',
                cursor: 'pointer',
                color: active ? '#ffda96' : '#ede9dc',
                transition: 'all 0.25s ease',
              }}
            >
              <span
                className="desktop-only font-cn-serif"
                style={{
                  fontSize: 11,
                  letterSpacing: '0.14em',
                  opacity: active ? 1 : 0.92,
                  textShadow: '0 2px 10px rgba(0,0,0,0.8)',
                }}
              >
                {scene.cnTitle}
              </span>
              <span
                style={{
                  width: active ? 24 : 9,
                  height: active ? 3 : 2,
                  background: active ? scene.themeColor : 'rgba(233,225,208,0.4)',
                  transition: 'all 0.35s var(--ease-cinematic)',
                  boxShadow: active ? `0 0 12px ${scene.themeColor}` : 'none',
                }}
              />
            </button>
          );
        })}
      </nav>

      {/* 底部电影推进标尺与上下章切换 */}
      <footer
        style={{
          position: 'fixed',
          bottom: 16,
          left: 20,
          right: 20,
          zIndex: 28,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          pointerEvents: 'none',
        }}
      >
        <div
          className="desktop-only"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 11,
            color: 'var(--mist)',
            letterSpacing: '0.1em',
          }}
        >
          <span>镜头景深</span>
          <DepthProgressBar color={currentMeta.themeColor} />
          <span>滚轮推进 / 移动鼠标视差 / H 键收起解说</span>
        </div>

        <div style={{ pointerEvents: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="btn-editorial"
            style={{ padding: '7px 12px', fontSize: 12, opacity: currentMeta.index === 0 ? 0.38 : 1 }}
            disabled={currentMeta.index === 0}
            onClick={() => stepScene(-1)}
          >
            <ChevronLeft size={14} /> 上一章
          </button>
          <span style={{ fontSize: 11, color: 'var(--mist)', letterSpacing: '0.14em', minWidth: 48, textAlign: 'center' }}>
            0{currentMeta.index + 1} / 0{SCENES.length}
          </span>
          <button
            type="button"
            className="btn-editorial"
            style={{
              padding: '7px 12px',
              fontSize: 12,
              opacity: currentMeta.index === SCENES.length - 1 ? 0.38 : 1,
            }}
            disabled={currentMeta.index === SCENES.length - 1}
            onClick={() => stepScene(1)}
          >
            下一章 <ChevronRight size={14} />
          </button>
        </div>
      </footer>
    </>
  );
};
