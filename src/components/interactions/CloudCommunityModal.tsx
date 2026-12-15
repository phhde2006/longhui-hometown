import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Heart,
  Image as ImageIcon,
  MapPin,
  MessageSquareHeart,
  RefreshCw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useJourneyStore } from '../../store/useJourneyStore';
import {
  GuestbookEntry,
  HomecomingStat,
  LONGHUI_TOWNSHIPS,
  SharedArtwork,
  SharedArtworkKind,
  buildArtworkShareUrl,
  createGuestbookEntry,
  fetchGuestbookEntries,
  fetchHomecomingStats,
  fetchSharedArtworkById,
  fetchSharedArtworks,
  isCommunityCloudReady,
  likeGuestbookEntry,
  likeSharedArtwork,
  recordHomecomingVisit,
} from '../../services/communityService';

const KIND_LABELS: Record<SharedArtworkKind, string> = {
  stitch: '花瑶数字挑花',
  print: '滩头数字年画',
  sound: '山谷回声纹',
  memory: '隆回记忆卡',
};

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const CloudCommunityModal: React.FC = () => {
  const communityModalOpen = useJourneyStore((s) => s.communityModalOpen);
  const communityInitialTab = useJourneyStore((s) => s.communityInitialTab);
  const closeCommunityModal = useJourneyStore((s) => s.closeCommunityModal);
  const activeScene = useJourneyStore((s) => s.activeScene);
  const sharedWorkIdFromUrl = useJourneyStore((s) => s.sharedWorkIdFromUrl);
  const setSharedWorkIdFromUrl = useJourneyStore((s) => s.setSharedWorkIdFromUrl);
  const setTotalHomecomings = useJourneyStore((s) => s.setTotalHomecomings);
  const showToast = useJourneyStore((s) => s.showToast);

  const [tab, setTab] = useState<'guestbook' | 'gallery'>(communityInitialTab);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(0);
  const [revision, refresh] = useState(0);
  const [saved, setSaved] = useState('');
  const [statsMessage, setStatsMessage] = useState('');
  const [gift, setGift] = useState('正在读取赠画…');
  const [retryGift, retry] = useState(0);
  const cache = React.useRef(new Map<string, SharedArtwork[]>());
  const [more, setMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [stats, setStats] = useState<HomecomingStat[]>([]);
  const [entries, setEntries] = useState<GuestbookEntry[]>([]);
  const [artworks, setArtworks] = useState<SharedArtwork[]>([]);
  const [townshipFilter, setTownshipFilter] = useState<string>('全部');
  const [kindFilter, setKindFilter] = useState<'all' | SharedArtworkKind>('all');

  const [nickname, setNickname] = useState('');
  const [township, setTownship] = useState<string>(LONGHUI_TOWNSHIPS[0]);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [likedGuestbookIds, setLikedGuestbookIds] = useState<number[]>([]);
  const [likedArtworkIds, setLikedArtworkIds] = useState<string[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [checkedInTownship, setCheckedInTownship] = useState<string | null>(null);

  // 朋友通过 ?work=<uuid> 打开的专属云端作品明信片
  const [featuredWork, setFeaturedWork] = useState<SharedArtwork | null>(null);

  const cloudReady = isCommunityCloudReady();

  useEffect(() => {
    setTab(communityInitialTab);
  }, [communityInitialTab, communityModalOpen]);

  // 检测并拉取 URL 中携带的 ?work=<uuid> 专属云端分享作品
  useEffect(() => {
    if (!sharedWorkIdFromUrl) return;
    if (!cloudReady) {
      setGift('这是本地展示版，无法读取云端赠画。你仍可浏览六章或制作自己的作品。');
      return;
    }
    setGift('正在读取赠画…');
    let cancelled = false;
    fetchSharedArtworkById(sharedWorkIdFromUrl)
      .then((work) => {
        if (!cancelled && work) {
          setFeaturedWork(work);
        } else if (!cancelled) setGift('未找到作品，链接可能已失效。');
      })
      .catch(() => {
        if (!cancelled) setGift('暂时无法连接画廊，请重试。');
      });
    return () => {
      cancelled = true;
    };
  }, [sharedWorkIdFromUrl, cloudReady, retryGift]);
  const loadAll = () => {
    cache.current.clear();
    refresh((v) => v + 1);
  };
  useEffect(() => {
    if (!communityModalOpen || !cloudReady) return;
    let alive = true;
    setStatsMessage('统计加载中…');
    fetchHomecomingStats()
      .then((rows) => {
        if (!alive) return;
        setStats(rows);
        setStatsMessage('');
      })
      .catch(() => {
        if (alive) setStatsMessage('归乡统计暂不可用');
      });
    return () => {
      alive = false;
    };
  }, [communityModalOpen, cloudReady, revision]);
  useEffect(() => {
    if (stats.length) setTotalHomecomings(stats.reduce((sum, row) => sum + row.visit_count, 0));
  }, [stats, setTotalHomecomings]);
  const filter = tab === 'gallery' ? kindFilter : townshipFilter;
  useEffect(() => {
    if (!communityModalOpen || !cloudReady) return;
    let alive = true;
    setLoading(true);
    setErrorMsg(null);
    async function fetchTab() {
      if (tab === 'guestbook') {
        const rows = await fetchGuestbookEntries(townshipFilter, 30);
        if (alive) setEntries(rows);
      } else {
        const key = kindFilter + ':' + page;
        const rows = cache.current.get(key) ?? (await fetchSharedArtworks(kindFilter, 9, page * 8));
        if (!alive) return;
        if (cache.current.size > 7) cache.current.clear();
        cache.current.set(key, rows);
        setArtworks(rows.slice(0, 8));
        setMore(rows.length > 8);
      }
    }
    void fetchTab()
      .catch(() => {
        if (!alive) return;
        setErrorMsg('此栏暂时无法加载，请点右上角刷新。');
        if (tab === 'guestbook') setEntries([]);
        else setArtworks([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [communityModalOpen, cloudReady, revision, tab, filter, page]);
  const totalVisits = useMemo(() => stats.reduce((acc, row) => acc + (row.visit_count || 0), 0), [stats]);

  const handleSubmitGuestbook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSaved('');
    setSubmitting(true);
    try {
      const created = await createGuestbookEntry({
        nickname,
        township,
        message,
        sceneTag: activeScene,
      });
      if (townshipFilter === '全部' || townshipFilter === township)
        setEntries((prev) => [created, ...prev.filter((e) => e.id !== created.id)]);
      setMessage('');
      setSaved('留言已保存。');
      // 同步为所选乡镇记一次归乡打卡
      const nextCount = await recordHomecomingVisit(township, true).catch(() => {
        setSaved('留言已保存，归乡统计暂未更新。无需重新提交。');
        return null;
      });
      if (nextCount !== null) {
        setStats((prev) => {
          const updated = prev.map((row) =>
            row.township === township ? { ...row, visit_count: nextCount } : row,
          );

          return updated;
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '提交失败，请检查内容长度后重试');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTownshipCheckin = async (targetTown: string) => {
    if (checkedInTownship === targetTown) return;
    try {
      const nextCount = await recordHomecomingVisit(targetTown, true);
      setCheckedInTownship(targetTown);
      if (nextCount !== null) {
        setStats((prev) => {
          const updated = prev.map((row) =>
            row.township === targetTown ? { ...row, visit_count: nextCount } : row,
          );

          return updated;
        });
      }
      showToast(`已为「${targetTown}」点亮归乡足迹`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '打卡失败');
    }
  };

  const handleLikeEntry = async (id: number) => {
    if (likedGuestbookIds.includes(id)) return;
    setLikedGuestbookIds((prev) => [...prev, id]);
    try {
      const newLikes = await likeGuestbookEntry(id);
      setEntries((prev) => prev.map((row) => (row.id === id ? { ...row, likes: newLikes } : row)));
    } catch {
      setLikedGuestbookIds((prev) => prev.filter((x) => x !== id));
    }
  };

  const handleLikeArtwork = async (id: string) => {
    if (likedArtworkIds.includes(id)) return;
    setLikedArtworkIds((prev) => [...prev, id]);
    try {
      const newLikes = await likeSharedArtwork(id);
      cache.current.clear();
      setArtworks((prev) => prev.map((row) => (row.id === id ? { ...row, likes: newLikes } : row)));
      if (featuredWork && featuredWork.id === id) {
        setFeaturedWork({ ...featuredWork, likes: newLikes });
      }
    } catch {
      setLikedArtworkIds((prev) => prev.filter((x) => x !== id));
    }
  };

  const handleCopyShareLink = async (id: string) => {
    const shareUrl = buildArtworkShareUrl(id);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(id);
      showToast('已复制作品云端分享链接，可直接发给朋友');
      window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2200);
    } catch {
      showToast(`分享链接：${shareUrl}`);
    }
  };

  const dismissFeaturedWork = () => {
    setFeaturedWork(null);
    setSharedWorkIdFromUrl(null);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('work');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  };

  return (
    <>
      {/* 朋友打开 ?work=<uuid> 专属链接时的「故人赠画」直达弹窗 */}
      {sharedWorkIdFromUrl && !featuredWork && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="故人赠画">
          <div className="ink-panel modal-shell-md">
            <h2>故人赠画</h2>
            <p role="status">{gift}</p>
            {cloudReady && (
              <button onClick={() => retry((n) => n + 1)} className="btn-editorial">
                重试
              </button>
            )}
            <button className="btn-cinnabar" data-dismiss onClick={dismissFeaturedWork}>
              关闭
            </button>
          </div>
        </div>
      )}
      {featuredWork && (
        <div
          className="modal-backdrop"
          style={{ background: 'rgba(8, 11, 13, 0.88)', zIndex: 92 }}
          role="dialog"
          aria-modal="true"
          aria-label="来自隆回故人的云端作品分享"
        >
          <div
            className="ink-panel"
            style={{
              width: 'min(460px, 94vw)',
              maxHeight: '90dvh',
              overflowY: 'auto',
              padding: 18,
              border: '1px solid rgba(217, 180, 126, 0.45)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12,
              }}
            >
              <span style={{ fontSize: 11, color: '#E8C178', letterSpacing: '0.16em' }}>
                云端赠画 · {KIND_LABELS[featuredWork.kind]}
              </span>
              <button
                type="button"
                className="btn-editorial"
                style={{ padding: '4px 8px' }}
                data-dismiss
                onClick={dismissFeaturedWork}
              >
                <X size={14} /> 关闭
              </button>
            </div>
            <img
              src={featuredWork.image_data_url}
              alt={featuredWork.title}
              style={{
                width: '100%',
                maxHeight: 320,
                objectFit: 'contain',
                background: '#111416',
                border: '1px solid rgba(233,225,208,0.2)',
                display: 'block',
                marginBottom: 12,
              }}
            />
            <h3 className="font-cn-serif" style={{ margin: '0 0 6px', fontSize: 20 }}>
              {featuredWork.title}
            </h3>
            <div style={{ fontSize: 12, color: '#D9B47E', marginBottom: 8 }}>
              创作者：{featuredWork.creator_name} · {featuredWork.region}
            </div>
            {featuredWork.note && (
              <p style={{ margin: '0 0 12px', fontSize: 13, lineHeight: 1.7, color: 'var(--xuan-dim)' }}>
                数字创作 · {featuredWork.note}
              </p>
            )}
            <div style={{ fontSize: 11, color: 'var(--mist)', marginBottom: 12 }}>
              提示：手机或微信用户可直接长按上方作品图片保存至相册。
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn-cinnabar"
                style={{ flex: 1, justifyContent: 'center', fontSize: 13 }}
                onClick={() => void handleLikeArtwork(featuredWork.id)}
              >
                <Heart size={14} /> 赏赞 ({featuredWork.likes})
              </button>
              <button
                type="button"
                className="btn-editorial"
                style={{ flex: 1, justifyContent: 'center', fontSize: 13 }}
                onClick={() => void handleCopyShareLink(featuredWork.id)}
              >
                <Copy size={14} /> 复制分享链
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 主社区弹窗：山河留墨 & 非遗云画廊 & 归乡打卡 */}
      {communityModalOpen && (
        <div
          className="modal-backdrop"
          style={{ background: 'rgba(8, 11, 13, 0.86)' }}
          role="dialog"
          aria-modal="true"
          aria-label="山河留墨与非遗云画廊"
        >
          <div
            className="ink-panel modal-shell custom-scroll"
            style={{
              width: 'min(960px, 100%)',
              maxHeight: '92dvh',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            {/* 头部 */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 10,
              }}
            >
              <div style={{ minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 11,
                    color: '#D9B47E',
                    letterSpacing: '0.12em',
                  }}
                >
                  <Cloud size={13} style={{ flexShrink: 0 }} /> {cloudReady ? '云端社区' : '本地展示'}
                </div>
                <h2
                  className="font-cn-serif"
                  style={{ margin: '4px 0 2px', fontSize: 'clamp(20px, 4.2vw, 26px)' }}
                >
                  山河留墨 · 故人同频
                </h2>
                <div style={{ fontSize: 12, color: 'var(--mist)' }}>
                  累计已有 <strong style={{ color: '#F2EBE0' }}>{totalVisits || '—'}</strong>{' '}
                  次归乡足迹点亮雪峰山河
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                <button
                  type="button"
                  className="btn-editorial"
                  style={{ padding: '7px 10px', flexShrink: 0 }}
                  onClick={() => void loadAll()}
                  aria-label="刷新云端数据"
                >
                  <RefreshCw size={14} />
                </button>
                <button
                  type="button"
                  className="btn-editorial"
                  style={{ padding: '7px 11px', whiteSpace: 'nowrap', flexShrink: 0 }}
                  data-dismiss
                  onClick={closeCommunityModal}
                >
                  <X size={15} /> 关闭
                </button>
              </div>
            </div>

            {!cloudReady && (
              <div
                style={{
                  padding: 12,
                  border: '1px solid rgba(184, 59, 50, 0.45)',
                  background: 'rgba(184, 59, 50, 0.14)',
                  fontSize: 12,
                  color: '#F2EBE0',
                }}
              >
                当前为本地展示。可在工坊创作、收藏并下载图片，留言和云端分享暂未开放。
              </div>
            )}

            {statsMessage && <small>{statsMessage}</small>}
            {saved && tab === 'guestbook' && (
              <div className="publication" role="status">
                {saved}
              </div>
            )}
            {errorMsg && (
              <div
                style={{
                  padding: '9px 12px',
                  border: '1px solid rgba(184, 59, 50, 0.55)',
                  background: 'rgba(184, 59, 50, 0.16)',
                  fontSize: 12,
                  color: '#FFD7D4',
                }}
              >
                {errorMsg}
              </div>
            )}

            {/* 隆回 8 大乡镇实时归乡打卡条 */}
            {stats.length > 0 && (
              <div>
                <div style={{ fontSize: 11, color: 'var(--mist)', marginBottom: 6 }}>
                  点按你的家乡乡镇，实时记录归乡足迹：
                </div>
                <div className="mobile-scroll-x">
                  {stats.map((row) => {
                    const active = checkedInTownship === row.township;
                    return (
                      <button
                        key={row.township}
                        type="button"
                        onClick={() => void handleTownshipCheckin(row.township)}
                        style={{
                          flex: '0 0 auto',
                          background: active ? 'rgba(184, 59, 50, 0.32)' : 'rgba(255, 255, 255, 0.04)',
                          border: `1px solid ${active ? '#CF362A' : 'rgba(233,225,208,0.16)'}`,
                          color: '#F2EBE0',
                          padding: '6px 10px',
                          fontSize: 11,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                        }}
                      >
                        <MapPin size={11} color="#E8C178" />
                        <span>{row.township}</span>
                        <span style={{ color: '#E8C178', fontWeight: 600 }}>{row.visit_count}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Tab 切换 */}
            <div
              style={{
                display: 'flex',
                gap: 8,
                borderBottom: '1px solid rgba(233,225,208,0.14)',
                paddingBottom: 10,
              }}
            >
              <button
                type="button"
                className={tab === 'guestbook' ? 'btn-cinnabar' : 'btn-editorial'}
                style={{ fontSize: 13 }}
                onClick={() => setTab('guestbook')}
              >
                <MessageSquareHeart size={14} /> 山河留墨墙 ({entries.length})
              </button>
              <button
                type="button"
                className={tab === 'gallery' ? 'btn-cinnabar' : 'btn-editorial'}
                style={{ fontSize: 13 }}
                onClick={() => setTab('gallery')}
              >
                <ImageIcon size={14} /> 非遗云画廊
              </button>
            </div>

            {/* Tab 1: 山河留墨墙 */}
            {tab === 'guestbook' && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
                  gap: 16,
                }}
              >
                {/* 写留墨表单 */}
                <form
                  onSubmit={handleSubmitGuestbook}
                  style={{
                    padding: 14,
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid rgba(233,225,208,0.14)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    alignSelf: 'start',
                  }}
                >
                  <div className="font-cn-serif" style={{ fontSize: 15, color: '#E8C178' }}>
                    写一句给隆回的话
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <label
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                        fontSize: 11,
                        color: 'var(--mist)',
                      }}
                    >
                      <span>称呼 / 笔名</span>
                      <input
                        type="text"
                        required
                        maxLength={24}
                        placeholder="如：桃花坪游子"
                        value={nickname}
                        onChange={(e) => setNickname(e.target.value)}
                        style={{
                          background: 'rgba(10, 14, 16, 0.85)',
                          border: '1px solid rgba(233,225,208,0.22)',
                          color: '#F2EBE0',
                          padding: '8px 10px',
                          fontSize: 13,
                        }}
                      />
                    </label>
                    <label
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                        fontSize: 11,
                        color: 'var(--mist)',
                      }}
                    >
                      <span>故乡乡镇</span>
                      <select
                        value={township}
                        onChange={(e) => setTownship(e.target.value)}
                        style={{
                          background: 'rgba(10, 14, 16, 0.92)',
                          border: '1px solid rgba(233,225,208,0.22)',
                          color: '#F2EBE0',
                          padding: '8px 8px',
                          fontSize: 13,
                        }}
                      >
                        {LONGHUI_TOWNSHIPS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                      fontSize: 11,
                      color: 'var(--mist)',
                    }}
                  >
                    <span>故乡寄语（2–200 字，实时公开展示）</span>
                    <textarea
                      required
                      minLength={2}
                      maxLength={200}
                      rows={3}
                      placeholder="说说你记得的隆回味道、山雾、老街或一句话问候…"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      style={{
                        background: 'rgba(10, 14, 16, 0.85)',
                        border: '1px solid rgba(233,225,208,0.22)',
                        color: '#F2EBE0',
                        padding: '8px 10px',
                        fontSize: 13,
                        resize: 'vertical',
                        fontFamily: 'inherit',
                      }}
                    />
                  </label>

                  <button
                    type="submit"
                    className="btn-cinnabar"
                    disabled={submitting || !cloudReady}
                    style={{ justifyContent: 'center', fontSize: 13, padding: '10px 14px' }}
                  >
                    <Send size={14} /> {submitting ? '正在镌刻至云端…' : '发布故乡留墨'}
                  </button>
                </form>

                {/* 留墨墙列表 */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="mobile-scroll-x">
                    {['全部', ...LONGHUI_TOWNSHIPS].map((t) => (
                      <button
                        key={t}
                        type="button"
                        className={townshipFilter === t ? 'btn-cinnabar' : 'btn-editorial'}
                        style={{ flex: '0 0 auto', fontSize: 11, padding: '4px 9px' }}
                        onClick={() => setTownshipFilter(t)}
                      >
                        {t}
                      </button>
                    ))}
                  </div>

                  {loading ? (
                    <div style={{ padding: 24, textAlign: 'center', fontSize: 12, color: 'var(--mist)' }}>
                      正在唤醒雪峰山河留墨…
                    </div>
                  ) : entries.length === 0 ? (
                    <div style={{ padding: 24, textAlign: 'center', fontSize: 12, color: 'var(--mist)' }}>
                      该乡镇暂无留墨，来写下第一句故乡记忆吧。
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {entries.map((item) => {
                        const liked = likedGuestbookIds.includes(item.id);
                        return (
                          <article
                            key={item.id}
                            style={{
                              padding: '11px 13px',
                              background: 'rgba(255,255,255,0.035)',
                              border: '1px solid rgba(233,225,208,0.14)',
                              borderLeft: '2px solid #D9B47E',
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: 8,
                                marginBottom: 6,
                              }}
                            >
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 8,
                                  flexWrap: 'wrap',
                                }}
                              >
                                <strong
                                  className="font-cn-serif"
                                  style={{ fontSize: 14, color: '#F2EBE0' }}
                                >
                                  {item.nickname}
                                </strong>
                                <span
                                  style={{
                                    fontSize: 10,
                                    color: '#E8C178',
                                    border: '1px solid rgba(232,193,120,0.35)',
                                    padding: '1px 6px',
                                  }}
                                >
                                  {item.township}
                                </span>
                              </div>
                              <span style={{ fontSize: 10, color: 'var(--mist)' }}>
                                {formatDateTime(item.created_at)}
                              </span>
                            </div>
                            <p
                              style={{
                                margin: '0 0 8px',
                                fontSize: 13,
                                lineHeight: 1.72,
                                color: '#E9E1D0',
                              }}
                            >
                              {item.message}
                            </p>
                            <button
                              type="button"
                              onClick={() => void handleLikeEntry(item.id)}
                              style={{
                                background: liked ? 'rgba(184, 59, 50, 0.25)' : 'none',
                                border: `1px solid ${liked ? '#CF362A' : 'rgba(233,225,208,0.18)'}`,
                                color: liked ? '#FF9D94' : 'var(--mist)',
                                padding: '3px 9px',
                                fontSize: 11,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                cursor: 'pointer',
                              }}
                            >
                              <Heart size={12} /> {item.likes}
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tab 2: 数字非遗云画廊 */}
            {tab === 'gallery' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="mobile-scroll-x">
                  {(
                    [
                      { id: 'all', label: '全部作品' },
                      { id: 'print', label: '滩头数字年画' },
                      { id: 'stitch', label: '花瑶数字挑花' },
                      { id: 'sound', label: '山谷回声纹' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={kindFilter === f.id ? 'btn-cinnabar' : 'btn-editorial'}
                      style={{ flex: '0 0 auto', fontSize: 11, padding: '5px 10px' }}
                      onClick={() => {
                        setPage(0);
                        setKindFilter(f.id);
                      }}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {cloudReady && (
                  <div className="page-switch">
                    <button
                      className="btn-editorial"
                      disabled={!page || loading}
                      onClick={() => setPage((n) => n - 1)}
                    >
                      上一页
                    </button>{' '}
                    第 {page + 1} 页{' '}
                    <button
                      className="btn-editorial"
                      disabled={!more || loading}
                      onClick={() => setPage((n) => n + 1)}
                    >
                      下一页
                    </button>
                  </div>
                )}
                {loading ? (
                  <div style={{ padding: 28, textAlign: 'center', fontSize: 12, color: 'var(--mist)' }}>
                    正在加载云端数字非遗画廊…
                  </div>
                ) : artworks.length === 0 ? (
                  <div
                    style={{
                      padding: 28,
                      textAlign: 'center',
                      border: '1px dashed rgba(233,225,208,0.2)',
                      fontSize: 13,
                      color: 'var(--mist)',
                      lineHeight: 1.8,
                    }}
                  >
                    <Sparkles size={18} color="#D9B47E" style={{ marginBottom: 6 }} />
                    <div>云画廊尚待第一幅佳作入驻。</div>
                    <div style={{ fontSize: 12 }}>
                      前往「数字挑花」「滩头印刷机」或「记忆行囊」点击 <strong>云端分享</strong>
                      ，即可生成专属链接并陈列于此。
                    </div>
                  </div>
                ) : (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 220px), 1fr))',
                      gap: 12,
                    }}
                  >
                    {artworks.map((work) => {
                      const liked = likedArtworkIds.includes(work.id);
                      const copied = copiedId === work.id;
                      return (
                        <article
                          key={work.id}
                          style={{
                            background: 'rgba(255,255,255,0.035)',
                            border: '1px solid rgba(233,225,208,0.16)',
                            display: 'flex',
                            flexDirection: 'column',
                            overflow: 'hidden',
                          }}
                        >
                          <img
                            src={work.image_data_url}
                            alt={work.title}
                            style={{
                              width: '100%',
                              aspectRatio: '4 / 3',
                              objectFit: 'cover',
                              background: '#111416',
                              display: 'block',
                            }}
                          />
                          <div
                            style={{
                              padding: 10,
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 6,
                              flex: 1,
                            }}
                          >
                            <div style={{ fontSize: 10, color: '#D9B47E' }}>{KIND_LABELS[work.kind]}</div>
                            <div
                              className="font-cn-serif"
                              style={{ fontSize: 14, fontWeight: 600, color: '#F2EBE0' }}
                            >
                              {work.title}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--mist)' }}>
                              {work.creator_name} · {work.region}
                            </div>
                            <div style={{ display: 'flex', gap: 6, marginTop: 'auto', paddingTop: 6 }}>
                              <button
                                type="button"
                                className="btn-editorial"
                                style={{
                                  flex: 1,
                                  fontSize: 11,
                                  padding: '5px 6px',
                                  justifyContent: 'center',
                                }}
                                onClick={() => void handleLikeArtwork(work.id)}
                              >
                                <Heart size={12} color={liked ? '#FF8B82' : undefined} /> {work.likes}
                              </button>
                              <button
                                type="button"
                                className="btn-editorial"
                                style={{
                                  flex: 1,
                                  fontSize: 11,
                                  padding: '5px 6px',
                                  justifyContent: 'center',
                                }}
                                onClick={() => void handleCopyShareLink(work.id)}
                              >
                                {copied ? <Check size={12} color="#7FB069" /> : <Copy size={12} />}{' '}
                                {copied ? '已复制' : '分享链'}
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
