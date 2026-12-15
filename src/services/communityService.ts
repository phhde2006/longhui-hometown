import { callCloudbasePgRpc, getCloudbaseRdb, isCloudbaseConfigured } from '../lib/cloudbase';
import { SceneId } from '../data/types';

export const LONGHUI_TOWNSHIPS = [
  '桃花坪 / 桃洪镇',
  '虎形山瑶族乡',
  '滩头镇',
  '司门前镇',
  '小沙江镇',
  '七江镇',
  '白马山 / 北山',
  '远方故人',
] as const;

export type LonghuiTownship = (typeof LONGHUI_TOWNSHIPS)[number];

export interface GuestbookEntry {
  id: number;
  nickname: string;
  township: string;
  message: string;
  scene_tag: string;
  likes: number;
  created_at: string;
}

export type SharedArtworkKind = 'stitch' | 'print' | 'sound' | 'memory';

export interface SharedArtwork {
  id: string;
  kind: SharedArtworkKind;
  title: string;
  creator_name: string;
  region: string;
  note: string;
  image_data_url: string;
  likes: number;
  created_at: string;
}

export interface HomecomingStat {
  township: string;
  visit_count: number;
  updated_at?: string;
}

interface PostgrestErrorShape {
  message?: string;
  details?: string;
  code?: string;
}

function formatError(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const e = err as PostgrestErrorShape;
    if (typeof e.message === 'string' && e.message.trim()) {
      return e.message;
    }
  }
  return fallback;
}

const VISIT_RECORDED_KEY = 'longhui_homecoming_visit_recorded_v1';

export function isCommunityCloudReady(): boolean {
  return isCloudbaseConfigured();
}

export async function fetchHomecomingStats(): Promise<HomecomingStat[]> {
  const rdb = await getCloudbaseRdb();
  if (!rdb) return [];
  const { data, error } = await rdb
    .from('homecoming_stats')
    .select('township,visit_count,updated_at')
    .order('visit_count', { ascending: false });
  if (error) {
    throw new Error(formatError(error, '读取归乡统计失败'));
  }
  return Array.isArray(data) ? (data as HomecomingStat[]) : [];
}

/**
 * 每次浏览器会话自动记录一次归乡足迹（默认归入「远方故人」或用户所选家乡乡镇）
 */
let visitState = '';
function markVisit(state: string) {
  visitState = state;
  try {
    sessionStorage.setItem(VISIT_RECORDED_KEY, state);
  } catch {
    /* Session storage unavailable */
  }
}
export async function recordHomecomingVisit(
  township: string = '远方故人',
  force = false,
): Promise<number | null> {
  if (!isCloudbaseConfigured()) return null;
  if (!force) {
    try {
      visitState = sessionStorage.getItem(VISIT_RECORDED_KEY) || visitState;
    } catch {
      /* in-memory only */
    }
    if (visitState) return null;
    markVisit('pending');
  }
  try {
    const count = await callCloudbasePgRpc<number>('record_homecoming_visit', {
      target_township: township,
    });
    if (!force) markVisit(typeof count === 'number' ? '1' : 'unknown');
    return typeof count === 'number' ? count : null;
  } catch (error) {
    if (!force) markVisit((error as { rejected?: boolean })?.rejected ? '' : 'unknown');
    throw error;
  }
}

export async function fetchGuestbookEntries(
  townshipFilter?: string,
  limit = 30,
): Promise<GuestbookEntry[]> {
  const rdb = await getCloudbaseRdb();
  if (!rdb) return [];
  let query = rdb
    .from('hometown_guestbook')
    .select('id,nickname,township,message,scene_tag,likes,created_at')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (townshipFilter && townshipFilter !== '全部') {
    query = query.eq('township', townshipFilter);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(formatError(error, '加载山河留墨失败'));
  }
  return Array.isArray(data) ? (data as GuestbookEntry[]) : [];
}

