import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, BookmarkPlus, RotateCcw, Sparkles, X, Grid, Undo2 } from 'lucide-react';
import { HUAYAO_CLOTHS, HUAYAO_MOTIFS, HUAYAO_THREADS } from '../../data/huayaoMotifs';
import { useJourneyStore } from '../../store/useJourneyStore';
import { soundEngine } from '../../audio/SoundEngine';
import { createMemoryThumbnail } from '../../utils/canvasThumbnail';

type StitchStyle = 'cross' | 'dash' | 'star';
type SymmetryMode = 'quad' | 'mirror-x' | 'free';

const GRID = 15;

const SLOT_DEFAULT_COLORS: Record<number, string> = {
  1: HUAYAO_THREADS[0].hex,
  2: HUAYAO_THREADS[1].hex,
  3: HUAYAO_THREADS[2].hex,
  4: HUAYAO_THREADS[3].hex,
};

export const HuayaoStitchLab: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const selectedMotifId = useJourneyStore((s) => s.selectedMotifId);
  const setSelectedMotifId = useJourneyStore((s) => s.setSelectedMotifId);
  const addMemory = useJourneyStore((s) => s.addMemory);

  const [clothIdx, setClothIdx] = useState(0);
  const [threadColor, setThreadColor] = useState<string>(HUAYAO_THREADS[0].hex);
  const [stitchStyle, setStitchStyle] = useState<StitchStyle>('cross');
  const [symmetry, setSymmetry] = useState<SymmetryMode>('quad');
  const [tileRepeat, setTileRepeat] = useState<1 | 2 | 3>(1);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [zoomScale, setZoomScale] = useState(1);
  const [eraseMode, setEraseMode] = useState(false);

  // 15x15 针脚色值映射表
  const [gridMap, setGridMap] = useState<Record<string, string>>({});
  const [history, setHistory] = useState<Array<Record<string, string>>>([]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);

  const activeMotif =
    HUAYAO_MOTIFS.find((m) => m.id === selectedMotifId) || HUAYAO_MOTIFS[0];

  const loadMotifIntoGrid = useCallback((motifId: string) => {
    const motif = HUAYAO_MOTIFS.find((m) => m.id === motifId) || HUAYAO_MOTIFS[0];
    const next: Record<string, string> = {};
    for (const [r, c, slot] of motif.generateCells()) {
      next[`${r},${c}`] = SLOT_DEFAULT_COLORS[slot] || HUAYAO_THREADS[0].hex;
    }
    setGridMap(next);
    setHistory([]);
  }, []);

  useEffect(() => {
    loadMotifIntoGrid(selectedMotifId);
  }, [selectedMotifId, loadMotifIntoGrid]);

  // 键盘快捷键：Z 撤销 / R 旋转 15° / C 清空
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key.toLowerCase() === 'z') {
        setHistory((prev) => {
          if (prev.length === 0) return prev;
          const last = prev[prev.length - 1];
          setGridMap(last);
          return prev.slice(0, -1);
        });
      } else if (e.key.toLowerCase() === 'r') {
        setRotationDeg((d) => (d + 15) % 360);
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  // 绘制高精细花瑶清纱挑花画布
  const drawCanvas = useCallback(
    (includeExportWatermark = false) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const size = canvas.width;
      const cloth = HUAYAO_CLOTHS[clothIdx];

      // 1. 粗纱土布底色 + 经纬织纹
      ctx.fillStyle = cloth.hex;
      ctx.fillRect(0, 0, size, size);

      ctx.strokeStyle = cloth.gridLine;
      ctx.lineWidth = 1;
      for (let i = 0; i < size; i += 6) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(size, i);
        ctx.stroke();
      }

      // 传统筒裙上下大红包边装饰
      ctx.fillStyle = 'rgba(184, 59, 50, 0.85)';
      ctx.fillRect(0, 0, size, 12);
      ctx.fillRect(0, size - 12, size, 12);

      // 2. 旋转、缩放与满地连纹渲染
      ctx.save();
      ctx.translate(size / 2, size / 2);
      ctx.rotate((rotationDeg * Math.PI) / 180);
      ctx.scale(zoomScale, zoomScale);

      const boardSize = size - 68;
      const tileSize = boardSize / tileRepeat;
      const cellSize = tileSize / GRID;

      // 经纬数纱辅助微格
      ctx.strokeStyle =
        clothIdx === 2 ? 'rgba(24,34,48,0.12)' : 'rgba(233,225,208,0.08)';
      ctx.lineWidth = 0.75;
      for (let tr = 0; tr < tileRepeat; tr++) {
        for (let tc = 0; tc < tileRepeat; tc++) {
          const ox = -boardSize / 2 + tc * tileSize;
          const oy = -boardSize / 2 + tr * tileSize;

          if (tileRepeat === 1) {
            for (let g = 0; g <= GRID; g++) {
              ctx.beginPath();
              ctx.moveTo(ox + g * cellSize, oy);
              ctx.lineTo(ox + g * cellSize, oy + tileSize);
              ctx.stroke();
              ctx.beginPath();
              ctx.moveTo(ox, oy + g * cellSize);
              ctx.lineTo(ox + tileSize, oy + g * cellSize);
              ctx.stroke();
            }
          }

          // 绘制每一个挑花针脚
          Object.entries(gridMap).forEach(([key, color]) => {
            const [rStr, cStr] = key.split(',');
            const r = Number(rStr);
            const c = Number(cStr);
            const cx = ox + c * cellSize;
            const cy = oy + r * cellSize;
            const pad = cellSize * 0.14;

            ctx.strokeStyle = color;
            ctx.lineCap = 'round';
            ctx.lineWidth = Math.max(2, cellSize * 0.17);

            // 轻微丝线投影增加织物立体感
            ctx.shadowColor = 'rgba(0,0,0,0.35)';
            ctx.shadowBlur = 2;

            if (stitchStyle === 'cross' || stitchStyle === 'star') {
              ctx.beginPath();
              ctx.moveTo(cx + pad, cy + pad);
              ctx.lineTo(cx + cellSize - pad, cy + cellSize - pad);
              ctx.moveTo(cx + cellSize - pad, cy + pad);
              ctx.lineTo(cx + pad, cy + cellSize - pad);
              ctx.stroke();
            }
            if (stitchStyle === 'dash') {
              // 花瑶背面规整一字针迹
              ctx.beginPath();
              ctx.moveTo(cx + pad * 0.7, cy + cellSize * 0.35);
              ctx.lineTo(cx + cellSize - pad * 0.7, cy + cellSize * 0.35);
              ctx.moveTo(cx + pad * 0.7, cy + cellSize * 0.68);
              ctx.lineTo(cx + cellSize - pad * 0.7, cy + cellSize * 0.68);
              ctx.stroke();
            }
            if (stitchStyle === 'star') {
              ctx.lineWidth = Math.max(1.4, cellSize * 0.11);
              ctx.beginPath();
              ctx.moveTo(cx + cellSize / 2, cy + pad * 0.6);
              ctx.lineTo(cx + cellSize / 2, cy + cellSize - pad * 0.6);
              ctx.moveTo(cx + pad * 0.6, cy + cellSize / 2);
              ctx.lineTo(cx + cellSize - pad * 0.6, cy + cellSize / 2);
              ctx.stroke();
            }
            ctx.shadowBlur = 0;
          });
        }
      }
      ctx.restore();

      if (includeExportWatermark) {
        ctx.fillStyle = 'rgba(15, 18, 20, 0.76)';
        ctx.fillRect(0, size - 44, size, 32);
        ctx.fillStyle = '#E9E1D0';
        ctx.font = '13px "Noto Serif SC", serif';
        ctx.fillText(
          `LONGHUI 数字挑花创作 · 纹样灵感：${activeMotif.name}（数字艺术创作，非传统手工原作）`,
          16,
          size - 24,
        );
      }
    },
    [clothIdx, gridMap, rotationDeg, stitchStyle, tileRepeat, zoomScale, activeMotif.name],
  );

  useEffect(() => {
    drawCanvas(false);
  }, [drawCanvas]);

  const applyStitchAtClientPoint = (clientX: number, clientY: number, pushHistory: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const px = (clientX - rect.left) * scaleX;
    const py = (clientY - rect.top) * scaleY;

    // 逆变换旋转与缩放，精准落针到网格坐标
    const cx = px - canvas.width / 2;
    const cy = py - canvas.height / 2;
    const rad = (-rotationDeg * Math.PI) / 180;
    const ux = (cx * Math.cos(rad) - cy * Math.sin(rad)) / zoomScale;
    const uy = (cx * Math.sin(rad) + cy * Math.cos(rad)) / zoomScale;

    const boardSize = canvas.width - 68;
    const tileSize = boardSize / tileRepeat;
    const cellSize = tileSize / GRID;

    const localX = ((ux + boardSize / 2) % tileSize + tileSize) % tileSize;
    const localY = ((uy + boardSize / 2) % tileSize + tileSize) % tileSize;

    const col = Math.floor(localX / cellSize);
    const row = Math.floor(localY / cellSize);
    if (row < 0 || row >= GRID || col < 0 || col >= GRID) return;

    const targets: Array<[number, number]> = [[row, col]];
    if (symmetry === 'mirror-x' || symmetry === 'quad') {
      targets.push([row, GRID - 1 - col]);
    }
    if (symmetry === 'quad') {
      targets.push([GRID - 1 - row, col], [GRID - 1 - row, GRID - 1 - col]);
    }

    setGridMap((prev) => {
      if (pushHistory) {
        setHistory((h) => [...h.slice(-15), { ...prev }]);
      }
      const next = { ...prev };
      for (const [tr, tc] of targets) {
        const key = `${tr},${tc}`;
        if (eraseMode) {
          delete next[key];
        } else {
          next[key] = threadColor;
        }
      }
      return next;
    });
    soundEngine.playStitchPluck(row + col);
  };

  const handleExportPng = () => {
    drawCanvas(true);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    drawCanvas(false);
    const link = document.createElement('a');
    link.download = `longhui-huayao-stitch-${Date.now()}.png`;
    link.href = url;
    link.click();
  };

  const handleCollectMemory = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawCanvas(false);
    const preview = createMemoryThumbnail(canvas);
    addMemory({
      type: 'stitch',
      typeLabel: '花瑶数字挑花',
      title: `数字挑花 · ${activeMotif.name}`,
      region: '虎形山瑶族乡 · 崇木凼村',
      note: `以清纱数针法创作 ${Object.keys(gridMap).length * tileRepeat * tileRepeat} 针数字纹样（原创数字作品，致敬花瑶非遗）。`,
      accentColor: '#CF362A',
      previewDataUrl: preview,
      isDigitalCreation: true,
    });
  };

  const totalStitches = Object.keys(gridMap).length * tileRepeat * tileRepeat;

  return (
    <div
      className="modal-backdrop"
      style={{ background: 'rgba(9, 12, 15, 0.86)', backdropFilter: 'blur(12px)' }}
      role="dialog"
      aria-modal="true"
      aria-label="数字挑花实验室"
    >
      <div
        className="ink-panel custom-scroll modal-shell"
        style={{ display: 'grid', gap: 20 }}
      >
        {/* 顶栏 */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <span className="seal-stamp">交互一 · 虎形山非遗实验</span>
              <span style={{ fontSize: 12, color: 'var(--mist)', letterSpacing: '0.08em' }}>
                原创数字创作 · 不冒充传统手工实品
              </span>
            </div>
            <h2 className="font-cn-serif" style={{ margin: 0, fontSize: 24, letterSpacing: '0.1em' }}>
              花瑶数字挑花实验室
            </h2>
          </div>
          <button
            type="button"
            data-dismiss onClick={onClose}
            className="btn-editorial"
            aria-label="关闭挑花实验室"
            style={{ padding: '8px 12px' }}
          >
            <X size={16} /> 关闭
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
            gap: 24,
            alignItems: 'start',
          }}
        >
          {/* 左侧：实时 Canvas 绣绷区 */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: '100%',
                maxWidth: 520,
                aspectRatio: '1 / 1',
                border: '1px solid rgba(233,225,208,0.28)',
                position: 'relative',
                touchAction: 'none',
                cursor: eraseMode ? 'cell' : 'crosshair',
              }}
            >
              <canvas
                ref={canvasRef}
                className="touch-canvas"
                width={560}
                height={560}
                style={{ width: '100%', height: '100%', display: 'block' }}
                onPointerDown={(e) => {
                  isDrawingRef.current = true;
                  applyStitchAtClientPoint(e.clientX, e.clientY, true);
                }}
                onPointerMove={(e) => {
                  if (!isDrawingRef.current) return;
                  applyStitchAtClientPoint(e.clientX, e.clientY, false);
                }}
                onPointerUp={() => {
                  isDrawingRef.current = false;
                }}
                onPointerLeave={() => {
                  isDrawingRef.current = false;
                }}
              />
            </div>

            <div
              style={{
                width: '100%',
                maxWidth: 520,
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 12,
                color: 'var(--mist)',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <span>点击或拖拽土布落针 · 快捷键 Z 撤销 / R 旋转</span>
              <span style={{ color: 'var(--gold)' }}>
                当前有效针脚：{totalStitches} 针（传统筒裙逾 250,000 针）
              </span>
            </div>
          </div>

          {/* 右侧：纹样考据与参数台 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* 1. 选择传统花瑶纹样基底 */}
            <div>
              <div style={{ fontSize: 12, color: 'var(--gold)', letterSpacing: '0.12em', marginBottom: 8 }}>
                01 / 选择花瑶传统纹样母题
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                {HUAYAO_MOTIFS.map((m) => {
                  const active = m.id === selectedMotifId;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setSelectedMotifId(m.id);
                        soundEngine.playStitchPluck(3);
                      }}
                      style={{
                        textAlign: 'left',
                        padding: '9px 12px',
                        border: active
                          ? '1px solid #E8B135'
                          : '1px solid rgba(233,225,208,0.18)',
                        background: active
                          ? 'rgba(232,177,53,0.14)'
                          : 'rgba(255,255,255,0.03)',
                        color: 'var(--xuan)',
                        cursor: 'pointer',
                      }}
                    >
                      <div className="font-cn-serif" style={{ fontSize: 13, fontWeight: 600 }}>
                        {m.name}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--mist)', marginTop: 2 }}>
                        {m.yaoName || m.category}
                      </div>
                    </button>
                  );
                })}
              </div>
              <div
                style={{
                  marginTop: 10,
                  padding: '10px 12px',
                  background: 'rgba(233,225,208,0.05)',
                  borderLeft: '2px solid var(--cinnabar)',
                  fontSize: 12,
                  lineHeight: 1.65,
                  color: 'var(--xuan-dim)',
                }}
              >
                <strong style={{ color: 'var(--xuan)' }}>纹样寓意：</strong>
                {activeMotif.meaning} {activeMotif.originNote}
              </div>
            </div>

            {/* 2. 丝线颜色与底布 */}
            <div>
              <div style={{ fontSize: 12, color: 'var(--gold)', letterSpacing: '0.12em', marginBottom: 8 }}>
                02 / 选择丝线色与粗纱土布
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                {HUAYAO_THREADS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    title={t.name}
                    onClick={() => {
                      setEraseMode(false);
                      setThreadColor(t.hex);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '5px 10px',
                      border:
                        !eraseMode && threadColor === t.hex
                          ? '1px solid #fff'
                          : '1px solid rgba(233,225,208,0.2)',
                      background: 'rgba(20,24,28,0.75)',
                      color: 'var(--xuan)',
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: '50%',
                        background: t.hex,
                        border: '1px solid rgba(255,255,255,0.4)',
                      }}
                    />
                    {t.name.split('（')[0]}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setEraseMode((v) => !v)}
                  style={{
                    padding: '5px 10px',
                    border: eraseMode ? '1px solid #E8B135' : '1px solid rgba(233,225,208,0.2)',
                    background: eraseMode ? 'rgba(232,177,53,0.2)' : 'transparent',
                    color: 'var(--xuan)',
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  拆针橡皮
                </button>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {HUAYAO_CLOTHS.map((c, idx) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setClothIdx(idx)}
                    style={{
                      padding: '5px 10px',
                      fontSize: 11,
                      border:
                        clothIdx === idx ? '1px solid var(--xuan)' : '1px solid rgba(233,225,208,0.18)',
                      background: c.hex,
                      color: idx === 2 ? '#16181a' : '#E9E1D0',
                      cursor: 'pointer',
                    }}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </div>

            {/* 3. 针法、对称轴与排列 */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <div style={{ fontSize: 11, color: 'var(--mist)', marginBottom: 6 }}>针脚工艺</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {(
                    [
                      ['cross', '清纱十字'],
                      ['dash', '背面一字'],
                      ['star', '双星繁针'],
                    ] as Array<[StitchStyle, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setStitchStyle(id)}
                      style={{
                        flex: 1,
                        padding: '6px 4px',
                        fontSize: 11,
                        border:
                          stitchStyle === id
                            ? '1px solid var(--gold)'
                            : '1px solid rgba(233,225,208,0.2)',
                        background:
                          stitchStyle === id ? 'rgba(212,170,106,0.16)' : 'transparent',
                        color: 'var(--xuan)',
                        cursor: 'pointer',
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 11, color: 'var(--mist)', marginBottom: 6 }}>对称法则</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {(
                    [
                      ['quad', '四向对称'],
                      ['mirror-x', '左右对称'],
                      ['free', '自由单针'],
                    ] as Array<[SymmetryMode, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSymmetry(id)}
                      style={{
                        flex: 1,
                        padding: '6px 4px',
                        fontSize: 11,
                        border:
                          symmetry === id
                            ? '1px solid var(--gold)'
                            : '1px solid rgba(233,225,208,0.2)',
                        background:
                          symmetry === id ? 'rgba(212,170,106,0.16)' : 'transparent',
                        color: 'var(--xuan)',
                        cursor: 'pointer',
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 4. 排列、旋转与缩放 */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
              <div>
                <div style={{ fontSize: 11, color: 'var(--mist)', marginBottom: 4 }}>
                  <Grid size={11} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  纹样排列
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  {([1, 2, 3] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setTileRepeat(n)}
                      style={{
                        flex: 1,
                        padding: '5px 0',
                        fontSize: 11,
                        border:
                          tileRepeat === n
                            ? '1px solid var(--xuan)'
                            : '1px solid rgba(233,225,208,0.2)',
                        background: tileRepeat === n ? 'rgba(233,225,208,0.14)' : 'transparent',
                        color: 'var(--xuan)',
                        cursor: 'pointer',
                      }}
                    >
                      {n}×{n}
                    </button>
                  ))}
                </div>
              </div>

              <label style={{ fontSize: 11, color: 'var(--mist)' }}>
                旋转角度：{rotationDeg}°
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={15}
                  value={rotationDeg}
                  onChange={(e) => setRotationDeg(Number(e.target.value))}
                  style={{ width: '100%', accentColor: '#D4AA6A', marginTop: 6 }}
                />
              </label>

              <label style={{ fontSize: 11, color: 'var(--mist)' }}>
                缩放倍率：{zoomScale.toFixed(2)}×
                <input
                  type="range"
                  min={0.7}
                  max={1.45}
                  step={0.05}
                  value={zoomScale}
                  onChange={(e) => setZoomScale(Number(e.target.value))}
                  style={{ width: '100%', accentColor: '#D4AA6A', marginTop: 6 }}
                />
              </label>
            </div>

            {/* 操作工具栏 */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 6 }}>
              <button
                type="button"
                className="btn-editorial"
                onClick={() => {
                  if (history.length === 0) return;
                  setGridMap(history[history.length - 1]);
                  setHistory((h) => h.slice(0, -1));
                }}
              >
                <Undo2 size={14} /> 撤销
              </button>
              <button
                type="button"
                className="btn-editorial"
                onClick={() => {
                  setHistory((h) => [...h.slice(-15), { ...gridMap }]);
                  setGridMap({});
                }}
              >
                <RotateCcw size={14} /> 清空布面
              </button>
              <button
                type="button"
                className="btn-editorial"
                onClick={() => {
                  const next: Record<string, string> = {};
                  const palette = HUAYAO_THREADS.map((t) => t.hex);
                  for (let r = 0; r <= 7; r++) {
                    for (let c = 0; c <= 7; c++) {
                      if (Math.random() < 0.36) {
                        const col = palette[Math.floor(Math.random() * 4)];
                        next[`${r},${c}`] = col;
                        next[`${r},${GRID - 1 - c}`] = col;
                        next[`${GRID - 1 - r},${c}`] = col;
                        next[`${GRID - 1 - r},${GRID - 1 - c}`] = col;
                      }
                    }
                  }
                  setHistory((h) => [...h.slice(-15), { ...gridMap }]);
                  setGridMap(next);
                  soundEngine.playStitchPluck(5);
                }}
              >
                <Sparkles size={14} /> 灵感随机织
              </button>
            </div>

            {/* 导出与收藏 */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, borderTop: '1px solid rgba(233,225,208,0.12)', paddingTop: 14 }}>
              <button type="button" className="btn-cinnabar" onClick={handleExportPng}>
                <Download size={15} /> 导出数字挑花 PNG
              </button>
              <button type="button" className="btn-editorial" onClick={handleCollectMemory}>
                <BookmarkPlus size={15} /> 收入「我的隆回记忆」
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
