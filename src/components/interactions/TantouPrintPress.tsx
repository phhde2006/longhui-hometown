import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BookmarkPlus, Download, Eye, Layers, RotateCcw, Stamp, X } from 'lucide-react';
import { TANTOU_PIGMENTS, TANTOU_PLATES, TantouPlateSpec } from '../../data/tantouPrints';
import { useJourneyStore } from '../../store/useJourneyStore';
import { soundEngine } from '../../audio/SoundEngine';
import { createMemoryThumbnail } from '../../utils/canvasThumbnail';
import {
  loadAndSeparateTantouPlate,
  SeparatedWoodblockPlate,
  stampSeparatedLayer,
  WoodblockLayerId,
} from '../../utils/tantouColorSeparation';

interface PrintedImpression {
  id: string;
  plateId: string;
  layer: WoodblockLayerId;
  color: string;
  offsetX: number;
  offsetY: number;
  pressure: number;
}

const LAYER_LABELS: Array<{ id: WoodblockLayerId; name: string; desc: string }> = [
  { id: 'keyline', name: '墨线主版', desc: '老梨木“陡刀立线”定骨轮廓' },
  { id: 'primary', name: '朱砂色版', desc: '主喜庆大红色块套印' },
  { id: 'secondary', name: '雄黄暖版', desc: '金黄与暖橙吉祥装饰' },
  { id: 'accent', name: '靛青翠版', desc: '湘南靛蓝与松烟翠绿' },
  { id: 'kaillian', name: '手工开脸', desc: '桃花胭脂红晕与粉彩点睛' },
];

