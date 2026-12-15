import { workshop } from './components/ui/WorkshopBoundary';
import { useDialogs } from './hooks/useDialogs';
import { isCloudbaseConfigured } from './lib/cloudbase';
import React, { Component, ErrorInfo, ReactNode, Suspense, lazy, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useJourneyStore } from './store/useJourneyStore';
import { setPointerNdcFast } from './store/pointerRef';
import { useMobileViewport } from './hooks/useMobileViewport';
import { SCENE_MAP } from './data/scenes';
import { soundEngine } from './audio/SoundEngine';
import { OpeningCurtain } from './components/ui/OpeningCurtain';
import { ChapterHUD } from './components/ui/ChapterHUD';
import { SceneOverlayNarratives } from './components/ui/SceneOverlayNarratives';
import { MobileShellHUD } from './components/mobile/MobileShellHUD';
import { SourceArchiveModal } from './components/ui/SourceArchiveModal';
import { WebGLFallbackView } from './components/ui/WebGLFallbackView';

// 按需代码分割懒加载重型三维舞台与五大交互实验室，压缩首屏体积
const WorldStage = lazy(() =>
  import('./components/three/WorldStage').then((m) => ({ default: m.WorldStage })),
);
const HuayaoStitchLab = workshop(
  () => import('./components/interactions/HuayaoStitchLab'),
  'HuayaoStitchLab',
);
const TantouPrintPress = workshop(
  () => import('./components/interactions/TantouPrintPress'),
  'TantouPrintPress',
);
const ValleySoundLab = workshop(
  () => import('./components/interactions/ValleySoundLab'),
  'ValleySoundLab',
);
const LonghuiSpaceTimeMap = workshop(
  () => import('./components/interactions/LonghuiSpaceTimeMap'),
  'LonghuiSpaceTimeMap',
);
const MemoryArchiveDrawer = workshop(
  () => import('./components/interactions/MemoryArchiveDrawer'),
  'MemoryArchiveDrawer',
);
const CloudCommunityModal = workshop(
  () => import('./components/interactions/CloudCommunityModal'),
  'CloudCommunityModal',
);
interface WebGLErrorBoundaryProps {
  children: ReactNode;
  onFallback: () => void;
}

interface WebGLErrorBoundaryState {
  hasError: boolean;
}

class WebGLErrorBoundary extends Component<WebGLErrorBoundaryProps, WebGLErrorBoundaryState> {
  state: WebGLErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): WebGLErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    this.props.onFallback();
  }

  render() {
    if (this.state.hasError) {
      return <WebGLFallbackView />;
    }
    return this.props.children;
  }
}

const StageLoadingVeil: React.FC<{ label?: string }> = ({ label = '正在唤醒雪峰山雾…' }) => (
  <div
    style={{
      position: 'fixed',
      inset: 0,
      zIndex: 40,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'rgba(13, 16, 18, 0.72)',
      color: '#E9E1D0',
      fontFamily: 'var(--font-serif-cn)',
      fontSize: 13,
      letterSpacing: '0.18em',
    }}
  >
    {label}
  </div>
);

