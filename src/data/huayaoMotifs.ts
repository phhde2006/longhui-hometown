export interface HuayaoMotif {
  id: string;
  name: string;
  yaoName?: string;
  category: '自然图腾' | '宇宙几何' | '瑞兽民俗';
  meaning: string;
  originNote: string;
  sourceUrl: string;
  gridSize: number; // 15x15 对称清纱数针矩阵
  defaultColorIndex: number;
  /** 返回矩阵坐标 [row, col, colorSlot] (colorSlot: 1=主白/主色, 2=朱砂红, 3=明黄, 4=靛蓝/翠绿) */
  generateCells: () => Array<[number, number, number]>;
}

export const HUAYAO_THREADS = [
  { id: 'white', name: '雪白棉纱（筒裙后片主色）', hex: '#F3EEE3' },
  { id: 'cinnabar', name: '花瑶朱红（头帕/裙边）', hex: '#CF362A' },
  { id: 'turmeric', name: '山野明黄（日芒/彩带）', hex: '#E8B135' },
  { id: 'cobalt', name: '晴空钴蓝（前襟点缀）', hex: '#2F77B3' },
  { id: 'jade', name: '竹叶翠绿（草木意象）', hex: '#3D9970' },
  { id: 'magenta', name: '山茶玫红（盛装喜庆）', hex: '#D14B7B' },
] as const;

export const HUAYAO_CLOTHS = [
  { id: 'indigo', name: '传统藏青粗纱土布', hex: '#182230', gridLine: 'rgba(233,225,208,0.09)' },
  { id: 'deep-ink', name: '深靛墨青土布', hex: '#121821', gridLine: 'rgba(233,225,208,0.08)' },
  { id: 'raw-linen', name: '素白夏布（袖口/绑腿底布）', hex: '#DFD5C0', gridLine: 'rgba(24,34,48,0.12)' },
] as const;

function mirrorQuad(
  points: Array<[number, number, number]>,
  size: number,
): Array<[number, number, number]> {
  const map = new Map<string, [number, number, number]>();
  const last = size - 1;
  for (const [r, c, s] of points) {
    const variants: Array<[number, number]> = [
      [r, c],
      [r, last - c],
      [last - r, c],
      [last - r, last - c],
    ];
    for (const [vr, vc] of variants) {
      if (vr >= 0 && vr < size && vc >= 0 && vc < size) {
        map.set(`${vr},${vc}`, [vr, vc, s]);
      }
    }
  }
  return Array.from(map.values());
}