export async function createGuestbookEntry(payload: {
  nickname: string;
  township: string;
  message: string;
  sceneTag: SceneId;
}): Promise<GuestbookEntry> {
  const rdb = await getCloudbaseRdb();
  if (!rdb) {
    throw new Error('云端后端尚未配置，请先填写 CloudBase 环境变量');
  }
  const nickname = payload.nickname.trim();
  const township = payload.township.trim();
  const message = payload.message.trim();

  if (nickname.length < 1 || nickname.length > 24) {
    throw new Error('称呼请填写 1 至 24 个字符');
  }
  if (message.length < 2 || message.length > 200) {
    throw new Error('故乡寄语请填写 2 至 200 个字符');
  }

  const { data, error } = await rdb
    .from('hometown_guestbook')
    .insert({
      nickname,
      township,
      message,
      scene_tag: payload.sceneTag,
      likes: 0,
    })
    .select('id,nickname,township,message,scene_tag,likes,created_at')
    .single();

  if (error || !data) {
    throw new Error(formatError(error, '提交留墨失败，请稍后再试'));
  }
  return data as GuestbookEntry;
}

export async function likeGuestbookEntry(id: number): Promise<number> {
  const count = await callCloudbasePgRpc<number>('increment_guestbook_like', { row_id: id });
  return typeof count === 'number' ? count : 0;
}

export async function fetchSharedArtworks(
  kindFilter?: 'all' | SharedArtworkKind,
  limit = 12,
  offset = 0,
): Promise<SharedArtwork[]> {
  const rdb = await getCloudbaseRdb();
  if (!rdb) return [];
  let query = rdb
    .from('shared_artworks')
    .select('id,kind,title,creator_name,region,note,image_data_url,likes,created_at')
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (kindFilter && kindFilter !== 'all') {
    query = query.eq('kind', kindFilter);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(formatError(error, '加载云端非遗画廊失败'));
  }
  return Array.isArray(data) ? (data as SharedArtwork[]) : [];
}

export async function fetchSharedArtworkById(id: string): Promise<SharedArtwork | null> {
  const rdb = await getCloudbaseRdb();
  if (!rdb) return null;
  const { data, error } = await rdb
    .from('shared_artworks')
    .select('id,kind,title,creator_name,region,note,image_data_url,likes,created_at')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    throw new Error(formatError(error, '查询分享作品失败'));
  }
  return (data as SharedArtwork | null) ?? null;
}

export async function publishSharedArtwork(payload: {
  kind: SharedArtworkKind;
  title: string;
  creatorName: string;
  region: string;
  note: string;
  imageDataUrl: string;
}): Promise<SharedArtwork> {
  const rdb = await getCloudbaseRdb();
  if (!rdb) {
    throw new Error('云端后端尚未配置，无法生成云端分享链接');
  }
  const title = payload.title.trim().slice(0, 60);
  const creatorName = (payload.creatorName.trim() || '隆回故人').slice(0, 24);
  const region = (payload.region.trim() || '湖南省邵阳市隆回县').slice(0, 48);
  const note = payload.note.trim().slice(0, 240);

  if (!payload.imageDataUrl.startsWith('data:image/')) {
    throw new Error('作品图片格式不受支持');
  }
  if (payload.imageDataUrl.length > 160000) {
    throw new Error('作品缩略图超出云端上限，请重试压缩后分享');
  }

  const { data, error } = await rdb
    .from('shared_artworks')
    .insert({
      kind: payload.kind,
      title,
      creator_name: creatorName,
      region,
      note,
      image_data_url: payload.imageDataUrl,
      likes: 0,
    })
    .select('id,kind,title,creator_name,region,note,image_data_url,likes,created_at')
    .single();

  if (error || !data) {
    throw new Error(formatError(error, '发布云端作品失败'));
  }
  return data as SharedArtwork;
}

export async function likeSharedArtwork(id: string): Promise<number> {
  const count = await callCloudbasePgRpc<number>('increment_artwork_like', { work_id: id });
  return typeof count === 'number' ? count : 0;
}

export function buildArtworkShareUrl(artworkId: string): string {
  if (typeof window === 'undefined') return `?work=${artworkId}`;
  const url = new URL(window.location.href);
  url.searchParams.set('work', artworkId);
  return url.toString();
}
