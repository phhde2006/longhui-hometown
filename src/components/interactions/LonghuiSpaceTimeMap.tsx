import React, { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import './maplibre-theme.css';
import { BookmarkPlus, Compass, ExternalLink, MapPin, Navigation, X } from 'lucide-react';
import {
  LONGHUI_GEOJSON_BOUNDARY,
  LONGHUI_GEOJSON_ELEVATION_BANDS,
  LONGHUI_GEOJSON_RIVERS,
  LONGHUI_LOCATIONS,
  LonghuiLocation,
} from '../../data/mapLocations';
import { useJourneyStore } from '../../store/useJourneyStore';

const CATEGORY_COLORS: Record<LonghuiLocation['category'], string> = {
  花瑶文化: '#CF362A',
  滩头非遗: '#E0982C',
  魏源与人文: '#C59A5B',
  雪峰山水: '#588C7E',
  人间物产: '#7FB069',
  交通门户: '#62A8D4',
};

const CATEGORIES: Array<'全部' | LonghuiLocation['category']> = [
  '全部',
  '花瑶文化',
  '滩头非遗',
  '魏源与人文',
  '雪峰山水',
  '人间物产',
  '交通门户',
];

export const LonghuiSpaceTimeMap: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const setActiveScene = useJourneyStore((s) => s.setActiveScene);
  const addMemory = useJourneyStore((s) => s.addMemory);
  const webglFallback = useJourneyStore((s) => s.webglFallback);

  const [categoryFilter, setCategoryFilter] = useState<'全部' | LonghuiLocation['category']>('全部');
  const [selectedLoc, setSelectedLoc] = useState<LonghuiLocation>(LONGHUI_LOCATIONS[0]);
  const [mapFailed, setMapFailed] = useState(webglFallback);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  const filteredLocations = useMemo(
    () =>
      categoryFilter === '全部'
        ? LONGHUI_LOCATIONS
        : LONGHUI_LOCATIONS.filter((l) => l.category === categoryFilter),
    [categoryFilter],
  );

  // 初始化 MapLibre GL JS（纯离线安全水墨地形矢量样式，零外部秘钥失效风险）
  useEffect(() => {
    if (mapFailed || !mapContainerRef.current) return;

    try {
      const map = new maplibregl.Map({
        container: mapContainerRef.current,
        center: [110.94, 27.31],
        zoom: 9.6,
        minZoom: 8.2,
        maxZoom: 13.5,
        attributionControl: false,
        style: {
          version: 8,
          sources: {
            'longhui-boundary': { type: 'geojson', data: LONGHUI_GEOJSON_BOUNDARY },
            'xuefeng-highland': { type: 'geojson', data: LONGHUI_GEOJSON_ELEVATION_BANDS },
            'longhui-rivers': { type: 'geojson', data: LONGHUI_GEOJSON_RIVERS },
          },
          layers: [
            {
              id: 'bg-ink',
              type: 'background',
              paint: { 'background-color': '#12181a' },
            },
            {
              id: 'county-fill',
              type: 'fill',
              source: 'longhui-boundary',
              paint: {
                'fill-color': '#1e2c28',
                'fill-opacity': 0.85,
              },
            },
            {
              id: 'highland-fill',
              type: 'fill',
              source: 'xuefeng-highland',
              paint: {
                'fill-color': '#314c42',
                'fill-opacity': 0.72,
              },
            },
            {
              id: 'county-outline',
              type: 'line',
              source: 'longhui-boundary',
              paint: {
                'line-color': '#d4aa6a',
                'line-width': 2,
                'line-dasharray': [3, 2],
              },
            },
            {
              id: 'rivers-glow',
              type: 'line',
              source: 'longhui-rivers',
              paint: {
                'line-color': '#5ca2b8',
                'line-width': 3.5,
                'line-opacity': 0.72,
              },
            },
          ],
        },
      });

      map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');
      map.on('error', () => {
        setMapFailed(true);
      });

      mapInstanceRef.current = map;
      return () => {
        markersRef.current.forEach((m) => m.remove());
        markersRef.current = [];
        map.remove();
        mapInstanceRef.current = null;
      };
    } catch {
      setMapFailed(true);
    }
  }, [mapFailed]);

  // 同步可点击标记点
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || mapFailed) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    filteredLocations.forEach((loc) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.setAttribute('aria-label', loc.name);
      const isSelected = loc.id === selectedLoc.id;
      const color = CATEGORY_COLORS[loc.category];
      el.style.cssText = `
        display: flex; align-items: center; gap: 5px;
        padding: 4px 9px;
        background: ${isSelected ? color : 'rgba(16, 22, 24, 0.88)'};
        color: #F2EBE0;
        border: 1.5px solid ${isSelected ? '#FFF' : color};
        font-family: "Noto Serif SC", serif;
        font-size: 11px;
        letter-spacing: 0.06em;
        cursor: pointer;
        box-shadow: 0 6px 18px rgba(0,0,0,0.45);
        white-space: nowrap;
        transition: transform 0.2s ease;
      `;
      el.innerHTML = `<span style="width:7px;height:7px;border-radius:50%;background:${isSelected ? '#FFF' : color};display:inline-block;"></span>${loc.name.split(' · ')[0].split('（')[0]}`;

      el.addEventListener('click', () => {
        setSelectedLoc(loc);
        map.flyTo({ center: [loc.lng, loc.lat], zoom: 10.7, duration: 900 });
      });

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([loc.lng, loc.lat])
        .addTo(map);
      markersRef.current.push(marker);
    });
  }, [filteredLocations, selectedLoc.id, mapFailed]);

  const handleSelectLoc = (loc: LonghuiLocation) => {
    setSelectedLoc(loc);
    if (mapInstanceRef.current && !mapFailed) {
      mapInstanceRef.current.flyTo({ center: [loc.lng, loc.lat], zoom: 10.7, duration: 850 });
    }
  };

  const handleEnterLinkedScene = () => {
    setActiveScene(selectedLoc.linkedScene);
    onClose();
  };

  const handleCollectLoc = () => {
    addMemory({
      type: 'life',
      typeLabel: selectedLoc.category,
      title: selectedLoc.name,
      region: `${selectedLoc.lat.toFixed(4)}°N, ${selectedLoc.lng.toFixed(4)}°E`,
      note: `${selectedLoc.features} 代表风物：${selectedLoc.localFoodOrProduct}。`,
      accentColor: CATEGORY_COLORS[selectedLoc.category],
    });
  };

  // SVG 离线经纬度投影计算（供无 WebGL 设备平滑降级）
  const projectSvg = (lng: number, lat: number) => {
    const x = ((lng - 110.60) / (111.28 - 110.60)) * 620;
    const y = ((27.68 - lat) / (27.68 - 26.98)) * 520;
    return { x, y };
  };

  return (
    <div
      className="modal-backdrop"
      style={{ background: 'rgba(10, 14, 15, 0.88)', backdropFilter: 'blur(12px)' }}
      role="dialog"
      aria-modal="true"
      aria-label="穿越隆回的时空地图"
    >
      <div className="ink-panel custom-scroll modal-shell">
        {/* 头部 */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <span className="seal-stamp">交互五 · 实测经纬度探索</span>
              <span style={{ fontSize: 12, color: 'var(--mist)' }}>
                110°38′–111°15′E · 27°00′–27°40′N · 收录 12 处经过核实的隆回文化地标
              </span>
            </div>
            <h2 className="font-cn-serif" style={{ margin: 0, fontSize: 24, letterSpacing: '0.1em' }}>
              穿越隆回的时空地图
            </h2>
          </div>
          <button type="button" onClick={onClose} className="btn-editorial" style={{ padding: '8px 12px' }}>
            <X size={16} /> 关闭
          </button>
        </div>

        {/* 文化主题筛选条 */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginBottom: 14 }}>
          {CATEGORIES.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                style={{
                  padding: '5px 12px',
                  fontSize: 12,
                  border: active ? '1px solid var(--gold)' : '1px solid rgba(233,225,208,0.2)',
                  background: active ? 'rgba(212,170,106,0.18)' : 'rgba(255,255,255,0.03)',
                  color: 'var(--xuan)',
                  cursor: 'pointer',
                }}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
            gap: 20,
            alignItems: 'stretch',
          }}
        >
          {/* 左侧：MapLibre 交互矢量水墨地图（支持滚轮缩放与拖拽） */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div
              style={{
                width: '100%',
                height: 460,
                border: '1px solid rgba(212,170,106,0.32)',
                position: 'relative',
                overflow: 'hidden',
                background: '#12181a',
              }}
            >
              {!mapFailed ? (
                <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />
              ) : (
                <svg viewBox="0 0 620 520" style={{ width: '100%', height: '100%', display: 'block' }}>
                  <rect width="620" height="520" fill="#12181a" />
                  <polygon
                    points={LONGHUI_GEOJSON_BOUNDARY.features[0].geometry.coordinates[0]
                      .map(([lng, lat]) => {
                        const p = projectSvg(lng, lat);
                        return `${p.x},${p.y}`;
                      })
                      .join(' ')}
                    fill="#1e2c28"
                    stroke="#d4aa6a"
                    strokeWidth="2"
                    strokeDasharray="6 4"
                  />
                  {filteredLocations.map((loc) => {
                    const p = projectSvg(loc.lng, loc.lat);
                    const active = loc.id === selectedLoc.id;
                    return (
                      <g
                        key={loc.id}
                        style={{ cursor: 'pointer' }}
                        onClick={() => handleSelectLoc(loc)}
                      >
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={active ? 8 : 5.5}
                          fill={CATEGORY_COLORS[loc.category]}
                          stroke="#fff"
                          strokeWidth={active ? 2 : 1}
                        />
                        <text
                          x={p.x + 10}
                          y={p.y + 4}
                          fill="#E9E1D0"
                          fontSize="11"
                          fontFamily="Noto Serif SC, serif"
                        >
                          {loc.name.split(' · ')[0]}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              )}

              {/* 左下角水墨图例 */}
              <div
                style={{
                  position: 'absolute',
                  left: 10,
                  bottom: 10,
                  padding: '6px 10px',
                  background: 'rgba(14, 19, 20, 0.85)',
                  border: '1px solid rgba(233,225,208,0.18)',
                  fontSize: 11,
                  color: 'var(--mist)',
                  pointerEvents: 'none',
                }}
              >
                滚轮缩放 · 拖拽平移 · 虚线为隆回县疆域示意 · 浅绿为海拔 &gt;1,100m 雪峰台地 · 蓝线为资水与辰河脉络
              </div>
            </div>

            {/* 快速地标列表条 */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {filteredLocations.map((loc) => (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => handleSelectLoc(loc)}
                  style={{
                    padding: '4px 9px',
                    fontSize: 11,
                    border:
                      selectedLoc.id === loc.id
                        ? `1px solid ${CATEGORY_COLORS[loc.category]}`
                        : '1px solid rgba(233,225,208,0.15)',
                    background:
                      selectedLoc.id === loc.id
                        ? 'rgba(233,225,208,0.12)'
                        : 'rgba(255,255,255,0.02)',
                    color: 'var(--xuan)',
                    cursor: 'pointer',
                  }}
                >
                  {loc.name.split(' · ')[0]}
                </button>
              ))}
            </div>
          </div>

          {/* 右侧：深度文化地标档案卡（五问展开） */}
          <div
            style={{
              padding: 18,
              border: '1px solid rgba(233,225,208,0.18)',
              background: 'rgba(20, 25, 27, 0.72)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 14,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span
                  style={{
                    fontSize: 11,
                    padding: '2px 8px',
                    background: CATEGORY_COLORS[selectedLoc.category],
                    color: '#fff',
                  }}
                >
                  {selectedLoc.category}
                </span>
                <span style={{ fontSize: 11, color: 'var(--gold)' }}>
                  {selectedLoc.verificationStatus === 'verified'
                    ? '✓ 多源坐标核实'
                    : selectedLoc.verificationStatus === 'multi-source-diff'
                    ? '△ 多口径已标注'
                    : '○ 近似方位待精核'}
                </span>
              </div>

              <div>
                <h3 className="font-cn-serif" style={{ margin: 0, fontSize: 21, letterSpacing: '0.08em' }}>
                  {selectedLoc.name}
                </h3>
                <div style={{ fontSize: 12, color: 'var(--gold)', marginTop: 3 }}>
                  {selectedLoc.subLabel} · 海拔 {selectedLoc.elevation}
                </div>
                <div style={{ fontSize: 11, color: 'var(--mist)', marginTop: 3, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <MapPin size={12} />
                  {selectedLoc.lat.toFixed(4)}°N, {selectedLoc.lng.toFixed(4)}°E（{selectedLoc.coordinateNote}）
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5, lineHeight: 1.65, color: 'var(--xuan-dim)' }}>
                <div>
                  <strong style={{ color: 'var(--xuan)' }}>在哪里：</strong>
                  {selectedLoc.whereItIs}
                </div>
                <div>
                  <strong style={{ color: 'var(--xuan)' }}>风物特色：</strong>
                  {selectedLoc.features}
                </div>
                <div>
                  <strong style={{ color: 'var(--xuan)' }}>历史沿革：</strong>
                  {selectedLoc.history}
                </div>
                <div>
                  <strong style={{ color: 'var(--xuan)' }}>在地文化：</strong>
                  {selectedLoc.culture}
                </div>
                <div>
                  <strong style={{ color: 'var(--xuan)' }}>值得记住的人与事：</strong>
                  {selectedLoc.memorablePeopleOrStories}
                </div>
                <div
                  style={{
                    padding: '8px 10px',
                    background: 'rgba(212,170,106,0.09)',
                    borderLeft: '2px solid var(--gold)',
                  }}
                >
                  <strong style={{ color: 'var(--gold)' }}>乡土风味与物产：</strong>
                  {selectedLoc.localFoodOrProduct}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button type="button" className="btn-cinnabar" onClick={handleEnterLinkedScene}>
                  <Navigation size={14} /> 穿越至对应三维场景
                </button>
                <button type="button" className="btn-editorial" onClick={handleCollectLoc}>
                  <BookmarkPlus size={14} /> 收藏此地记忆
                </button>
              </div>
              <a
                href={selectedLoc.sourceUrl}
                target="_blank"
                rel="noreferrer"
                style={{
                  fontSize: 11,
                  color: 'var(--mist)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  textDecoration: 'none',
                }}
              >
                <Compass size={12} /> 核实出处参考 <ExternalLink size={11} />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
