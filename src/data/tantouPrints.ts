export interface TantouPlateSpec {
  id: string;
  title: string;
  category: '戏文传说类' | '吉祥祝福类' | '驱灾辟邪神像类';
  subtitle: string;
  imagePath: string;
  visualAttribution: string;
  story: string;
  craftNote: string;
  sourceUrl: string;
  defaultColors: {
    keyline: string;
    primary: string;
    secondary: string;
    accent: string;
    kaillianBlush: string;
  };
}

export const TANTOU_PIGMENTS = [
  { id: 'cinnabar', name: '滩头朱砂红（矿物颜料）', hex: '#C62F25' },
  { id: 'orpiment', name: '雄黄暖橙（传统吉色）', hex: '#DF9227' },
  { id: 'indigo', name: '湘南靛蓝（植物蓝靛）', hex: '#254C63' },
  { id: 'malachite', name: '松烟翠绿（草木调色）', hex: '#2F6F54' },
  { id: 'peach', name: '桃花胭脂（开脸红晕）', hex: '#D85A6D' },
  { id: 'ink', name: '松烟浓墨（陡刀墨线）', hex: '#181615' },
] as const;

export const TANTOU_PLATES: TantouPlateSpec[] = [
  {
    id: 'mouse-wedding',
    title: '《老鼠娶亲》',
    category: '戏文传说类',
    subtitle: '鸣锣打灯 · 红衫绿裤 · 诙谐贺岁',
    imagePath: '/assets/tantou/mouse-wedding.webp',
    visualAttribution:
      '画面素材为依据国家级非遗滩头木版年画《老鼠娶亲》传统版目构图特征经 AI 数字艺术再创作（Nano Banana 3），非古籍原版扫描件。',
    story:
      '滩头年画最具盛名的经典版目之一。画面描绘花轿迎亲、吹唢呐、抬礼箱、打灯笼的热闹行列，民间借老鼠机灵聪慧之象祈求家宅兴旺，曾被大英博物馆等多国博物馆珍藏。',
    craftNote:
      '传统以老梨木刻“陡刀立线”墨版定骨，再分红、黄、绿、青多版套印于刷过天应石粉的手工竹纸上，最后以“开脸”笔法勾画神态。',
    sourceUrl: 'http://hunan.gov.cn/jxxx/hxwh/cls/201212/t20121220_4874901.html',
    defaultColors: {
      keyline: '#191614',
      primary: '#C62F25',
      secondary: '#DF9227',
      accent: '#2F6F54',
      kaillianBlush: '#DE5B6B',
    },
  },
  {
    id: 'harmony-blessing',
    title: '《和气致祥》',
    category: '吉祥祝福类',
    subtitle: '六月风帽 · 腊月蒲扇 · 宽厚和顺',
    imagePath: '/assets/tantou/harmony-blessing.webp',
    visualAttribution:
      '画面素材为依据国家级非遗滩头木版年画《和气致祥》传统版目构图特征经 AI 数字艺术再创作（Nano Banana 3），非古籍原版扫描件。',
    story:
      '滩头民间亦称《和气菩萨》。典故言一位宽厚真诚的老太，六月卖棉风帽忽降大雪、腊月卖蒲扇忽逢暖阳，因待人和善感动天时，每逢春节张贴于堂前以祈岁岁顺心。',
    craftNote:
      '造型古拙饱满，构图讲究中心人物圆满居中、云纹吉蝠环绕，开脸敷以柔和桃花胭脂，最具滩头乡土暖意。',
    sourceUrl: 'https://cnxxpl.com/content/2019/05/06/8671766.html',
    defaultColors: {
      keyline: '#191614',
      primary: '#C62F25',
      secondary: '#E3A436',
      accent: '#254C63',
      kaillianBlush: '#E06777',
    },
  },
  {
    id: 'door-gods',
    title: '《秦叔宝 · 尉迟恭》',
    category: '驱灾辟邪神像类',
    subtitle: '金锏银鞭 · 陡刀立线 · 镇宅守岁',
    imagePath: '/assets/tantou/door-gods.webp',
    visualAttribution:
      '画面素材为依据国家级非遗滩头木版年画门神《秦叔宝》传统版目构图特征经 AI 数字艺术再创作（Nano Banana 3），非古籍原版扫描件。',
    story:
      '据滩头老艺人传述，明末清初艺人王东元开办年画作坊时即以《秦叔宝》《尉迟恭》等门神开宗立派。高腊梅、钟海仙夫妇所印门神中秦叔宝三撇飘逸山羊须更被视作点睛绝技。',
    craftNote:
      '门神开脸工序最严苛：托头子、勾鼻、画白眼、点眼珠、吊胡须、打胭脂，老画师以锥刺叠纸眼角丝毫不差方为上品。',
    sourceUrl: 'https://thepaper.cn/newsDetail_forward_26368489',
    defaultColors: {
      keyline: '#171412',
      primary: '#BD2B22',
      secondary: '#DA8F24',
      accent: '#244A61',
      kaillianBlush: '#D9535E',
    },
  },
  {
    id: 'fish-abundance',
    title: '《年年有余》',
    category: '吉祥祝福类',
    subtitle: '莲荷双鲤 · 资水鱼跃 · 仓廪丰足',
    imagePath: '/assets/tantou/fish-abundance.webp',
    visualAttribution:
      '画面素材为依据国家级非遗滩头木版年画《年年有余》传统版目构图特征经 AI 数字艺术再创作（Nano Banana 3），非古籍原版扫描件。',
    story:
      '取资水丰饶、莲生贵子与年年有余之吉意，红鲤跃波、碧荷舒卷，是隆回农家谷仓、灶壁与窗棂间最常见的新春祈愿画幅。',
    craftNote:
      '大红与靛蓝、松烟绿在天应石白粉纸底上形成强烈的浮雕般色层反差，保留手工刷墨的细微飞白与透纸纤维。',
    sourceUrl: 'http://news.cn/ci/20240822/768f96ed03f74267a42a91042ef17f17/c.html',
    defaultColors: {
      keyline: '#191614',
      primary: '#C62F25',
      secondary: '#E2A334',
      accent: '#2F6F54',
      kaillianBlush: '#DC5C6D',
    },
  },
];
