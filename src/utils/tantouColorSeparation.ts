/**
 * 滩头木版年画高清底图像素级五版实时分色引擎
 * 将高清滩头木版年画原图在浏览器离屏 Canvas 中实时提取为 5 套透明遮罩雕版：
 *  - keyline   陡刀浓墨线主版（轮廓、双回纹框、题字、须眉）
 *  - primary   朱砂大红色版
 *  - secondary 雄黄暖金色版
 *  - accent    湘南靛青 / 松烟翠绿版
 *  - kaillian  开脸桃花胭脂与高光点睛粉彩版
 * 支持任意调换天然矿物颜料重着色（Tint）、真实棕刷飞白纹理与套准错位叠印。
 */

export type WoodblockLayerId = 'keyline' | 'primary' | 'secondary' | 'accent' | 'kaillian';

export interface SeparatedWoodblockPlate {
  width: number;
  height: number;
  masks: Record<WoodblockLayerId, HTMLCanvasElement>;
  sourceImage: HTMLImageElement;
}

const separationCache = new Map<string, Promise<SeparatedWoodblockPlate>>();
let tintScratchCanvas: HTMLCanvasElement | null = null;
let grainPatternCanvas: HTMLCanvasElement | null = null;

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d > 1e-5) {
    if (max === rn) {
      h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    } else if (max === gn) {
      h = ((bn - rn) / d + 2) * 60;
    } else {
      h = ((rn - gn) / d + 4) * 60;
    }
  }
  const s = max <= 1e-5 ? 0 : d / max;
  return [h, s, max];
}

function createMaskCanvas(w: number, h: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  imgData: ImageData;
} {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(w, h);
  return { canvas, ctx, imgData };
}

function writeWhiteAlpha(data: Uint8ClampedArray, idx: number, alpha01: number) {
  const a = Math.max(0, Math.min(255, Math.round(alpha01 * 255)));
  if (a <= 2) return;
  data[idx] = 255;
  data[idx + 1] = 255;
  data[idx + 2] = 255;
  data[idx + 3] = Math.max(data[idx + 3], a);
}

/** 构造木版刷墨微观飞白纸纤维遮罩 */
function getWoodblockGrainCanvas(): HTMLCanvasElement {
  if (grainPatternCanvas) return grainPatternCanvas;
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(160, 160);
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let y = 0; y < 160; y++) {
    const streak = Math.sin(y * 0.42) * 0.25 + Math.cos(y * 0.17) * 0.15;
    for (let x = 0; x < 160; x++) {
      const i = (y * 160 + x) * 4;
      const g = Math.max(0, Math.min(1, 0.5 + streak + (rand() - 0.5) * 0.65));
      const v = Math.round(g * 255);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  grainPatternCanvas = c;
  return c;
}

/**
 * 加载高清滩头年画并实时分离为五块雕版透明遮罩（带全局缓存）
 */
export function loadAndSeparateTantouPlate(
  imagePath: string,
  targetW = 600,
  targetH = 800,
): Promise<SeparatedWoodblockPlate> {
  const key = `${imagePath}@${targetW}x${targetH}`;
  const cached = separationCache.get(key);
  if (cached) return cached;

  const task = new Promise<SeparatedWoodblockPlate>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const srcCanvas = document.createElement('canvas');
        srcCanvas.width = targetW;
        srcCanvas.height = targetH;
        const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
        if (!srcCtx) throw new Error('Canvas 2D unavailable');

        srcCtx.drawImage(img, 0, 0, targetW, targetH);
        const pixels = srcCtx.getImageData(0, 0, targetW, targetH).data;

        const keyline = createMaskCanvas(targetW, targetH);
        const primary = createMaskCanvas(targetW, targetH);
        const secondary = createMaskCanvas(targetW, targetH);
        const accent = createMaskCanvas(targetW, targetH);
        const kaillian = createMaskCanvas(targetW, targetH);

        const total = targetW * targetH;
        for (let p = 0; p < total; p++) {
          const i = p * 4;
          const r = pixels[i];
          const g = pixels[i + 1];
          const b = pixels[i + 2];

          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          const [h, s, v] = rgbToHsv(r, g, b);

          // 1. 识别米白手工竹宣纸背景（高明度低饱和度像素直接跳过，保留干净透明背景）
          const isWarmPaper = lum > 0.77 && s < 0.24 && r >= b - 8;
          const isPureBrightPaper = lum > 0.86 && s < 0.3;
          if (isWarmPaper || isPureBrightPaper) continue;

          // 2. 墨线主版（陡刀立线、黑字、须眉、轮廓）
          if (lum < 0.34 && s < 0.52) {
            const inkStrength = Math.min(1, (0.37 - lum) / 0.24);
            writeWhiteAlpha(keyline.imgData.data, i, inkStrength);
            continue;
          }
          if (lum < 0.2) {
            writeWhiteAlpha(keyline.imgData.data, i, 0.96);
            continue;
          }

          // 3. 柔和桃花胭脂 / 开脸粉彩高光版（粉红、桃红、面颊暖红晕）
          const isPinkBlush =
            ((h >= 325 || h <= 16) && lum > 0.56 && s >= 0.14 && s <= 0.58) ||
            (h >= 295 && h < 342 && s >= 0.16);
          if (isPinkBlush) {
            const blushAlpha = Math.min(1, s * 2.2 + (0.85 - lum) * 1.1);
            writeWhiteAlpha(kaillian.imgData.data, i, blushAlpha);
            continue;
          }

          // 4. 朱砂大红色版（红花轿、红袍、红鲤、红灯笼）
          if ((h < 22 || h >= 340) && s >= 0.26) {
            const redWeight = Math.min(1, (s - 0.18) * 1.8 + (0.75 - lum) * 0.5);
            writeWhiteAlpha(primary.imgData.data, i, Math.max(0.35, redWeight));
            continue;
          }

          // 5. 雄黄暖金色版（金甲、金锏、祥光、黄袍、铜锣、暖橙）
          if (h >= 22 && h < 72 && s >= 0.2) {
            const goldWeight = Math.min(1, (s - 0.14) * 1.9 + (0.82 - lum) * 0.65);
            writeWhiteAlpha(secondary.imgData.data, i, Math.max(0.32, goldWeight));
            continue;
          }

          // 6. 湘南靛青 / 松烟翠绿版（荷叶、资水波涛、蓝袍、青绿纹饰）
          if (h >= 72 && h < 275 && s >= 0.12) {
            const coolWeight = Math.min(1, (s - 0.08) * 2.1 + (0.8 - lum) * 0.7);
            writeWhiteAlpha(accent.imgData.data, i, Math.max(0.38, coolWeight));
            continue;
          }

          // 7. 其余灰褐/柔和肉色与细微阴影分别归入墨线柔边或开脸粉彩，避免画面漏白洞
          if (lum < 0.55) {
            writeWhiteAlpha(keyline.imgData.data, i, (0.58 - lum) * 1.45);
          } else if (v > 0.52 && s >= 0.1) {
            writeWhiteAlpha(kaillian.imgData.data, i, Math.min(0.75, s * 1.8));
          }
        }

        keyline.ctx.putImageData(keyline.imgData, 0, 0);
        primary.ctx.putImageData(primary.imgData, 0, 0);
        secondary.ctx.putImageData(secondary.imgData, 0, 0);
        accent.ctx.putImageData(accent.imgData, 0, 0);
        kaillian.ctx.putImageData(kaillian.imgData, 0, 0);

        resolve({
          width: targetW,
          height: targetH,
          masks: {
            keyline: keyline.canvas,
            primary: primary.canvas,
            secondary: secondary.canvas,
            accent: accent.canvas,
            kaillian: kaillian.canvas,
          },
          sourceImage: img,
        });
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error(`无法载入年画素材：${imagePath}`));
    img.src = imagePath;
  });

  separationCache.set(key, task);
  return task;
}

