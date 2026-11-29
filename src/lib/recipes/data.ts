import { CHINESE_RECIPES } from "./chinese";
import type { IngredientKey } from "./ingredients";

/** 早餐 / 正餐（午餐、晚餐都能吃）/ 加餐 */
export const RECIPE_KINDS = ["breakfast", "main", "snack"] as const;
export type RecipeKind = (typeof RECIPE_KINDS)[number];

export const RECIPE_TAGS = ["中餐", "简单", "训练日", "热乎", "甜口", "香辣", "能提前做"] as const;
export type RecipeTag = (typeof RECIPE_TAGS)[number];

/** [食材, 一人份克数, 备注] */
export type IngredientLine = [IngredientKey, number, string?];

/** 套餐里的一样东西：一键录入时变成一条明细 */
export type Component = { name: string; ingredients: IngredientLine[] };

export type Recipe = {
  id: string;
  name: string;
  kind: RecipeKind;
  /** 一句话：为什么吃完会满足 */
  why: string;
  /** 从开始准备到上桌大约几分钟 */
  minutes: number;
  tags: RecipeTag[];
  components: Component[];
  /** 做法，按顺序 */
  steps: string[];
  /** 小窍门，可选 */
  tips?: string[];
};

/**
 * 食谱仓库。所有份量都是一人份、生重；热量由程序按食材表算，不手写。
 * 设计原则：每顿有肉蛋豆、有味道、有一点油和喜欢的东西；正餐午晚通用。
 */