export function App() {
  useDialogs();
  const hasEnteredWorld = useJourneyStore((s) => s.hasEnteredWorld);
  const activeScene = useJourneyStore((s) => s.activeScene);
  const activeLab = useJourneyStore((s) => s.activeLab);
  const setActiveLab = useJourneyStore((s) => s.setActiveLab);
  const memoryDrawerOpen = useJourneyStore((s) => s.memoryDrawerOpen);
  const setMemoryDrawerOpen = useJourneyStore((s) => s.setMemoryDrawerOpen);
  const sourceModalOpen = useJourneyStore((s) => s.sourceModalOpen);
  const setSourceModalOpen = useJourneyStore((s) => s.setSourceModalOpen);
  const communityModalOpen = useJourneyStore((s) => s.communityModalOpen);
  const closeCommunityModal = useJourneyStore((s) => s.closeCommunityModal);
  const sharedWorkIdFromUrl = useJourneyStore((s) => s.sharedWorkIdFromUrl);
  const setTotalHomecomings = useJourneyStore((s) => s.setTotalHomecomings);
  const isTransitioning = useJourneyStore((s) => s.isTransitioning);
  const { isMobile } = useMobileViewport();

  const isMuted = useJourneyStore((s) => s.isMuted);
  const masterVolume = useJourneyStore((s) => s.masterVolume);
  const ambientEnabled = useJourneyStore((s) => s.ambientEnabled);
  const sceneVolumes = useJourneyStore((s) => s.sceneVolumes);
  const pageVisible = useJourneyStore((s) => s.pageVisible);
  const setPageVisible = useJourneyStore((s) => s.setPageVisible);
  const webglFallback = useJourneyStore((s) => s.webglFallback);
  const setWebglFallback = useJourneyStore((s) => s.setWebglFallback);
  const setReducedMotion = useJourneyStore((s) => s.setReducedMotion);
  const quality = useJourneyStore((s) => s.quality);
  const adjustSceneDepth = useJourneyStore((s) => s.adjustSceneDepth);
  const stepScene = useJourneyStore((s) => s.stepScene);
  const setWeiyuanPageIndex = useJourneyStore((s) => s.setWeiyuanPageIndex);
  const toggleImmersiveView = useJourneyStore((s) => s.toggleImmersiveView);

  const lastCollectedToast = useJourneyStore((s) => s.lastCollectedToast);
  const clearToast = useJourneyStore((s) => s.clearToast);

  const wheelSwitchCooldownRef = useRef(0);

  // 1. 同步音频引擎与当前章节、全局静音及页面后台暂停状态
  useEffect(() => {
    soundEngine.syncAudioState({
      muted: isMuted,
      masterVolume,
      ambientEnabled,
      scene: activeScene,
      sceneVolume: sceneVolumes[activeScene] ?? 0.72,
      pageVisible,
    });
  }, [isMuted, masterVolume, ambientEnabled, activeScene, sceneVolumes, pageVisible]);

  // 2. 同步 CSS 动态场景主题变量
  useEffect(() => {
    const meta = SCENE_MAP[activeScene];
    document.documentElement.style.setProperty('--scene-accent', meta.themeColor);
    document.documentElement.style.setProperty('--scene-secondary', meta.secondaryColor);
  }, [activeScene]);

  // 2.5 移动端与低画质省电样式标记（自动关闭高频 backdrop-filter 与全屏混合模式）
  useEffect(() => {
    const syncPerfLite = () => {
      const lite = quality === 'low' || window.innerWidth < 768;
      document.documentElement.classList.toggle('perf-lite', lite);
    };
    syncPerfLite();
    window.addEventListener('resize', syncPerfLite, { passive: true });
    return () => {
      window.removeEventListener('resize', syncPerfLite);
      document.documentElement.classList.remove('perf-lite');
    };
  }, [quality]);

  // 2.6 空闲静默同步云端归乡人次（动态懒加载 CloudBase SDK，零首屏阻塞）
  useEffect(() => {
    if (!isCloudbaseConfigured()) return;
    const timer = window.setTimeout(() => {
      void import('./services/communityService')
        .then(async (svc) => {
          if (!svc.isCommunityCloudReady()) return;
          await svc.recordHomecomingVisit('远方故人').catch(() => null);
          const rows = await svc.fetchHomecomingStats();
          const sum = rows.reduce((acc, r) => acc + (r.visit_count || 0), 0);
          if (sum > 0) setTotalHomecomings(sum);
        })
        .catch(() => {
          // 离线或受限网络静默降级，不影响主站体验
        });
    }, 900);
    return () => window.clearTimeout(timer);
  }, [setTotalHomecomings]);

  // 3. 监听页面可见性（离开后台自动暂停渲染与声音，防止 GPU/内存泄漏）与系统减动效偏好
  useEffect(() => {
    const onVisibility = () => {
      setPageVisible(!document.hidden);
    };
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMqChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);

    document.addEventListener('visibilitychange', onVisibility);
    mq.addEventListener('change', onMqChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      mq.removeEventListener('change', onMqChange);
    };
  }, [setPageVisible, setReducedMotion]);

  // 4. 鼠标视差、触屏模拟视差、移动端陀螺仪视差（直接写入非响应式引用，零 React 重渲染）
  useEffect(() => {
    let rafPending = false;
    let nextX = 0;
    let nextY = 0;

    const flushPointer = () => {
      rafPending = false;
      setPointerNdcFast(nextX, nextY);
    };

    const schedulePointer = (nx: number, ny: number) => {
      nextX = nx;
      nextY = ny;
      if (!rafPending) {
        rafPending = true;
        window.requestAnimationFrame(flushPointer);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = -(e.clientY / window.innerHeight) * 2 + 1;
      schedulePointer(nx, ny);
    };

    const onOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma === null || e.beta === null) return;
      const nx = Math.max(-1, Math.min(1, e.gamma / 30));
      const ny = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
      schedulePointer(nx, ny);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('deviceorientation', onOrientation, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('deviceorientation', onOrientation);
    };
  }, []);

  // 5. 滚轮镜头景深推进 + 章节自然衔接 + 键盘快捷控制
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      const state = useJourneyStore.getState();
      if (
        !state.hasEnteredWorld ||
        state.activeLab !== null ||
        state.memoryDrawerOpen ||
        state.sourceModalOpen ||
        state.communityModalOpen ||
        state.sharedWorkIdFromUrl
      ) {
        return;
      }

      // 若鼠标正悬停在左侧叙事滚动面板内部且该面板可滚动，不劫持文本阅读滚动
      const targetEl = e.target as HTMLElement | null;
      if (targetEl?.closest('.custom-scroll')) {
        const scrollBox = targetEl.closest('.custom-scroll') as HTMLElement;
        if (scrollBox.scrollHeight > scrollBox.clientHeight + 4) {
          return;
        }
      }

      const dir = Math.sign(e.deltaY);
      if (dir === 0) return;

      const now = performance.now();

      // 在魏源古籍场景中，滚轮同时推动书页翻动
      if (state.activeScene === 'weiyuan-world') {
        const nextDepth = state.sceneDepthProgress + dir * 0.08;
        adjustSceneDepth(dir * 0.08);
        const mappedPage = Math.min(
          3,
          Math.max(0, Math.floor(Math.max(0, Math.min(0.99, nextDepth)) * 4)),
        );
        if (mappedPage !== state.weiyuanPageIndex) {
          setWeiyuanPageIndex(mappedPage);
          soundEngine.playPageTurn();
        }
      } else {
        adjustSceneDepth(dir * 0.075);
      }

      // 到达景深边界后再持续滚动，优雅切换相邻章节
      const updatedDepth = useJourneyStore.getState().sceneDepthProgress;
      if (now - wheelSwitchCooldownRef.current > 950) {
        if (dir > 0 && updatedDepth >= 0.99) {
          wheelSwitchCooldownRef.current = now;
          stepScene(1);
        } else if (dir < 0 && updatedDepth <= 0.01) {
          wheelSwitchCooldownRef.current = now;
          stepScene(-1);
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const state = useJourneyStore.getState();
      if (
        e.isComposing ||
        e.keyCode === 229 ||
        e.defaultPrevented ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return;
      if (
        !state.hasEnteredWorld ||
        state.activeLab ||
        state.memoryDrawerOpen ||
        state.sourceModalOpen ||
        state.communityModalOpen ||
        state.sharedWorkIdFromUrl
      ) {
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown') {
        stepScene(1);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
        stepScene(-1);
      } else if (e.key === 'h' || e.key === 'H') {
        toggleImmersiveView();
      }
    };

    let touchStartY = 0;
    let touchStartX = 0;
    let touchInScrollBox = false;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const targetEl = e.target as HTMLElement | null;
      const scrollBox = targetEl?.closest('.custom-scroll') as HTMLElement | null;
      touchInScrollBox = Boolean(scrollBox && scrollBox.scrollHeight > scrollBox.clientHeight + 4);
      touchStartY = e.touches[0].clientY;
      touchStartX = e.touches[0].clientX;
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (touchInScrollBox || e.changedTouches.length !== 1) return;
      const state = useJourneyStore.getState();
      if (
        !state.hasEnteredWorld ||
        state.activeLab !== null ||
        state.memoryDrawerOpen ||
        state.sourceModalOpen ||
        state.communityModalOpen ||
        state.sharedWorkIdFromUrl
      ) {
        return;
      }
      const dy = touchStartY - e.changedTouches[0].clientY;
      const dx = touchStartX - e.changedTouches[0].clientX;
      // 仅响应明确纵向滑动（超过 52px 且纵向位移大于横向位移）
      if (Math.abs(dy) < 52 || Math.abs(dy) < Math.abs(dx) * 1.2) return;
      const dir = dy > 0 ? 1 : -1;
      const now = performance.now();
      if (now - wheelSwitchCooldownRef.current > 650) {
        wheelSwitchCooldownRef.current = now;
        stepScene(dir);
      }
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [
    adjustSceneDepth,
    closeCommunityModal,
    setActiveLab,
    setMemoryDrawerOpen,
    setSourceModalOpen,
    setWeiyuanPageIndex,
    stepScene,
    toggleImmersiveView,
  ]);

  // 6. 自动隐藏收藏提示 Toast
  useEffect(() => {
    if (!lastCollectedToast) return;
    const t = window.setTimeout(() => clearToast(), 3200);
    return () => window.clearTimeout(t);
  }, [lastCollectedToast, clearToast]);

  return (
    <main
      style={{
        width: '100vw',
        height: '100dvh',
        minHeight: '100vh',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* 全局三维连续空间舞台（带 WebGL 异常降级保护） */}
      {webglFallback ? (
        <WebGLFallbackView />
      ) : (
        <WebGLErrorBoundary onFallback={() => setWebglFallback(true)}>
          <Suspense fallback={<StageLoadingVeil label="正在渲染雪峰山脉与云海…" />}>
            <WorldStage />
          </Suspense>
        </WebGLErrorBoundary>
      )}

      {/* 电影暗角与宣纸纤维肌理 */}
      <div className="cinema-vignette" aria-hidden="true" />
      <div className="xuan-grain-overlay" aria-hidden="true" />

      {/* 空间场景切换瞬间的轻微水墨溶解过渡幕 */}
      <AnimatePresence>
        {isTransitioning && (
          <motion.div
            key="ink-transition"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.42 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 22,
              pointerEvents: 'none',
              background: 'radial-gradient(circle at center, transparent 15%, #0d1012 95%)',
            }}
          />
        )}
      </AnimatePresence>

      {/* 电影开场帷幕 */}
      <OpeningCurtain />

      {/* 进入数字故乡后的双端自适应界面：桌面保留电影宽屏 HUD，手机自动切入竖屏专属 App 壳层 */}
      {hasEnteredWorld &&
        (isMobile ? (
          <MobileShellHUD />
        ) : (
          <>
            <ChapterHUD />
            <SceneOverlayNarratives />
          </>
        ))}

      {/* 五大按需加载原创交互实验室 + CloudBase 全栈山河留墨与云画廊 */}
      <Suspense fallback={<StageLoadingVeil label="正在展开文化交互工坊…" />}>
        {activeLab === 'stitch' && (
          <HuayaoStitchLab dismiss={() => setActiveLab(null)} onClose={() => setActiveLab(null)} />
        )}
        {activeLab === 'print' && (
          <TantouPrintPress dismiss={() => setActiveLab(null)} onClose={() => setActiveLab(null)} />
        )}
        {activeLab === 'sound' && (
          <ValleySoundLab dismiss={() => setActiveLab(null)} onClose={() => setActiveLab(null)} />
        )}
        {activeLab === 'map' && (
          <LonghuiSpaceTimeMap dismiss={() => setActiveLab(null)} onClose={() => setActiveLab(null)} />
        )}
        {memoryDrawerOpen && <MemoryArchiveDrawer dismiss={() => setMemoryDrawerOpen(false)} />}
        {(communityModalOpen || sharedWorkIdFromUrl) && (
          <CloudCommunityModal
            dismiss={() => {
              if (sharedWorkIdFromUrl) {
                useJourneyStore.getState().setSharedWorkIdFromUrl(null);
                const url = new URL(location.href);
                url.searchParams.delete('work');
                history.replaceState(history.state, '', url);
              } else closeCommunityModal();
            }}
          />
        )}
      </Suspense>

      {/* 文化资料核实出处弹窗 */}
      <SourceArchiveModal />

      {/* 记忆收藏浮动提示 */}
      <AnimatePresence>
        {lastCollectedToast && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            role="status"
            style={{
              position: 'fixed',
              top: 74,
              left: '50%',
              x: '-50%',
              zIndex: 190,
              pointerEvents: 'none',
              maxWidth: '92vw',
              padding: '9px 18px',
              background: 'rgba(20, 26, 25, 0.94)',
              border: '1px solid #D9B47E',
              color: '#F2EBE0',
              fontFamily: 'var(--font-serif-cn)',
              fontSize: 13,
              letterSpacing: '0.08em',
              boxShadow: '0 14px 36px rgba(0,0,0,0.5)',
            }}
          >
            {lastCollectedToast}
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

export default App;
