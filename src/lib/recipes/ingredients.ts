import type { BLOAT_KINDS } from "@/lib/bloat";

type BloatKind = (typeof BLOAT_KINDS)[number];

/** 购物清单按这几类分组，顺序就是显示顺序 */
export const SHOP_GROUPS = ["肉蛋水产", "蔬菜菌菇", "水果", "主食", "奶和豆制品", "调料干货"] as const;
export type ShopGroup = (typeof SHOP_GROUPS)[number];

export type Ingredient = {
  name: string;
  /** 每 100 克（液体按 100 毫升）的营养 */
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  group: ShopGroup;
  /** 论个、论片买的东西：一个多少克，显示成“2 个” */
  piece?: { grams: number; unit: string };
  /** 调料：一小勺（5 毫升量勺）大约多少克，显示成“约 1 小勺” */
  spoon?: number;
  /** 液体，克数按毫升显示 */
  liquid?: boolean;
  /** 按 FODMAP 属于哪类易胀气成分（份量大时），食谱详情里会提一句 */
  bloat?: BloatKind;
};

/**
 * 食谱用到的食材和营养（每 100 克可食部分，生重）。
 * 数值取《中国食物成分表》和 USDA 的常见值，取整；只用来算一份大概多少卡，不追求小数点。
 */
