import type cloudbase from '@cloudbase/js-sdk';

const ENV_ID = (import.meta.env.VITE_CLOUDBASE_ENV_ID as string | undefined)?.trim() || '';
const REGION = (import.meta.env.VITE_CLOUDBASE_REGION as string | undefined)?.trim() || 'ap-shanghai';
const PUBLISHABLE_KEY = (import.meta.env.VITE_PUBLISHABLE_KEY as string | undefined)?.trim() || '';

let sharedApp: ReturnType<typeof cloudbase.init> | null = null;

export function isCloudbaseConfigured(): boolean {
  return Boolean(ENV_ID && PUBLISHABLE_KEY);
}

export function getCloudbaseEnvMeta(): { envId: string; region: string } {
  return { envId: ENV_ID, region: REGION };
}

/**
 * 获取全站唯一共享的 CloudBase Web SDK 实例（PostgreSQL / RDB 模式）
 * - 使用前端公开安全的 Publishable Key（对应数据库 anon 角色，受严格 RLS 保护）
 * - 绝不在客户端接触或硬编码服务端 API Key
 */
export async function getCloudbaseApp() {
  if (!isCloudbaseConfigured()) return null;
  if (!sharedApp) {
    const sdk = (await import('@cloudbase/js-sdk')).default;
    sharedApp ??= sdk.init({
      env: ENV_ID,
      region: REGION,
      accessKey: PUBLISHABLE_KEY,
      auth: { detectSessionInUrl: true },
    });
  }
  return sharedApp;
}

export async function getCloudbaseRdb() {
  const app = await getCloudbaseApp();
  if (!app) return null;
  return app.rdb();
}

/**
 * 调用 CloudBase PostgreSQL 已授权给 anon 角色的受控 RPC 函数
 * 遵循 CloudBase PG HTTP API 规范：POST /v1/rdb/rest/rpc/<fnName>
 */
export async function callCloudbasePgRpc<T>(
  fnName: string,
  params: Record<string, string | number | boolean>,
): Promise<T> {
  if (!isCloudbaseConfigured()) {
    throw new Error('云端后端尚未配置');
  }
  const url = `https://${ENV_ID}.api.tcloudbasegateway.com/v1/rdb/rest/rpc/${encodeURIComponent(fnName)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${PUBLISHABLE_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const payload = (await res.json()) as { message?: string };
      if (typeof payload?.message === 'string' && payload.message.trim()) {
        detail = payload.message;
      }
    } catch {
      // 保持状态码描述
    }
    throw Object.assign(new Error(detail), {
      rejected: res.status >= 400 && res.status < 500 && res.status !== 408,
    });
  }
  return (await res.json()) as T;
}
