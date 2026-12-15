import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Volume2, VolumeX } from 'lucide-react';
import { useJourneyStore } from '../../store/useJourneyStore';

export const OpeningCurtain: React.FC = () => {
  const hasEnteredWorld = useJourneyStore((s) => s.hasEnteredWorld);
  const enterWorld = useJourneyStore((s) => s.enterWorld);
  const setIsMuted = useJourneyStore((s) => s.setIsMuted);
  const reducedMotion = useJourneyStore((s) => s.reducedMotion);
  const totalHomecomings = useJourneyStore((s) => s.totalHomecomings);

  const engine = useJourneyStore((s) => s.visualEngine);
  const changeEngine = useJourneyStore((s) => s.setVisualEngine);
  const fallback = useJourneyStore((s) => s.webglFallback);
  const handleEnter = (enableSound: boolean) => {
    // iOS 13+ 必须在用户点击手势内主动请求陀螺仪权限，移动端视差才能生效
    try {
      const OrientationCtor = window.DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (OrientationCtor && typeof OrientationCtor.requestPermission === 'function') {
        void OrientationCtor.requestPermission().catch(() => {});
      }
    } catch {
      // 非 iOS 或浏览器不支持时静默忽略
    }
    setIsMuted(!enableSound);
    enterWorld();
  };

  return (
    <AnimatePresence>
      {!hasEnteredWorld && (
        <motion.div
          key="opening-curtain"
          className="opening-landscape"
          initial={{ opacity: 1 }}
          exit={{
            opacity: 0,
            transition: { duration: reducedMotion ? 0.15 : 1.15, ease: [0.22, 1, 0.36, 1] },
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            justifyContent: 'center',

            textAlign: 'left',
          }}
        >
          {/* 顶部微距经纬坐标 */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.15 }}
            style={{
              fontSize: 11,
              letterSpacing: '0.28em',
              color: 'var(--mist)',
              marginBottom: 22,
              fontFamily: 'var(--font-serif-en)',
              textTransform: 'uppercase',
            }}
          >
            HUNAN　/　27° N　110° E
          </motion.div>

          {/* 朱砂篆意方印 */}
          <motion.div
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.85, delay: 0.3 }}
            className="seal-stamp"
            style={{ padding: '5px 10px', fontSize: 13, marginBottom: 24 }}
          >
            隆回 · 数字故乡
          </motion.div>

          {/* 电影主标题 */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.1, delay: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <div
              className="font-en-serif"
              style={{
                fontSize: 'clamp(15px, 2.2vw, 22px)',
                letterSpacing: '0.42em',
                color: '#D9B47E',
                marginBottom: 14,
              }}
            >
              LONGHUI
            </div>
            <h1
              className="font-cn-serif"
              style={{
                margin: 0,
                fontSize: 'clamp(42px, 7.6vw, 88px)',
                fontWeight: 600,
                letterSpacing: '0.12em',
                lineHeight: 1.15,
                color: '#EFE7D8',
                textShadow: '0 14px 48px rgba(0,0,0,0.65)',
              }}
            >
              山河有故人
            </h1>
            <div
              className="font-en-serif"
              style={{
                marginTop: 14,
                fontSize: 'clamp(13px, 1.5vw, 17px)',
                letterSpacing: '0.26em',
                color: 'rgba(233, 225, 208, 0.72)',
                fontStyle: 'italic',
              }}
            >
              Where the mountains remember
            </div>
          </motion.div>

          {/* 开篇叙事引语 */}
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.0, delay: 0.32 }}
            className="font-cn-serif"
            style={{
              maxWidth: 406,
              margin: '28px 0 36px',
              fontSize: 16,
              lineHeight: 1.9,
              color: 'var(--xuan-dim)',
              letterSpacing: '0.06em',
            }}
          >
            顺着资水走进隆回。看一针挑花怎样穿过靛蓝布面，一张年画怎样染上朱砂。等到炊烟升起，再回到河边的院子。
          </motion.p>

          {!fallback && (
            <div className="opening-mode" role="group" aria-label="画面模式">
              <button aria-pressed={engine === '3d-ac'} onClick={() => changeEngine('3d-ac')}>
                实时三维
              </button>
              <button aria-pressed={engine === 'cinema-d'} onClick={() => changeEngine('cinema-d')}>
                云海画卷 · AI 再创作
              </button>
            </div>
          )}
          {/* 入口按钮组（严格遵守首页默认静音，由用户决定是否开启环境声） */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.45 }}
            style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 14 }}
          >
            <button
              type="button"
              className="btn-cinnabar"
              style={{ padding: '13px 28px', fontSize: 14 }}
              onClick={() => handleEnter(false)}
            >
              <VolumeX size={15} /> 静谧踏入山雾
            </button>
            <button
              type="button"
              className="btn-editorial"
              style={{ padding: '13px 24px', fontSize: 14 }}
              onClick={() => handleEnter(true)}
            >
              <Volume2 size={15} /> 伴雪峰风声进入
            </button>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.94 }}
            transition={{ delay: 0.55 }}
            style={{
              marginTop: 28,
              fontSize: 11,
              color: 'var(--mist)',
              letterSpacing: '0.12em',
            }}
          >
            默认静音　·　滚轮或滑动切章
            {totalHomecomings !== null ? ` · 已有 ${totalHomecomings} 次故人归乡` : ''}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