export const TantouPrintPress: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const addMemory = useJourneyStore((s) => s.addMemory);
  const plateIdx = useJourneyStore((s) => s.selectedTantouPlateIndex);
  const setPlateIdx = useJourneyStore((s) => s.setSelectedTantouPlateIndex);

  const [selectedLayer, setSelectedLayer] = useState<WoodblockLayerId>('keyline');
  const [pigmentColor, setPigmentColor] = useState<string>(
    TANTOU_PLATES[plateIdx]?.defaultColors.keyline || '#191614',
  );
  const [paperOffsetX, setPaperOffsetX] = useState(0);
  const [paperOffsetY, setPaperOffsetY] = useState(0);
  const [showRefOverlay, setShowRefOverlay] = useState(false);

  const [separatedPlate, setSeparatedPlate] = useState<SeparatedWoodblockPlate | null>(null);
  const [retry, setRetry] = useState(0);
  const [plateLoading, setPlateLoading] = useState(true);
  const [plateError, setPlateError] = useState<string | null>(null);

  // 真实按压物理蓄力计
  const [isPressing, setIsPressing] = useState(false);
  const [pressureLevel, setPressureLevel] = useState(0);
  const [impressions, setImpressions] = useState<PrintedImpression[]>([]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pressRafRef = useRef<number | null>(null);
  const pressureValueRef = useRef(0);
  const draggingPaperRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const activePlate: TantouPlateSpec = TANTOU_PLATES[plateIdx] || TANTOU_PLATES[0];

  // 异步载入高清年画并执行前端像素级五版雕版提取
  useEffect(() => {
    let cancelled = false;
    setSeparatedPlate(null);
    setImpressions([]);
    setIsPressing(false);
    setPressureLevel(0);
    setPlateLoading(true);
    setPlateError(null);
    loadAndSeparateTantouPlate(activePlate.imagePath, 600, 800)
      .then((res) => {
        if (!cancelled) {
          setSeparatedPlate(res);
          setPlateLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setPlateError(err instanceof Error ? err.message : '版画素材加载失败');
          setPlateLoading(false);
        }
      });
    return () => {
      cancelled = true;
      if (pressRafRef.current !== null) cancelAnimationFrame(pressRafRef.current);
    };
  }, [activePlate.imagePath, retry]);

  // 切换版层时自动推荐传统矿物颜料
  const selectLayer = (layer: WoodblockLayerId) => {
    setSelectedLayer(layer);
    const map: Record<WoodblockLayerId, string> = {
      keyline: activePlate.defaultColors.keyline,
      primary: activePlate.defaultColors.primary,
      secondary: activePlate.defaultColors.secondary,
      accent: activePlate.defaultColors.accent,
      kaillian: activePlate.defaultColors.kaillianBlush,
    };
    setPigmentColor(map[layer]);
  };

  // 重绘天应石粉竹宣纸 + 高清五版分色套印层
  const renderPressCanvas = useCallback(
    (forExport = false) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;

      // 1. 滩头手工竹宣纸 + 天应石刷粉纸底肌理
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#F5EFE1');
      grad.addColorStop(0.55, '#EFE5D1');
      grad.addColorStop(1, '#E6D8BD');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // 手工竹帘横丝纹与纤维丝
      ctx.strokeStyle = 'rgba(136, 108, 74, 0.075)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 82; i++) {
        const y = (i * 11) % h;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y + ((i % 5) - 2) * 1.5);
        ctx.stroke();
      }

      if (separatedPlate) {
        // 可选参考底图（极淡水印，方便手工精准套位）
        if (showRefOverlay && !forExport) {
          ctx.save();
          ctx.globalAlpha = 0.24;
          ctx.drawImage(separatedPlate.sourceImage, 0, 0, w, h);
          ctx.restore();
        }

        // 2. 逐层渲染已按压印制的真实分色雕版
        impressions.forEach((imp) => {
          if (imp.plateId !== activePlate.id) return;
          ctx.save();
          ctx.translate(imp.offsetX, imp.offsetY);
          stampSeparatedLayer(ctx, separatedPlate, imp.layer, imp.color, w, h, imp.pressure, false);
          ctx.restore();
        });

        // 3. 当前待压印木版的对位预览虚影
        if (!forExport) {
          ctx.save();
          ctx.translate(paperOffsetX, paperOffsetY);
          if (isPressing) {
            stampSeparatedLayer(
              ctx,
              separatedPlate,
              selectedLayer,
              pigmentColor,
              w,
              h,
              Math.max(0.35, pressureLevel),
              false,
            );
          } else {
            stampSeparatedLayer(ctx, separatedPlate, selectedLayer, pigmentColor, w, h, 0.7, true);
          }
          ctx.restore();
        }
      }

      // 套准十字对位标线（导出时自动隐藏）
      if (!forExport) {
        ctx.strokeStyle = 'rgba(184, 59, 50, 0.28)';
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(w / 2, 16);
        ctx.lineTo(w / 2, h - 16);
        ctx.moveTo(16, h / 2);
        ctx.lineTo(w - 16, h / 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 4. 传统朱砂印章（右下角避开画框）
      if (impressions.length > 0 || forExport) {
        ctx.fillStyle = '#B83B32';
        ctx.fillRect(w - 72, h - 92, 42, 42);
        ctx.strokeStyle = '#F3EBDC';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(w - 69, h - 89, 36, 36);
        ctx.fillStyle = '#F3EBDC';
        ctx.font = 'bold 13px "Noto Serif SC", serif';
        ctx.textAlign = 'center';
        ctx.fillText('滩头', w - 51, h - 73);
        ctx.fillText('印坊', w - 51, h - 57);
      }

      // 5. 导出时的诚实文化署名与数字创作标注条
      if (forExport) {
        ctx.fillStyle = 'rgba(28, 20, 17, 0.84)';
        ctx.fillRect(0, h - 30, w, 30);
        ctx.fillStyle = '#F3EBDC';
        ctx.font = '12px "Noto Serif SC", serif';
        ctx.textAlign = 'left';
        ctx.fillText(
          `LONGHUI 滩头木版印刷机 · ${activePlate.title}（AI 版画素材与前端五版分色数字拓印，致敬国家级非遗）`,
          14,
          h - 10,
        );
      }
    },
    [
      activePlate.id,
      activePlate.title,
      impressions,
      isPressing,
      paperOffsetX,
      paperOffsetY,
      pigmentColor,
      pressureLevel,
      selectedLayer,
      separatedPlate,
      showRefOverlay,
    ],
  );

  useEffect(() => {
    renderPressCanvas(false);
  }, [renderPressCanvas]);

  const startPressingBlock = () => {
    if (isPressing || !separatedPlate) return;
    setIsPressing(true);
    pressureValueRef.current = 0.25;
    setPressureLevel(0.25);

    const step = () => {
      pressureValueRef.current = Math.min(1, pressureValueRef.current + 0.032);
      setPressureLevel(pressureValueRef.current);
      if (pressureValueRef.current < 1) {
        pressRafRef.current = requestAnimationFrame(step);
      }
    };
    pressRafRef.current = requestAnimationFrame(step);
  };

  const releasePressBlock = () => {
    if (!isPressing) return;
    if (pressRafRef.current !== null) cancelAnimationFrame(pressRafRef.current);
    const finalPressure = Math.max(0.36, pressureValueRef.current);
    setIsPressing(false);
    setPressureLevel(0);

    soundEngine.playWoodblockPress(finalPressure);
    setImpressions((prev) => [
      ...prev,
      {
        id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        plateId: activePlate.id,
        layer: selectedLayer,
        color: pigmentColor,
        offsetX: paperOffsetX,
        offsetY: paperOffsetY,
        pressure: finalPressure,
      },
    ]);
  };

  const quickCompleteFullSet = () => {
    if (!separatedPlate) return;
    // 遵循滩头传统套印次序：先淡后浓、色版铺底 -> 开脸敷粉 -> 陡刀浓墨线版压轴定骨
    const seq: WoodblockLayerId[] = ['secondary', 'accent', 'primary', 'kaillian', 'keyline'];
    const colors: Record<WoodblockLayerId, string> = {
      keyline: activePlate.defaultColors.keyline,
      primary: activePlate.defaultColors.primary,
      secondary: activePlate.defaultColors.secondary,
      accent: activePlate.defaultColors.accent,
      kaillian: activePlate.defaultColors.kaillianBlush,
    };
    soundEngine.playWoodblockPress(0.95);
    setImpressions(
      seq.map((layer, idx) => ({
        id: `auto-${Date.now()}-${idx}`,
        plateId: activePlate.id,
        layer,
        color: colors[layer],
        // 保留 1~1.5px 真实手工套印微距错位韵味，主墨版精确归零
        offsetX: layer === 'keyline' ? 0 : idx % 2 === 0 ? 1.4 : -1.2,
        offsetY: layer === 'keyline' ? 0 : (idx - 2) * 0.8,
        pressure: layer === 'keyline' ? 0.96 : 0.9,
      })),
    );
  };

  const ready =
    !!separatedPlate &&
    !plateLoading &&
    impressions.length > 0 &&
    impressions.every((imp) => imp.plateId === activePlate.id);
  const handleExport = () => {
    if (!ready) return;
    renderPressCanvas(true);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    renderPressCanvas(false);
    const a = document.createElement('a');
    a.download = `longhui-tantou-print-${activePlate.id}-${Date.now()}.png`;
    a.href = url;
    a.click();
  };

  const handleCollect = () => {
    if (!ready) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderPressCanvas(true);
    const preview = createMemoryThumbnail(canvas);
    renderPressCanvas(false);
    addMemory({
      type: 'print',
      typeLabel: '滩头数字年画',
      title: `数字拓印 · ${activePlate.title}`,
      region: '隆回县滩头镇老街作坊',
      note: `共压印 ${impressions.length} 次，使用 ${new Set(impressions.map((imp) => imp.layer)).size} / 5 个版层。滩头木版年画数字体验作品。`,
      accentColor: '#C62F25',
      previewDataUrl: preview,
      isDigitalCreation: true,
    });
  };

  return (
    <div
      className="modal-backdrop"
      style={{ background: 'rgba(14, 10, 9, 0.88)', backdropFilter: 'blur(12px)' }}
      role="dialog"
      aria-modal="true"
      aria-label="滩头年画印刷机"
    >
      <div className="ink-panel custom-scroll modal-shell">
        {/* 头部 */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            marginBottom: 18,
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
              <span className="seal-stamp">交互二 · 滩头纸坊五版分色印刷台</span>
              <span style={{ fontSize: 12, color: 'var(--mist)' }}>
                高清雕版实时五色分版 · 拖拽调位 · 长按棕刷施压渗墨 · 自由重配天然颜料
              </span>
            </div>
            <h2 className="font-cn-serif" style={{ margin: 0, fontSize: 24, letterSpacing: '0.1em' }}>
              滩头木版年画印刷机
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

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 310px), 1fr))',
            gap: 24,
            alignItems: 'start',
          }}
        >
          {/* 左侧：3:4 可拖拽高清竹宣纸印刷台 */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: '100%',
                maxWidth: 460,
                aspectRatio: '3 / 4',
                position: 'relative',
                border: '2px solid rgba(198, 47, 37, 0.52)',
                boxShadow: isPressing
                  ? '0 0 38px rgba(198, 47, 37, 0.5)'
                  : '0 22px 48px rgba(0,0,0,0.58)',
                transition: 'transform 0.14s ease, box-shadow 0.2s ease',
                transform: isPressing ? 'scale(0.985)' : 'scale(1)',
                cursor: 'grab',
                touchAction: 'none',
                overflow: 'hidden',
              }}
              onPointerDown={(e) => {
                draggingPaperRef.current = {
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: paperOffsetX,
                  origY: paperOffsetY,
                };
              }}
              onPointerMove={(e) => {
                if (!draggingPaperRef.current) return;
                const dx = e.clientX - draggingPaperRef.current.startX;
                const dy = e.clientY - draggingPaperRef.current.startY;
                setPaperOffsetX(
                  Math.max(-32, Math.min(32, Math.round(draggingPaperRef.current.origX + dx * 0.55))),
                );
                setPaperOffsetY(
                  Math.max(-32, Math.min(32, Math.round(draggingPaperRef.current.origY + dy * 0.55))),
                );
              }}
              onPointerUp={() => {
                draggingPaperRef.current = null;
              }}
              onPointerLeave={() => {
                draggingPaperRef.current = null;
              }}
            >
              <canvas
                ref={canvasRef}
                className="touch-canvas"
                width={600}
                height={800}
                style={{ width: '100%', height: '100%', display: 'block' }}
              />
              {plateLoading && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'rgba(18, 14, 12, 0.72)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#EFE5D1',
                    fontSize: 13,
                  }}
                >
                  正在提取老梨木五色分版雕纹…
                </div>
              )}
              {plateError && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'rgba(28, 14, 14, 0.85)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#f29c8e',
                    padding: 18,
                    fontSize: 13,
                  }}
                >
                  {plateError}
                  <button type="button" className="btn-editorial" onClick={() => setRetry((v) => v + 1)}>
                    重试
                  </button>
                </div>
              )}
            </div>

            {!ready && !plateLoading && !plateError && (
              <small role="status">请先压印一版，或一键完成五版，再导出或收藏。</small>
            )}
            <div
              style={{ width: '100%', maxWidth: 460, display: 'flex', flexDirection: 'column', gap: 8 }}
            >
              <button
                type="button"
                className="btn-cinnabar"
                disabled={plateLoading || !separatedPlate}
                style={{ width: '100%', justifyContent: 'center', padding: '14px 18px', fontSize: 14 }}
                onKeyDown={(e) => {
                  if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                    e.preventDefault();
                    startPressingBlock();
                  }
                }}
                onKeyUp={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    releasePressBlock();
                  }
                }}
                onPointerDown={startPressingBlock}
                onPointerUp={releasePressBlock}
                onPointerLeave={releasePressBlock}
              >
                <Stamp size={16} />
                {isPressing
                  ? `棕刷施压浸透竹纸中… ${Math.round(pressureLevel * 100)}%（松开起版）`
                  : `按住此处压印「${LAYER_LABELS.find((l) => l.id === selectedLayer)?.name}」`}
              </button>

              <div style={{ height: 6, background: 'rgba(233,225,208,0.12)', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${Math.round(pressureLevel * 100)}%`,
                    height: '100%',
                    background: 'linear-gradient(90deg, #DF9227, #C62F25)',
                    transition: isPressing ? 'none' : 'width 0.2s ease',
                  }}
                />
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: 12,
                  color: 'var(--mist)',
                }}
              >
                <span>
                  拖拽宣纸套准偏移：X {paperOffsetX}px / Y {paperOffsetY}px
                </span>
                <span>已套印：{impressions.length} 次</span>
              </div>
            </div>
          </div>

          {/* 右侧：选木版、分色套版、矿物颜料、一键全套与诚实署名 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* 1. 选择年画木版题材 */}
            <div>
              <div
                style={{ fontSize: 12, color: 'var(--gold)', letterSpacing: '0.12em', marginBottom: 8 }}
              >
                01 / 选择滩头传统年画版目（支持实时五版像素分色）
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                {TANTOU_PLATES.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPlateIdx(idx);
                      setImpressions([]);
                      setPaperOffsetX(0);
                      setPaperOffsetY(0);
                      setSelectedLayer('keyline');
                      setPigmentColor(p.defaultColors.keyline);
                    }}
                    style={{
                      textAlign: 'left',
                      padding: '8px 10px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      border: plateIdx === idx ? '1px solid #C62F25' : '1px solid rgba(233,225,208,0.18)',
                      background: plateIdx === idx ? 'rgba(198,47,37,0.18)' : 'rgba(255,255,255,0.03)',
                      color: 'var(--xuan)',
                      cursor: 'pointer',
                    }}
                  >
                    <img
                      src={p.imagePath}
                      alt={p.title}
                      style={{
                        width: 36,
                        height: 48,
                        objectFit: 'cover',
                        border: '1px solid rgba(233,225,208,0.28)',
                        flexShrink: 0,
                      }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div className="font-cn-serif" style={{ fontSize: 13.5, fontWeight: 600 }}>
                        {p.title}
                      </div>
                      <div style={{ fontSize: 10.5, color: 'var(--mist)', marginTop: 2 }}>
                        {p.category}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
              <div
                style={{
                  marginTop: 10,
                  padding: '10px 12px',
                  background: 'rgba(233,225,208,0.05)',
                  borderLeft: '2px solid #C62F25',
                  fontSize: 12,
                  lineHeight: 1.65,
                  color: 'var(--xuan-dim)',
                }}
              >
                <div>{activePlate.story}</div>
                <div style={{ fontSize: 11, color: 'var(--mist)', marginTop: 5 }}>
                  {activePlate.visualAttribution}
                </div>
              </div>
            </div>

            {/* 2. 选择分色木版顺序 */}
            <div>
              <div
                style={{ fontSize: 12, color: 'var(--gold)', letterSpacing: '0.12em', marginBottom: 8 }}
              >
                02 / 选择套色木版（可按传统“先色后墨”或自由创排）
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 120px), 1fr))',
                  gap: 6,
                }}
              >
                {LAYER_LABELS.map((l) => {
                  const printed = impressions.some(
                    (i) => i.plateId === activePlate.id && i.layer === l.id,
                  );
                  const active = selectedLayer === l.id;
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => selectLayer(l.id)}
                      style={{
                        textAlign: 'left',
                        padding: '8px 10px',
                        border: active ? '1px solid var(--gold)' : '1px solid rgba(233,225,208,0.18)',
                        background: active ? 'rgba(212,170,106,0.16)' : 'rgba(255,255,255,0.02)',
                        color: 'var(--xuan)',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 600 }}>
                        {l.name} {printed ? '✓' : ''}
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--mist)', marginTop: 2 }}>{l.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. 选择矿物颜料 */}
            <div>
              <div
                style={{ fontSize: 12, color: 'var(--gold)', letterSpacing: '0.12em', marginBottom: 8 }}
              >
                03 / 调配天然矿物与植物颜料（支持给任意色版创意改色）
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                {TANTOU_PIGMENTS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPigmentColor(p.hex)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '5px 10px',
                      border:
                        pigmentColor === p.hex ? '1px solid #fff' : '1px solid rgba(233,225,208,0.2)',
                      background: 'rgba(18,16,15,0.8)',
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
                        background: p.hex,
                        border: '1px solid rgba(255,255,255,0.45)',
                      }}
                    />
                    {p.name.split('（')[0]}
                  </button>
                ))}
              </div>
            </div>

            {/* 4. 快捷操作与导出 */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 4 }}>
              <button
                type="button"
                className="btn-editorial"
                onClick={quickCompleteFullSet}
                disabled={plateLoading || !separatedPlate}
              >
                <Layers size={14} /> 一键完成五版传统套印
              </button>
              <button
                type="button"
                className="btn-editorial"
                onClick={() => setShowRefOverlay((v) => !v)}
              >
                <Eye size={14} /> {showRefOverlay ? '隐藏对位底稿' : '透视参考底稿'}
              </button>
              <button
                type="button"
                className="btn-editorial"
                onClick={() => {
                  setImpressions([]);
                  setPaperOffsetX(0);
                  setPaperOffsetY(0);
                }}
              >
                <RotateCcw size={14} /> 换一张新竹纸
              </button>
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 10,
                paddingTop: 6,
                borderTop: '1px solid rgba(233,225,208,0.12)',
              }}
            >
              <button type="button" className="btn-cinnabar" disabled={!ready} onClick={handleExport}>
                <Download size={15} /> 导出高清数字滩头年画 PNG
              </button>
              <button type="button" className="btn-editorial" disabled={!ready} onClick={handleCollect}>
                <BookmarkPlus size={15} /> 收入「我的隆回记忆」
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
