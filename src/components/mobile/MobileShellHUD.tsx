import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  BookOpenCheck,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  EyeOff,
  Film,
  Globe2,
  Layers,
  Map,
  MessageSquareHeart,
  MoreHorizontal,
  Mountain,
  Palette,
  Sparkles,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import { SCENES, SCENE_MAP } from '../../data/scenes';
import { HUAYAO_MOTIFS } from '../../data/huayaoMotifs';
import { TANTOU_PLATES } from '../../data/tantouPrints';
import { WEIYUAN_BOOK_PAGES } from '../../data/weiyuanArchive';
import { SEASON_MAP } from '../../data/seasonsData';
import { SceneId } from '../../data/types';
import {
  QualityTier,
  SeasonId,
  useJourneyStore,
} from '../../store/useJourneyStore';
import { soundEngine } from '../../audio/SoundEngine';

const MOBILE_PEAKS: Array<{ label: string; sub: string; target: SceneId }> = [
  { label: '虎形山', sub: '花瑶云寨', target: 'huayao-mountain' },
  { label: '白马山', sub: '湘中第一峰', target: 'valley-echo' },
  { label: '滩头古镇', sub: '年画古纸', target: 'tantou-paper-fire' },
  { label: '司门前', sub: '魏源故居', target: 'weiyuan-world' },
  { label: '桃花坪', sub: '人间隆回', target: 'human-longhui' },
];

const SEASON_OPTIONS: Array<{ id: SeasonId; label: string }> = [
  { id: 'spring', label: '春 · 油菜烟雨' },
  { id: 'summer', label: '夏 · 银花满坡' },
  { id: 'autumn', label: '秋 · 百合三辣' },
  { id: 'winter', label: '冬 · 炭花烟火' },
];

