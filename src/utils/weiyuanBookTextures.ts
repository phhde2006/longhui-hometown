import * as THREE from 'three';
import { WEIYUAN_BOOK_PAGES, WeiYuanBookPage } from '../data/weiyuanArchive';

export interface BookSpreadTextures {
  left: THREE.CanvasTexture;
  right: THREE.CanvasTexture;
}

/** 绘制仿清代泛黄宣纸底纹 + 乌丝栏双边框与黑口鱼尾版心 */
function drawAncientPageBase(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  side: 'left' | 'right',
  volumeLabel: string,
) {
  // 1. 古旧宣纸底色与边角微泛黄
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#eadec2');
  bg.addColorStop(0.5, '#e2d3b0');
  bg.addColorStop(1, '#d7c39a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 2. 细腻宣纸纸筋与岁月斑晕
  ctx.strokeStyle = 'rgba(120, 92, 54, 0.065)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 65; i++) {
    const y = (i * 13) % h;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y + ((i % 3) - 1) * 2);
    ctx.stroke();
  }

  // 书脊阴影渐变（靠近装订边自然加深，增强立体合缝感）
  const spineGrad =
    side === 'left'
      ? ctx.createLinearGradient(w - 58, 0, w, 0)
      : ctx.createLinearGradient(0, 0, 58, 0);
  if (side === 'left') {
    spineGrad.addColorStop(0, 'rgba(35, 24, 14, 0)');
    spineGrad.addColorStop(1, 'rgba(35, 24, 14, 0.24)');
    ctx.fillStyle = spineGrad;
    ctx.fillRect(w - 58, 0, 58, h);
  } else {
    spineGrad.addColorStop(0, 'rgba(35, 24, 14, 0.24)');
    spineGrad.addColorStop(1, 'rgba(35, 24, 14, 0)');
    ctx.fillStyle = spineGrad;
    ctx.fillRect(0, 0, 58, h);
  }

  // 3. 传统清代雕版“四周双边”乌丝栏外框
  const padX = 44;
  const padY = 48;
  ctx.strokeStyle = '#2d2318';
  ctx.lineWidth = 3.2;
  ctx.strokeRect(padX, padY, w - padX * 2, h - padY * 2);
  ctx.lineWidth = 1.2;
  ctx.strokeRect(padX + 7, padY + 7, w - (padX + 7) * 2, h - (padY + 7) * 2);

  // 4. 靠近书口的版心鱼尾与书名题签
  const banxinX = side === 'left' ? padX + 26 : w - padX - 26;
  ctx.strokeStyle = 'rgba(45, 35, 24, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(banxinX - 12, padY + 7);
  ctx.lineTo(banxinX - 12, h - padY - 7);
  ctx.moveTo(banxinX + 12, padY + 7);
  ctx.lineTo(banxinX + 12, h - padY - 7);
  ctx.stroke();

  // 黑鱼尾装饰
  ctx.fillStyle = '#2d2318';
  ctx.beginPath();
  ctx.moveTo(banxinX - 11, padY + 84);
  ctx.lineTo(banxinX + 11, padY + 84);
  ctx.lineTo(banxinX + 11, padY + 104);
  ctx.lineTo(banxinX, padY + 95);
  ctx.lineTo(banxinX - 11, padY + 104);
  ctx.closePath();
  ctx.fill();

  // 版心竖排《海国图志》
  ctx.fillStyle = '#2b2016';
  ctx.font = 'bold 16px "Noto Serif SC", serif';
  ctx.textAlign = 'center';
  const bookTitle = '海國圖志';
  for (let i = 0; i < bookTitle.length; i++) {
    ctx.fillText(bookTitle[i], banxinX, padY + 132 + i * 24);
  }

  ctx.font = '12px "Noto Serif SC", serif';
  ctx.fillStyle = '#6c3222';
  const shortVol = volumeLabel.split('·')[0].trim();
  for (let i = 0; i < shortVol.length; i++) {
    ctx.fillText(shortVol[i], banxinX, h - padY - 120 + i * 19);
  }
}

