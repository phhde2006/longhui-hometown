import React, { Component, lazy, Suspense, useMemo } from 'react';

type Props = { children: React.ReactNode; dismiss: () => void; retry: (error: Error) => void };
class Guard extends Component<Props, { error: Error | null }> {
  state: { error: Error | null } = { error: null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    const error = this.state.error;
    if (!error) return this.props.children;
    return (
      <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="暂时无法展开">
        <section className="ink-panel modal-shell-md">
          <h2>暂时无法展开这一页</h2>
          <p>请检查连接后重试，或返回当前章节。</p>
          <button className="btn-cinnabar" onClick={() => this.props.retry(error)}>
            重新加载
          </button>
          <button data-dismiss className="btn-editorial" onClick={this.props.dismiss}>
            返回章节
          </button>
        </section>
      </div>
    );
  }
}

// A rejected React.lazy instance and a failed module URL are both cached.
// Retry only local Vite chunks. Never import arbitrary URLs from rendered content.
function retryPath(error: Error) {
  const failed = error.message.match(/(?:https?:\/\/[^\s"']+\/assets\/|\/assets\/)[\w.-]+\.js\b/)?.[0];
  if (!failed) return '';
  const url = new URL(failed, location.href);
  if (url.origin !== location.origin || !/^\/assets\/[\w.-]+\.js$/.test(url.pathname)) return '';
  url.searchParams.set('retry', String(Date.now()));
  return url.href;
}
export function workshop(loader: () => Promise<Record<string, unknown>>, name: string) {
  return function Workshop(props: { dismiss: () => void; onClose?: () => void }) {
    const [attempt, setAttempt] = React.useState({ n: 0, url: '' });
    const View = useMemo(
      () =>
        lazy(async () => {
          const mod = attempt.url ? await import(/* @vite-ignore */ attempt.url) : await loader();
          return { default: mod[name] as React.ComponentType<{ onClose: () => void }> };
        }),
      [attempt],
    );
    return (
      <Guard
        key={attempt.n}
        dismiss={props.dismiss}
        retry={(err) => setAttempt({ n: attempt.n + 1, url: retryPath(err) })}
      >
        <Suspense
          fallback={
            <div role="dialog" aria-modal="true" className="modal-backdrop">
              <div className="ink-panel modal-shell-md">
                正在展开…{' '}
                <button className="btn-editorial" data-dismiss onClick={props.dismiss}>
                  取消
                </button>
              </div>
            </div>
          }
        >
          <View onClose={props.onClose ?? props.dismiss} />
        </Suspense>
      </Guard>
    );
  };
}
