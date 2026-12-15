import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BookmarkPlus,
  BookOpen,
  Compass,
  Eye,
  Globe,
  Image as ImageIcon,
  Play,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { SCENE_MAP } from '../../data/scenes';
import { HUAYAO_MOTIFS } from '../../data/huayaoMotifs';
import { TANTOU_PLATES } from '../../data/tantouPrints';
import { WEIYUAN_BOOK_PAGES } from '../../data/weiyuanArchive';
import { LONGHUI_SEASONS, SEASON_MAP } from '../../data/seasonsData';
import { useJourneyStore } from '../../store/useJourneyStore';
import { soundEngine } from '../../audio/SoundEngine';

export const SceneOverlayNarratives: React.FC = () => {
  const activeScene = useJourneyStore((s) => s.activeScene);
  const setActiveLab = useJourneyStore((s) => s.setActiveLab);
  const setMemoryDrawerOpen = useJourneyStore((s) => s.setMemoryDrawerOpen);
  const addMemory = useJourneyStore((s) => s.addMemory);
  const reducedMotion = useJourneyStore((s) => s.reducedMotion);
  const narrativeCollapsed = useJourneyStore((s) => s.narrativeCollapsed);
  const setNarrativeCollapsed = useJourneyStore((s) => s.setNarrativeCollapsed);
  const seasonGalleryCollapsed = useJourneyStore((s) => s.seasonGalleryCollapsed);
  const setSeasonGalleryCollapsed = useJourneyStore((s) => s.setSeasonGalleryCollapsed);
  const visualEngine = useJourneyStore((s) => s.visualEngine);

  // Scene 02
  const selectedMotifId = useJourneyStore((s) => s.selectedMotifId);
  const setSelectedMotifId = useJourneyStore((s) => s.setSelectedMotifId);

  // Scene 03
  const selectedTantouPlateIndex = useJourneyStore((s) => s.selectedTantouPlateIndex);
  const setSelectedTantouPlateIndex = useJourneyStore((s) => s.setSelectedTantouPlateIndex);

  // Scene 04
  const activeSoundPresetId = useJourneyStore((s) => s.activeSoundPresetId);
  const setActiveSoundPresetId = useJourneyStore((s) => s.setActiveSoundPresetId);
  const setIsMuted = useJourneyStore((s) => s.setIsMuted);

  // Scene 05
  const weiyuanPageIndex = useJourneyStore((s) => s.weiyuanPageIndex);
  const setWeiyuanPageIndex = useJourneyStore((s) => s.setWeiyuanPageIndex);
  const weiyuanWorldMode = useJourneyStore((s) => s.weiyuanWorldMode);
  const setWeiyuanWorldMode = useJourneyStore((s) => s.setWeiyuanWorldMode);

  // Scene 06
  const season = useJourneyStore((s) => s.season);
  const setSeason = useJourneyStore((s) => s.setSeason);

  const meta = SCENE_MAP[activeScene];
  const activeMotif = HUAYAO_MOTIFS.find((m) => m.id === selectedMotifId) || HUAYAO_MOTIFS[0];
  const activeTantou = TANTOU_PLATES[selectedTantouPlateIndex] || TANTOU_PLATES[0];
  const currentBookPage = WEIYUAN_BOOK_PAGES[weiyuanPageIndex] || WEIYUAN_BOOK_PAGES[0];
  const currentSeasonSpec = SEASON_MAP[season] || LONGHUI_SEASONS[2];

  const handleQuickCollectScene = () => {
    const firstNote = meta.culturalNotes[0];
    addMemory({
      type:
        activeScene === 'weiyuan-world'
          ? 'history'
          : activeScene === 'human-longhui'
          ? 'life'
          : 'landscape',
      typeLabel: activeScene === 'human-longhui' ? currentSeasonSpec.shortLabel : meta.cnTitle,
      title:
        activeScene === 'human-longhui'
          ? currentSeasonSpec.title
          : firstNote
          ? firstNote.title
          : meta.cnTitle,
      region: activeScene === 'human-longhui' ? currentSeasonSpec.region : meta.locationTag,
      note:
        activeScene === 'human-longhui' ? currentSeasonSpec.description : meta.introQuote,
      accentColor:
        activeScene === 'human-longhui' ? currentSeasonSpec.accentColor : meta.themeColor,
    });
  };

  return (
    <>
      {/* 左侧主叙事浮层（支持随时主动收起为极简胶囊，不遮挡三维赏景） */}
      <div
        style={{
          position: 'fixed',
          left: 20,
          bottom: 66,
          zIndex: 25,
          width: narrativeCollapsed ? 'auto' : 'clamp(335px, 31vw, 436px)',
          pointerEvents: 'none',
        }}
      >
        <AnimatePresence mode="wait">
          {narrativeCollapsed ? (
            <motion.button
              key={`collapsed-${activeScene}`}
              type="button"
              onClick={() => setNarrativeCollapsed(false)}
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
              transition={{ duration: reducedMotion ? 0.1 : 0.28, ease: [0.22, 1, 0.36, 1] }}
              aria-label={`展开「${meta.cnTitle}」章节导览`}
              title="点击重新展开章节解说与交互面板（快捷键 H）"
              style={{
                pointerEvents: 'auto',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
                padding: '9px 14px',
                background: 'rgba(14, 18, 20, 0.8)',
                border: '1px solid rgba(233,225,208,0.2)',
                borderLeft: `2px solid ${meta.themeColor}`,
                backdropFilter: 'blur(10px)',
                color: '#F2EBE0',
                cursor: 'pointer',
                boxShadow: '0 10px 28px rgba(0, 0, 0, 0.42)',
              }}
            >
              <Eye size={14} color={meta.themeColor} />
              <span className="font-cn-serif" style={{ fontSize: 13, letterSpacing: '0.12em' }}>
                {meta.cnTitle}
              </span>
              <span style={{ fontSize: 11, color: 'var(--mist)', letterSpacing: '0.06em' }}>
                展开解说
              </span>
            </motion.button>
          ) : (
            <motion.section
              key={activeScene}
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -14 }}
              transition={{ duration: reducedMotion ? 0.12 : 0.45, ease: [0.22, 1, 0.36, 1] }}
              style={{
                pointerEvents: 'auto',
                padding: '15px 16px',
                background:
                  'linear-gradient(155deg, rgba(16, 20, 22, 0.78) 0%, rgba(12, 15, 17, 0.88) 100%)',
                borderLeft: `2px solid ${meta.themeColor}`,
                borderTop: '1px solid rgba(233,225,208,0.12)',
                borderRight: '1px solid rgba(233,225,208,0.08)',
                borderBottom: '1px solid rgba(233,225,208,0.08)',
                backdropFilter: 'blur(12px)',
                maxHeight: 'calc(100vh - 150px)',
                overflowY: 'auto',
              }}
              className="custom-scroll narrative-panel"
            >
              {/* 阶段标识 + 主动收起按钮 */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  marginBottom: 8,
                }}
              >
                <span style={{ fontSize: 11, color: '#ebc48a', letterSpacing: '0.13em' }}>
                  {meta.stageLabel}
                </span>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 10, color: 'var(--mist)' }}>{meta.locationTag}</span>
                  <button
                    type="button"
                    onClick={() => setNarrativeCollapsed(true)}
                    aria-label="收起章节解说面板"
                    title="收起面板，无遮挡观赏三维场景（快捷键 H）"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '3px 7px',
                      fontSize: 11,
                      color: 'rgba(233,225,208,0.82)',
                      background: 'rgba(233,225,208,0.08)',
                      border: '1px solid rgba(233,225,208,0.2)',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    <X size={12} />
                    <span>收起</span>
                  </button>
                </div>
              </div>

            {/* 电影主标 + 英文衬线副标 */}
            <h2
              className="font-cn-serif"
              style={{
                margin: 0,
                fontSize: 'clamp(24px, 3.6vw, 34px)',
                fontWeight: 600,
                letterSpacing: '0.16em',
                lineHeight: 1.2,
                color: '#F2EBE0',
              }}
            >
              {meta.cnTitle}
            </h2>
            <div
              className="font-en-serif"
              style={{
                fontSize: 12,
                letterSpacing: '0.24em',
                color: 'rgba(233,225,208,0.68)',
                marginTop: 4,
                marginBottom: 10,
              }}
            >
              {meta.enTitle} · {meta.poeticSubtitle}
            </div>

            <p
              style={{
                margin: '0 0 14px',
                fontSize: 13,
                lineHeight: 1.75,
                color: 'var(--xuan-dim)',
              }}
            >
              {meta.introQuote}
            </p>

            {/* SCENE 01 专属提示 */}
            {activeScene === 'cloud-longhui' && (
              <div style={{ fontSize: 11.5, color: '#D9B47E', marginBottom: 9, lineHeight: 1.6 }}>
                提示：滚动鼠标滚轮可推进镜头穿越雪峰云海与古松林线，或直接点击画面中峰顶地标进入对应文化空间。
              </div>
            )}

            {/* SCENE 02 专属交互：三维花瑶挑花纹样实时切换与拆解 */}
            {activeScene === 'huayao-mountain' && (
              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 11, color: 'var(--gold)', marginBottom: 7, letterSpacing: '0.1em' }}>
                  点击切换三维挑花纹样（移动鼠标或点击织锦可拆解独立十字针脚）
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 9 }}>
                  {HUAYAO_MOTIFS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setSelectedMotifId(m.id);
                        soundEngine.playStitchPluck(2);
                      }}
                      style={{
                        padding: '4px 9px',
                        fontSize: 11,
                        border:
                          selectedMotifId === m.id
                            ? '1px solid #E8B135'
                            : '1px solid rgba(233,225,208,0.2)',
                        background:
                          selectedMotifId === m.id ? 'rgba(232,177,53,0.18)' : 'rgba(255,255,255,0.03)',
                        color: 'var(--xuan)',
                        cursor: 'pointer',
                      }}
                    >
                      {m.name.split('（')[0]}
                    </button>
                  ))}
                </div>
                <div
                  style={{
                    fontSize: 11.5,
                    lineHeight: 1.6,
                    color: 'var(--xuan-dim)',
                    padding: '8px 10px',
                    background: 'rgba(233,225,208,0.05)',
                    borderLeft: '2px solid #CF362A',
                  }}
                >
                  <strong style={{ color: 'var(--xuan)' }}>{activeMotif.name}</strong>
                  {activeMotif.yaoName ? `（${activeMotif.yaoName}）` : ''}：{activeMotif.meaning}
                </div>
              </div>
            )}

            {/* SCENE 03 专属交互：工坊实时切换 4 套高清滩头木版雕版 */}
            {activeScene === 'tantou-paper-fire' && (
              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 11, color: 'var(--gold)', marginBottom: 7, letterSpacing: '0.1em' }}>
                  切换工坊案台反像老梨木雕版与左侧悬纸（点击 3D 木版可按压显影）
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6, marginBottom: 9 }}>
                  {TANTOU_PLATES.map((plate, idx) => (
                    <button
                      key={plate.id}
                      type="button"
                      onClick={() => {
                        setSelectedTantouPlateIndex(idx);
                        soundEngine.playWoodblockPress(0.6);
                      }}
                      style={{
                        padding: '5px 8px',
                        fontSize: 11.5,
                        textAlign: 'left',
                        border:
                          selectedTantouPlateIndex === idx
                            ? '1px solid #C62F25'
                            : '1px solid rgba(233,225,208,0.18)',
                        background:
                          selectedTantouPlateIndex === idx
                            ? 'rgba(198,47,37,0.2)'
                            : 'rgba(255,255,255,0.03)',
                        color: 'var(--xuan)',
                        cursor: 'pointer',
                      }}
                    >
                      {plate.title}
                    </button>
                  ))}
                </div>
                <div
                  style={{
                    fontSize: 11.5,
                    color: '#E9C58E',
                    padding: '8px 10px',
                    background: 'rgba(198,47,37,0.12)',
                    borderLeft: '2px solid #C62F25',
                    lineHeight: 1.6,
                  }}
                >
                  <strong>{activeTantou.title}</strong> · {activeTantou.subtitle} — 点击下方即可进入五版像素分色印刷台自由套色按压。
                </div>
              </div>
            )}

            {/* SCENE 04 专属直连高保真自然声景按钮 */}
            {activeScene === 'valley-echo' && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                <button
                  type="button"
                  className={activeSoundPresetId === 'wuwa-motif' ? 'btn-cinnabar' : 'btn-editorial'}
                  style={{ padding: '8px 14px', fontSize: 12 }}
                  onClick={() => {
                    if (activeSoundPresetId === 'wuwa-motif') {
                      soundEngine.playPreset(null);
                      setActiveSoundPresetId(null);
                    } else {
                      setIsMuted(false);
                      soundEngine.playPreset('wuwa-motif');
                      setActiveSoundPresetId('wuwa-motif');
                    }
                  }}
                >
                  {activeSoundPresetId === 'wuwa-motif' ? <Square size={13} /> : <Play size={13} />}
                  {activeSoundPresetId === 'wuwa-motif' ? '停止山谷声景' : '试听竹笛起兴与峡谷回响'}
                </button>
              </div>
            )}

            {/* SCENE 05 专属交互：《海国图志》实体三维翻页 + 古今世界舆图转场 */}
            {activeScene === 'weiyuan-world' && (
              <div style={{ marginBottom: 14 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    marginBottom: 8,
                  }}
                >
                  <span style={{ fontSize: 11, color: '#C59A5B', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <BookOpen size={13} /> {currentBookPage.volumeLabel}（{currentBookPage.year}）
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setWeiyuanWorldMode(weiyuanWorldMode === 'ancient' ? 'modern' : 'ancient')
                    }
                    style={{
                      padding: '4px 9px',
                      fontSize: 11,
                      border: '1px solid rgba(197,154,91,0.45)',
                      background: 'rgba(57,110,141,0.22)',
                      color: 'var(--xuan)',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <Globe size={12} />
                    {weiyuanWorldMode === 'ancient' ? '切换现代经纬地球' : '回溯古海图星仪'}
                  </button>
                </div>

                <div
                  style={{
                    padding: '10px 12px',
                    background: 'rgba(223,207,175,0.08)',
                    border: '1px solid rgba(197,154,91,0.26)',
                    marginBottom: 9,
                  }}
                >
                  <div className="font-cn-serif" style={{ fontSize: 14, color: '#EFE5D0', fontWeight: 600 }}>
                    {currentBookPage.title}
                  </div>
                  <div
                    className="font-cn-serif"
                    style={{ fontSize: 12, color: '#E2C083', margin: '5px 0', fontStyle: 'italic' }}
                  >
                    {currentBookPage.excerpt}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--xuan-dim)', lineHeight: 1.6 }}>
                    {currentBookPage.commentary}
                  </div>
                  <div style={{ fontSize: 11, color: '#8abfe0', marginTop: 6 }}>
                    舆图节点 · {currentBookPage.geoNode.name}：{currentBookPage.geoNode.insight}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 6 }}>
                  {WEIYUAN_BOOK_PAGES.map((pg, idx) => (
                    <button
                      key={pg.id}
                      type="button"
                      onClick={() => {
                        setWeiyuanPageIndex(idx);
                        soundEngine.playPageTurn();
                      }}
                      style={{
                        flex: 1,
                        padding: '5px 4px',
                        fontSize: 11,
                        border:
                          weiyuanPageIndex === idx
                            ? '1px solid #C59A5B'
                            : '1px solid rgba(233,225,208,0.18)',
                        background:
                          weiyuanPageIndex === idx ? 'rgba(197,154,91,0.2)' : 'rgba(255,255,255,0.02)',
                        color: 'var(--xuan)',
                        cursor: 'pointer',
                      }}
                    >
                      第 {idx + 1} 卷
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* SCENE 06 专属交互：隆回四季特产风物切换 + 终章诗句 */}
            {activeScene === 'human-longhui' && (
              <div style={{ marginBottom: 14 }}>
                <div className="season-btn-grid" style={{ marginBottom: 10 }}>
                  {LONGHUI_SEASONS.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSeason(s.id)}
                      style={{
                        padding: '6px 5px',
                        fontSize: 11,
                        whiteSpace: 'nowrap',
                        border:
                          season === s.id
                            ? `1px solid ${s.accentColor}`
                            : '1px solid rgba(233,225,208,0.18)',
                        background:
                          season === s.id ? 'rgba(212,165,74,0.22)' : 'rgba(255,255,255,0.02)',
                        color: 'var(--xuan)',
                        cursor: 'pointer',
                      }}
                    >
                      {s.shortLabel}
                    </button>
                  ))}
                </div>

                {/* 移动端/小屏内嵌高清风物缩略卡片（桌面端在右侧独立展示高清画卷） */}
                <div className="season-mobile-card" style={{ marginBottom: 10 }}>
                  <img
                    src={currentSeasonSpec.imagePath}
                    alt={currentSeasonSpec.title}
                    style={{
                      width: '100%',
                      aspectRatio: '16 / 9',
                      objectFit: 'cover',
                      display: 'block',
                      border: '1px solid rgba(233,225,208,0.22)',
                      marginBottom: 8,
                    }}
                  />
                </div>

                {/* 当季核实地理标志与非遗特产标签 */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                  {currentSeasonSpec.specialties.map((sp) => (
                    <span
                      key={sp.name}
                      style={{
                        fontSize: 11,
                        padding: '3px 8px',
                        background: 'rgba(233,225,208,0.07)',
                        border: `1px solid ${currentSeasonSpec.accentColor}55`,
                        color: '#F3E7D4',
                      }}
                    >
                      {sp.name}
                      <span style={{ opacity: 0.68, marginLeft: 4, fontSize: 10 }}>· {sp.badge}</span>
                    </span>
                  ))}
                </div>

                <div style={{ fontSize: 12, color: '#E8CC92', lineHeight: 1.65, marginBottom: 10 }}>
                  {currentSeasonSpec.description}
                </div>
                <div
                  className="font-cn-serif"
                  style={{
                    fontSize: 13.5,
                    color: '#F3E7D4',
                    letterSpacing: '0.1em',
                    paddingTop: 8,
                    borderTop: '1px solid rgba(233,225,208,0.14)',
                  }}
                >
                  “山河会变，故人会远，但总有一条路，通向故乡。”
                </div>
              </div>
            )}

            {/* 底部行动按钮组 */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 9 }}>
              {meta.labId && (
                <button
                  type="button"
                  className="btn-cinnabar"
                  onClick={() => setActiveLab(meta.labId!)}
                >
                  <Sparkles size={14} /> {meta.labLabel} <ArrowRight size={14} />
                </button>
              )}

              {activeScene === 'human-longhui' && (
                <button
                  type="button"
                  className="btn-editorial"
                  onClick={() => setMemoryDrawerOpen(true)}
                >
                  <Compass size={14} /> 生成我的故乡记忆海报
                </button>
              )}

              <button
                type="button"
                className="btn-editorial"
                onClick={handleQuickCollectScene}
                style={{ padding: '9px 14px', fontSize: 12 }}
              >
                <BookmarkPlus size={14} /> 收藏本章记忆
              </button>
            </div>
            </motion.section>
          )}
        </AnimatePresence>
      </div>

      {/* SCENE 06 桌面端专属：右侧悬浮「四季风物志」高清电影画卷卡片（仅在 3D 模式显示，景深画卷 D 版主幕即全屏展示不重复） */}
      {narrativeCollapsed && activeScene === 'human-longhui' && visualEngine === '3d-ac' && (
        <div className="village-seasons" role="group" aria-label="切换村落四季">
          {LONGHUI_SEASONS.map((spec) => (
            <button key={spec.id} type="button" aria-pressed={season === spec.id}
              aria-label={spec.shortLabel} title={spec.shortLabel} onClick={() => setSeason(spec.id)}>
              {spec.shortLabel[0]}
            </button>
          ))}
        </div>
      )}
      <AnimatePresence mode="wait">
        {activeScene === 'human-longhui' && visualEngine === '3d-ac' && seasonGalleryCollapsed && (
          <motion.button
            key="season-gallery-collapsed"
            type="button"
            className="season-desktop-gallery"
            onClick={() => setSeasonGalleryCollapsed(false)}
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 12 }}
            transition={{ duration: reducedMotion ? 0.1 : 0.25 }}
            aria-label="展开隆回四季风物画卷"
            style={{
              position: 'fixed',
              right: 168,
              bottom: 68,
              zIndex: 24,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 13px',
              background: 'rgba(14, 18, 20, 0.82)',
              border: `1px solid ${currentSeasonSpec.accentColor}66`,
              backdropFilter: 'blur(10px)',
              color: '#F2EBE0',
              fontSize: 12,
              cursor: 'pointer',
              boxShadow: '0 10px 28px rgba(0,0,0,0.45)',
            }}
          >
            <ImageIcon size={13} color={currentSeasonSpec.accentColor} />
            <span className="font-cn-serif">展开四季画卷</span>
          </motion.button>
        )}
        {activeScene === 'human-longhui' && visualEngine === '3d-ac' && !seasonGalleryCollapsed && (
          <motion.aside
            key={`season-gallery-${currentSeasonSpec.id}`}
            className="season-desktop-gallery"
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 18 }}
            transition={{ duration: reducedMotion ? 0.12 : 0.45, ease: [0.22, 1, 0.36, 1] }}
            style={{
              position: 'fixed',
              right: 168,
              bottom: 68,
              zIndex: 24,
              width: 'clamp(245px,21vw,318px)',
              background: 'rgba(14, 18, 20, 0.82)',
              border: `1px solid ${currentSeasonSpec.accentColor}66`,
              backdropFilter: 'blur(12px)',
              padding: 12,
              boxShadow: '0 22px 46px rgba(0, 0, 0, 0.55)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                marginBottom: 7,
              }}
            >
              <span
                style={{
                  fontSize: 10.5,
                  letterSpacing: '0.16em',
                  color: currentSeasonSpec.accentColor,
                }}
              >
                隆回四季风物志
              </span>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 10, color: 'var(--mist)' }}>
                  {currentSeasonSpec.solarPeriod}
                </span>
                <button
                  type="button"
                  onClick={() => setSeasonGalleryCollapsed(true)}
                  aria-label="收起四季风物画卷"
                  title="收起四季风物画卷"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '2px 5px',
                    background: 'rgba(233,225,208,0.08)',
                    border: '1px solid rgba(233,225,208,0.2)',
                    color: 'var(--xuan)',
                    cursor: 'pointer',
                  }}
                >
                  <X size={11} />
                </button>
              </div>
            </div>

            <div
              style={{
                position: 'relative',
                overflow: 'hidden',
                border: '1px solid rgba(233,225,208,0.22)',
                marginBottom: 9,
              }}
            >
              <img
                src={currentSeasonSpec.imagePath}
                alt={currentSeasonSpec.title}
                style={{
                  width: '100%',
                  aspectRatio: '16 / 9',
                  objectFit: 'cover',
                  display: 'block',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  padding: '14px 10px 7px',
                  background: 'linear-gradient(to top, rgba(12,14,16,0.88), rgba(12,14,16,0))',
                  color: '#F4ECDD',
                  fontSize: 12.5,
                  fontFamily: 'var(--font-serif-cn)',
                  letterSpacing: '0.08em',
                }}
              >
                {currentSeasonSpec.title}
              </div>
            </div>

            <div style={{ fontSize: 11, color: 'var(--xuan-dim)', lineHeight: 1.55 }}>
              风物地域：{currentSeasonSpec.region}
            </div>
            <div style={{ fontSize: 10, color: 'var(--mist)', marginTop: 4, lineHeight: 1.45 }}>
              {currentSeasonSpec.visualAttribution}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
};
