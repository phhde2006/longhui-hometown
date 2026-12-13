/**
 * 将高分辨率画布压缩为轻量缩略图 dataURL（默认最大宽度 360px，WebP 0.78 质量，不支持时回退 JPEG），
 * 防止在 localStorage 中写入多张全尺寸 PNG 触发 5MB 配额溢出。
 */
export function createMemoryThumbnail(source: HTMLCanvasElement, maxWidth = 360): string {
  const sw = source.width || 1;
  const sh = source.height || 1;
  const scale = sw > maxWidth ? maxWidth / sw : 1;
  const tw = Math.max(1, Math.round(sw * scale));
  const th = Math.max(1, Math.round(sh * scale));

  const thumb = document.createElement('canvas');
  thumb.width = tw;
  thumb.height = th;
  const ctx = thumb.getContext('2d');
  if (!ctx) {
    return source.toDataURL('image/jpeg', 0.78);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, tw, th);

  try {
    const webp = thumb.toDataURL('image/webp', 0.78);
    if (webp.startsWith('data:image/webp')) {
      return webp;
    }
  } catch {
    // 忽略旧环境 WebP 编码异常，回退 JPEG
  }
  return thumb.toDataURL('image/jpeg', 0.8);
}