/** 绘制右页：清代雕版竖排经典经世文卷与朱砂句读圈点 */
function createRightTextPageTexture(page: WeiYuanBookPage): THREE.CanvasTexture {
  const w = 640;
  const h = 840;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  drawAncientPageBase(ctx, w, h, 'right', page.volumeLabel);

  // 绘制古籍竖行界格（乌丝栏）
  const innerLeft = 64;
  const innerRight = w - 98;
  const innerTop = 68;
  const innerBottom = h - 68;
  const cols = 10;
  const colW = (innerRight - innerLeft) / cols;

  ctx.strokeStyle = 'rgba(45, 35, 24, 0.24)';
  ctx.lineWidth = 1;
  for (let c = 1; c < cols; c++) {
    const x = innerRight - c * colW;
    ctx.beginPath();
    ctx.moveTo(x, innerTop);
    ctx.lineTo(x, innerBottom);
    ctx.stroke();
  }

  // 最右第 1 列：粗体卷标题
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1e1610';
  ctx.font = 'bold 26px "Noto Serif SC", serif';
  const titleChars = Array.from(page.title.replace(/[《》]/g, ''));
  const col0X = innerRight - colW * 0.5;
  titleChars.slice(0, 14).forEach((ch, idx) => {
    ctx.fillText(ch, col0X, innerTop + 44 + idx * 36);
  });

  // 第 2 列：朱砂名言摘录 + 圈点批注
  const col1X = innerRight - colW * 1.5;
  ctx.fillStyle = '#9e2b22';
  ctx.font = 'bold 20px "Noto Serif SC", serif';
  const excerptChars = Array.from(page.excerpt.replace(/[“”]/g, ''));
  excerptChars.slice(0, 21).forEach((ch, idx) => {
    const y = innerTop + 40 + idx * 30;
    ctx.fillText(ch, col1X, y);
    // 古籍朱砂重点圈点
    if (idx % 3 === 1 && !/[，。…；？：]/.test(ch)) {
      ctx.beginPath();
      ctx.arc(col1X + 14, y - 5, 2.6, 0, Math.PI * 2);
      ctx.strokeStyle = '#b4352a';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  });

  // 第 3~9 列：竖排正文释义（由右向左逐列铺开）
  ctx.fillStyle = '#271e15';
  ctx.font = '18px "Noto Serif SC", serif';
  const bodyChars = Array.from(page.commentary);
  const charsPerCol = 23;
  let cursor = 0;
  for (let c = 2; c < cols && cursor < bodyChars.length; c++) {
    const cx = innerRight - colW * (c + 0.5);
    for (let row = 0; row < charsPerCol && cursor < bodyChars.length; row++) {
      const ch = bodyChars[cursor++];
      const y = innerTop + 36 + row * 28.5;
      ctx.fillText(ch, cx, y);
      if (ch === '。' || ch === '，') {
        ctx.fillStyle = '#b4352a';
        ctx.beginPath();
        ctx.arc(cx + 10, y - 4, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#271e15';
      }
    }
  }

  // 左下角朱砂篆书藏书印章「古微堂」
  const sealX = innerLeft + 14;
  const sealY = innerBottom - 82;
  ctx.fillStyle = '#ae3027';
  ctx.fillRect(sealX, sealY, 44, 66);
  ctx.strokeStyle = '#eadec2';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(sealX + 3, sealY + 3, 38, 60);
  ctx.fillStyle = '#eadec2';
  ctx.font = 'bold 16px "Noto Serif SC", serif';
  ctx.fillText('古', sealX + 22, sealY + 23);
  ctx.fillText('微', sealX + 22, sealY + 42);
  ctx.fillText('堂', sealX + 22, sealY + 60);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** 绘制左页：清代线描古舆图、经纬罗盘、山海波纹与地理节点考注 */
function createLeftMapPageTexture(page: WeiYuanBookPage, pageIdx: number): THREE.CanvasTexture {
  const w = 640;
  const h = 840;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  drawAncientPageBase(ctx, w, h, 'left', page.volumeLabel);

  const mapLeft = 96;
  const mapTop = 82;
  const mapW = w - 160;
  const mapH = 490;

  // 舆图框线
  ctx.strokeStyle = '#33271a';
  ctx.lineWidth = 2;
  ctx.strokeRect(mapLeft, mapTop, mapW, mapH);

  // 古地图计里画方经纬网
  ctx.strokeStyle = 'rgba(55, 42, 28, 0.16)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 8; i++) {
    const gx = mapLeft + (mapW / 8) * i;
    ctx.beginPath();
    ctx.moveTo(gx, mapTop);
    ctx.lineTo(gx, mapTop + mapH);
    ctx.stroke();
  }
  for (let j = 1; j < 10; j++) {
    const gy = mapTop + (mapH / 10) * j;
    ctx.beginPath();
    ctx.moveTo(mapLeft, gy);
    ctx.lineTo(mapLeft + mapW, gy);
    ctx.stroke();
  }

  // 线描海波纹与山峦符号
  ctx.strokeStyle = 'rgba(39, 64, 78, 0.42)';
  ctx.lineWidth = 1.4;
  for (let row = 0; row < 5; row++) {
    const wy = mapTop + 310 + row * 34;
    ctx.beginPath();
    for (let x = mapLeft + 16; x < mapLeft + mapW - 16; x += 26) {
      ctx.arc(x, wy, 13, Math.PI * 1.15, Math.PI * 1.85);
    }
    ctx.stroke();
  }

  // 依据不同卷次绘制专属舆图意象
  ctx.save();
  ctx.strokeStyle = '#2a2016';
  ctx.lineWidth = 2;
  const cx = mapLeft + mapW * 0.5;
  const cy = mapTop + mapH * 0.46;

  if (pageIdx === 0) {
    // 卷一：沙洲读书楼与雪峰山脉资水图
    for (let m = 0; m < 6; m++) {
      const mx = mapLeft + 62 + m * 68;
      const my = mapTop + 170 + (m % 2) * 28;
      ctx.beginPath();
      ctx.moveTo(mx - 44, my + 48);
      ctx.quadraticCurveTo(mx, my - 46, mx + 44, my + 48);
      ctx.stroke();
    }
    // 读书楼屋檐意象
    ctx.fillStyle = 'rgba(42, 32, 22, 0.14)';
    ctx.fillRect(cx - 56, cy + 20, 112, 64);
    ctx.strokeRect(cx - 56, cy + 20, 112, 64);
    ctx.beginPath();
    ctx.moveTo(cx - 78, cy + 20);
    ctx.lineTo(cx, cy - 24);
    ctx.lineTo(cx + 78, cy + 20);
    ctx.closePath();
    ctx.stroke();
  } else if (pageIdx === 1) {
    // 卷二：江淮漕运与东南沿海海运图
    ctx.beginPath();
    ctx.moveTo(mapLeft + 60, mapTop + 95);
    ctx.bezierCurveTo(cx + 40, mapTop + 160, cx - 60, cy + 50, mapLeft + mapW - 55, mapTop + 340);
    ctx.stroke();
    ctx.strokeStyle = '#a83328';
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(mapLeft + 95, mapTop + 360);
    ctx.quadraticCurveTo(cx + 95, cy - 10, mapLeft + mapW - 70, mapTop + 95);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    // 卷三 & 卷四：东西半球双圆古舆图 + 隆回放射远洋航线
    const r = 104;
    ctx.beginPath();
    ctx.arc(cx - 98, cy, r, 0, Math.PI * 2);
    ctx.arc(cx + 98, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    // 经纬弧线
    ctx.lineWidth = 1.1;
    for (const ox of [cx - 98, cx + 98]) {
      for (const rx of [32, 66]) {
        ctx.beginPath();
        ctx.ellipse(ox, cy, rx, r, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(ox - r, cy);
      ctx.lineTo(ox + r, cy);
      ctx.moveTo(ox - r * 0.86, cy - 52);
      ctx.lineTo(ox + r * 0.86, cy - 52);
      ctx.moveTo(ox - r * 0.86, cy + 52);
      ctx.lineTo(ox + r * 0.86, cy + 52);
      ctx.stroke();
    }
    // 跨洋朱砂航路弧
    ctx.strokeStyle = '#b4352a';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(cx - 64, cy - 18);
    ctx.quadraticCurveTo(cx, cy - 92, cx + 82, cy - 26);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  // 朱砂地标圆点与传统罗盘针
  const pinX = mapLeft + mapW * (0.34 + pageIdx * 0.12);
  const pinY = mapTop + mapH * (0.48 - (pageIdx % 2) * 0.08);
  ctx.fillStyle = '#b8352a';
  ctx.beginPath();
  ctx.arc(pinX, pinY, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b8352a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(pinX, pinY, 15, 0, Math.PI * 2);
  ctx.stroke();

  // 古罗盘方位标
  const compX = mapLeft + mapW - 54;
  const compY = mapTop + 56;
  ctx.strokeStyle = '#33271a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(compX, compY, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(compX, compY - 22);
  ctx.lineTo(compX, compY + 22);
  ctx.moveTo(compX - 22, compY);
  ctx.lineTo(compX + 22, compY);
  ctx.stroke();
  ctx.fillStyle = '#9e2b22';
  ctx.font = 'bold 12px "Noto Serif SC", serif';
  ctx.textAlign = 'center';
  ctx.fillText('北', compX, compY - 29);

  // 舆图标题条
  ctx.fillStyle = '#eadec2';
  ctx.fillRect(mapLeft + 18, mapTop + 16, 212, 34);
  ctx.strokeStyle = '#2d2318';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(mapLeft + 18, mapTop + 16, 212, 34);
  ctx.fillStyle = '#231a12';
  ctx.font = 'bold 17px "Noto Serif SC", serif';
  ctx.textAlign = 'left';
  ctx.fillText(`舆图 · ${page.geoNode.name}`, mapLeft + 28, mapTop + 39);

  // 舆图下方传统眉批与经纬纪年
  const noteTop = mapTop + mapH + 28;
  ctx.fillStyle = '#8b2f24';
  ctx.font = 'bold 16px "Noto Serif SC", serif';
  ctx.fillText(
    `${page.year} · ${page.geoNode.region}（${page.geoNode.lat.toFixed(2)}°N, ${Math.abs(page.geoNode.lon).toFixed(2)}°${page.geoNode.lon >= 0 ? 'E' : 'W'}）`,
    mapLeft,
    noteTop,
  );

  // 自动换行绘制清晰考注
  ctx.fillStyle = '#2d2218';
  ctx.font = '16px "Noto Serif SC", serif';
  const chars = Array.from(page.geoNode.insight);
  let line = '';
  let y = noteTop + 32;
  for (const ch of chars) {
    const test = line + ch;
    if (ctx.measureText(test).width > mapW) {
      ctx.fillText(line, mapLeft, y);
      line = ch;
      y += 26;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, mapLeft, y);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** 一次性生成全部 4 卷《海国图志》双页高清 Canvas 贴图 */
export function buildAllWeiYuanBookTextures(): BookSpreadTextures[] {
  return WEIYUAN_BOOK_PAGES.map((pg, idx) => ({
    left: createLeftMapPageTexture(pg, idx),
    right: createRightTextPageTexture(pg),
  }));
}

/** 生成古籍厚叠书页侧边发黄切口细纹贴图 */
export function createBookEdgeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d7c59d';
  ctx.fillRect(0, 0, 64, 256);
  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(62, 44, 24, 0.24)' : 'rgba(255, 248, 232, 0.22)';
    ctx.fillRect(0, y, 64, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}