export const HUAYAO_MOTIFS: HuayaoMotif[] = [
  {
    id: 'rock-flower',
    name: '岩石花（花路岩）',
    yaoName: '瑶语称“干杯约 / 杯干约”',
    category: '自然图腾',
    meaning: '花瑶族群最具代表性的标志母题，寓意风调雨顺、五谷丰登与顽强生命力。',
    originNote:
      '据花瑶口传与非遗文献记载，此纹模仿雪峰山高寒岩石上生长的一种天然菌体花纹。每逢年成丰稔时岩石纹路尤为显露，花瑶姑娘遂凭清纱数针法将其织入筒裙与头帕。',
    sourceUrl: 'https://baike.texnet.com.cn/view-19264.html',
    gridSize: 15,
    defaultColorIndex: 0,
    generateCells: () => {
      const q: Array<[number, number, number]> = [
        // 中心花蕊
        [7, 7, 2],
        [6, 7, 3],
        [7, 6, 3],
        [6, 6, 1],
        // 岩石瓣扩散菱形
        [5, 7, 1],
        [7, 5, 1],
        [5, 5, 2],
        [4, 6, 1],
        [6, 4, 1],
        [4, 4, 1],
        [3, 5, 3],
        [5, 3, 3],
        [3, 7, 1],
        [7, 3, 1],
        [2, 6, 1],
        [6, 2, 1],
        [2, 4, 2],
        [4, 2, 2],
        [2, 2, 3],
        // 外廓回勾
        [1, 7, 2],
        [7, 1, 2],
        [1, 5, 1],
        [5, 1, 1],
        [1, 3, 1],
        [3, 1, 1],
        [0, 6, 1],
        [6, 0, 1],
        [0, 1, 4],
        [1, 0, 4],
      ];
      return mirrorQuad(q, 15);
    },
  },
  {
    id: 'sun-motif',
    name: '太阳纹（八芒日轮）',
    category: '宇宙几何',
    meaning: '高寒山区光照珍贵，太阳纹象征光明温暖、驱寒辟邪与生生不息。',
    originNote:
      '花瑶聚居于海拔 1,300 米以上云雾山地，筒裙后片常见以中心菱形向八方放射锯齿芒线的太阳几何阵，体现“图案套图案”的严谨对称法则。',
    sourceUrl: 'https://baike.baidu.com/item/%E6%8C%91%E8%8A%B1%EF%BC%88%E8%8A%B1%E7%91%B6%E6%8C%91%E8%8A%B1%EF%BC%89/53263506',
    gridSize: 15,
    defaultColorIndex: 2,
    generateCells: () => {
      const q: Array<[number, number, number]> = [
        [7, 7, 2],
        [6, 7, 2],
        [7, 6, 2],
        [6, 6, 3],
        [5, 7, 3],
        [7, 5, 3],
        [5, 6, 1],
        [6, 5, 1],
        [4, 7, 1],
        [7, 4, 1],
        [4, 4, 3],
        [3, 3, 2],
        [2, 2, 1],
        [1, 1, 3],
        [0, 7, 2],
        [7, 0, 2],
        [1, 7, 1],
        [7, 1, 1],
        [2, 7, 3],
        [7, 2, 3],
        [3, 5, 1],
        [5, 3, 1],
        [2, 5, 1],
        [5, 2, 1],
        [1, 4, 4],
        [4, 1, 4],
      ];
      return mirrorQuad(q, 15);
    },
  },
  {
    id: 'wanzi-border',
    name: '万字连绵纹',
    category: '宇宙几何',
    meaning: '四方连缀、绵延不绝，寄托族群血脉长存与家宅平安顺遂。',
    originNote:
      '花瑶挑花广受几何连纹传统滋养，常与铜钱纹、回字纹嵌套作筒裙边饰与中心骨架，借助粗纱土布正交经纬天然生成凌厉直角韵律。',
    sourceUrl: 'https://baike.texnet.com.cn/view-19264.html',
    gridSize: 15,
    defaultColorIndex: 0,
    generateCells: () => {
      const pts: Array<[number, number, number]> = [];
      // 十字主干
      for (let i = 2; i <= 12; i++) {
        pts.push([7, i, 1], [i, 7, 1]);
      }
      // 卍字四臂折钩
      for (let k = 2; k <= 6; k++) {
        pts.push([2, k, 2], [k, 12, 2], [12, 14 - k, 2], [14 - k, 2, 2]);
      }
      // 四角回纹嵌套
      const corners: Array<[number, number, number]> = [
        [0, 0, 3],
        [0, 1, 3],
        [1, 0, 3],
        [0, 3, 1],
        [0, 4, 1],
        [3, 0, 1],
        [4, 0, 1],
        [4, 4, 4],
        [4, 5, 1],
        [5, 4, 1],
      ];
      return [...pts, ...mirrorQuad(corners, 15)];
    },
  },
  {
    id: 'lantern-pumpkin',
    name: '灯笼纹（南瓜纹）',
    category: '自然图腾',
    meaning: '高寒农耕丰收与团圆喜庆的写照，又称南瓜纹，常见于节庆盛装。',
    originNote:
      '花瑶先民将田间瓜果与节庆灯笼提炼为饱满多瓣的八角对称网格，外围点缀小花籽（“打子花”），疏密相生。',
    sourceUrl: 'https://baike.texnet.com.cn/view-19264.html',
    gridSize: 15,
    defaultColorIndex: 1,
    generateCells: () => {
      const q: Array<[number, number, number]> = [
        [7, 7, 3],
        [6, 7, 2],
        [5, 7, 2],
        [4, 7, 2],
        [3, 7, 3],
        [2, 7, 1],
        [1, 7, 1],
        [7, 6, 2],
        [7, 5, 1],
        [7, 4, 2],
        [7, 3, 2],
        [7, 2, 3],
        [6, 5, 2],
        [5, 5, 1],
        [4, 5, 2],
        [3, 5, 2],
        [6, 3, 2],
        [5, 3, 2],
        [4, 3, 1],
        [3, 4, 2],
        [2, 5, 3],
        [2, 6, 1],
        [1, 6, 1],
        [0, 5, 4],
        [5, 0, 4],
        [1, 2, 1],
        [2, 1, 1],
      ];
      return mirrorQuad(q, 15);
    },
  },
  {
    id: 'twin-tigers',
    name: '《对虎》纹样意象',
    category: '瑞兽民俗',
    meaning: '虎形山因山势似卧虎得名，双虎对峙象征驱邪镇寨与族群勇武护佑。',
    originNote:
      '《对虎》是花瑶挑花传统动物类经典构图之一，双虎身躯之内亦套绣菱花与几何细纹，造型古拙夸张、左右严格均衡对称。',
    sourceUrl: 'https://baike.baidu.com/item/%E6%8C%91%E8%8A%B1%EF%BC%88%E8%8A%B1%E7%91%B6%E6%8C%91%E8%8A%B1%EF%BC%89/53263506',
    gridSize: 15,
    defaultColorIndex: 0,
    generateCells: () => {
      // 左右对称双虎 + 中轴镇山树
      const half: Array<[number, number, number]> = [
        // 中轴古树
        [1, 7, 4],
        [2, 7, 4],
        [3, 7, 1],
        [4, 7, 1],
        [5, 7, 2],
        [6, 7, 1],
        [7, 7, 3],
        [8, 7, 1],
        [9, 7, 2],
        [10, 7, 1],
        [11, 7, 1],
        [12, 7, 4],
        [13, 7, 4],
        // 虎首（朝向中轴）
        [4, 5, 2],
        [4, 4, 1],
        [5, 5, 3],
        [5, 4, 2],
        [5, 3, 1],
        [6, 5, 1],
        [6, 4, 1],
        // 虎背与身躯花纹
        [7, 4, 1],
        [7, 3, 3],
        [7, 2, 1],
        [8, 4, 1],
        [8, 3, 2],
        [8, 2, 1],
        [9, 4, 1],
        [9, 3, 1],
        [9, 2, 3],
        // 虎尾上扬
        [6, 1, 2],
        [7, 1, 1],
        [5, 1, 3],
        // 虎足抓地
        [10, 5, 1],
        [11, 5, 2],
        [10, 2, 1],
        [11, 2, 2],
        [12, 1, 1],
        [12, 5, 1],
        // 上下花边
        [1, 2, 1],
        [1, 4, 3],
        [13, 2, 1],
        [13, 4, 3],
      ];
      const map = new Map<string, [number, number, number]>();
      for (const [r, c, s] of half) {
        map.set(`${r},${c}`, [r, c, s]);
        map.set(`${r},${14 - c}`, [r, 14 - c, s]);
      }
      return Array.from(map.values());
    },
  },
  {
    id: 'four-fish',
    name: '《四鱼闹海》纹样意象',
    category: '瑞兽民俗',
    meaning: '四鱼戏水、尾鳍相衔，象征富足欢欣、水泽丰饶与子孙繁盛。',
    originNote:
      '参考花瑶挑花传统名作《四鱼闹海》构图原则：四尾对称分布于四角朝心汇聚，鱼尾相交处嵌套小鱼与花草星点，繁复饱满而不失灵动。',
    sourceUrl: 'https://baike.baidu.com/item/%E6%8C%91%E8%8A%B1%EF%BC%88%E8%8A%B1%E7%91%B6%E6%8C%91%E8%8A%B1%EF%BC%89/53263506',
    gridSize: 15,
    defaultColorIndex: 3,
    generateCells: () => {
      const q: Array<[number, number, number]> = [
        // 中心水涡
        [7, 7, 4],
        [6, 7, 1],
        [7, 6, 1],
        // 鱼尾相交处小鱼意象
        [5, 5, 2],
        [6, 5, 3],
        [5, 6, 3],
        // 主鱼躯干对角展开
        [4, 4, 1],
        [4, 3, 4],
        [3, 4, 4],
        [3, 3, 2],
        [3, 2, 1],
        [2, 3, 1],
        [2, 2, 3],
        [1, 2, 1],
        [2, 1, 1],
        [1, 1, 2],
        // 水波浪花
        [0, 4, 4],
        [4, 0, 4],
        [1, 5, 1],
        [5, 1, 1],
        [0, 6, 3],
        [6, 0, 3],
      ];
      return mirrorQuad(q, 15);
    },
  },
];
