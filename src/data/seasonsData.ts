import { SeasonId } from '../store/useJourneyStore';

export interface SeasonShowcaseSpec {
  id: SeasonId;
  shortLabel: string;
  title: string;
  solarPeriod: string;
  region: string;
  imagePath: string;
  specialties: Array<{
    name: string;
    badge: string;
  }>;
  description: string;
  visualAttribution: string;
  sourceUrl: string;
  accentColor: string;
}

export const LONGHUI_SEASONS: SeasonShowcaseSpec[] = [
  {
    id: 'spring',
    shortLabel: '春 · 油菜烟雨',
    title: '春 · 油菜花梯田与春雨古镇',
    solarPeriod: '惊蛰 — 谷雨 · 资水春涨',
    region: '桃花坪 — 滩头古镇 — 司门前河谷',
    imagePath: '/assets/seasons/spring-rapeseed.webp',
    specialties: [
      { name: '河谷油菜花梯田', badge: '春日农耕' },
      { name: '滩头嫩楠竹抄纸', badge: '国家级非遗原料' },
      { name: '高寒春茶春笋', badge: '雪峰山货' },
    ],
    description:
      '细雨润泽雪峰山麓，河谷梯田连片铺开金黄油菜花海；滩头纸农抢在立夏前砍下当年生嫩楠竹入池浸泡，为百日手工抄纸备料。',
    visualAttribution:
      '风物画卷为依据隆回春季河谷农耕地貌特征以 AI 数字艺术再创作（Nano Banana 3），非实地航拍原照。',
    sourceUrl: 'https://www.longhui.gov.cn/',
    accentColor: '#D6BE58',
  },
  {
    id: 'summer',
    shortLabel: '夏 · 银花满坡',
    title: '夏 · 小沙江金银花海',
    solarPeriod: '芒种 — 大暑 · 22 万亩飘香',
    region: '小沙江镇 — 虎形山瑶族乡 — 麻塘山乡',
    imagePath: '/assets/seasons/summer-honeysuckle.webp',
    specialties: [
      { name: '隆回金银花', badge: '国家地理标志' },
      { name: '中国金银花之乡', badge: '全国核心产区' },
      { name: '花瑶“讨僚皈”', badge: '省级非遗盛节' },
    ],
    description:
      '海拔千米以上的小沙江与虎形山漫山遍野绽放初开银白、渐转金黄的金银花藤；晨雾未散，乡亲们背着竹篓采摘花蕾、满架摊晒，农历七月还迎来花瑶“讨僚皈”狂欢。',
    visualAttribution:
      '风物画卷为依据隆回小沙江金银花种植风貌以 AI 数字艺术再创作（Nano Banana 3），非实地实拍原照。',
    sourceUrl: 'https://www.longhui.gov.cn/',
    accentColor: '#E8DA82',
  },
  {
    id: 'autumn',
    shortLabel: '秋 · 百合三辣',
    title: '秋 · 龙牙百合、隆回三辣与稻浪',
    solarPeriod: '处暑 — 霜降 · 院坝晒秋',
    region: '万贯冲高山梯田 — 南部丘陵农家',
    imagePath: '/assets/seasons/autumn-harvest.webp',
    specialties: [
      { name: '隆回龙牙百合', badge: '国家地理标志' },
      { name: '隆回三辣（椒·姜·蒜）', badge: '国家地理标志' },
      { name: '高山万贯冲稻浪', badge: '千年农耕梯田' },
    ],
    description:
      '秋风染透层叠稻田，隆回农家院坝迎来最炽热的晒秋时节：竹匾里摊满洁白温润的龙牙百合、火红耀眼的隆回辣椒、嫩黄生姜与紫皮大蒜，木楼檐下串串红椒映着夕阳炊烟。',
    visualAttribution:
      '风物画卷为依据隆回龙牙百合与三辣丰收习俗以 AI 数字艺术再创作（Nano Banana 3），非实地实拍原照。',
    sourceUrl: 'https://www.hunan.gov.cn/',
    accentColor: '#DC7A38',
  },
  {
    id: 'winter',
    shortLabel: '冬 · 炭花烟火',
    title: '冬 · 七江炭花舞与腊月年味',
    solarPeriod: '冬至 — 元宵 · 火树银花',
    region: '七江镇 — 隆回乡间古村',
    imagePath: '/assets/seasons/winter-charcoal-dance.webp',
    specialties: [
      { name: '七江炭花舞', badge: '湖南省省级非遗' },
      { name: '宝庆猪血丸子', badge: '传统腊味熏制' },
      { name: '柴火熏腊肉', badge: '隆回团圆年味' },
    ],
    description:
      '薄霜落上湘中青瓦，灶屋木梁下挂起柴火慢熏的猪血丸子与腊肉；新春元宵夜色降临，七江乡亲挥动盛满炽红木炭的竹笼，在资水畔旋出漫天流金火雨，祈愿来年红火安康。',
    visualAttribution:
      '风物画卷为依据省级非遗隆回七江炭花舞民俗特征以 AI 数字艺术再创作（Nano Banana 3），非实地实拍原照。',
    sourceUrl: 'http://whhlyt.hunan.gov.cn/',
    accentColor: '#FF8642',
  },
];

export const SEASON_MAP: Record<SeasonId, SeasonShowcaseSpec> = {
  spring: LONGHUI_SEASONS[0],
  summer: LONGHUI_SEASONS[1],
  autumn: LONGHUI_SEASONS[2],
  winter: LONGHUI_SEASONS[3],
};