export const INGREDIENTS = {
  // 肉蛋水产
  egg: { name: "鸡蛋", kcal: 144, protein: 13.3, carbs: 2.8, fat: 8.8, group: "肉蛋水产", piece: { grams: 50, unit: "个" } },
  chickenBreast: { name: "鸡胸肉", kcal: 120, protein: 23, carbs: 0, fat: 2.6, group: "肉蛋水产" },
  chickenThigh: { name: "去皮鸡腿肉", kcal: 125, protein: 19.5, carbs: 0, fat: 5, group: "肉蛋水产" },
  beef: { name: "瘦牛肉", kcal: 110, protein: 20.5, carbs: 1, fat: 2.5, group: "肉蛋水产" },
  porkLean: { name: "猪里脊", kcal: 155, protein: 20.2, carbs: 0.7, fat: 7.9, group: "肉蛋水产" },
  shrimp: { name: "虾仁", kcal: 85, protein: 20, carbs: 0, fat: 0.6, group: "肉蛋水产" },
  salmon: { name: "三文鱼", kcal: 200, protein: 20, carbs: 0, fat: 13, group: "肉蛋水产" },
  whiteFish: { name: "龙利鱼柳", kcal: 85, protein: 17, carbs: 0, fat: 1.8, group: "肉蛋水产" },
  tuna: { name: "水浸金枪鱼罐头", kcal: 110, protein: 25, carbs: 0, fat: 1, group: "肉蛋水产" },
  porkMince: { name: "瘦猪肉馅", kcal: 160, protein: 19, carbs: 0, fat: 9, group: "肉蛋水产" },
  seaBass: { name: "鲈鱼（净肉）", kcal: 105, protein: 18.6, carbs: 0, fat: 3.4, group: "肉蛋水产" },

  // 蔬菜菌菇
  broccoli: { name: "西兰花", kcal: 34, protein: 2.8, carbs: 7, fat: 0.4, group: "蔬菜菌菇" },
  bokChoy: { name: "小油菜", kcal: 15, protein: 1.5, carbs: 2.4, fat: 0.3, group: "蔬菜菌菇" },
  napa: { name: "大白菜", kcal: 16, protein: 1.2, carbs: 3, fat: 0.2, group: "蔬菜菌菇" },
  spinach: { name: "菠菜", kcal: 23, protein: 2.9, carbs: 3.6, fat: 0.4, group: "蔬菜菌菇" },
  lettuce: { name: "生菜", kcal: 15, protein: 1.4, carbs: 2.9, fat: 0.2, group: "蔬菜菌菇" },
  tomato: { name: "番茄", kcal: 18, protein: 0.9, carbs: 3.9, fat: 0.2, group: "蔬菜菌菇" },
  cherryTomato: { name: "小番茄", kcal: 22, protein: 0.9, carbs: 4.5, fat: 0.2, group: "蔬菜菌菇" },
  cucumber: { name: "黄瓜", kcal: 15, protein: 0.7, carbs: 3.6, fat: 0.1, group: "蔬菜菌菇" },
  carrot: { name: "胡萝卜", kcal: 41, protein: 0.9, carbs: 9.6, fat: 0.2, group: "蔬菜菌菇" },
  zucchini: { name: "西葫芦", kcal: 17, protein: 1.2, carbs: 3.1, fat: 0.3, group: "蔬菜菌菇" },
  eggplant: { name: "茄子", kcal: 25, protein: 1, carbs: 5.9, fat: 0.2, group: "蔬菜菌菇" },
  bellPepper: { name: "彩椒", kcal: 26, protein: 1, carbs: 6, fat: 0.3, group: "蔬菜菌菇" },
  greenPepper: { name: "青椒", kcal: 22, protein: 1, carbs: 5, fat: 0.2, group: "蔬菜菌菇" },
  beanSprouts: { name: "绿豆芽", kcal: 30, protein: 3, carbs: 6, fat: 0.2, group: "蔬菜菌菇" },
  enoki: { name: "金针菇", kcal: 37, protein: 2.7, carbs: 7.6, fat: 0.3, group: "蔬菜菌菇" },
  shiitake: { name: "鲜香菇", kcal: 34, protein: 2.2, carbs: 6.8, fat: 0.5, group: "蔬菜菌菇", bloat: "糖醇" },
  winterMelon: { name: "冬瓜", kcal: 12, protein: 0.4, carbs: 2.6, fat: 0.2, group: "蔬菜菌菇" },
  konjac: { name: "魔芋丝", kcal: 10, protein: 0, carbs: 3, fat: 0, group: "蔬菜菌菇" },
  cabbage: { name: "圆白菜", kcal: 24, protein: 1.5, carbs: 4.6, fat: 0.2, group: "蔬菜菌菇" },
  greenBeans: { name: "四季豆", kcal: 31, protein: 2, carbs: 7, fat: 0.2, group: "蔬菜菌菇" },
  woodEar: { name: "木耳（泡发）", kcal: 27, protein: 1.5, carbs: 6, fat: 0.2, group: "蔬菜菌菇" },
  chives: { name: "韭菜", kcal: 29, protein: 2.4, carbs: 4.6, fat: 0.4, group: "蔬菜菌菇" },
  cilantro: { name: "香菜", kcal: 31, protein: 2, carbs: 6, fat: 0.5, group: "蔬菜菌菇" },
  chiliPepper: { name: "螺丝椒（微辣）", kcal: 27, protein: 1.3, carbs: 6, fat: 0.3, group: "蔬菜菌菇" },
  pickledCabbage: { name: "酸菜", kcal: 15, protein: 1.1, carbs: 2.4, fat: 0.2, group: "蔬菜菌菇" },
  yam: { name: "山药", kcal: 57, protein: 1.9, carbs: 12.4, fat: 0.2, group: "蔬菜菌菇" },
  onion: { name: "洋葱", kcal: 40, protein: 1.1, carbs: 9.3, fat: 0.1, group: "蔬菜菌菇", bloat: "果聚糖" },
  garlic: { name: "大蒜", kcal: 149, protein: 6.4, carbs: 33, fat: 0.5, group: "蔬菜菌菇", bloat: "果聚糖" },
  scallion: { name: "葱绿", kcal: 30, protein: 1.8, carbs: 7, fat: 0.2, group: "蔬菜菌菇" },
  ginger: { name: "姜", kcal: 80, protein: 1.8, carbs: 18, fat: 0.8, group: "蔬菜菌菇" },
  basil: { name: "九层塔（罗勒）", kcal: 23, protein: 3.2, carbs: 2.7, fat: 0.6, group: "蔬菜菌菇" },
  edamame: { name: "毛豆", kcal: 122, protein: 11, carbs: 10, fat: 5, group: "蔬菜菌菇", bloat: "低聚半乳糖" },
  potato: { name: "土豆", kcal: 77, protein: 2, carbs: 17, fat: 0.2, group: "蔬菜菌菇" },
  sweetPotato: { name: "红薯", kcal: 90, protein: 1.4, carbs: 21, fat: 0.1, group: "蔬菜菌菇" },
  corn: { name: "玉米粒", kcal: 100, protein: 3.4, carbs: 21, fat: 1.4, group: "蔬菜菌菇" },
  pumpkin: { name: "南瓜", kcal: 26, protein: 1, carbs: 6, fat: 0.1, group: "蔬菜菌菇" },

  // 水果
  banana: { name: "香蕉", kcal: 93, protein: 1.4, carbs: 22, fat: 0.2, group: "水果" },
  blueberry: { name: "蓝莓", kcal: 57, protein: 0.7, carbs: 14, fat: 0.3, group: "水果" },
  strawberry: { name: "草莓", kcal: 32, protein: 1, carbs: 7.1, fat: 0.2, group: "水果" },
  kiwi: { name: "猕猴桃", kcal: 61, protein: 1.1, carbs: 14.5, fat: 0.5, group: "水果" },
  orange: { name: "橙子", kcal: 47, protein: 0.9, carbs: 11.5, fat: 0.1, group: "水果" },
  avocado: { name: "牛油果", kcal: 160, protein: 2, carbs: 8.5, fat: 14.7, group: "水果", bloat: "糖醇" },
  lemon: { name: "柠檬", kcal: 30, protein: 1, carbs: 9, fat: 0.3, group: "水果", piece: { grams: 60, unit: "个" } },
  pear: { name: "雪梨", kcal: 50, protein: 0.4, carbs: 13, fat: 0.1, group: "水果", bloat: "果糖" },

  // 主食
  rice: { name: "米饭（熟）", kcal: 116, protein: 2.6, carbs: 25.9, fat: 0.3, group: "主食" },
  mixedRice: { name: "杂粮饭（熟）", kcal: 120, protein: 3, carbs: 25, fat: 0.8, group: "主食" },
  rawRice: { name: "大米（生）", kcal: 346, protein: 7.4, carbs: 77.9, fat: 0.8, group: "主食" },
  oats: { name: "燕麦片", kcal: 370, protein: 13, carbs: 62, fat: 7, group: "主食" },
  wholeWheatToast: { name: "全麦吐司", kcal: 250, protein: 10, carbs: 43, fat: 4, group: "主食", piece: { grams: 35, unit: "片" }, bloat: "果聚糖" },
  bagel: { name: "贝果", kcal: 260, protein: 10, carbs: 50, fat: 1.6, group: "主食", piece: { grams: 85, unit: "个" }, bloat: "果聚糖" },
  tortilla: { name: "墨西哥卷饼皮", kcal: 300, protein: 8, carbs: 50, fat: 7.5, group: "主食", piece: { grams: 45, unit: "张" }, bloat: "果聚糖" },
  driedNoodles: { name: "挂面", kcal: 350, protein: 11, carbs: 74, fat: 1, group: "主食", bloat: "果聚糖" },
  pasta: { name: "意大利面（干）", kcal: 350, protein: 12.5, carbs: 71, fat: 1.5, group: "主食", bloat: "果聚糖" },
  riceNoodles: { name: "干米线", kcal: 350, protein: 6, carbs: 80, fat: 0.6, group: "主食" },
  udon: { name: "乌冬面（袋装）", kcal: 125, protein: 3.2, carbs: 26, fat: 0.4, group: "主食", bloat: "果聚糖" },
  millet: { name: "小米", kcal: 361, protein: 9, carbs: 75, fat: 3.1, group: "主食" },
  flour: { name: "面粉", kcal: 350, protein: 11, carbs: 73, fat: 1.5, group: "主食", bloat: "果聚糖" },
  mantou: { name: "馒头", kcal: 223, protein: 7, carbs: 47, fat: 1.1, group: "主食", piece: { grams: 100, unit: "个" }, bloat: "果聚糖" },
  baozi: { name: "肉包子", kcal: 230, protein: 8.5, carbs: 32, fat: 7.5, group: "主食", piece: { grams: 90, unit: "个" }, bloat: "果聚糖" },
  dumplings: { name: "速冻水饺（猪肉白菜）", kcal: 230, protein: 9, carbs: 28, fat: 9, group: "主食", piece: { grams: 20, unit: "个" }, bloat: "果聚糖" },
  vermicelli: { name: "粉丝（干）", kcal: 340, protein: 0.5, carbs: 84, fat: 0.2, group: "主食" },

  // 奶和豆制品
  milk: { name: "牛奶", kcal: 65, protein: 3.2, carbs: 4.8, fat: 3.6, group: "奶和豆制品", liquid: true, bloat: "乳糖" },
  soyMilk: { name: "无糖豆浆", kcal: 35, protein: 3.3, carbs: 1.5, fat: 1.8, group: "奶和豆制品", liquid: true },
  yogurt: { name: "无糖酸奶", kcal: 65, protein: 3.5, carbs: 4.5, fat: 3.5, group: "奶和豆制品" },
  greekYogurt: { name: "无糖希腊酸奶", kcal: 100, protein: 9, carbs: 4, fat: 5, group: "奶和豆制品" },
  cheeseSlice: { name: "芝士片", kcal: 300, protein: 18, carbs: 5, fat: 23, group: "奶和豆制品", piece: { grams: 17, unit: "片" } },
  mozzarella: { name: "马苏里拉芝士碎", kcal: 300, protein: 22, carbs: 2.5, fat: 22, group: "奶和豆制品" },
  butter: { name: "黄油", kcal: 717, protein: 0.9, carbs: 0.1, fat: 81, group: "奶和豆制品", spoon: 5 },
  tofu: { name: "北豆腐", kcal: 98, protein: 12.2, carbs: 2, fat: 4.8, group: "奶和豆制品" },
  driedTofu: { name: "豆干", kcal: 140, protein: 16, carbs: 10, fat: 4, group: "奶和豆制品" },
  tofuSkin: { name: "千张（豆腐皮）", kcal: 260, protein: 24.5, carbs: 5.5, fat: 16, group: "奶和豆制品" },

  // 调料干货
  oil: { name: "食用油", kcal: 899, protein: 0, carbs: 0, fat: 99.9, group: "调料干货", spoon: 4.5, liquid: true },
  sesameOil: { name: "香油", kcal: 898, protein: 0, carbs: 0, fat: 99.8, group: "调料干货", spoon: 4.5, liquid: true },
  soySauce: { name: "生抽", kcal: 63, protein: 5.6, carbs: 10, fat: 0.1, group: "调料干货", spoon: 6, liquid: true },
  oysterSauce: { name: "蚝油", kcal: 115, protein: 1.5, carbs: 26, fat: 0.3, group: "调料干货", spoon: 6 },
  cookingWine: { name: "料酒", kcal: 63, protein: 1.6, carbs: 5, fat: 0, group: "调料干货", spoon: 5, liquid: true },
  vinegar: { name: "香醋", kcal: 30, protein: 2, carbs: 5, fat: 0, group: "调料干货", spoon: 5, liquid: true },
  fishSauce: { name: "鱼露", kcal: 35, protein: 5, carbs: 3.6, fat: 0, group: "调料干货", spoon: 6, liquid: true },
  sugar: { name: "白糖", kcal: 400, protein: 0, carbs: 100, fat: 0, group: "调料干货", spoon: 4 },
  honey: { name: "蜂蜜", kcal: 304, protein: 0.3, carbs: 82, fat: 0, group: "调料干货", spoon: 7, bloat: "果糖" },
  starch: { name: "玉米淀粉", kcal: 350, protein: 0, carbs: 87, fat: 0, group: "调料干货", spoon: 3 },
  ketchup: { name: "番茄酱", kcal: 100, protein: 1.5, carbs: 24, fat: 0.2, group: "调料干货", spoon: 6 },
  gochujang: { name: "韩式辣酱", kcal: 200, protein: 4, carbs: 45, fat: 1.5, group: "调料干货", spoon: 7 },
  doubanjiang: { name: "郫县豆瓣酱", kcal: 180, protein: 9, carbs: 18, fat: 6, group: "调料干货", spoon: 6 },
  miso: { name: "味噌", kcal: 200, protein: 12, carbs: 26, fat: 6, group: "调料干货", spoon: 6 },
  curryRoux: { name: "日式咖喱块", kcal: 510, protein: 6, carbs: 46, fat: 34, group: "调料干货" },
  thaiCurryPaste: { name: "泰式红咖喱酱", kcal: 150, protein: 3, carbs: 15, fat: 9, group: "调料干货", spoon: 5, bloat: "果聚糖" },
  coconutMilk: { name: "椰浆", kcal: 200, protein: 2, carbs: 3, fat: 20, group: "调料干货", liquid: true },
  sesamePaste: { name: "芝麻酱", kcal: 630, protein: 19, carbs: 22, fat: 52, group: "调料干货", spoon: 5 },
  peanutButter: { name: "花生酱", kcal: 590, protein: 25, carbs: 20, fat: 50, group: "调料干货", spoon: 5 },
  almonds: { name: "巴旦木（原味）", kcal: 580, protein: 21, carbs: 20, fat: 50, group: "调料干货" },
  peanuts: { name: "熟花生米", kcal: 590, protein: 25, carbs: 16, fat: 49, group: "调料干货" },
  tremella: { name: "银耳（干）", kcal: 261, protein: 10, carbs: 67, fat: 1.4, group: "调料干货" },
  goji: { name: "枸杞", kcal: 258, protein: 13.9, carbs: 64, fat: 1.5, group: "调料干货" },
  starAnise: { name: "八角", kcal: 0, protein: 0, carbs: 0, fat: 0, group: "调料干货" },
  darkChocolate: { name: "85% 黑巧克力", kcal: 590, protein: 9, carbs: 30, fat: 47, group: "调料干货" },
  cocoa: { name: "无糖可可粉", kcal: 230, protein: 20, carbs: 58, fat: 14, group: "调料干货", spoon: 2.5 },
  seaweed: { name: "海苔", kcal: 250, protein: 40, carbs: 40, fat: 1.5, group: "调料干货" },
  blackPepper: { name: "黑胡椒碎", kcal: 255, protein: 10, carbs: 64, fat: 3, group: "调料干货" },
  cumin: { name: "孜然粉", kcal: 375, protein: 18, carbs: 44, fat: 22, group: "调料干货" },
  chiliFlakes: { name: "辣椒面", kcal: 280, protein: 12, carbs: 50, fat: 14, group: "调料干货" },
  sichuanPepper: { name: "花椒", kcal: 260, protein: 7, carbs: 66, fat: 9, group: "调料干货" },
  driedChili: { name: "干辣椒", kcal: 280, protein: 12, carbs: 50, fat: 14, group: "调料干货" },
  cinnamon: { name: "肉桂粉", kcal: 250, protein: 4, carbs: 81, fat: 1.2, group: "调料干货" },
  espresso: { name: "咖啡（浓缩或速溶黑咖啡）", kcal: 2, protein: 0.1, carbs: 0, fat: 0, group: "调料干货", liquid: true },
  salt: { name: "盐", kcal: 0, protein: 0, carbs: 0, fat: 0, group: "调料干货" },
} satisfies Record<string, Ingredient>;

export type IngredientKey = keyof typeof INGREDIENTS;

export const ingredientOf = (key: IngredientKey): Ingredient => INGREDIENTS[key];