/**
 * 使用指定矿物颜料与按压渗透压力，将单块高清分色雕版拓印到目标宣纸 Canvas 上
 */
export function stampSeparatedLayer(
  targetCtx: CanvasRenderingContext2D,
  plate: SeparatedWoodblockPlate,
  layer: WoodblockLayerId,
  pigmentHex: string,
  destW: number,
  destH: number,
  pressure: number,
  previewOnly = false,
) {
  const maskCanvas = plate.masks[layer];
  if (!maskCanvas) return;

  if (!tintScratchCanvas) {
    tintScratchCanvas = document.createElement('canvas');
  }
  if (tintScratchCanvas.width !== destW || tintScratchCanvas.height !== destH) {
    tintScratchCanvas.width = destW;
    tintScratchCanvas.height = destH;
  }
  const sCtx = tintScratchCanvas.getContext('2d');
  if (!sCtx) return;

  sCtx.clearRect(0, 0, destW, destH);
  sCtx.globalCompositeOperation = 'source-over';
  sCtx.globalAlpha = 1;
  sCtx.drawImage(maskCanvas, 0, 0, destW, destH);

  // 将提取的精确雕版遮罩着色为用户调配的天然矿物颜料
  sCtx.globalCompositeOperation = 'source-in';
  sCtx.fillStyle = pigmentHex;
  sCtx.fillRect(0, 0, destW, destH);

  // 压力偏轻时叠加木纹棕刷微飞白，压力饱满时润泽浸透纸背
  if (!previewOnly && pressure < 0.88) {
    const grain = getWoodblockGrainCanvas();
    const pat = sCtx.createPattern(grain, 'repeat');
    if (pat) {
      sCtx.globalCompositeOperation = 'destination-out';
      sCtx.globalAlpha = Math.max(0, (0.9 - pressure) * 0.36);
      sCtx.fillStyle = pat;
      sCtx.fillRect(0, 0, destW, destH);
    }
  }
  sCtx.globalCompositeOperation = 'source-over';
  sCtx.globalAlpha = 1;

  targetCtx.save();
  // 使用正片叠底（multiply）还原真实手工水性矿物颜料在竹宣纸上叠色渗透的厚重质感
  targetCtx.globalCompositeOperation = layer === 'keyline' ? 'multiply' : 'multiply';
  targetCtx.globalAlpha = previewOnly
    ? 0.24
    : Math.min(0.98, 0.36 + pressure * 0.64);
  targetCtx.drawImage(tintScratchCanvas, 0, 0, destW, destH);
  targetCtx.restore();
}
