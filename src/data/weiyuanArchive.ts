export interface WeiYuanBookPage {
  id: string;
  volumeLabel: string;
  year: string;
  title: string;
  excerpt: string;
  commentary: string;
  geoNode: {
    name: string;
    region: string;
    lat: number;
    lon: number;
    insight: string;
  };
  sourceUrl: string;
}

export const WEIYUAN_BOOK_PAGES: WeiYuanBookPage[] = [
  {
    id: 'page-01-origin',
    volumeLabel: '卷首 · 金潭启蒙',
    year: '1794 — 1814',
    title: '沙洲读书楼与湖湘根脉',
    excerpt: '“沙洲迥碧水，朗月照金潭。”',
    commentary:
      '乾隆五十九年（1794年4月23日），魏源生于湖南邵阳县金潭沙洲（今隆回县司门前镇学堂湾村）。在两正两横穿斗木结构四合院的右厢二层读书楼里，少年魏源昼夜攻读经史，十九岁入岳麓书院，从此将雪峰山下的清泉明月化作经世济民的远志。',
    geoNode: {
      name: '隆回 · 司门前学堂湾',
      region: '中国湖南 · 魏源故居',
      lat: 27.4764,
      lon: 110.899,
      insight: '思想起点：清乾隆穿斗木楼，全国重点文物保护单位（1996），全国爱国主义教育示范基地（2026）。',
    },
    sourceUrl: 'http://hn.people.com.cn/n2/2026/0710/c356888-41635423.html',
  },
  {
    id: 'page-02-jingshi',
    volumeLabel: '经世篇 · 与时俱变',
    year: '1825 — 1835',
    title: '《皇朝经世文编》与实学革新',
    excerpt: '“变古愈尽，便民愈甚……履不必同，期于适足；治不必同，期于利民。”',
    commentary:
      '道光五年（1825），32岁的魏源应贺长龄之请编纂《皇朝经世文编》一百二十卷，并佐陶澍整顿漕运海运与淮北票盐改革。他痛斥脱离苍生的空疏考据，主张学问须直面山河疾苦、务实革新。',
    geoNode: {
      name: '南京小卷阿 · 扬州絜园',
      region: '中国江南 · 著述之地',
      lat: 32.394,
      lon: 119.412,
      insight: '治学枢纽：在扬州絜园与南京龙蟠里编成《圣武记》《海国图志》，与林则徐、龚自珍切磋救国方略。',
    },
    sourceUrl: 'https://m.voc.com.cn/xhn/news/202309/18681255.html',
  },
  {
    id: 'page-03-haiguo',
    volumeLabel: '筹海篇 · 睁眼看世界',
    year: '1842 — 1852',
    title: '《海国图志》百卷与“师夷长技以制夷”',
    excerpt: '“是书何以作？曰：为以夷攻夷而作，为以夷款夷而作，为师夷长技以制夷而作。”',
    commentary:
      '受挚友林则徐京口相托，以《四洲志》为蓝本，魏源于 1842 年底五个月急就 50 卷本《海国图志》，1847 年增至 60 卷，1852 年终扩为 100 卷、90 万字、80 余幅世界舆图。这是中国近代第一部系统放眼全球五大洲的历史地理百科巨著。',
    geoNode: {
      name: '东海航路 · 长崎与江户',
      region: '东亚海疆 · 思想远播',
      lat: 32.7503,
      lon: 129.8777,
      insight: '跨海回响：1850 年代《海国图志》传入日本并多次翻刻训点，深刻启发了幕末志士开眼看世界。',
    },
    sourceUrl: 'https://zh.wikipedia.org/zh-cn/%E9%AD%8F%E6%BA%90_(%E6%B8%85%E6%9C%9D)?oldformat=true',
  },
  {
    id: 'page-04-world',
    volumeLabel: '寰宇篇 · 万里海图',
    year: '1852 — 今日',
    title: '从一县山谷到五大洲的经纬对话',
    excerpt: '“欲制外夷者，必先悉夷情始。”',
    commentary:
      '魏源在书卷中详述西洋轮船、火器、养兵练兵、商贸与议会制度，破除“天朝上国”的封闭迷梦。百余年后，当怀邵衡动车驶入隆回站、当隆回金银花与非遗走向世界博览会，这片雪峰群山依然延续着那双望向远方的眼睛。',
    geoNode: {
      name: '大西洋与印度洋航线',
      region: '世界舆图 · 全球视野',
      lat: 51.5072,
      lon: -0.1276,
      insight: '文明对话：今日大英博物馆馆藏隆回滩头年画，隆回不再是被群山遮蔽的孤岛，而是与世界彼此回望的故乡。',
    },
    sourceUrl: 'http://arts.cntv.cn/20110815/103554.shtml',
  },
];