export const MobileShellHUD: React.FC = () => {
  const activeScene = useJourneyStore((s) => s.activeScene);
  const setActiveScene = useJourneyStore((s) => s.setActiveScene);
  const visualEngine = useJourneyStore((s) => s.visualEngine);
  const setVisualEngine = useJourneyStore((s) => s.setVisualEngine);
  const quality = useJourneyStore((s) => s.quality);
  const setQuality = useJourneyStore((s) => s.setQuality);
  const isMuted = useJourneyStore((s) => s.isMuted);
  const setIsMuted = useJourneyStore((s) => s.setIsMuted);
  const memories = useJourneyStore((s) => s.memories);
  const addMemory = useJourneyStore((s) => s.addMemory);
  const setActiveLab = useJourneyStore((s) => s.setActiveLab);
  const setMemoryDrawerOpen = useJourneyStore((s) => s.setMemoryDrawerOpen);
  const setSourceModalOpen = useJourneyStore((s) => s.setSourceModalOpen);
  const openCommunityModal = useJourneyStore((s) => s.openCommunityModal);
  const totalHomecomings = useJourneyStore((s) => s.totalHomecomings);

  const selectedMotifId = useJourneyStore((s) => s.selectedMotifId);
  const setSelectedMotifId = useJourneyStore((s) => s.setSelectedMotifId);
  const selectedTantouPlateIndex = useJourneyStore((s) => s.selectedTantouPlateIndex);
  const setSelectedTantouPlateIndex = useJourneyStore((s) => s.setSelectedTantouPlateIndex);
  const weiyuanPageIndex = useJourneyStore((s) => s.weiyuanPageIndex);
  const setWeiyuanPageIndex = useJourneyStore((s) => s.setWeiyuanPageIndex);
  const weiyuanWorldMode = useJourneyStore((s) => s.weiyuanWorldMode);
  const setWeiyuanWorldMode = useJourneyStore((s) => s.setWeiyuanWorldMode);
  const season = useJourneyStore((s) => s.season);
  const setSeason = useJourneyStore((s) => s.setSeason);

  const [sheetExpanded, setSheetExpanded] = useState(false);
  const [pureView, setPureView] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [chapterPickerOpen, setChapterPickerOpen] = useState(false);
  const [workshopPickerOpen, setWorkshopPickerOpen] = useState(false);

  const meta = SCENE_MAP[activeScene];
  const supportsDualEngine = activeScene === 'cloud-longhui' || activeScene === 'human-longhui';
  const currentMotif = HUAYAO_MOTIFS.find((m) => m.id === selectedMotifId) || HUAYAO_MOTIFS[0];
  const currentPlate = TANTOU_PLATES[selectedTantouPlateIndex] || TANTOU_PLATES[0];
  const currentChapter = WEIYUAN_BOOK_PAGES[weiyuanPageIndex] || WEIYUAN_BOOK_PAGES[0];
  const currentSeasonSpec = SEASON_MAP[season];

  const handleOpenSceneWorkshop = () => {
    setChapterPickerOpen(false);
    setMenuOpen(false);
    setSheetExpanded(false);
    if (activeScene === 'huayao-mountain') {
      setActiveLab('stitch');
      return;
    }
    if (activeScene === 'tantou-paper-fire') {
      setActiveLab('print');
      return;
    }
    if (activeScene === 'valley-echo') {
      setActiveLab('sound');
      return;
    }
    setWorkshopPickerOpen((v) => !v);
  };

  const handleCollectScene = () => {
    addMemory({
      type: activeScene === 'weiyuan-world' ? 'history' : activeScene === 'human-longhui' ? 'life' : 'landscape',
      typeLabel: '山河章节',
      title: `${meta.cnTitle} · ${meta.locationTag}`,
      region: meta.locationTag,
      note: meta.introQuote,
      accentColor: meta.themeColor,
    });
  };

  return (
    <>
      {/* 1. 顶部极简单行状态条（46px + safe-area-top），释放 85%+ 竖屏赏景视野 */}
      <header
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 34,
          padding: 'calc(8px + var(--safe-top)) 12px 8px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          background: 'linear-gradient(180deg, rgba(11, 14, 16, 0.86) 0%, rgba(11, 14, 16, 0.0) 100%)',
          pointerEvents: 'none',
        }}
      >
        <button
          type="button"
          onClick={() => {
            setChapterPickerOpen((v) => !v);
            setMenuOpen(false);
            setWorkshopPickerOpen(false);
            setSheetExpanded(false);
          }}
          style={{
            pointerEvents: 'auto',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            background: 'rgba(15, 19, 21, 0.82)',
            border: '1px solid rgba(233, 225, 208, 0.2)',
            padding: '5px 10px 5px 6px',
            color: '#F2EBE0',
            cursor: 'pointer',
          }}
          aria-label="切换隆回章节"
        >
          <span className="seal-stamp" style={{ fontSize: 10, padding: '2px 5px' }}>
            隆回
          </span>
          <span className="font-cn-serif" style={{ fontSize: 13, fontWeight: 600, letterSpacing: '0.08em' }}>
            0{meta.index + 1} · {meta.cnTitle}
          </span>
          <ChevronDown size={13} color="#D9B47E" />
        </button>

        <div style={{ pointerEvents: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
          {totalHomecomings !== null && (
            <button
              type="button"
              onClick={() => openCommunityModal('guestbook')}
              style={{
                background: 'rgba(15, 19, 21, 0.82)',
                border: '1px solid rgba(217, 180, 126, 0.35)',
                color: '#E8C98F',
                padding: '6px 8px',
                fontSize: 11,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
              aria-label="查看故人留墨与归乡人数"
            >
              <Sparkles size={12} /> {totalHomecomings}
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsMuted(!isMuted)}
            style={{
              background: isMuted ? 'rgba(15, 19, 21, 0.82)' : 'rgba(184, 59, 50, 0.88)',
              border: '1px solid rgba(233, 225, 208, 0.22)',
              color: '#F2EBE0',
              width: 34,
              height: 34,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
            aria-label={isMuted ? '开启环境声音' : '全局静音'}
          >
            {isMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>

          <button
            type="button"
            onClick={() => {
              setMenuOpen((v) => !v);
              setChapterPickerOpen(false);
              setWorkshopPickerOpen(false);
            }}
            style={{
              background: menuOpen ? 'rgba(217, 180, 126, 0.25)' : 'rgba(15, 19, 21, 0.82)',
              border: '1px solid rgba(233, 225, 208, 0.22)',
              color: '#F2EBE0',
              width: 34,
              height: 34,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
            aria-label="更多视图与设置"
          >
            {menuOpen ? <X size={15} /> : <MoreHorizontal size={16} />}
          </button>
        </div>
      </header>

      {/* 右上角轻量设置浮层（收纳 3D/航拍切换、画质、纯净赏景、考据出处） */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            style={{
              position: 'fixed',
              top: 'calc(54px + var(--safe-top))',
              right: 12,
              zIndex: 42,
              width: 240,
              background: 'rgba(14, 18, 20, 0.96)',
              border: '1px solid rgba(233, 225, 208, 0.22)',
              padding: 12,
              boxShadow: '0 18px 42px rgba(0,0,0,0.65)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            {supportsDualEngine && (
              <div>
                <div style={{ fontSize: 11, color: 'var(--mist)', marginBottom: 6 }}>视觉引擎切换</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <button
                    type="button"
                    className={visualEngine === 'cinema-d' ? 'btn-cinnabar' : 'btn-editorial'}
                    style={{ fontSize: 11, padding: '6px 4px', justifyContent: 'center' }}
                    onClick={() => {
                      setVisualEngine('cinema-d');
                      setMenuOpen(false);
                    }}
                  >
                    <Film size={12} /> AI 画卷
                  </button>
                  <button
                    type="button"
                    className={visualEngine === '3d-ac' ? 'btn-cinnabar' : 'btn-editorial'}
                    style={{ fontSize: 11, padding: '6px 4px', justifyContent: 'center' }}
                    onClick={() => {
                      setVisualEngine('3d-ac');
                      setMenuOpen(false);
                    }}
                  >
                    <Layers size={12} /> 实时 3D
                  </button>
                </div>
              </div>
            )}

            <div>
              <div style={{ fontSize: 11, color: 'var(--mist)', marginBottom: 6 }}>渲染画质</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 5 }}>
                {(['high', 'medium', 'low'] as QualityTier[]).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    className={quality === tier ? 'btn-cinnabar' : 'btn-editorial'}
                    style={{ fontSize: 11, padding: '5px 4px', justifyContent: 'center' }}
                    onClick={() => setQuality(tier)}
                  >
                    {tier === 'high' ? '高清' : tier === 'medium' ? '均衡' : '省电'}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              <button
                type="button"
                className="btn-editorial"
                style={{ fontSize: 11, padding: '7px 6px', justifyContent: 'center' }}
                onClick={() => {
                  setPureView((v) => !v);
                  setMenuOpen(false);
                }}
              >
                {pureView ? <Eye size={13} /> : <EyeOff size={13} />} {pureView ? '恢复卡片' : '纯净赏景'}
              </button>
              <button
                type="button"
                className="btn-editorial"
                style={{ fontSize: 11, padding: '7px 6px', justifyContent: 'center' }}
                onClick={() => {
                  setMenuOpen(false);
                  setSourceModalOpen(true);
                }}
              >
                <BookOpenCheck size={13} /> 考据出处
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 顶部/底部章节快选面板 */}
      <AnimatePresence>
        {chapterPickerOpen && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            style={{
              position: 'fixed',
              left: 12,
              right: 12,
              bottom: 'calc(66px + var(--safe-bottom))',
              zIndex: 42,
              background: '#0c1012',
              border: '1px solid rgba(233, 225, 208, 0.24)',
              padding: 12,
              boxShadow: '0 20px 50px rgba(0,0,0,0.82)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span className="font-cn-serif" style={{ fontSize: 13, color: '#D9B47E', letterSpacing: '0.1em' }}>
                穿越隆回 · 六大数字空间
              </span>
              <button
                type="button"
                onClick={() => setChapterPickerOpen(false)}
                style={{ background: 'none', border: 'none', color: 'var(--mist)', cursor: 'pointer' }}
              >
                <X size={15} />
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
              {SCENES.map((s) => {
                const active = s.id === activeScene;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setActiveScene(s.id);
                      setChapterPickerOpen(false);
                      setSheetExpanded(false);
                    }}
                    style={{
                      textAlign: 'left',
                      padding: '8px 10px',
                      background: active ? 'rgba(184, 59, 50, 0.22)' : 'rgba(255, 255, 255, 0.04)',
                      border: `1px solid ${active ? s.themeColor : 'rgba(233,225,208,0.14)'}`,
                      color: '#F2EBE0',
                      cursor: 'pointer',
                    }}
                  >
                    <div className="font-cn-serif" style={{ fontSize: 13, fontWeight: 600 }}>
                      0{s.index + 1} · {s.cnTitle}
                    </div>
                    <div style={{ fontSize: 10, color: 'var(--mist)', marginTop: 2 }}>{s.locationTag}</div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 三大非遗交互工坊快选浮层 */}
      <AnimatePresence>
        {workshopPickerOpen && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            style={{
              position: 'fixed',
              left: 12,
              right: 12,
              bottom: 'calc(66px + var(--safe-bottom))',
              zIndex: 42,
              background: '#0c1012',
              border: '1px solid rgba(233, 225, 208, 0.24)',
              padding: 12,
              boxShadow: '0 20px 50px rgba(0,0,0,0.82)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span className="font-cn-serif" style={{ fontSize: 13, color: '#D9B47E' }}>
                选择非遗数字工坊
              </span>
              <button
                type="button"
                onClick={() => setWorkshopPickerOpen(false)}
                style={{ background: 'none', border: 'none', color: 'var(--mist)', cursor: 'pointer' }}
              >
                <X size={15} />
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <button
                type="button"
                className="btn-editorial"
                style={{ flexDirection: 'column', padding: '10px 6px', fontSize: 11 }}
                onClick={() => {
                  setWorkshopPickerOpen(false);
                  setActiveLab('stitch');
                }}
              >
                <Sparkles size={16} color="#E8B135" />
                <span>数字挑花</span>
              </button>
              <button
                type="button"
                className="btn-editorial"
                style={{ flexDirection: 'column', padding: '10px 6px', fontSize: 11 }}
                onClick={() => {
                  setWorkshopPickerOpen(false);
                  setActiveLab('print');
                }}
              >
                <Palette size={16} color="#CF362A" />
                <span>滩头年画</span>
              </button>
              <button
                type="button"
                className="btn-editorial"
                style={{ flexDirection: 'column', padding: '10px 6px', fontSize: 11 }}
                onClick={() => {
                  setWorkshopPickerOpen(false);
                  setActiveLab('sound');
                }}
              >
                <Waves size={16} color="#588C7E" />
                <span>山谷回声</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. 中底部可展开/收起半屏抽屉（Bottom Sheet）与 SCENE 01 峰顶横滑条 */}
      {!pureView && (
        <div
          style={{
            position: 'fixed',
            left: 0,
            right: 0,
            bottom: 'calc(56px + var(--safe-bottom))',
            zIndex: 31,
            display: 'flex',
            flexDirection: 'column',
            pointerEvents: 'none',
          }}
        >
          {/* SCENE 01 手机端专属横向峰顶胶囊条（彻底取代画面内互相遮挡的 3D 浮标） */}
          {activeScene === 'cloud-longhui' && !sheetExpanded && (
            <div
              className="mobile-scroll-x"
              style={{
                pointerEvents: 'auto',
                padding: '0 12px 8px',
              }}
            >
              {MOBILE_PEAKS.map((pk) => (
                <button
                  key={pk.label}
                  type="button"
                  onClick={() => setActiveScene(pk.target)}
                  style={{
                    flex: '0 0 auto',
                    background: 'rgba(13, 18, 20, 0.88)',
                    border: '1px solid rgba(233, 225, 208, 0.28)',
                    color: '#F2EBE0',
                    padding: '6px 11px',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontFamily: 'var(--font-serif-cn)',
                  }}
                >
                  <Mountain size={12} color="#E8C178" />
                  <span style={{ fontSize: 12, fontWeight: 600 }}>{pk.label}</span>
                  <span style={{ fontSize: 10, color: '#D9B47E' }}>{pk.sub}</span>
                </button>
              ))}
            </div>
          )}

          {/* 底部可收起/展开叙事抽屉 */}
          <section
            className="mobile-bottom-sheet"
            style={{
              pointerEvents: 'auto',
              borderLeft: `3px solid ${meta.themeColor}`,
              maxHeight: sheetExpanded ? '58dvh' : 'auto',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {/* 抽屉把手与紧凑摘要行 */}
            <div
              style={{
                padding: '8px 14px 10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <button
                type="button"
                onClick={() => setSheetExpanded((v) => !v)}
                style={{
                  flex: 1,
                  minWidth: 0,
                  textAlign: 'left',
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  color: '#F2EBE0',
                  cursor: 'pointer',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  <span style={{ fontSize: 10, color: '#D9B47E', letterSpacing: '0.06em', flexShrink: 0 }}>
                    {meta.stageLabel}
                  </span>
                  <span
                    style={{
                      fontSize: 10,
                      color: 'var(--mist)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    · {meta.locationTag}
                  </span>
                </div>
                <div
                  className="font-cn-serif"
                  style={{
                    fontSize: 16,
                    fontWeight: 600,
                    marginTop: 2,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <span>{meta.cnTitle}</span>
                  <span style={{ fontSize: 11, fontWeight: 400, color: 'var(--xuan-dim)' }}>
                    {sheetExpanded ? '收起详解' : '展开详解'}
                  </span>
                  {sheetExpanded ? <ChevronDown size={14} color="#D9B47E" /> : <ChevronUp size={14} color="#D9B47E" />}
                </div>
              </button>

              {/* 当前章一键核心操作按钮 */}
              {activeScene === 'huayao-mountain' && (
                <button
                  type="button"
                  className="btn-cinnabar"
                  style={{ fontSize: 12, padding: '7px 11px', flexShrink: 0 }}
                  onClick={() => setActiveLab('stitch')}
                >
                  <Sparkles size={13} /> 挑花
                </button>
              )}
              {activeScene === 'tantou-paper-fire' && (
                <button
                  type="button"
                  className="btn-cinnabar"
                  style={{ fontSize: 12, padding: '7px 11px', flexShrink: 0 }}
                  onClick={() => setActiveLab('print')}
                >
                  <Palette size={13} /> 印年画
                </button>
              )}
              {activeScene === 'valley-echo' && (
                <button
                  type="button"
                  className="btn-cinnabar"
                  style={{ fontSize: 12, padding: '7px 11px', flexShrink: 0 }}
                  onClick={() => setActiveLab('sound')}
                >
                  <Waves size={13} /> 调声景
                </button>
              )}
              {activeScene === 'human-longhui' && (
                <button
                  type="button"
                  className="btn-cinnabar"
                  style={{ fontSize: 12, padding: '7px 11px', flexShrink: 0 }}
                  onClick={() => openCommunityModal('guestbook')}
                >
                  <MessageSquareHeart size={13} /> 留墨
                </button>
              )}
              {(activeScene === 'cloud-longhui' || activeScene === 'weiyuan-world') && (
                <button
                  type="button"
                  className="btn-editorial"
                  style={{ fontSize: 12, padding: '7px 10px', flexShrink: 0 }}
                  onClick={() => setSheetExpanded((v) => !v)}
                >
                  <BookOpen size={13} /> {sheetExpanded ? '赏景' : '读志'}
                </button>
              )}
            </div>

            {/* 展开后的章节详情与全部专属控制 */}
            {sheetExpanded && (
              <div
                className="custom-scroll"
                style={{
                  padding: '0 14px 14px',
                  overflowY: 'auto',
                  borderTop: '1px solid rgba(233, 225, 208, 0.1)',
                }}
              >
                <p style={{ fontSize: 13, lineHeight: 1.75, color: '#E9E1D0', margin: '10px 0 12px' }}>
                  {meta.introQuote}
                </p>

                {/* 花瑶挑花纹样选择 */}
                {activeScene === 'huayao-mountain' && (
                  <div style={{ marginBottom: 12 }}>
                    <div className="mobile-scroll-x" style={{ marginBottom: 8 }}>
                      {HUAYAO_MOTIFS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          className={m.id === currentMotif.id ? 'btn-cinnabar' : 'btn-editorial'}
                          style={{ fontSize: 11, padding: '5px 10px', flexShrink: 0 }}
                          onClick={() => {
                            setSelectedMotifId(m.id);
                            soundEngine.playStitchPluck();
                          }}
                        >
                          {m.name}
                        </button>
                      ))}
                    </div>
                    <div style={{ fontSize: 12, lineHeight: 1.65, color: 'var(--xuan-dim)' }}>
                      <strong style={{ color: '#F2EBE0' }}>{currentMotif.name}</strong>：{currentMotif.meaning}
                    </div>
                  </div>
                )}

                {/* 滩头年画版目选择 */}
                {activeScene === 'tantou-paper-fire' && (
                  <div style={{ marginBottom: 12 }}>
                    <div className="mobile-scroll-x" style={{ marginBottom: 8 }}>
                      {TANTOU_PLATES.map((plate, idx) => (
                        <button
                          key={plate.id}
                          type="button"
                          className={idx === selectedTantouPlateIndex ? 'btn-cinnabar' : 'btn-editorial'}
                          style={{ fontSize: 11, padding: '5px 10px', flexShrink: 0 }}
                          onClick={() => {
                            setSelectedTantouPlateIndex(idx);
                            soundEngine.playWoodblockPress(0.5);
                          }}
                        >
                          {plate.title}
                        </button>
                      ))}
                    </div>
                    <div style={{ fontSize: 12, lineHeight: 1.65, color: 'var(--xuan-dim)' }}>
                      {currentPlate.story}
                    </div>
                  </div>
                )}

                {/* 魏源《海国图志》四卷与古今地图 */}
                {activeScene === 'weiyuan-world' && (
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                      {WEIYUAN_BOOK_PAGES.map((c, idx) => (
                        <button
                          key={c.id}
                          type="button"
                          className={idx === weiyuanPageIndex ? 'btn-cinnabar' : 'btn-editorial'}
                          style={{ flex: 1, fontSize: 11, padding: '6px 4px', justifyContent: 'center' }}
                          onClick={() => {
                            setWeiyuanPageIndex(idx);
                            soundEngine.playPageTurn();
                          }}
                        >
                          第 {idx + 1} 卷
                        </button>
                      ))}
                    </div>
                    <div style={{ fontSize: 12, lineHeight: 1.65, color: 'var(--xuan-dim)', marginBottom: 8 }}>
                      <strong style={{ color: '#E8C178' }}>{currentChapter.title}</strong>：{currentChapter.commentary}
                    </div>
                    <button
                      type="button"
                      className="btn-editorial"
                      style={{ fontSize: 11, padding: '6px 10px' }}
                      onClick={() =>
                        setWeiyuanWorldMode(weiyuanWorldMode === 'ancient' ? 'modern' : 'ancient')
                      }
                    >
                      <Globe2 size={13} />{' '}
                      {weiyuanWorldMode === 'ancient' ? '切换现代经纬地球' : '回到清代古海舆图'}
                    </button>
                  </div>
                )}

                {/* 人间隆回四季切换与高清风物画卷 */}
                {activeScene === 'human-longhui' && (
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 10 }}>
                      {SEASON_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          className={season === opt.id ? 'btn-cinnabar' : 'btn-editorial'}
                          style={{ fontSize: 11, padding: '6px 6px', justifyContent: 'center' }}
                          onClick={() => setSeason(opt.id)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <img
                      src={currentSeasonSpec.imagePath}
                      alt={currentSeasonSpec.title}
                      style={{
                        width: '100%',
                        aspectRatio: '16 / 9',
                        objectFit: 'cover',
                        display: 'block',
                        border: '1px solid rgba(233, 225, 208, 0.2)',
                        marginBottom: 8,
                      }}
                    />
                    <div style={{ fontSize: 12, lineHeight: 1.65, color: 'var(--xuan-dim)' }}>
                      <strong style={{ color: '#F2EBE0' }}>{currentSeasonSpec.title}</strong>：
                      {currentSeasonSpec.description}
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn-editorial"
                    style={{ flex: 1, fontSize: 12, justifyContent: 'center' }}
                    onClick={handleCollectScene}
                  >
                    <Bookmark size={13} /> 收藏本章记忆
                  </button>
                  <button
                    type="button"
                    className="btn-editorial"
                    style={{ flex: 1, fontSize: 12, justifyContent: 'center' }}
                    onClick={() => openCommunityModal('guestbook')}
                  >
                    <MessageSquareHeart size={13} /> 故乡留墨墙
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* 纯净赏景模式下的极小恢复按钮 */}
      {pureView && (
        <button
          type="button"
          onClick={() => setPureView(false)}
          style={{
            position: 'fixed',
            right: 12,
            bottom: 'calc(68px + var(--safe-bottom))',
            zIndex: 35,
            background: 'rgba(14, 18, 20, 0.86)',
            border: '1px solid rgba(217, 180, 126, 0.45)',
            color: '#F2EBE0',
            padding: '7px 12px',
            fontSize: 12,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            cursor: 'pointer',
          }}
        >
          <Eye size={14} /> 恢复导览
        </button>
      )}

      {/* 3. 底部单手常驻 5 Tab App 导览条 */}
      <nav
        className="mobile-tab-bar"
        aria-label="移动端主导览"
        style={{
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 36,
          display: 'grid',
          gridTemplateColumns: 'repeat(5, 1fr)',
          height: 'calc(56px + var(--safe-bottom))',
        }}
      >
        <button
          type="button"
          onClick={() => {
            setChapterPickerOpen((v) => !v);
            setWorkshopPickerOpen(false);
            setMenuOpen(false);
            setSheetExpanded(false);
          }}
          style={{
            background: 'none',
            border: 'none',
            color: chapterPickerOpen ? '#E8C178' : '#D5CEC0',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            fontSize: 10,
            cursor: 'pointer',
          }}
        >
          <Compass size={18} />
          <span>山河</span>
        </button>

        <button
          type="button"
          onClick={handleOpenSceneWorkshop}
          style={{
            background: 'none',
            border: 'none',
            color: workshopPickerOpen ? '#E8C178' : '#D5CEC0',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            fontSize: 10,
            cursor: 'pointer',
          }}
        >
          <Palette size={18} />
          <span>工坊</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setChapterPickerOpen(false);
            setWorkshopPickerOpen(false);
            setActiveLab('map');
          }}
          style={{
            background: 'none',
            border: 'none',
            color: '#D5CEC0',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            fontSize: 10,
            cursor: 'pointer',
          }}
        >
          <Map size={18} />
          <span>地图</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setChapterPickerOpen(false);
            setWorkshopPickerOpen(false);
            openCommunityModal('guestbook');
          }}
          style={{
            background: 'none',
            border: 'none',
            color: '#E8C178',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            fontSize: 10,
            cursor: 'pointer',
          }}
        >
          <MessageSquareHeart size={18} />
          <span>留墨</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setChapterPickerOpen(false);
            setWorkshopPickerOpen(false);
            setMemoryDrawerOpen(true);
          }}
          style={{
            background: 'none',
            border: 'none',
            color: '#D5CEC0',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            fontSize: 10,
            position: 'relative',
            cursor: 'pointer',
          }}
        >
          <Bookmark size={18} />
          <span>记忆{memories.length > 0 ? `(${memories.length})` : ''}</span>
        </button>
      </nav>
    </>
  );
};
