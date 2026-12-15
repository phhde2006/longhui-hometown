import React from 'react';
import { ExternalLink, ShieldCheck, X } from 'lucide-react';
import { SCENES } from '../../data/scenes';
import { useJourneyStore } from '../../store/useJourneyStore';

export const SourceArchiveModal: React.FC = () => {
  const open = useJourneyStore((s) => s.sourceModalOpen);
  const setOpen = useJourneyStore((s) => s.setSourceModalOpen);

  if (!open) return null;

  const allNotes = SCENES.flatMap((s) =>
    s.culturalNotes.map((n) => ({ ...n, sceneTitle: `${s.code} · ${s.cnTitle}` })),
  );

  return (
    <div
      className="modal-backdrop"
      style={{ background: 'rgba(8, 10, 12, 0.86)', backdropFilter: 'blur(12px)' }}
      role="dialog"
      aria-modal="true"
      aria-label="隆回文化资料考据与核实档案"
    >
      <div className="ink-panel custom-scroll modal-shell-md">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
          <div>
            <span className="seal-stamp">文化真实性档案</span>
            <h2 className="font-cn-serif" style={{ margin: '8px 0 4px', fontSize: 22, letterSpacing: '0.1em' }}>
              资料来源、核实状态与版权合规声明
            </h2>
            <p style={{ margin: 0, fontSize: 12, color: 'var(--mist)', lineHeight: 1.6 }}>
              所有历史年代、非遗级别、地理坐标与民俗考据均经过多源交叉核验；存在口径差异或学术争议项均如实标注，完整研究文档存放于项目 <code>research/</code> 目录。
            </p>
          </div>
          <button
            type="button"
            data-dismiss onClick={() => setOpen(false)}
            className="btn-editorial"
            style={{ padding: '7px 12px', flexShrink: 0, whiteSpace: 'nowrap' }}
          >
            <X size={16} /> 关闭
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {allNotes.map((note) => (
            <article
              key={note.id}
              style={{
                padding: 14,
                border: '1px solid rgba(233,225,208,0.15)',
                background: 'rgba(255,255,255,0.025)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
                <span style={{ fontSize: 11, color: 'var(--gold)' }}>
                  {note.sceneTitle} · {note.category} · {note.region}
                </span>
                <span style={{ fontSize: 11, color: '#8ac4ad', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <ShieldCheck size={13} />
                  {note.verificationStatus === 'verified'
                    ? '多源交叉已核实'
                    : note.verificationStatus === 'multi-source-diff'
                    ? '多口径差异已注明'
                    : '待进一步实地核实'}
                </span>
              </div>

              <h3 className="font-cn-serif" style={{ margin: '0 0 6px', fontSize: 16 }}>
                {note.title}
              </h3>
              <p style={{ margin: '0 0 8px', fontSize: 12.5, lineHeight: 1.7, color: 'var(--xuan-dim)' }}>
                {note.body}
              </p>

              {note.verificationNote && (
                <div
                  style={{
                    fontSize: 11.5,
                    color: '#e6c58b',
                    padding: '6px 10px',
                    background: 'rgba(212,170,106,0.09)',
                    borderLeft: '2px solid #d4aa6a',
                    marginBottom: 8,
                  }}
                >
                  核查说明：{note.verificationNote}
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                  fontSize: 11,
                  color: 'var(--mist)',
                }}
              >
                <span>视觉/授权：{note.license} · 更新于 {note.updatedAt}</span>
                <a
                  href={note.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: '#D9B47E', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  来源：{note.sourceName} <ExternalLink size={11} />
                </a>
              </div>
            </article>
          ))}

          {/* 视听素材来源与 AI 数字再创作透明说明 */}
          <article
            style={{
              padding: 14,
              border: '1px solid rgba(212, 165, 74, 0.32)',
              background: 'rgba(212, 165, 74, 0.06)',
            }}
          >
            <div style={{ fontSize: 11, color: 'var(--gold)', letterSpacing: '0.12em', marginBottom: 6 }}>
              视听资产透明度声明 · 2026-12-11 更新
            </div>
            <h3 className="font-cn-serif" style={{ margin: '0 0 6px', fontSize: 15.5 }}>
              开源真实音频署名与 AI 数字艺术再创作说明
            </h3>
            <ul
              style={{
                margin: 0,
                paddingLeft: 18,
                fontSize: 12,
                lineHeight: 1.75,
                color: 'var(--xuan-dim)',
              }}
            >
              <li>
                <strong>开源真实音频素材（Wikimedia Commons）</strong>：中国竹笛采样（Gorgoroth6669, CC0）、东方画眉鸟鸣（Jidanni, CC0）、山涧溪水（FractalStudios, CC0）、森林山风松涛（Gravity Sound, CC BY 4.0），结合立体声高山峡谷卷积混响实时呈现。
              </li>
              <li>
                <strong>画卷与版画素材</strong>：开场雪峰云海、滩头木版年画（4 幅）与隆回四季风物画卷（4 幅）系依据权威考证的传统构图与地理标志物产特征，通过 Nano Banana 3 进行的 AI 数字艺术再创作，明确标注非古籍原版扫描件或实地新闻实拍原照。
              </li>
            </ul>
          </article>
        </div>
      </div>
    </div>
  );
};