const FIRST_RECIPES: Recipe[] = [
  // ───────── 早餐 ─────────
  {
    id: "avocado-egg-toast",
    name: "牛油果煎蛋吐司 + 拿铁",
    kind: "breakfast",
    why: "外脆里软的吐司、流心蛋黄和牛油果，像咖啡店的早午餐。",
    minutes: 10,
    tags: ["简单"],
    components: [
      { name: "牛油果煎蛋吐司", ingredients: [["wholeWheatToast", 70], ["egg", 100], ["avocado", 25], ["cherryTomato", 60], ["oil", 2], ["blackPepper", 0.5], ["salt", 0.5]] },
      { name: "拿铁", ingredients: [["milk", 150], ["espresso", 40]] },
    ],
    steps: [
      "吐司放进烤面包机或平底锅（不放油），中火两面各烤 1 分钟到表面金黄发脆。",
      "平底锅刷一层薄油（约半小勺），小火打入 2 个鸡蛋，盖上锅盖焖 2~3 分钟，蛋白全白、蛋黄还晃动就关火。",
      "牛油果用勺子挖出约 1/6 个，在碗里用叉子压成泥，加一小撮盐和黑胡椒拌匀。",
      "牛油果泥抹在吐司上，各放一个煎蛋，再撒一点黑胡椒。小番茄对半切开放旁边。",
      "牛奶微波 1 分钟到温热，倒入咖啡搅匀。用速溶黑咖啡就先用一点热水化开。",
    ],
    tips: ["蛋黄留一点流心，切开淌在吐司上，满足感会翻倍。"],
  },
  {
    id: "greek-yogurt-bowl",
    name: "希腊酸奶燕麦碗",
    kind: "breakfast",
    why: "像吃一碗冰淇淋圣代：浓稠酸奶、脆坚果、甜香蕉和蓝莓。",
    minutes: 5,
    tags: ["甜口", "简单", "能提前做"],
    components: [
      { name: "希腊酸奶燕麦碗", ingredients: [["greekYogurt", 130], ["oats", 35], ["milk", 60], ["banana", 50], ["blueberry", 60], ["almonds", 8], ["cinnamon", 0.5]] },
    ],
    steps: [
      "前一晚：燕麦片和牛奶在碗里拌匀，盖上保鲜膜放冰箱（隔夜燕麦，早上直接吃）。赶时间也可以早上用开水泡 3 分钟。",
      "早上把希腊酸奶铺在燕麦上。",
      "香蕉切片、蓝莓洗净沥干，摆在酸奶上。",
      "巴旦木用刀背拍碎撒上，最后撒一点肉桂粉。",
    ],
    tips: ["冬天怕凉：燕麦用热牛奶泡，酸奶提前 10 分钟拿出冰箱回温。"],
  },
  {
    id: "banana-oat-pancakes",
    name: "香蕉燕麦松饼",
    kind: "breakfast",
    why: "热乎乎、松软香甜的松饼配酸奶莓果，周末的仪式感。",
    minutes: 15,
    tags: ["甜口", "热乎", "训练日"],
    components: [
      { name: "香蕉燕麦松饼", ingredients: [["oats", 40], ["egg", 50], ["banana", 60], ["milk", 50], ["oil", 3]] },
      { name: "酸奶莓果", ingredients: [["greekYogurt", 80], ["strawberry", 60], ["honey", 5]] },
    ],
    steps: [
      "燕麦片放进料理机打成粉（没有料理机就用开水泡软 3 分钟后压烂）。",
      "香蕉放碗里用叉子压成泥，打入鸡蛋、倒入牛奶，加燕麦粉搅成能缓慢流动的面糊，静置 3 分钟。",
      "不粘锅小火烧热，用厨房纸抹一层薄油。每次舀 2 勺面糊摊成手掌大的圆饼。",
      "表面冒出小气泡、边缘凝固（约 2 分钟）时翻面，再煎 1 分钟到两面金黄。一共能煎 4~5 个。",
      "草莓切块。松饼叠起来，旁边放希腊酸奶和草莓，淋上蜂蜜。",
    ],
    tips: ["火一定要小，燕麦松饼比面粉的更容易煎焦。"],
  },
  {
    id: "tomato-egg-noodles",
    name: "番茄鸡蛋青菜面",
    kind: "breakfast",
    why: "一碗酸甜热汤面，冬天早上从胃暖到手。",
    minutes: 15,
    tags: ["中餐", "热乎"],
    components: [
      { name: "番茄鸡蛋青菜面", ingredients: [["driedNoodles", 60], ["egg", 100], ["tomato", 150], ["bokChoy", 80], ["oil", 5], ["soySauce", 5], ["scallion", 5], ["salt", 1]] },
    ],
    steps: [
      "番茄顶部划十字，开水烫 30 秒后去皮切小块；青菜洗净；葱绿切葱花。",
      "鸡蛋打散。锅里放一小勺油，中火倒入蛋液，凝固后用铲子划成大块，盛出。",
      "锅里留底油，下番茄小火炒 3 分钟，压出沙变成番茄糊。",
      "加 2 碗开水，煮开后下挂面，按包装时间煮（一般 3~4 分钟）。",
      "面快好时放青菜和炒好的鸡蛋，加生抽和盐调味，撒葱花出锅。",
    ],
  },
  {
    id: "egg-breakfast-wrap",
    name: "鸡蛋芝士早餐卷 + 豆浆",
    kind: "breakfast",
    why: "热乎的卷饼裹着拉丝芝士和嫩蛋，拿在手上就能吃。",
    minutes: 10,
    tags: ["简单", "热乎"],
    components: [
      { name: "鸡蛋芝士早餐卷", ingredients: [["tortilla", 45], ["egg", 100], ["cheeseSlice", 17], ["lettuce", 30], ["tomato", 40], ["oil", 3], ["blackPepper", 0.3]] },
      { name: "无糖豆浆", ingredients: [["soyMilk", 250]] },
    ],
    steps: [
      "鸡蛋打散加一小撮盐和黑胡椒。生菜洗净擦干，番茄切薄片。",
      "平底锅放半小勺油，小火倒入蛋液，用筷子慢慢推成嫩滑的炒蛋，八成熟就盛出。",
      "不用洗锅，直接放卷饼皮小火烘 20 秒，翻面放芝士片，再烘 20 秒让芝士微微化开。",
      "依次铺上生菜、番茄、炒蛋，卷起来，对半切开。豆浆加热一起吃。",
    ],
  },
  {
    id: "french-toast-berries",
    name: "法式吐司配莓果",
    kind: "breakfast",
    why: "黄油香、蛋奶香，外面焦脆里面嫩，像甜点又是正经早餐。",
    minutes: 12,
    tags: ["甜口", "热乎"],
    components: [
      { name: "法式吐司", ingredients: [["wholeWheatToast", 70], ["egg", 50], ["milk", 50], ["butter", 5], ["cinnamon", 0.3]] },
      { name: "酸奶莓果", ingredients: [["greekYogurt", 60], ["strawberry", 80], ["honey", 5]] },
    ],
    steps: [
      "鸡蛋、牛奶、肉桂粉在盘子里打匀。",
      "吐司放进蛋奶液里，两面各泡 10 秒，吸饱但不要泡烂。",
      "平底锅小火化开黄油，放入吐司，每面煎 2 分钟到金黄焦香。",
      "草莓切块，和希腊酸奶一起放在吐司旁，淋上蜂蜜。",
    ],
    tips: ["黄油只用一小块，但一定要用，香味全靠它。"],
  },
  {
    id: "onigiri-miso",
    name: "金枪鱼饭团 + 味噌汤",
    kind: "breakfast",
    why: "日式便利店的早餐组合，咸鲜的饭团配一碗暖汤。",
    minutes: 15,
    tags: ["热乎", "能提前做"],
    components: [
      { name: "金枪鱼饭团", ingredients: [["rice", 150], ["tuna", 50], ["greekYogurt", 15], ["soySauce", 3], ["seaweed", 2], ["blackPepper", 0.3]] },
      { name: "豆腐味噌汤", ingredients: [["miso", 15], ["tofu", 60], ["scallion", 5], ["egg", 50]] },
    ],
    steps: [
      "金枪鱼罐头沥干水，加希腊酸奶（代替沙拉酱）、生抽和黑胡椒拌匀做馅。",
      "手沾凉开水和一点盐，取一半米饭摊在手心，中间放馅，再盖上另一半米饭，捏紧成三角形，外面包上海苔。",
      "小锅加 1.5 碗水烧开，放切小块的豆腐煮 2 分钟。",
      "鸡蛋打散，转圈淋进锅里成蛋花。",
      "关火，味噌放在漏勺里用汤化开（味噌不要煮滚，会变酸），撒葱花。",
    ],
    tips: ["饭团可以前一晚做好用保鲜膜包住冷藏，早上微波 40 秒。"],
  },
  {
    id: "chicken-sandwich",
    name: "鸡胸芝士三明治 + 豆浆",
    kind: "breakfast",
    why: "自己做的“赛百味”：肉多、菜脆、有芝士。",
    minutes: 15,
    tags: ["训练日", "能提前做"],
    components: [
      { name: "鸡胸芝士三明治", ingredients: [["wholeWheatToast", 70], ["chickenBreast", 80], ["cheeseSlice", 17], ["lettuce", 30], ["tomato", 40], ["cucumber", 30], ["oil", 2], ["blackPepper", 0.5], ["salt", 0.5]] },
      { name: "无糖豆浆", ingredients: [["soyMilk", 250]] },
    ],
    steps: [
      "鸡胸肉横着片成两片薄片，撒盐和黑胡椒抹匀（可以前一晚腌好放冰箱）。",
      "平底锅刷一层薄油，中火每面煎 3 分钟，按最厚的地方不软就熟了，取出切条。",
      "吐司烤脆。黄瓜、番茄切薄片，生菜擦干。",
      "一片吐司上依次放芝士、鸡胸、生菜、番茄、黄瓜，盖上另一片，压一下对角切开。豆浆加热。",
    ],
    tips: ["一次煎 2~3 块鸡胸放冰箱，三天内的早餐都能用。"],
  },
  {
    id: "pork-congee",
    name: "瘦肉粥 + 烤红薯",
    kind: "breakfast",
    why: "广式粥铺的味道，米粒开花、肉片嫩滑，配一块甜红薯。",
    minutes: 40,
    tags: ["中餐", "热乎", "能提前做"],
    components: [
      { name: "瘦肉青菜粥", ingredients: [["rawRice", 40], ["porkLean", 50], ["egg", 50], ["bokChoy", 50], ["ginger", 3], ["sesameOil", 2], ["starch", 2], ["salt", 1]] },
      { name: "烤红薯", ingredients: [["sweetPotato", 100]] },
    ],
    steps: [
      "大米洗净，加 8 倍水（约 320 毫升），电饭煲用“煮粥”键，或预约到第二天早上。",
      "里脊切薄片，加一点盐、淀粉和几滴水抓匀；姜切丝，青菜切碎。",
      "红薯洗净，微波高火 4~5 分钟（中途翻面），或者前一晚用烤箱 200 度烤 40 分钟。",
      "粥煮好后转小火保持滚动，下姜丝和肉片，用筷子拨散，煮 2 分钟到肉变白。",
      "打入鸡蛋搅成蛋花，放青菜碎煮 30 秒，加盐，关火淋几滴香油。",
    ],
  },
  {
    id: "bagel-egg-cheese",
    name: "贝果蛋芝士堡 + 拿铁",
    kind: "breakfast",
    why: "有嚼劲的贝果夹热蛋和芝士，喜欢面包的人最开心。",
    minutes: 10,
    tags: ["简单", "训练日"],
    components: [
      { name: "贝果蛋芝士堡", ingredients: [["bagel", 85], ["egg", 50], ["cheeseSlice", 17], ["spinach", 30], ["oil", 2]] },
      { name: "拿铁", ingredients: [["milk", 120], ["espresso", 40]] },
    ],
    steps: [
      "贝果横着切开，切面朝下放平底锅小火烘 1 分钟到微脆。",
      "锅里刷薄油，打一个鸡蛋，用锅铲把蛋黄戳破，煎成圆饼状，翻面放芝士片，盖锅盖 30 秒让芝士化开。",
      "菠菜洗净，在锅里翻炒 20 秒变软，撒一点盐。",
      "贝果夹上菠菜和芝士煎蛋。牛奶加热后倒入咖啡。",
    ],
  },

  // ───────── 正餐（午餐、晚餐都行） ─────────
  {
    id: "teriyaki-chicken-rice",
    name: "照烧鸡腿饭",
    kind: "main",
    why: "甜咸酱汁裹着焦香鸡腿肉，拌饭能吃光一碗。",
    minutes: 25,
    tags: ["训练日"],
    components: [
      { name: "照烧鸡腿肉", ingredients: [["chickenThigh", 130], ["soySauce", 10], ["oysterSauce", 5], ["honey", 6], ["cookingWine", 5], ["oil", 3]] },
      { name: "米饭", ingredients: [["rice", 150]] },
      { name: "焯西兰花胡萝卜", ingredients: [["broccoli", 100], ["carrot", 40], ["salt", 0.5]] },
    ],
    steps: [
      "调酱汁：生抽、蚝油、蜂蜜、料酒和 2 勺清水在小碗里拌匀。",
      "鸡腿肉去皮，用叉子在肉面戳一些小孔（好入味），肉厚的地方用刀划开摊平。",
      "不粘锅放半小勺多的油，中火，鸡肉原来带皮的一面朝下放，煎 4 分钟到金黄，翻面再煎 3 分钟。",
      "倒入酱汁，转小火，用勺子不停把酱汁浇在鸡肉上，1~2 分钟后酱汁变浓、能挂住肉就关火。",
      "同时烧一锅水加一点盐，西兰花掰小朵、胡萝卜切片，焯 1.5 分钟捞出。",
      "鸡肉切条盖在米饭上，淋上锅里剩的酱汁，旁边放蔬菜。",
    ],
    tips: ["收汁时别走开，蜂蜜很容易糊。"],
  },
  {
    id: "bibimbap",
    name: "韩式拌饭",
    kind: "main",
    why: "五颜六色一大碗，甜辣酱和香油一拌，越吃越香。",
    minutes: 30,
    tags: ["香辣", "训练日"],
    components: [
      { name: "韩式拌饭", ingredients: [["rice", 150], ["beef", 70], ["egg", 50], ["spinach", 60], ["beanSprouts", 60], ["carrot", 40], ["zucchini", 50], ["gochujang", 15], ["sesameOil", 4], ["soySauce", 5], ["sugar", 2], ["oil", 2]] },
    ],
    steps: [
      "牛肉切细丝，加生抽、白糖抓匀腌 10 分钟。",
      "烧一锅水，依次焯菠菜（20 秒）和豆芽（1 分钟），捞出挤干水，各拌几滴香油和一点盐。",
      "胡萝卜、西葫芦切丝，锅里放几滴油分别炒软，各加一点盐。",
      "锅里再放几滴油，大火把牛肉丝炒到变色出锅。",
      "鸡蛋煎成溏心荷包蛋。",
      "米饭盛进大碗，蔬菜和牛肉一样一堆围成一圈，中间放煎蛋。韩式辣酱加剩下的香油和 1 勺温水调开，浇在上面，吃之前拌匀。",
    ],
    tips: ["有砂锅的话，锅底刷一点香油先把米饭烤出锅巴，再放配菜，更香。"],
  },
  {
    id: "oyakodon",
    name: "日式亲子丼 + 小青菜",
    kind: "main",
    why: "滑嫩半熟的鸡蛋盖着甜口鸡肉，汤汁渗进米饭里。",
    minutes: 20,
    tags: ["热乎"],
    components: [
      { name: "亲子丼", ingredients: [["chickenThigh", 100], ["egg", 75], ["onion", 50], ["rice", 150], ["soySauce", 12], ["sugar", 4], ["cookingWine", 10], ["scallion", 5]] },
      { name: "蒜蓉小油菜", ingredients: [["bokChoy", 100], ["garlic", 3], ["oil", 3], ["salt", 0.5]] },
    ],
    steps: [
      "鸡腿肉去皮切一口大小的块；洋葱切细丝；鸡蛋打散（不要打得太匀，留一点蛋白丝）。",
      "小平底锅里放 80 毫升水、生抽、白糖、料酒，中火煮开。",
      "放洋葱煮 2 分钟变软，再放鸡肉，盖上锅盖小火煮 5 分钟到鸡肉熟透。",
      "转圈淋入 2/3 的蛋液，盖盖 30 秒；再淋入剩下的蛋液，马上关火盖盖焖 30 秒，鸡蛋半凝固最好吃。",
      "整锅滑到米饭上，撒葱花。",
      "另起锅放油炒香蒜末，下小油菜大火炒 1 分钟，加盐出锅。",
    ],
    tips: ["胀气敏感的人：洋葱换成大葱的葱绿，蒜换成姜丝。"],
  },
  {
    id: "tomato-beef-rice-noodles",
    name: "番茄牛肉米线",
    kind: "main",
    why: "酸甜浓郁的番茄汤底配滑溜米线，一碗下去全身都暖了。",
    minutes: 25,
    tags: ["中餐", "热乎"],
    components: [
      { name: "番茄牛肉米线", ingredients: [["riceNoodles", 70], ["beef", 90], ["tomato", 200], ["enoki", 50], ["bokChoy", 60], ["ketchup", 10], ["oil", 5], ["soySauce", 5], ["starch", 2], ["salt", 1]] },
    ],
    steps: [
      "干米线用温水泡 20 分钟（或按包装说明）。牛肉切薄片，加一点生抽和淀粉抓匀。",
      "番茄去皮切块。锅里放一小勺油，中小火炒番茄 3~4 分钟，炒成糊状，加番茄酱再炒 30 秒。",
      "加 2 碗开水，大火煮开后转中火煮 3 分钟，让汤变浓。",
      "放金针菇和米线煮 3 分钟，加青菜。",
      "最后放牛肉片，用筷子拨散，变色就关火（煮久会老），加盐调味。",
    ],
  },
  {
    id: "thai-basil-chicken",
    name: "泰式打抛鸡饭",
    kind: "main",
    why: "九层塔的香气、鱼露的咸鲜和一点辣，配一个焦边煎蛋。",
    minutes: 20,
    tags: ["香辣", "训练日"],
    components: [
      { name: "打抛鸡", ingredients: [["chickenThigh", 120], ["bellPepper", 60], ["basil", 10], ["garlic", 5], ["fishSauce", 8], ["oysterSauce", 6], ["soySauce", 4], ["sugar", 3], ["driedChili", 1], ["oil", 4]] },
      { name: "米饭", ingredients: [["rice", 150]] },
      { name: "煎蛋", ingredients: [["egg", 50], ["oil", 1]] },
    ],
    steps: [
      "鸡腿肉去皮，剁成粗肉末（不用太细，有颗粒感更好吃）；彩椒切小丁；蒜切末；九层塔摘叶子。",
      "鱼露、蚝油、生抽、白糖加 1 勺水调成酱汁。",
      "锅里放油，中火炒香蒜末和干辣椒 20 秒，下鸡肉末大火炒散，炒到变白出油。",
      "下彩椒炒 1 分钟，倒入酱汁翻炒到收干。",
      "关火后放九层塔，用余温翻 10 秒到叶子变软。",
      "另外煎一个边缘焦脆的荷包蛋，和打抛鸡一起盖在米饭上。",
    ],
    tips: ["九层塔一定最后放，煮久了香味就没了。超市买不到可以用罗勒。"],
  },
  {
    id: "japanese-curry",
    name: "日式咖喱鸡肉饭",
    kind: "main",
    why: "浓稠微甜的咖喱裹着软糯土豆，最治愈的家常饭。",
    minutes: 35,
    tags: ["热乎", "训练日", "能提前做"],
    components: [
      { name: "咖喱鸡肉", ingredients: [["chickenBreast", 120], ["potato", 80], ["carrot", 50], ["onion", 40], ["curryRoux", 18], ["oil", 3]] },
      { name: "米饭", ingredients: [["rice", 150]] },
    ],
    steps: [
      "鸡胸肉、土豆、胡萝卜切滚刀块，洋葱切块。",
      "锅里放油，中火把洋葱炒 3 分钟到透明微黄，加鸡肉炒到表面变白。",
      "加土豆和胡萝卜翻炒 1 分钟，倒入没过食材的水（约 1.5 碗），大火煮开撇去浮沫。",
      "转小火盖盖煮 15 分钟，用筷子能轻松戳穿土豆。",
      "关火，放咖喱块（一人份约 1 小格），搅到完全化开，再开小火煮 3 分钟到浓稠，期间要不停搅，防止糊底。",
      "盛一碗米饭，浇上咖喱。",
    ],
    tips: ["做 3~4 人份冷藏，第二天更入味。咖喱块是热量大头，一人份不要超过 1 小格。"],
  },
  {
    id: "salmon-poke",
    name: "三文鱼牛油果饭",
    kind: "main",
    why: "油润的三文鱼、绵密牛油果和脆黄瓜，餐厅轻食的享受。",
    minutes: 20,
    tags: ["简单"],
    components: [
      { name: "香煎三文鱼", ingredients: [["salmon", 100], ["soySauce", 6], ["honey", 3], ["blackPepper", 0.3]] },
      { name: "米饭", ingredients: [["rice", 130]] },
      { name: "牛油果黄瓜毛豆", ingredients: [["avocado", 25], ["cucumber", 60], ["edamame", 30], ["sesameOil", 1], ["seaweed", 1]] },
    ],
    steps: [
      "三文鱼用厨房纸擦干，撒黑胡椒。不粘锅不放油，鱼皮朝下中火煎 4 分钟到皮脆，翻面再煎 2 分钟。",
      "生抽和蜂蜜调匀，倒进锅里，让三文鱼两面都裹上，关火切块。",
      "毛豆（买冷冻剥好的）开水煮 3 分钟；黄瓜切丁；牛油果切丁。",
      "米饭盛碗，三文鱼、黄瓜、牛油果、毛豆分区摆上，淋几滴香油，撒剪碎的海苔。",
    ],
    tips: ["三文鱼自己出油，锅里不用再放油。"],
  },
  {
    id: "bolognese",
    name: "番茄牛肉酱意面",
    kind: "main",
    why: "浓郁的肉酱挂满面条，撒上芝士，地道的西餐满足感。",
    minutes: 30,
    tags: ["训练日", "能提前做"],
    components: [
      { name: "番茄牛肉酱意面", ingredients: [["pasta", 70], ["beef", 90], ["tomato", 150], ["ketchup", 15], ["onion", 30], ["garlic", 5], ["oil", 5], ["mozzarella", 10], ["blackPepper", 0.5], ["salt", 1]] },
      { name: "生菜小番茄沙拉", ingredients: [["lettuce", 50], ["cherryTomato", 50], ["vinegar", 5]] },
    ],
    steps: [
      "牛肉剁成肉末（或买瘦牛肉馅）；番茄去皮切碎；洋葱、蒜切末。",
      "锅里放油，中火炒洋葱和蒜 2 分钟，下牛肉末炒散，炒到水分收干、开始微微焦香。",
      "加番茄碎和番茄酱，小火煮 10 分钟成浓稠的肉酱，加盐和黑胡椒。",
      "另一锅水烧开，放一小勺盐，下意面按包装时间煮（一般 8~10 分钟），捞出时留半碗煮面水。",
      "意面倒进肉酱锅里，加 2 勺煮面水翻拌 1 分钟，让酱汁挂住面条。",
      "装盘撒芝士碎。生菜撕小块，小番茄对半切，淋一点醋拌匀。",
    ],
    tips: ["肉酱可以一次做 3 份分装冷冻，下次只煮面就行。"],
  },
  {
    id: "chicken-burrito",
    name: "墨西哥鸡肉卷",
    kind: "main",
    why: "孜然辣椒烤鸡、芝士和清爽蔬菜卷在一起，一口咬下去很过瘾。",
    minutes: 25,
    tags: ["香辣", "训练日"],
    components: [
      { name: "墨西哥鸡肉卷", ingredients: [["tortilla", 90], ["chickenBreast", 120], ["bellPepper", 60], ["lettuce", 40], ["tomato", 50], ["greekYogurt", 30], ["mozzarella", 15], ["cumin", 1], ["chiliFlakes", 1], ["oil", 4], ["lemon", 5], ["salt", 1]] },
    ],
    steps: [
      "鸡胸肉切成手指粗的条，加孜然粉、辣椒面、盐和半小勺油抓匀，腌 10 分钟。",
      "彩椒切条。平底锅放剩下的油，中大火把鸡肉条煎 4~5 分钟到四面焦黄，加彩椒再炒 1 分钟。",
      "番茄切丁，生菜切丝。希腊酸奶挤几滴柠檬汁、加一点盐，就是酸奶酱。",
      "卷饼皮在干锅里每面烘 15 秒变软。",
      "每张饼铺生菜，放鸡肉和彩椒，加番茄、芝士碎，抹一勺酸奶酱，两边折进去卷紧。",
      "卷好的饼放回锅里，接口朝下小火煎 1 分钟定型，芝士微微化开就好。",
    ],
  },
  {
    id: "shrimp-egg-rice",
    name: "虾仁滑蛋饭 + 白灼菜心",
    kind: "main",
    why: "嫩到会晃的滑蛋包着弹牙虾仁，港式茶餐厅的味道。",
    minutes: 15,
    tags: ["简单"],
    components: [
      { name: "虾仁滑蛋", ingredients: [["shrimp", 120], ["egg", 100], ["starch", 3], ["oil", 5], ["scallion", 5], ["salt", 1]] },
      { name: "米饭", ingredients: [["rice", 150]] },
      { name: "白灼青菜", ingredients: [["bokChoy", 120], ["oysterSauce", 5]] },
    ],
    steps: [
      "虾仁擦干，加一点盐和 1 克淀粉抓匀。剩下的淀粉加 2 勺水调开，倒进鸡蛋里，加盐打匀。",
      "锅里放一半油，中火把虾仁煎到两面变红（约 1 分钟），盛出倒进蛋液里。",
      "锅里放剩下的油，转小火，倒入虾仁蛋液，静置 5 秒后用铲子从边缘往中间慢慢推。",
      "蛋液七成凝固、还有一点流动时立刻关火，撒葱花，盖在米饭上。",
      "青菜在开水里烫 1 分钟，捞出淋蚝油。",
    ],
    tips: ["滑蛋的关键是小火和早关火，余温会把它焖到刚好。"],
  },
  {
    id: "sukiyaki",
    name: "寿喜锅",
    kind: "main",
    why: "甜咸的酱汁煮着牛肉、豆腐和菌菇，蘸一口蛋液，冬天最想吃的一锅。",
    minutes: 25,
    tags: ["热乎"],
    components: [
      { name: "寿喜锅", ingredients: [["beef", 100], ["tofu", 100], ["napa", 150], ["enoki", 60], ["konjac", 100], ["carrot", 30], ["scallion", 20], ["soySauce", 15], ["sugar", 6], ["cookingWine", 15], ["oil", 2]] },
      { name: "乌冬面", ingredients: [["udon", 100]] },
      { name: "蘸食的鸡蛋", ingredients: [["egg", 50]] },
    ],
    steps: [
      "调汁：生抽、白糖、料酒和 150 毫升水拌匀。",
      "豆腐切厚片，白菜切大块，胡萝卜切片，金针菇去根，魔芋丝冲洗沥干，葱绿切段。",
      "浅锅或平底锅放一点油，中火先把豆腐两面煎黄，推到一边。",
      "把蔬菜、菌菇、魔芋丝分区摆进锅里，倒入酱汁，盖盖中火煮 5 分钟。",
      "牛肉片一片片铺在最上面，煮到变色马上吃，蘸打散的鸡蛋液（用可生食鸡蛋；不放心就把鸡蛋直接打进锅里煮成溏心蛋）。",
      "菜吃到一半时把乌冬面放进汤汁里煮 2 分钟，吸饱汤汁收尾。",
    ],
    tips: ["牛肉买火锅用的瘦牛肉片，不要雪花肥牛，热量差一倍。"],
  },
  {
    id: "tomato-beef-hotpot",
    name: "番茄牛肉锅 + 一小碗饭",
    kind: "main",
    why: "浓浓的番茄汤汁泡饭，热乎乎一大锅，吃完很踏实。",
    minutes: 25,
    tags: ["中餐", "热乎"],
    components: [
      { name: "番茄牛肉锅", ingredients: [["beef", 100], ["tomato", 250], ["ketchup", 15], ["tofu", 100], ["napa", 100], ["enoki", 50], ["konjac", 100], ["oil", 5], ["scallion", 5], ["salt", 1]] },
      { name: "米饭", ingredients: [["rice", 100]] },
    ],
    steps: [
      "番茄去皮切块；豆腐切块；白菜切段；金针菇去根；魔芋丝冲洗。",
      "锅里放一小勺油，中小火炒番茄 4 分钟，压成糊，加番茄酱再炒 30 秒。",
      "加 2 碗水煮开，下豆腐、白菜、金针菇、魔芋丝，中火煮 5 分钟。",
      "最后下牛肉片，变色就熟，加盐，撒葱花。",
      "汤汁浓一点更好吃，可以浇在米饭上。",
    ],
  },
  {
    id: "pan-salmon-potatoes",
    name: "香煎三文鱼配烤土豆",
    kind: "main",
    why: "鱼皮煎得焦脆、土豆外酥里绵，柠檬一挤，像西餐厅主菜。",
    minutes: 30,
    tags: ["训练日"],
    components: [
      { name: "香煎三文鱼", ingredients: [["salmon", 110], ["lemon", 10], ["blackPepper", 0.5], ["salt", 0.5]] },
      { name: "烤土豆", ingredients: [["potato", 150], ["oil", 4], ["blackPepper", 0.3], ["salt", 0.5]] },
      { name: "煎西葫芦彩椒", ingredients: [["zucchini", 100], ["bellPepper", 60], ["oil", 1], ["salt", 0.3]] },
    ],
    steps: [
      "土豆带皮切块，微波高火 5 分钟预熟，拌油、盐、黑胡椒，空气炸锅或烤箱 200 度烤 15 分钟，中途翻一次。",
      "三文鱼擦干水分，两面撒盐和黑胡椒。",
      "不粘锅不放油，鱼皮朝下中火煎 4 分钟，期间用锅铲轻压让皮贴锅，翻面再煎 2~3 分钟。",
      "鱼盛出，用锅里的鱼油把切片的西葫芦和彩椒煎 2 分钟，撒盐。",
      "装盘，挤上柠檬汁。",
    ],
  },
  {
    id: "black-pepper-beef",
    name: "黑椒牛柳 + 杂粮饭",
    kind: "main",
    why: "黑胡椒的辛香配嫩牛肉，铁板烧的味道。",
    minutes: 20,
    tags: ["中餐", "香辣"],
    components: [
      { name: "黑椒牛柳", ingredients: [["beef", 120], ["bellPepper", 80], ["onion", 30], ["oysterSauce", 8], ["soySauce", 5], ["blackPepper", 2], ["starch", 3], ["oil", 6]] },
      { name: "杂粮饭", ingredients: [["mixedRice", 130]] },
      { name: "焯西兰花", ingredients: [["broccoli", 80], ["salt", 0.3]] },
    ],
    steps: [
      "牛肉逆着纹路切条，加 1 克淀粉、一半生抽和一点油抓匀，腌 10 分钟。",
      "蚝油、剩下的生抽、黑胡椒碎、剩下的淀粉加 3 勺水调成黑椒汁。",
      "彩椒、洋葱切条。西兰花焯水 1.5 分钟。",
      "锅烧到冒烟，放油，大火下牛柳快炒 40 秒到变色，盛出。",
      "锅里下洋葱、彩椒炒 1 分钟，倒回牛柳，淋黑椒汁大火翻匀，汁变浓就出锅。",
    ],
    tips: ["牛肉要大火快炒，超过 1 分钟就会变硬。"],
  },
  {
    id: "mala-xiangguo",
    name: "轻油版麻辣香锅",
    kind: "main",
    why: "麻、辣、香一样不少，馋重口味时就吃它。",
    minutes: 30,
    tags: ["中餐", "香辣"],
    components: [
      { name: "麻辣香锅", ingredients: [["shrimp", 80], ["driedTofu", 60], ["potato", 100], ["broccoli", 80], ["enoki", 50], ["konjac", 80], ["beanSprouts", 80], ["doubanjiang", 10], ["oil", 10], ["sichuanPepper", 1], ["driedChili", 2], ["ginger", 3], ["sugar", 2], ["sesameOil", 1]] },
      { name: "米饭", ingredients: [["rice", 100]] },
    ],
    steps: [
      "土豆切片、豆干切条、西兰花掰小朵、金针菇去根、魔芋丝冲洗；虾仁擦干。",
      "烧一锅水，先煮土豆片 3 分钟，再放西兰花、豆芽、魔芋丝、金针菇烫 1 分钟，全部捞出沥干。",
      "炒锅放油，小火放花椒、干辣椒段、姜片炒 1 分钟出香味（不要炒黑）。",
      "加豆瓣酱小火炒 1 分钟，炒出红油。",
      "转大火，下虾仁和豆干炒 1 分钟，倒入所有焯好的菜，加白糖翻炒 2 分钟让每样都裹上红油。",
      "出锅前淋几滴香油。配一小碗米饭。",
    ],
    tips: ["先焯水再炒，油只要外卖的三分之一，味道一样够劲。"],
  },
  {
    id: "golden-sour-beef",
    name: "金汤酸辣牛肉",
    kind: "main",
    why: "酸辣开胃的金黄汤底，牛肉嫩、金针菇吸满汤。",
    minutes: 20,
    tags: ["中餐", "香辣", "热乎"],
    components: [
      { name: "金汤酸辣牛肉", ingredients: [["beef", 100], ["enoki", 80], ["tofu", 80], ["konjac", 100], ["tomato", 100], ["pumpkin", 80], ["vinegar", 10], ["driedChili", 1], ["oil", 5], ["starch", 2], ["salt", 1]] },
      { name: "米饭", ingredients: [["rice", 100]] },
    ],
    steps: [
      "南瓜去皮切薄片，蒸 8 分钟或微波 4 分钟到软，加半碗水压成南瓜泥（这就是金汤的颜色，不用买金汤酱）。",
      "牛肉切薄片，加一点盐和淀粉抓匀。番茄切块，豆腐切块。",
      "锅里放油，炒番茄 2 分钟，倒入南瓜泥和 1.5 碗水煮开，加干辣椒段。",
      "放豆腐、金针菇、魔芋丝煮 4 分钟，加盐和醋调成酸辣味。",
      "关小火，下牛肉片拨散，变色马上关火。",
    ],
  },
  {
    id: "winter-melon-meatballs",
    name: "冬瓜鸡肉丸汤 + 玉米",
    kind: "main",
    why: "一碗清甜的热汤和弹嫩的丸子，吃完很舒服、不撑。",
    minutes: 30,
    tags: ["中餐", "热乎", "能提前做"],
    components: [
      { name: "冬瓜鸡肉丸汤", ingredients: [["chickenBreast", 130], ["egg", 25], ["starch", 5], ["winterMelon", 200], ["ginger", 3], ["scallion", 5], ["sesameOil", 2], ["salt", 1.5]] },
      { name: "煮玉米", ingredients: [["corn", 150]] },
    ],
    steps: [
      "鸡胸肉切小块，用料理机打成肉泥（或用刀剁 5 分钟）。",
      "肉泥加半个蛋清、淀粉、姜末、一点盐，朝一个方向搅 2 分钟上劲，肉泥变得黏稠。",
      "冬瓜去皮切薄片。锅里加 3 碗水煮开，转小火保持微微冒泡。",
      "手沾水，从虎口挤出丸子，用勺子刮进锅里，全部下完后煮 5 分钟到丸子浮起。",
      "下冬瓜煮 5 分钟到透明，加盐，撒葱花，淋几滴香油。",
      "玉米和汤同时上锅蒸 15 分钟，或者在汤里一起煮。",
    ],
    tips: ["丸子多做一些冷冻起来，下次直接下锅。"],
  },
  {
    id: "thai-coconut-shrimp-curry",
    name: "泰式椰香虾仁咖喱",
    kind: "main",
    why: "椰奶的香甜、咖喱的微辣，浓浓地浇在米饭上。",
    minutes: 20,
    tags: ["香辣", "热乎"],
    components: [
      { name: "椰香虾仁咖喱", ingredients: [["shrimp", 130], ["coconutMilk", 50], ["thaiCurryPaste", 15], ["bellPepper", 80], ["zucchini", 80], ["basil", 5], ["fishSauce", 5], ["sugar", 2], ["oil", 3]] },
      { name: "米饭", ingredients: [["rice", 130]] },
    ],
    steps: [
      "彩椒、西葫芦切块；虾仁擦干。",
      "锅里放油，小火炒咖喱酱 1 分钟出香味。",
      "倒入椰浆和半碗水，搅匀煮开。",
      "下彩椒和西葫芦煮 3 分钟，再下虾仁煮 2 分钟到变红卷起。",
      "加鱼露和白糖调味，关火放九层塔叶子。浇在米饭上。",
    ],
    tips: ["椰浆是热量大头，一人份 50 毫升就够香，剩下的可以冷冻。"],
  },
  {
    id: "roast-chicken-tray",
    name: "空气炸锅烤鸡腿 + 烤蔬菜",
    kind: "main",
    why: "外皮焦香的鸡腿和烤到甜的红薯，一盘搞定不用炒。",
    minutes: 35,
    tags: ["训练日"],
    components: [
      { name: "孜然烤鸡腿", ingredients: [["chickenThigh", 150], ["cumin", 1], ["chiliFlakes", 0.5], ["soySauce", 5], ["oil", 3], ["salt", 0.5]] },
      { name: "烤红薯西兰花胡萝卜", ingredients: [["sweetPotato", 150], ["broccoli", 100], ["carrot", 60], ["oil", 3], ["salt", 0.5], ["blackPepper", 0.3]] },
    ],
    steps: [
      "鸡腿肉去皮，加生抽、孜然粉、辣椒面、盐和一半的油抓匀，腌 15 分钟（前一晚腌好更入味）。",
      "红薯切块，胡萝卜切条，西兰花掰小朵，拌剩下的油、盐和黑胡椒。",
      "空气炸锅 200 度，先放红薯和胡萝卜烤 8 分钟。",
      "放入鸡腿肉和西兰花，再烤 12~14 分钟，中途翻一次面，鸡肉表面焦黄、切开不见血水就好。",
    ],
    tips: ["没有空气炸锅：烤箱 210 度，时间各加 5 分钟。"],
  },
  {
    id: "tortilla-pizza",
    name: "薄底鸡肉披萨 + 沙拉",
    kind: "main",
    why: "拉丝芝士、番茄酱和烤鸡，想吃披萨的时候不用忍。",
    minutes: 20,
    tags: ["简单"],
    components: [
      { name: "薄底鸡肉披萨", ingredients: [["tortilla", 45], ["ketchup", 15], ["mozzarella", 35], ["chickenBreast", 80], ["bellPepper", 40], ["corn", 30], ["blackPepper", 0.3], ["salt", 0.3]] },
      { name: "生菜番茄沙拉", ingredients: [["lettuce", 60], ["cherryTomato", 60], ["oil", 2], ["vinegar", 5]] },
    ],
    steps: [
      "鸡胸肉切小丁，加盐和黑胡椒，锅里不放油中火炒 3 分钟到熟。",
      "卷饼皮放烤盘上，均匀抹番茄酱，撒一半芝士。",
      "铺鸡肉丁、彩椒丁、玉米粒，再撒剩下的芝士。",
      "烤箱或空气炸锅 200 度烤 6~8 分钟，边缘焦脆、芝士冒泡就好，切成 4 块。",
      "生菜撕块、小番茄对半切，淋油和醋拌匀。",
    ],
  },
  {
    id: "zhajiang-noodles-light",
    name: "鸡肉炸酱面",
    kind: "main",
    why: "酱香浓郁的老北京味道，黄瓜丝清爽解腻。",
    minutes: 25,
    tags: ["中餐", "训练日"],
    components: [
      { name: "鸡肉炸酱面", ingredients: [["driedNoodles", 75], ["chickenBreast", 100], ["doubanjiang", 12], ["sugar", 3], ["oil", 6], ["cucumber", 80], ["beanSprouts", 60], ["carrot", 30], ["scallion", 5]] },
    ],
    steps: [
      "鸡胸肉剁成小肉丁；黄瓜、胡萝卜切细丝；豆芽焯水 1 分钟。",
      "锅里放油，中火把鸡肉丁炒到变白出水，再炒到水干。",
      "转小火，加豆瓣酱、白糖和 3 勺水，慢慢炒 3~4 分钟，炒到酱油亮、肉丁都裹上酱。",
      "挂面煮好过一遍凉开水，盛碗。",
      "铺上黄瓜丝、胡萝卜丝、豆芽，浇炸酱，撒葱花，拌匀吃。",
    ],
    tips: ["炸酱一次可以做三四顿的量，冷藏一周。"],
  },

  // ───────── 加餐 ─────────
  {
    id: "banana-greek-yogurt",
    name: "香蕉 + 希腊酸奶",
    kind: "snack",
    why: "运动前一个小时吃，有劲又不撑。",
    minutes: 2,
    tags: ["训练日", "简单", "甜口"],
    components: [{ name: "香蕉希腊酸奶", ingredients: [["banana", 100], ["greekYogurt", 100]] }],
    steps: ["香蕉切片放在希腊酸奶上就好。", "想更甜可以把香蕉压成泥拌进酸奶里。"],
  },
  {
    id: "hot-cocoa",
    name: "热可可",
    kind: "snack",
    why: "下午或晚上捧一杯热巧克力，馋甜的时候最管用。",
    minutes: 5,
    tags: ["甜口", "热乎", "简单"],
    components: [{ name: "热可可", ingredients: [["milk", 200], ["cocoa", 8], ["honey", 6]] }],
    steps: ["可可粉和蜂蜜放进杯子，先倒 2 勺热牛奶调成没有颗粒的糊。", "再倒入剩下的牛奶，微波加热 1 分半，搅匀。"],
    tips: ["加一小撮盐，巧克力味会更浓。"],
  },
  {
    id: "dark-chocolate-nuts",
    name: "黑巧克力 + 巴旦木",
    kind: "snack",
    why: "两小块黑巧配一把坚果，慢慢吃，嘴巴很满足。",
    minutes: 1,
    tags: ["甜口", "简单"],
    components: [{ name: "黑巧克力巴旦木", ingredients: [["darkChocolate", 15], ["almonds", 10]] }],
    steps: ["掰两小块黑巧克力，配 8~9 颗巴旦木。", "放进小碟子里坐下来慢慢吃，不要拿着整包吃。"],
  },
  {
    id: "strawberry-yogurt-cup",
    name: "草莓酸奶杯",
    kind: "snack",
    why: "一层酸奶一层草莓，好看又好吃。",
    minutes: 3,
    tags: ["甜口", "简单", "能提前做"],
    components: [{ name: "草莓酸奶杯", ingredients: [["yogurt", 150], ["strawberry", 100], ["oats", 10]] }],
    steps: ["草莓切块。", "杯子里一层酸奶、一层草莓，最上面撒燕麦片增加脆感。"],
  },
  {
    id: "pb-banana-toast",
    name: "花生酱香蕉吐司",
    kind: "snack",
    why: "香浓花生酱配香蕉，运动后补充正合适。",
    minutes: 5,
    tags: ["训练日", "甜口", "简单"],
    components: [{ name: "花生酱香蕉吐司", ingredients: [["wholeWheatToast", 35], ["peanutButter", 8], ["banana", 50]] }],
    steps: ["吐司烤脆，薄薄抹一层花生酱（约 1.5 小勺）。", "香蕉切片铺满吐司。"],
  },
  {
    id: "banana-nice-cream",
    name: "可可香蕉“冰淇淋”",
    kind: "snack",
    why: "口感真的像冰淇淋，馋冰淇淋时的替代品。",
    minutes: 5,
    tags: ["甜口", "能提前做"],
    components: [{ name: "可可香蕉冰淇淋", ingredients: [["banana", 100], ["cocoa", 5], ["peanutButter", 8], ["milk", 30]] }],
    steps: [
      "提前一天：香蕉剥皮切片，装保鲜袋冷冻。",
      "冻香蕉片、可可粉、花生酱和牛奶放进料理机，打 1 分钟到顺滑，中途刮一下杯壁。",
      "马上吃是软冰淇淋口感，冷冻 30 分钟会更硬一点。",
    ],
  },
  {
    id: "spicy-tofu-cucumber",
    name: "凉拌豆干黄瓜",
    kind: "snack",
    why: "咸香带一点辣，嘴馋想吃零食时用它代替薯片。",
    minutes: 5,
    tags: ["中餐", "香辣", "简单"],
    components: [{ name: "凉拌豆干黄瓜", ingredients: [["driedTofu", 60], ["cucumber", 100], ["soySauce", 5], ["vinegar", 5], ["sesameOil", 1], ["chiliFlakes", 0.5]] }],
    steps: ["豆干切条，开水烫 1 分钟，捞出放凉。", "黄瓜拍碎切段。", "加生抽、醋、辣椒面和几滴香油拌匀。"],
  },
  {
    id: "sweet-potato-milk",
    name: "烤红薯 + 热牛奶",
    kind: "snack",
    why: "香甜软糯的红薯配热牛奶，饱腹又暖和。",
    minutes: 8,
    tags: ["中餐", "训练日", "热乎"],
    components: [{ name: "烤红薯热牛奶", ingredients: [["sweetPotato", 150], ["milk", 150]] }],
    steps: ["红薯洗净，微波高火 4~5 分钟（中途翻面），用筷子能戳穿就好。", "牛奶微波 1 分钟到温热。"],
  },
  {
    id: "kiwi-egg",
    name: "猕猴桃 + 水煮蛋",
    kind: "snack",
    why: "酸甜水果配一个蛋，下午最容易饿的时候撑到晚饭。",
    minutes: 10,
    tags: ["能提前做"],
    components: [{ name: "猕猴桃水煮蛋", ingredients: [["kiwi", 100], ["egg", 50]] }],
    steps: ["鸡蛋冷水下锅，水开后再煮 8 分钟，捞出泡凉水。", "猕猴桃对半切开，用勺子挖着吃。"],
  },
];

/** 全部套餐：第一批（各国口味）+ 家常中餐和简单的 */
export const RECIPES: Recipe[] = [...FIRST_RECIPES, ...CHINESE_RECIPES];

export const RECIPE_KIND_LABELS: Record<RecipeKind, string> = { breakfast: "早餐", main: "正餐", snack: "加餐" };
