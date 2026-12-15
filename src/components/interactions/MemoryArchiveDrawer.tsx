import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Download, Share2, Sparkles, Trash2, X } from 'lucide-react';
import { useJourneyStore } from '../../store/useJourneyStore';
import { MemoryItem } from '../../data/types';
import {
  SharedArtworkKind,
  buildArtworkShareUrl,
  isCommunityCloudReady,
  publishSharedArtwork,
} from '../../services/communityService';

const sent = new Map<string, string>();
const publishing = new Set<string>();
function knownUrl(id: string) {
  let uuid = sent.get(id);
  try {
    uuid ||= localStorage.getItem('longhui-public:' + id) || undefined;
  } catch {
    /* Memory only */
  }
  return uuid && /^[a-f0-9-]{36}$/i.test(uuid) ? buildArtworkShareUrl(uuid) : '';
}
const publicTitle = (m: MemoryItem) =>
  m.type === 'sound' ? '我的山谷声纹' : m.title.trim().slice(0, 60);
export const MemoryArchiveDrawer: React.FC = () => {
  const open = useJourneyStore((s) => s.memoryDrawerOpen);
  const setOpen = useJourneyStore((s) => s.setMemoryDrawerOpen);
  const memories = useJourneyStore((s) => s.memories);
  const removeMemory = useJourneyStore((s) => s.removeMemory);
  const clearMemories = useJourneyStore((s) => s.clearMemories);
  const addMemory = useJourneyStore((s) => s.addMemory);
  const showToast = useJourneyStore((s) => s.showToast);

  const picker = useRef<HTMLInputElement>(null);
  const [restoreStatus, setRestoreStatus] = useState('');
  const [travelerName, setTravelerName] = useState('归乡人');
  const [personalNote, setPersonalNote] = useState('雪峰云雾散开处，记得花瑶红、滩头墨与灶头暖火。');
  const [posterUrl, setPosterUrl] = useState<string | null>(null);
  const [sharingId, setSharingId] = useState<string | null>(null);
  const [preview, setPreview] = useState('');
  const [, refreshLinks] = useState(0);
  const posterCanvasRef = useRef<HTMLCanvasElement>(null);
  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      showToast('已复制作品链接');
    } catch {
      showToast('请在作品下方选择并复制链接');
    }
  }
  const handleShareToCloud = async (item: MemoryItem) => {
    if (!item.previewDataUrl || publishing.has(item.id)) return;
    const url = knownUrl(item.id);
    if (url) {
      await copy(url);
      return;
    }
    if (!isCommunityCloudReady()) {
      showToast('当前为本地展示，请下载图片分享');
      return;
    }
    if (preview !== item.id) {
      setPreview(item.id);
      return;
    }
    publishing.add(item.id);
    setSharingId(item.id);
    try {
      const kind: SharedArtworkKind =
        item.type === 'stitch' || item.type === 'print' || item.type === 'sound' ? item.type : 'memory';
      const work = await publishSharedArtwork({
        kind,
        title: publicTitle(item),
        creatorName: travelerName,
        region: item.region,
        note: item.note,
        imageDataUrl: item.previewDataUrl,
      });
      sent.set(item.id, work.id);
      try {
        localStorage.setItem('longhui-public:' + item.id, work.id);
      } catch {
        /* retain in memory */
      }
      setPreview('');
      refreshLinks((n) => n + 1);
      await copy(buildArtworkShareUrl(work.id));
    } catch {
      showToast('未收到发布确认，请先查看画廊，避免重复发布。');
    } finally {
      publishing.delete(item.id);
      setSharingId(null);
    }
  };

  // 生成 1080×1920 高清宣纸数字故乡记忆海报
  const renderPoster = useCallback(async () => {
    const canvas = posterCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1080;
    const H = 1920;
    canvas.width = W;
    canvas.height = H;

    // 1. 温润宣纸底色
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#EFE6D4');
    bg.addColorStop(0.55, '#E7DBC5');
    bg.addColorStop(1, '#DDD0B7');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // 宣纸细纤维纹理
    ctx.strokeStyle = 'rgba(95, 76, 54, 0.05)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 120; i++) {
      const y = (i * 19) % H;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y + ((i % 7) - 3) * 4);
      ctx.stroke();
    }

    // 2. 顶部远山墨影
    ctx.fillStyle = 'rgba(21, 23, 25, 0.09)';
    ctx.beginPath();
    ctx.moveTo(0, 420);
    ctx.quadraticCurveTo(260, 250, 520, 360);
    ctx.quadraticCurveTo(800, 210, W, 370);
    ctx.lineTo(W, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    // 3. 宣纸细线外框
    ctx.strokeStyle = 'rgba(21, 23, 25, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 48, W - 96, H - 96);
    ctx.strokeStyle = 'rgba(184, 59, 50, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(60, 60, W - 120, H - 120);

    // 4. 电影标题与朱砂方印
    ctx.fillStyle = '#5c5852';
    ctx.font = '500 26px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('LONGHUI — WHERE THE MOUNTAINS REMEMBER', 96, 146);

    ctx.fillStyle = '#151719';
    ctx.font = '700 84px "Noto Serif SC", serif';
    ctx.fillText('山河有故人', 92, 250);

    ctx.fillStyle = '#354C42';
    ctx.font = '400 28px "Noto Serif SC", serif';
    ctx.fillText('湖南省邵阳市隆回县 · 数字家乡记忆卡片', 96, 304);

    // 朱砂方印
    ctx.fillStyle = '#B83B32';
    ctx.fillRect(W - 210, 128, 108, 108);
    ctx.strokeStyle = '#EFE6D4';
    ctx.lineWidth = 4;
    ctx.strokeRect(W - 202, 136, 92, 92);
    ctx.fillStyle = '#EFE6D4';
    ctx.font = '700 34px "Noto Serif SC", serif';
    ctx.textAlign = 'center';
    ctx.fillText('隆回', W - 156, 176);
    ctx.fillText('归途', W - 156, 216);
    ctx.textAlign = 'left';

    // 经纬度坐标分割线
    ctx.strokeStyle = 'rgba(21, 23, 25, 0.2)';
    ctx.beginPath();
    ctx.moveTo(96, 355);
    ctx.lineTo(W - 96, 355);
    ctx.stroke();

    ctx.fillStyle = '#6c665c';
    ctx.font = '400 22px "Noto Sans SC", sans-serif';
    ctx.fillText('27°00′–27°40′N · 110°38′–111°15′E   |   白马山 1,781m · 资水上游', 96, 396);

    // 5. 展示最多 4 件收藏文化记忆（含真实创作缩略图）
    const featured = memories.slice(0, 4);
    const cardTop = 450;
    const cardW = 424;
    const cardH = 440;
    const gap = 40;

    if (featured.length === 0) {
      ctx.fillStyle = 'rgba(21, 23, 25, 0.06)';
      ctx.fillRect(96, cardTop, W - 192, 520);
      ctx.fillStyle = '#354C42';
      ctx.font = '600 36px "Noto Serif SC", serif';
      ctx.textAlign = 'center';
      ctx.fillText('尚未收藏具体器物，先带走一缕雪峰山雾', W / 2, cardTop + 230);
      ctx.fillStyle = '#6b655c';
      ctx.font = '400 26px "Noto Sans SC", sans-serif';
      ctx.fillText('可在挑花实验室、滩头印刷机、声音实验室与时空地图中收藏', W / 2, cardTop + 295);
      ctx.textAlign = 'left';
    } else {
      for (let i = 0; i < featured.length; i++) {
        const m = featured[i];
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = 96 + col * (cardW + gap);
        const y = cardTop + row * (cardH + gap);

        ctx.fillStyle = '#FAF5EA';
        ctx.fillRect(x, y, cardW, cardH);
        ctx.strokeStyle = 'rgba(21, 23, 25, 0.16)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, cardW, cardH);

        // 顶部色带
        ctx.fillStyle = m.accentColor || '#B83B32';
        ctx.fillRect(x, y, cardW, 10);

        if (m.previewDataUrl) {
          await new Promise<void>((resolve) => {
            const img = new Image();
            img.onload = () => {
              ctx.drawImage(img, x + 22, y + 28, cardW - 44, 240);
              resolve();
            };
            img.onerror = () => resolve();
            img.src = m.previewDataUrl!;
          });
        } else {
          // 文化地标/历史条目水墨卡片头图
          ctx.fillStyle = '#182022';
          ctx.fillRect(x + 22, y + 28, cardW - 44, 240);
          ctx.fillStyle = m.accentColor || '#D4AA6A';
          ctx.font = '600 24px "Noto Serif SC", serif';
          ctx.fillText(m.typeLabel, x + 44, y + 84);
          ctx.fillStyle = '#E9E1D0';
          ctx.font = '700 36px "Noto Serif SC", serif';
          ctx.fillText(m.title.slice(0, 10), x + 44, y + 150);
          ctx.fillStyle = '#A6AAA6';
          ctx.font = '400 20px "Noto Sans SC", sans-serif';
          ctx.fillText(m.region, x + 44, y + 206);
        }

        ctx.fillStyle = '#151719';
        ctx.font = '700 26px "Noto Serif SC", serif';
        ctx.fillText(m.title.slice(0, 15), x + 22, y + 312);

        ctx.fillStyle = '#5c574f';
        ctx.font = '400 20px "Noto Sans SC", sans-serif';
        ctx.fillText(`${m.typeLabel} · ${m.region}`, x + 22, y + 348);

        ctx.fillStyle = '#3a3733';
        ctx.font = '400 19px "Noto Sans SC", sans-serif';
        const line1 = m.note.slice(0, 21);
        const line2 = m.note.slice(21, 42);
        ctx.fillText(line1, x + 22, y + 388);
        if (line2) ctx.fillText(`${line2}${m.note.length > 42 ? '…' : ''}`, x + 22, y + 416);
      }
    }

    // 6. 旅人寄语与终章铭文
    const footerY = 1430;
    ctx.strokeStyle = 'rgba(21, 23, 25, 0.22)';
    ctx.beginPath();
    ctx.moveTo(96, footerY);
    ctx.lineTo(W - 96, footerY);
    ctx.stroke();

    ctx.fillStyle = '#354C42';
    ctx.font = '500 26px "Noto Serif SC", serif';
    ctx.fillText(
      `留念人：${travelerName || '归乡人'}   ·   共收藏 ${memories.length} 份隆回记忆`,
      96,
      footerY + 56,
    );

    ctx.fillStyle = '#2d2b28';
    ctx.font = '400 26px "Noto Serif SC", serif';
    ctx.fillText(`“${personalNote.slice(0, 32)}”`, 96, footerY + 114);

    // 终章金句
    ctx.fillStyle = '#B83B32';
    ctx.font = '700 40px "Noto Serif SC", serif';
    ctx.fillText('山河会变，故人会远，', 96, footerY + 224);
    ctx.fillStyle = '#151719';
    ctx.fillText('但总有一条路，通向故乡。', 96, footerY + 286);

    ctx.fillStyle = '#756f65';
    ctx.font = '400 20px "Noto Sans SC", sans-serif';
    ctx.fillText(
      `生成日期：${new Date().toLocaleDateString('zh-CN')} · LONGHUI 数字文化艺术作品（创作内容均属数字致敬）`,
      96,
      H - 92,
    );

    setPosterUrl(canvas.toDataURL('image/png'));
  }, [memories, personalNote, travelerName]);

  useEffect(() => {
    if (open) {
      void renderPoster();
    }
  }, [open, renderPoster]);

  if (!open) return null;

  const handleDownloadPoster = () => {
    if (!posterUrl) return;
    const a = document.createElement('a');
    a.download = `longhui-memory-poster-${Date.now()}.png`;
    a.href = posterUrl;
    a.click();
  };

  return (
    <div
      className="drawer-backdrop"
      style={{ background: 'rgba(8, 10, 12, 0.78)', backdropFilter: 'blur(10px)' }}
      role="dialog"
      aria-modal="true"
      aria-label="我的隆回记忆行囊"
    >
      <div
        className="ink-panel custom-scroll drawer-shell"
        style={{ display: 'flex', flexDirection: 'column', gap: 18 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <span className="seal-stamp" style={{ marginBottom: 6 }}>
              交互四 · 本地持久化收藏
            </span>
            <h2
              className="font-cn-serif"
              style={{ margin: '6px 0 0', fontSize: 22, letterSpacing: '0.1em' }}
            >
              我的隆回记忆行囊（{memories.length}）
            </h2>
          </div>
          <button
            type="button"
            data-dismiss
            onClick={() => setOpen(false)}
            className="btn-editorial"
            style={{ padding: '7px 12px' }}
          >
            <X size={16} /> 关闭
          </button>
        </div>

        <p style={{ margin: 0, fontSize: 12, color: 'var(--mist)', lineHeight: 1.65 }}>
          本机行囊 · {memories.length} / 16
          件。请在清除浏览器数据前导出备份，也可以用下方的海报保存这趟旅程。
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {memories.length > 0 && (
            <button
              type="button"
              className="btn-editorial"
              onClick={() => {
                const href = URL.createObjectURL(
                  new Blob([JSON.stringify({ version: 1, memories }, null, 2)], {
                    type: 'application/json',
                  }),
                );
                const a = document.createElement('a');
                a.download = 'longhui-memories-' + Date.now() + '.json';
                a.href = href;
                a.click();
                setTimeout(() => URL.revokeObjectURL(href), 30000);
              }}
            >
              导出备份
            </button>
          )}
          <button type="button" className="btn-editorial" onClick={() => picker.current?.click()}>
            导入备份
          </button>
          <input
            ref={picker}
            hidden
            type="file"
            accept=".json,application/json"
            onChange={async (e) => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = '';
              if (!file) return;
              if (file.size > 12 * 1024 * 1024) {
                setRestoreStatus('备份超过 12 MB，请检查文件。');
                return;
              }
              try {
                const raw = await file.text();
                setRestoreStatus(useJourneyStore.getState().restoreMemories(raw));
              } catch {
                setRestoreStatus('无法读取文件，请重试。');
              }
            }}
          />
          <span role="status" style={{ alignSelf: 'center', fontSize: 12, color: 'var(--gold)' }}>
            {restoreStatus}
          </span>
        </div>
        {/* 快速一键收藏示范项（若为空） */}
        {memories.length === 0 && (
          <div
            style={{
              padding: 14,
              border: '1px dashed rgba(233,225,208,0.28)',
              background: 'rgba(233,225,208,0.04)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ fontSize: 13, color: 'var(--xuan)' }}>
              行囊还是空的，先收藏一处雪峰山水开启旅程：
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                className="btn-editorial"
                onClick={() =>
                  addMemory({
                    type: 'landscape',
                    typeLabel: '雪峰山水',
                    title: '白马山破晓云海',
                    region: '大水田乡 / 麻塘山乡交界 · 1,781m',
                    note: '隆回白马山，离天三尺三，人过要低头，马过要落鞍。',
                    accentColor: '#354C42',
                  })
                }
              >
                <Sparkles size={14} /> 收藏「白马山云海」
              </button>
              <button
                type="button"
                className="btn-editorial"
                onClick={() =>
                  addMemory({
                    type: 'history',
                    typeLabel: '经世史韵',
                    title: '魏源与百卷《海国图志》',
                    region: '司门前镇学堂湾村',
                    note: '沙洲迥碧水，朗月照金潭。从清代穿斗木楼望向世界五大洲。',
                    accentColor: '#C59A5B',
                  })
                }
              >
                <Sparkles size={14} /> 收藏「魏源故居」
              </button>
            </div>
          </div>
        )}

        {/* 已收藏卡片列表 */}
        {memories.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, color: 'var(--gold)', letterSpacing: '0.1em' }}>
                已收藏的文化碎片
              </span>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('要清空所有本地记忆吗？此操作无法撤销。')) clearMemories();
                }}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--mist)',
                  fontSize: 11,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <Trash2 size={12} /> 清空全部
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 230px), 1fr))',
                gap: 10,
              }}
            >
              {memories.map((m) => (
                <div
                  key={m.id}
                  style={{
                    padding: 12,
                    border: '1px solid rgba(233,225,208,0.18)',
                    borderTop: `3px solid ${m.accentColor}`,
                    background: 'rgba(255,255,255,0.03)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  {m.previewDataUrl && (
                    <img
                      src={m.previewDataUrl}
                      alt={m.title}
                      style={{
                        width: '100%',
                        height: 110,
                        objectFit: 'cover',
                        border: '1px solid rgba(233,225,208,0.14)',
                      }}
                    />
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontSize: 11, color: 'var(--gold)' }}>{m.typeLabel}</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm('要移除这条本地记忆吗？')) removeMemory(m.id);
                      }}
                      aria-label={`移除 ${m.title}`}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--mist)',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      <X size={13} />
                    </button>
                  </div>
                  <div className="font-cn-serif" style={{ fontSize: 14, fontWeight: 600 }}>
                    {m.title}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--mist)' }}>
                    {m.region} · {m.collectedAt}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--xuan-dim)', lineHeight: 1.5 }}>{m.note}</div>
                  {m.previewDataUrl?.startsWith('data:image/') && (
                    <a
                      className="btn-editorial"
                      download={
                        'longhui-' +
                        m.id +
                        '.' +
                        (m.previewDataUrl.includes('image/jpeg') ? 'jpg' : 'png')
                      }
                      href={m.previewDataUrl}
                    >
                      <Download size={12} />
                      保存预览图
                    </a>
                  )}
                  {preview === m.id && (
                    <div className="publication">
                      将公开上图与以下信息
                      <br />
                      {publicTitle(m)} · {(travelerName.trim() || '隆回故人').slice(0, 24)}
                      <br />
                      {(m.region.trim() || '湖南省邵阳市隆回县').slice(0, 48)}
                      <br />
                      {m.note.trim().slice(0, 240)}
                      <button className="btn-editorial" onClick={() => setPreview('')}>
                        取消
                      </button>
                    </div>
                  )}
                  {knownUrl(m.id) && (
                    <input
                      aria-label="作品分享链接"
                      readOnly
                      onFocus={(e) => e.currentTarget.select()}
                      value={knownUrl(m.id)}
                    />
                  )}
                  {m.previewDataUrl && (
                    <button
                      type="button"
                      className="btn-editorial"
                      disabled={!!sharingId}
                      onClick={() => void handleShareToCloud(m)}
                      style={{ marginTop: 4, fontSize: 11, padding: '5px 8px', justifyContent: 'center' }}
                    >
                      {knownUrl(m.id) ? (
                        <>
                          <Check size={12} color="#7FB069" /> 已分享 · 再复制链接
                        </>
                      ) : (
                        <>
                          <Share2 size={12} color="#E8C178" />{' '}
                          {sharingId === m.id
                            ? '正在上传云画廊…'
                            : preview === m.id
                              ? '确认公开到画廊'
                              : '预览分享内容'}
                        </>
                      )}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 个性化记忆海报定制区 */}
        <div
          style={{
            borderTop: '1px solid rgba(233,225,208,0.16)',
            paddingTop: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div
            className="font-cn-serif"
            style={{ fontSize: 16, color: 'var(--xuan)', letterSpacing: '0.08em' }}
          >
            铸造我的数字家乡记忆海报
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 10 }}>
            <label style={{ fontSize: 11, color: 'var(--mist)' }}>
              落款署名
              <input
                type="text"
                value={travelerName}
                maxLength={14}
                onChange={(e) => setTravelerName(e.target.value)}
                style={{
                  width: '100%',
                  marginTop: 5,
                  padding: '8px 10px',
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(233,225,208,0.22)',
                  color: 'var(--xuan)',
                  fontSize: 13,
                }}
              />
            </label>
            <label style={{ fontSize: 11, color: 'var(--mist)' }}>
              给隆回的一句话
              <input
                type="text"
                value={personalNote}
                maxLength={36}
                onChange={(e) => setPersonalNote(e.target.value)}
                style={{
                  width: '100%',
                  marginTop: 5,
                  padding: '8px 10px',
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(233,225,208,0.22)',
                  color: 'var(--xuan)',
                  fontSize: 13,
                }}
              />
            </label>
          </div>

          <canvas ref={posterCanvasRef} style={{ display: 'none' }} />

          {posterUrl && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
              <img
                src={posterUrl}
                alt="我的隆回数字家乡记忆海报预览"
                style={{
                  width: '100%',
                  maxWidth: 340,
                  border: '1px solid rgba(233,225,208,0.32)',
                  boxShadow: '0 18px 40px rgba(0,0,0,0.55)',
                }}
              />
              <button type="button" className="btn-cinnabar" onClick={handleDownloadPoster}>
                <Download size={15} /> 下载高清宣纸记忆海报（1080×1920 PNG）
              </button>
              <div style={{ fontSize: 11, color: 'var(--mist)', textAlign: 'center' }}>
                手机 / 微信内置浏览器若无法自动下载，直接长按上方海报图片即可保存至相册
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
