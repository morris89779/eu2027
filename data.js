// 2027 布達佩斯＋義大利旅遊手帳 V3.2 — 資料與常數層 (data.js)
const APP_VERSION = 'V3.2';
const DEFAULT_GAS_URL = "https://script.google.com/macros/s/AKfycbxQqp0YhXtz5NmXu2QXQsVVT17VDKWQS2PZ8oxhAqYsx7UhJ-LlNGwn_fsGcfKC02Acsw/exec";

const STORAGE_KEY_DATA = 'eu2027_v32_data';
const STORAGE_KEY_CFG = 'eu2027_v32_cfg';
const STORAGE_KEY_QUEUE = 'eu2027_v32_queue';

const DAY_ISO_DATES = [
  "2027-01-17",
  "2027-01-18",
  "2027-01-19",
  "2027-01-20",
  "2027-01-21",
  "2027-01-22",
  "2027-01-23",
  "2027-01-24",
  "2027-01-25",
  "2027-01-26",
  "2027-01-27",
  "2027-01-28",
  "2027-01-29",
  "2027-01-30",
  "2027-01-31",
  "2027-02-01",
  "2027-02-02"
];

const BOOKING_TYPE_OPTIONS = [
  "🏨 住宿飯店",
  "✈️ 國際／歐陸航班",
  "🚗 跨城租車",
  "🚆 火車／高鐵／巴士",
  "🎟️ 必搶門票／憑證"
];

const DAYS_META = [
  {
    "idx": 0,
    "date": "1/17 (日)",
    "city": "台北出發"
  },
  {
    "idx": 1,
    "date": "1/18 (一)",
    "city": "布達佩斯 D1"
  },
  {
    "idx": 2,
    "date": "1/19 (二)",
    "city": "布達佩斯 D2"
  },
  {
    "idx": 3,
    "date": "1/20 (三)",
    "city": "飛往羅馬"
  },
  {
    "idx": 4,
    "date": "1/21 (四)",
    "city": "羅馬競技場"
  },
  {
    "idx": 5,
    "date": "1/22 (五)",
    "city": "梵蒂岡"
  },
  {
    "idx": 6,
    "date": "1/23 (六)",
    "city": "羅馬漫遊"
  },
  {
    "idx": 7,
    "date": "1/24 (日)",
    "city": "🚗自駕D1西恩納"
  },
  {
    "idx": 8,
    "date": "1/25 (一)",
    "city": "🚗自駕D2比薩"
  },
  {
    "idx": 9,
    "date": "1/26 (二)",
    "city": "佛羅倫斯三館"
  },
  {
    "idx": 10,
    "date": "1/27 (三)",
    "city": "🚗雙超跑還車"
  },
  {
    "idx": 11,
    "date": "1/28 (四)",
    "city": "威尼斯嘉年華"
  },
  {
    "idx": 12,
    "date": "1/29 (五)",
    "city": "維洛納➔米蘭"
  },
  {
    "idx": 13,
    "date": "1/30 (六)",
    "city": "米蘭大教堂"
  },
  {
    "idx": 14,
    "date": "1/31 (日)",
    "city": "Outlet血拼"
  },
  {
    "idx": 15,
    "date": "2/1 (一)",
    "city": "飛維也納機場"
  },
  {
    "idx": 16,
    "date": "2/2–2/3",
    "city": "退稅返台"
  }
];

const DAY_ZTL_PARKING = {
  7: [
    {
      "name": "天空之城 Piazzale Battaglini",
      "note": "停此轉 €1 接駁車至橋頭",
      "lat": 42.6278,
      "lng": 12.1137
    },
    {
      "name": "西恩納 Parcheggio Il Campo",
      "note": "ZTL 外走 8 分進貝殼廣場",
      "lat": 43.3147,
      "lng": 11.3338
    },
    {
      "name": "AC Hotel Firenze 地下車庫",
      "note": "ZTL 外飯店自有車庫 €18/晚",
      "lat": 43.7801,
      "lng": 11.2368
    }
  ],
  8: [
    {
      "name": "比薩 Parcheggio Via Cammeo 51",
      "note": "ZTL 外圍欄車場，走 5 分到斜塔",
      "lat": 43.7235,
      "lng": 10.392
    }
  ],
  9: [
    {
      "name": "佛羅倫斯本日車停不動（防誤入 ZTL）",
      "note": "續停 AC Hotel 地下車庫，搭輕軌或步行遊三館",
      "lat": 43.7801,
      "lng": 11.2368
    }
  ],
  10: [
    {
      "name": "法拉利博物館遊客停車場",
      "note": "Via Alfredo Dino Ferrari 43 對面",
      "lat": 44.5296,
      "lng": 10.8617
    },
    {
      "name": "藍寶堅尼原廠訪客車位",
      "note": "認明 Via Modena 12；雙肩包鎖置物櫃",
      "lat": 44.6589,
      "lng": 11.1257
    },
    {
      "name": "威尼斯 Mestre 車站還車庫",
      "note": "Viale Stazione 18:00 前加滿油還車",
      "lat": 45.4826,
      "lng": 12.2319
    }
  ]
};

const FALLBACK_DATA = {
  "itinerary": [
    {
      "id": "IT_D0_1",
      "dayIndex": 0,
      "dateLabel": "1/17 (日)",
      "city": "台北出發",
      "time": "20:30",
      "transport": "計程車",
      "title": "中信璀璨卡免費機接赴桃園 T1",
      "detail": "華航商務艙櫃檯報到（雙 PNR: 59WN2I / DTUVQJ 確認同行註記）",
      "important": true,
      "mapQuery": "桃園國際機場第一航廈",
      "lat": 25.0816,
      "lng": 121.2378
    },
    {
      "id": "IT_D0_2",
      "dayIndex": 0,
      "dateLabel": "1/17 (日)",
      "city": "台北出發",
      "time": "23:35",
      "transport": "飛機",
      "title": "華航 CI 063 商務艙直飛維也納",
      "detail": "全平躺機上過夜，預計隔日 06:50 抵達維也納 VIE T3",
      "important": false,
      "mapQuery": "Vienna International Airport",
      "lat": 25.0797,
      "lng": 121.2342
    },
    {
      "id": "IT_D1_1",
      "dayIndex": 1,
      "dateLabel": "1/18 (一)",
      "city": "布達佩斯 D1",
      "time": "06:50",
      "transport": "火車/高鐵",
      "title": "抵維也納 VIE T3 轉 Railjet 直達布達佩斯",
      "detail": "搭 08:16 或 09:16 火車經 Wien Hbf 轉 Railjet（約 2h50m）",
      "important": false,
      "mapQuery": "Vienna International Airport",
      "lat": 48.1103,
      "lng": 16.5697
    },
    {
      "id": "IT_D1_2",
      "dayIndex": 1,
      "dateLabel": "1/18 (一)",
      "city": "布達佩斯 D1",
      "time": "11:30",
      "transport": "計程車",
      "title": "抵布達佩斯東站 Keleti ➔ 第 5 區飯店寄行李",
      "detail": "叫 Bolt XL 至佩斯第 5 區河畔／瓦茨街飯店寄放 3 大箱",
      "important": false,
      "mapQuery": "Budapest Keleti",
      "lat": 47.5004,
      "lng": 19.084
    },
    {
      "id": "IT_D1_3",
      "dayIndex": 1,
      "dateLabel": "1/18 (一)",
      "city": "布達佩斯 D1",
      "time": "12:45",
      "transport": "步行",
      "title": "VakVarjú 紅椒牛肉湯午餐",
      "detail": "必點紅椒牛肉湯 Gulyásleves、脆皮油封鴨腿、烤鵝肝",
      "important": false,
      "mapQuery": "VakVarjú Étterem Pest",
      "lat": 47.5001,
      "lng": 19.0553
    },
    {
      "id": "IT_D1_4",
      "dayIndex": 1,
      "dateLabel": "1/18 (一)",
      "city": "布達佩斯 D1",
      "time": "14:30",
      "transport": "步行",
      "title": "聖伊什特萬聖殿＆觀景台登頂",
      "detail": "週一開至 17:15，停留約 1h45m",
      "important": false,
      "mapQuery": "St. Stephen Basilica Budapest",
      "lat": 47.5009,
      "lng": 19.054
    },
    {
      "id": "IT_D1_5",
      "dayIndex": 1,
      "dateLabel": "1/18 (一)",
      "city": "布達佩斯 D1",
      "time": "17:00",
      "transport": "步行",
      "title": "多瑙河岸＆塞切尼鏈橋夜景散步",
      "detail": "早鳥晚餐回房休息調時差",
      "important": false,
      "mapQuery": "Széchenyi Chain Bridge Budapest",
      "lat": 47.499,
      "lng": 19.0437
    },
    {
      "id": "IT_D2_1",
      "dayIndex": 2,
      "dateLabel": "1/19 (二)",
      "city": "布達佩斯 D2",
      "time": "09:00",
      "transport": "地鐵/公車",
      "title": "16 號公車上漁人堡＆馬提亞斯教堂＆布達城堡",
      "detail": "俯瞰多瑙河與國會大廈全景（城堡山停留約 2.5h）",
      "important": false,
      "mapQuery": "Fisherman Bastion Budapest",
      "lat": 47.5022,
      "lng": 19.0348
    },
    {
      "id": "IT_D2_2",
      "dayIndex": 2,
      "dateLabel": "1/19 (二)",
      "city": "布達佩斯 D2",
      "time": "11:30",
      "transport": "步行",
      "title": "Ruszwurm 百年糕餅店奶油蛋糕",
      "detail": "品嚐皇室奶油千層蛋糕後回佩斯午餐",
      "important": false,
      "mapQuery": "Ruszwurm Confectionery Budapest",
      "lat": 47.5015,
      "lng": 19.0333
    },
    {
      "id": "IT_D2_3",
      "dayIndex": 2,
      "dateLabel": "1/19 (二)",
      "city": "布達佩斯 D2",
      "time": "14:15",
      "transport": "地鐵/公車",
      "title": "塞切尼溫泉浴場（選配行程）",
      "detail": "搭 M1 黃線直達，戶外熱泉天天混浴（€36/人）",
      "important": false,
      "mapQuery": "Széchenyi Thermal Bath Budapest",
      "lat": 47.5186,
      "lng": 19.0824
    },
    {
      "id": "IT_D2_4",
      "dayIndex": 2,
      "dateLabel": "1/19 (二)",
      "city": "布達佩斯 D2",
      "time": "17:00",
      "transport": "步行",
      "title": "市立公園百年溜冰場夜場（Peggy 必排！）",
      "detail": "避開 13:00-17:00 清場整冰，17:00-19:00 夜場含租鞋約 €19/人",
      "important": true,
      "mapQuery": "City Park Ice Rink Budapest",
      "lat": 47.5147,
      "lng": 19.0796
    },
    {
      "id": "IT_D3_1",
      "dayIndex": 3,
      "dateLabel": "1/20 (三)",
      "city": "飛往羅馬",
      "time": "09:45",
      "transport": "地鐵/公車",
      "title": "2 號電車拍國會大廈河岸外觀＆多瑙河畔之鞋",
      "detail": "09:30 先退房寄行李；不入內導覽，河岸散步拍照 1.5h",
      "important": false,
      "mapQuery": "Hungarian Parliament Building Budapest",
      "lat": 47.5071,
      "lng": 19.0457
    },
    {
      "id": "IT_D3_2",
      "dayIndex": 3,
      "dateLabel": "1/20 (三)",
      "city": "飛往羅馬",
      "time": "11:45",
      "transport": "地鐵/公車",
      "title": "中央市場二樓午餐＆買鵝肝醬紅椒粉",
      "detail": "⚠️ 罐頭酒類務必回飯店塞入託運箱（3 箱合併上限 60kg、單箱 ≤20kg）",
      "important": false,
      "mapQuery": "Central Market Hall Budapest",
      "lat": 47.4871,
      "lng": 19.0584
    },
    {
      "id": "IT_D3_3",
      "dayIndex": 3,
      "dateLabel": "1/20 (三)",
      "city": "飛往羅馬",
      "time": "16:15",
      "transport": "飛機",
      "title": "赴 BUD 機場 ➔ 19:20 Ryanair FR 6515 飛羅馬 CIA",
      "detail": "⚠️ 訂位 T474YC（19D/E/F）：17:20 前必用 App 線上報到！18:20 託運關櫃",
      "important": true,
      "mapQuery": "Budapest Ferenc Liszt International Airport",
      "lat": 47.4385,
      "lng": 19.2523
    },
    {
      "id": "IT_D3_4",
      "dayIndex": 3,
      "dateLabel": "1/20 (三)",
      "city": "飛往羅馬",
      "time": "21:00",
      "transport": "計程車",
      "title": "抵羅馬 CIA 搭 €40 官方白計程車進飯店",
      "detail": "直達歌劇院對面安全區飯店入住（首選 iQ Hotel Roma）",
      "important": false,
      "mapQuery": "iQ Hotel Roma",
      "lat": 41.9006,
      "lng": 12.4962
    },
    {
      "id": "IT_D4_1",
      "dayIndex": 4,
      "dateLabel": "1/21 (四)",
      "city": "羅馬競技場",
      "time": "08:45",
      "transport": "地鐵/公車",
      "title": "【已購票】09:00 羅馬競技場 Attic 頂層閣樓聯票",
      "detail": "⚠️ 必帶全員護照正本、禁大於 40x30x20cm 背包！08:45 Valadier 入口安檢、09:30 前二樓書店旁報到（OCO5245895）",
      "important": true,
      "mapQuery": "Colosseum Valadier Entrance Rome",
      "lat": 41.8902,
      "lng": 12.4922
    },
    {
      "id": "IT_D4_2",
      "dayIndex": 4,
      "dateLabel": "1/21 (四)",
      "city": "羅馬競技場",
      "time": "10:45",
      "transport": "步行",
      "title": "古羅馬廣場＆帕拉丁山觀景台",
      "detail": "持同一張 Full Experience 聯票順遊，結束於 Monti 區午餐",
      "important": false,
      "mapQuery": "Roman Forum Rome",
      "lat": 41.8925,
      "lng": 12.4853
    },
    {
      "id": "IT_D4_3",
      "dayIndex": 4,
      "dateLabel": "1/21 (四)",
      "city": "羅馬競技場",
      "time": "14:00",
      "transport": "步行",
      "title": "萬神殿 Pantheon ＆ 金杯咖啡",
      "detail": "萬神殿門票 €5，順喝金杯女王咖啡冰沙",
      "important": false,
      "mapQuery": "Pantheon Rome",
      "lat": 41.8986,
      "lng": 12.4769
    },
    {
      "id": "IT_D4_4",
      "dayIndex": 4,
      "dateLabel": "1/21 (四)",
      "city": "羅馬競技場",
      "time": "15:15",
      "transport": "步行",
      "title": "納沃納廣場＆Two Sizes 提拉米蘇",
      "detail": "廣場巴洛克四河噴泉散步與外帶提拉米蘇",
      "important": false,
      "mapQuery": "Piazza Navona Rome",
      "lat": 41.8992,
      "lng": 12.4731
    },
    {
      "id": "IT_D4_5",
      "dayIndex": 4,
      "dateLabel": "1/21 (四)",
      "city": "羅馬競技場",
      "time": "16:45",
      "transport": "步行",
      "title": "特雷維噴泉許願池",
      "detail": "週四全天開放池邊步道（€2），結束回歌劇院區晚餐",
      "important": false,
      "mapQuery": "Trevi Fountain Rome",
      "lat": 41.9009,
      "lng": 12.4833
    },
    {
      "id": "IT_D5_1",
      "dayIndex": 5,
      "dateLabel": "1/22 (五)",
      "city": "梵蒂岡",
      "time": "07:25",
      "transport": "計程車",
      "title": "08:00 梵蒂岡博物館首場＋西斯汀禮拜堂",
      "detail": "搭計程車直抵入口，首場避開人潮（停留約 3.5h）",
      "important": true,
      "mapQuery": "Vatican Museums Entrance",
      "lat": 41.9065,
      "lng": 12.4536
    },
    {
      "id": "IT_D5_2",
      "dayIndex": 5,
      "dateLabel": "1/22 (五)",
      "city": "梵蒂岡",
      "time": "11:45",
      "transport": "步行",
      "title": "Bonci Pizzarium 羅馬第一切片披薩午餐",
      "detail": "按重量現切現烤酥脆披薩",
      "important": false,
      "mapQuery": "Bonci Pizzarium Rome",
      "lat": 41.907,
      "lng": 12.4465
    },
    {
      "id": "IT_D5_3",
      "dayIndex": 5,
      "dateLabel": "1/22 (五)",
      "city": "梵蒂岡",
      "time": "13:00",
      "transport": "步行",
      "title": "聖彼得大教堂＆搭電梯登圓頂",
      "detail": "注意服裝遮肩過膝；搭電梯省前 231 階再爬 320 階",
      "important": false,
      "mapQuery": "St. Peter Basilica Vatican",
      "lat": 41.9022,
      "lng": 12.4539
    },
    {
      "id": "IT_D5_4",
      "dayIndex": 5,
      "dateLabel": "1/22 (五)",
      "city": "梵蒂岡",
      "time": "16:00",
      "transport": "步行",
      "title": "聖天使堡＆聖天使橋夕陽",
      "detail": "沿台伯河散步拍夕陽天使雕像",
      "important": false,
      "mapQuery": "Castel Sant Angelo Rome",
      "lat": 41.9031,
      "lng": 12.4663
    },
    {
      "id": "IT_D5_5",
      "dayIndex": 5,
      "dateLabel": "1/22 (五)",
      "city": "梵蒂岡",
      "time": "18:00",
      "transport": "步行",
      "title": "Tonnarello 鐵鍋培根蛋麵晚餐（20:15 館內洗衣）",
      "detail": "必點 Carbonara 與酥炸朝鮮薊；回飯店投幣洗烘第 1 次衣服",
      "important": false,
      "mapQuery": "Tonnarello Trastevere Rome",
      "lat": 41.8898,
      "lng": 12.4694
    },
    {
      "id": "IT_D6_1",
      "dayIndex": 6,
      "dateLabel": "1/23 (六)",
      "city": "羅馬漫遊",
      "time": "09:30",
      "transport": "地鐵/公車",
      "title": "西班牙階梯（禁坐階梯）＆孔多蒂街折扣季",
      "detail": "1 月義大利冬季折扣季精品逛街",
      "important": false,
      "mapQuery": "Spanish Steps Rome",
      "lat": 41.906,
      "lng": 12.4828
    },
    {
      "id": "IT_D6_2",
      "dayIndex": 6,
      "dateLabel": "1/23 (六)",
      "city": "羅馬漫遊",
      "time": "11:15",
      "transport": "步行",
      "title": "人民廣場＆平丘 Pincio 觀景台",
      "detail": "俯瞰羅馬老城天際線後於歷史街區午餐",
      "important": false,
      "mapQuery": "Terrazza del Pincio Rome",
      "lat": 41.9113,
      "lng": 12.4795
    },
    {
      "id": "IT_D6_3",
      "dayIndex": 6,
      "dateLabel": "1/23 (六)",
      "city": "羅馬漫遊",
      "time": "14:15",
      "transport": "步行",
      "title": "銀塔廣場貓咪收容神廟遺跡＆卡比托利歐廣場",
      "detail": "拜訪古羅馬神廟裡的貓咪保護區",
      "important": false,
      "mapQuery": "Largo di Torre Argentina Rome",
      "lat": 41.8954,
      "lng": 12.4768
    },
    {
      "id": "IT_D6_4",
      "dayIndex": 6,
      "dateLabel": "1/23 (六)",
      "city": "羅馬漫遊",
      "time": "17:30",
      "transport": "步行",
      "title": "聖母大殿＆Pasticceria Regoli 生乳包",
      "detail": "買羅馬百年招牌生乳包 Maritozzo，回房打包明早取車",
      "important": false,
      "mapQuery": "Pasticceria Regoli Rome",
      "lat": 41.8956,
      "lng": 12.5015
    },
    {
      "id": "IT_D7_1",
      "dayIndex": 7,
      "dateLabel": "1/24 (日)",
      "city": "🚗自駕D1西恩納",
      "time": "08:30",
      "transport": "自駕",
      "title": "Roma Termini 租車中心取大型旅行車/廂型車",
      "detail": "⚠️ 備台灣駕照＋國際駕照＋同名信用卡！確認雪鏈隨車、3 大箱拉緊遮物罩",
      "important": true,
      "mapQuery": "Via Giovanni Giolitti 34 Roma",
      "lat": 41.8992,
      "lng": 12.5034
    },
    {
      "id": "IT_D7_2",
      "dayIndex": 7,
      "dateLabel": "1/24 (日)",
      "city": "🚗自駕D1西恩納",
      "time": "10:45",
      "transport": "自駕",
      "title": "天空之城 Civita di Bagnoregio ＆ 松露麵午餐",
      "detail": "停 Piazzale Battaglini 轉接駁車至橋頭（入城票 €5）",
      "important": false,
      "mapQuery": "Piazzale Battaglini Bagnoregio",
      "lat": 42.6278,
      "lng": 12.1137
    },
    {
      "id": "IT_D7_3",
      "dayIndex": 7,
      "dateLabel": "1/24 (日)",
      "city": "🚗自駕D1西恩納",
      "time": "15:30",
      "transport": "自駕",
      "title": "西恩納貝殼田野廣場＆黑白大理石主教座堂",
      "detail": "停 ZTL 外 Parcheggio Il Campo 走 8 分鐘進城",
      "important": false,
      "mapQuery": "Piazza del Campo Siena",
      "lat": 43.3184,
      "lng": 11.3316
    },
    {
      "id": "IT_D7_4",
      "dayIndex": 7,
      "dateLabel": "1/24 (日)",
      "city": "🚗自駕D1西恩納",
      "time": "19:00",
      "transport": "自駕",
      "title": "抵達佛羅倫斯 ZTL 外飯店車庫入住",
      "detail": "首選 AC Hotel Firenze 自有地下車庫（€18/晚，不進 ZTL）",
      "important": false,
      "mapQuery": "AC Hotel Firenze",
      "lat": 43.7801,
      "lng": 11.2368
    },
    {
      "id": "IT_D8_1",
      "dayIndex": 8,
      "dateLabel": "1/25 (一)",
      "city": "🚗自駕D2比薩",
      "time": "10:00",
      "transport": "自駕",
      "title": "空車遊比薩奇蹟廣場＆比薩斜塔",
      "detail": "08:45 空車出發！停 ZTL 外 Via Cammeo 51 走 5 分鐘到草坪",
      "important": false,
      "mapQuery": "Leaning Tower of Pisa",
      "lat": 43.723,
      "lng": 10.3966
    },
    {
      "id": "IT_D8_2",
      "dayIndex": 8,
      "dateLabel": "1/25 (一)",
      "city": "🚗自駕D2比薩",
      "time": "15:45",
      "transport": "計程車",
      "title": "返回佛羅倫斯停妥車 ➔ 米開朗基羅廣場看 17:10 夕陽",
      "detail": "從飯店搭計程車上山俯瞰百花大教堂金色夕陽",
      "important": false,
      "mapQuery": "Piazzale Michelangelo Firenze",
      "lat": 43.7629,
      "lng": 11.2651
    },
    {
      "id": "IT_D8_3",
      "dayIndex": 8,
      "dateLabel": "1/25 (一)",
      "city": "🚗自駕D2比薩",
      "time": "18:00",
      "transport": "步行",
      "title": "Trattoria Dalloste 炭烤丁骨大牛排晚餐",
      "detail": "契安尼亞白牛三分熟厚切丁骨牛排（建議先訂位）",
      "important": true,
      "mapQuery": "Trattoria Dalloste Via Alamanni Firenze",
      "lat": 43.7755,
      "lng": 11.2496
    },
    {
      "id": "IT_D9_1",
      "dayIndex": 9,
      "dateLabel": "1/26 (二)",
      "city": "佛羅倫斯三館",
      "time": "08:15",
      "transport": "步行",
      "title": "烏菲茲美術館＋領主廣場＆老橋（車停不動）",
      "detail": "預約首場欣賞波提且利《春》與《維納斯的誕生》",
      "important": true,
      "mapQuery": "Uffizi Galleries Florence",
      "lat": 43.7678,
      "lng": 11.2553
    },
    {
      "id": "IT_D9_2",
      "dayIndex": 9,
      "dateLabel": "1/26 (二)",
      "city": "佛羅倫斯三館",
      "time": "11:25",
      "transport": "步行",
      "title": "All Antico Vinaio 佛羅倫斯脆皮三明治午餐",
      "detail": "招牌松露奶油生火腿佛卡夏三明治",
      "important": false,
      "mapQuery": "All Antico Vinaio Via dei Neri Florence",
      "lat": 43.7685,
      "lng": 11.2572
    },
    {
      "id": "IT_D9_3",
      "dayIndex": 9,
      "dateLabel": "1/26 (二)",
      "city": "佛羅倫斯三館",
      "time": "13:00",
      "transport": "步行",
      "title": "聖母百花大教堂登圓頂（463 階）",
      "detail": "使用 Brunelleschi Pass 預約時段登頂",
      "important": false,
      "mapQuery": "Cathedral of Santa Maria del Fiore Florence",
      "lat": 43.7731,
      "lng": 11.256
    },
    {
      "id": "IT_D9_4",
      "dayIndex": 9,
      "dateLabel": "1/26 (二)",
      "city": "佛羅倫斯三館",
      "time": "15:30",
      "transport": "步行",
      "title": "學院美術館《大衛像》真跡",
      "detail": "停留約 1h15m",
      "important": false,
      "mapQuery": "Galleria dell Accademia Florence",
      "lat": 43.7768,
      "lng": 11.2587
    },
    {
      "id": "IT_D9_5",
      "dayIndex": 9,
      "dateLabel": "1/26 (二)",
      "city": "佛羅倫斯三館",
      "time": "17:00",
      "transport": "步行",
      "title": "SMN 百年修道院藥妝採買退稅＆晚間第 2 次洗衣",
      "detail": "滿 €70.01 開退稅單；晚餐後至 Wash & Dry 自助洗烘",
      "important": false,
      "mapQuery": "Officina Profumo-Farmaceutica di Santa Maria Novella",
      "lat": 43.7745,
      "lng": 11.2485
    },
    {
      "id": "IT_D10_1",
      "dayIndex": 10,
      "dateLabel": "1/27 (三)",
      "city": "🚗雙超跑還車",
      "time": "10:00",
      "transport": "自駕",
      "title": "馬拉內羅法拉利博物館 Museo Ferrari",
      "detail": "08:15 退房北上，停對面遊客車場（3 大箱拉緊遮物罩！）",
      "important": true,
      "mapQuery": "Museo Ferrari Maranello",
      "lat": 44.5296,
      "lng": 10.8617
    },
    {
      "id": "IT_D10_2",
      "dayIndex": 10,
      "dateLabel": "1/27 (三)",
      "city": "🚗雙超跑還車",
      "time": "12:30",
      "transport": "步行",
      "title": "Ristorante Cavallino 法拉利工廠對面午餐",
      "detail": "米其林三星主廚團隊手工帕瑪森起司小肚餃（必先訂位）",
      "important": false,
      "mapQuery": "Ristorante Cavallino Maranello",
      "lat": 44.5323,
      "lng": 10.8641
    },
    {
      "id": "IT_D10_3",
      "dayIndex": 10,
      "dateLabel": "1/27 (三)",
      "city": "🚗雙超跑還車",
      "time": "14:30",
      "transport": "自駕",
      "title": "聖阿加塔藍寶堅尼原廠博物館",
      "detail": "⚠️ 認明 Via Modena 12 原廠館！雙肩包鎖入口免費置物櫃",
      "important": false,
      "mapQuery": "Museo Automobili Lamborghini Sant Agata Bolognese",
      "lat": 44.6589,
      "lng": 11.1257
    },
    {
      "id": "IT_D10_4",
      "dayIndex": 10,
      "dateLabel": "1/27 (三)",
      "city": "🚗雙超跑還車",
      "time": "17:45",
      "transport": "自駕",
      "title": "威尼斯梅斯特雷車站加滿油還車（18:00 前）",
      "detail": "⚠️ 加滿油保留收據拍照！還車後入住梅斯特雷飯店",
      "important": true,
      "mapQuery": "Venezia Mestre Station",
      "lat": 45.4826,
      "lng": 12.2319
    },
    {
      "id": "IT_D11_1",
      "dayIndex": 11,
      "dateLabel": "1/28 (四)",
      "city": "威尼斯嘉年華",
      "time": "08:45",
      "transport": "船",
      "title": "聖馬可廣場嘉年華面具盛裝＆總督宮嘆息橋",
      "detail": "搭火車 10 分鐘進本島買 ACTV 24h 水上巴士票，純平日賞嘉年華",
      "important": true,
      "mapQuery": "Piazza San Marco Venice",
      "lat": 45.4342,
      "lng": 12.3385
    },
    {
      "id": "IT_D11_2",
      "dayIndex": 11,
      "dateLabel": "1/28 (四)",
      "city": "威尼斯嘉年華",
      "time": "13:15",
      "transport": "船",
      "title": "彩色島布拉諾 Al Gatto Nero 漁夫海鮮燉飯",
      "detail": "⚠️ 週四僅營業午餐時段必先訂位！飯後拍彩色小屋",
      "important": false,
      "mapQuery": "Trattoria Al Gatto Nero Burano",
      "lat": 45.4854,
      "lng": 12.4167
    },
    {
      "id": "IT_D11_3",
      "dayIndex": 11,
      "dateLabel": "1/28 (四)",
      "city": "威尼斯嘉年華",
      "time": "16:00",
      "transport": "船",
      "title": "玻璃島穆拉諾＆1 號水上巴士遊大運河里阿爾托橋",
      "detail": "傍晚搭船漫遊大運河宮殿夜景後回梅斯特雷",
      "important": false,
      "mapQuery": "Ponte di Rialto Venice",
      "lat": 45.438,
      "lng": 12.3359
    },
    {
      "id": "IT_D12_1",
      "dayIndex": 12,
      "dateLabel": "1/29 (五)",
      "city": "維洛納➔米蘭",
      "time": "09:50",
      "transport": "火車/高鐵",
      "title": "高鐵抵維洛納車站寄 3 大箱 ➔ 維洛納圓形競技場",
      "detail": "08:40 梅斯特雷搭高鐵；車站 1 樓 KiPoint 寄物（€6/件）",
      "important": false,
      "mapQuery": "Arena di Verona",
      "lat": 45.439,
      "lng": 10.9944
    },
    {
      "id": "IT_D12_2",
      "dayIndex": 12,
      "dateLabel": "1/29 (五)",
      "city": "維洛納➔米蘭",
      "time": "11:30",
      "transport": "步行",
      "title": "茱麗葉之家＆香草廣場 Il Mastino 紅酒燉飯午餐",
      "detail": "品嚐阿瑪羅尼紅酒燉飯，15:15 搭高鐵往米蘭",
      "important": false,
      "mapQuery": "Piazza delle Erbe Verona",
      "lat": 45.4429,
      "lng": 10.9975
    },
    {
      "id": "IT_D12_3",
      "dayIndex": 12,
      "dateLabel": "1/29 (五)",
      "city": "維洛納➔米蘭",
      "time": "16:30",
      "transport": "火車/高鐵",
      "title": "抵米蘭中央車站入住＆大教堂夜景文藝復興百貨",
      "detail": "首選萬豪點數換 Duo Milan，傍晚逛大教堂商圈",
      "important": false,
      "mapQuery": "Duo Milan Porta Nuova",
      "lat": 45.4852,
      "lng": 9.2008
    },
    {
      "id": "IT_D13_1",
      "dayIndex": 13,
      "dateLabel": "1/30 (六)",
      "city": "米蘭大教堂",
      "time": "09:30",
      "transport": "地鐵/公車",
      "title": "聖毛里齊奧教堂（米蘭西斯汀壁畫）＆斯福爾扎城堡",
      "detail": "免費參觀滿牆文藝復興濕壁畫與米開朗基羅聖殤像",
      "important": false,
      "mapQuery": "Chiesa di San Maurizio al Monastero Maggiore Milan",
      "lat": 45.4656,
      "lng": 9.179
    },
    {
      "id": "IT_D13_2",
      "dayIndex": 13,
      "dateLabel": "1/30 (六)",
      "city": "米蘭大教堂",
      "time": "14:00",
      "transport": "步行",
      "title": "米蘭大教堂電梯登屋頂＆艾曼紐二世迴廊",
      "detail": "漫步大理石哥德尖塔森林與精品玻璃拱廊",
      "important": false,
      "mapQuery": "Duomo di Milano",
      "lat": 45.4641,
      "lng": 9.1919
    },
    {
      "id": "IT_D13_3",
      "dayIndex": 13,
      "dateLabel": "1/30 (六)",
      "city": "米蘭大教堂",
      "time": "16:00",
      "transport": "步行",
      "title": "米蘭星巴克臻選烘焙工坊 Roastery",
      "detail": "科爾杜西奧廣場郵局古蹟旗艦烘焙坊下午茶",
      "important": false,
      "mapQuery": "Starbucks Reserve Roastery Milan",
      "lat": 45.4648,
      "lng": 9.1862
    },
    {
      "id": "IT_D13_4",
      "dayIndex": 13,
      "dateLabel": "1/30 (六)",
      "city": "米蘭大教堂",
      "time": "17:45",
      "transport": "地鐵/公車",
      "title": "運河區 El Brellin 番紅花米蘭燉飯配燉小牛膝",
      "detail": "Navigli 運河畔百年老屋餐廳享經典米蘭菜",
      "important": false,
      "mapQuery": "El Brellin Milan",
      "lat": 45.4519,
      "lng": 9.1753
    },
    {
      "id": "IT_D14_1",
      "dayIndex": 14,
      "dateLabel": "1/31 (日)",
      "city": "Outlet血拼",
      "time": "08:40",
      "transport": "地鐵/公車",
      "title": "米蘭中央車站搭 09:00 Zani Viaggi 直達巴士",
      "detail": "⚠️ 必帶護照正本（滿 €70.01 開退稅單，不辦市區預退）！",
      "important": true,
      "mapQuery": "Milano Centrale Railway Station",
      "lat": 45.4859,
      "lng": 9.2042
    },
    {
      "id": "IT_D14_2",
      "dayIndex": 14,
      "dateLabel": "1/31 (日)",
      "city": "Outlet血拼",
      "time": "10:30",
      "transport": "步行",
      "title": "Serravalle Designer Outlet 全日血拼（17:15 回程）",
      "detail": "先至服務中心換 9 折優惠卡，暢逛歐洲最大精品 Outlet",
      "important": false,
      "mapQuery": "Serravalle Designer Outlet",
      "lat": 44.7376,
      "lng": 8.8358
    },
    {
      "id": "IT_D14_3",
      "dayIndex": 14,
      "dateLabel": "1/31 (日)",
      "city": "Outlet血拼",
      "time": "20:00",
      "transport": "步行",
      "title": "回米蘭飯店打包秤重＆退稅品集中同箱",
      "detail": "⚠️ easyJet 共享 78kg（單箱 ≤32kg）；展開第 4 件折疊袋須明早 11:25 前線上加購",
      "important": false,
      "mapQuery": "Duo Milan Porta Nuova",
      "lat": 45.4852,
      "lng": 9.2008
    },
    {
      "id": "IT_D15_1",
      "dayIndex": 15,
      "dateLabel": "2/1 (一)",
      "city": "飛維也納機場",
      "time": "10:40",
      "transport": "飛機",
      "title": "赴米蘭利納特機場 LIN ➔ 13:25 easyJet EJU5445 飛維也納",
      "detail": "⚠️ 訂位 KDWQDKK：11:25 開櫃、12:45 準時關櫃！",
      "important": true,
      "mapQuery": "Milan Linate Airport",
      "lat": 45.4495,
      "lng": 9.2777
    },
    {
      "id": "IT_D15_2",
      "dayIndex": 15,
      "dateLabel": "2/1 (一)",
      "city": "飛維也納機場",
      "time": "14:50",
      "transport": "步行",
      "title": "抵維也納機場走室內連通道入住航廈對面飯店",
      "detail": "推車直達 NH Vienna Airport / Moxy、逛機場 Billa 超市整理退稅單",
      "important": false,
      "mapQuery": "Hotel NH Vienna Airport Conference Center",
      "lat": 48.1201,
      "lng": 16.5646
    },
    {
      "id": "IT_D16_1",
      "dayIndex": 16,
      "dateLabel": "2/2–2/3",
      "city": "退稅返台",
      "time": "07:50",
      "transport": "步行",
      "title": "維也納機場 T1A 海關查驗退稅 ➔ 11:00 華航 CI 064 起飛",
      "detail": "⚠️ ① 華航櫃檯貼條後拉回退稅箱；② 海關 Zoll 蓋章送走退稅箱；③ 貴賓室登機",
      "important": true,
      "mapQuery": "Vienna Airport Terminal 1A",
      "lat": 48.1208,
      "lng": 16.5632
    },
    {
      "id": "IT_D16_2",
      "dayIndex": 16,
      "dateLabel": "2/2–2/3",
      "city": "退稅返台",
      "time": "05:35",
      "transport": "計程車",
      "title": "2/3 清晨抵桃園 T1 搭免費機接返家迎除夕",
      "detail": "中信璀璨卡免費機接平安返家",
      "important": false,
      "mapQuery": "桃園國際機場第一航廈",
      "lat": 25.0816,
      "lng": 121.2378
    }
  ],
  "bookings": [
    {
      "id": "BK_FL1",
      "type": "✈️ 國際航班",
      "status": "🟢 已確認",
      "dateRange": "1/17 23:35 & 2/2 11:00",
      "title": "中華航空 CI 063 / CI 064 台北⇄維也納 商務艙",
      "code": "59WN2I / DTUVQJ",
      "detail": "商務艙 3 人已開票確認；回程享 6×32kg 額度",
      "mapQuery": "桃園國際機場第一航廈",
      "note": "待聯繫華航 TCP 同行註記"
    },
    {
      "id": "BK_FL2",
      "type": "✈️ 歐陸航班",
      "status": "🟢 已確認",
      "dateRange": "1/20 (三) 19:20–21:00",
      "title": "Ryanair FR 6515 布達佩斯 ➔ 羅馬 CIA",
      "code": "T474YC（19D/E/F）",
      "detail": "Plus×3：合併 60kg（單箱≤32kg）",
      "mapQuery": "Budapest Airport",
      "note": "❌ 1/20 17:20 前必用 App 預辦登機"
    },
    {
      "id": "BK_FL3",
      "type": "✈️ 歐陸航班",
      "status": "🟢 已確認",
      "dateRange": "2/1 (一) 13:25–14:50",
      "title": "easyJet EJU5445 米蘭 LIN ➔ 維也納 VIE",
      "code": "KDWQDKK",
      "detail": "3×26kg 共享 78kg（單箱≤32kg）",
      "mapQuery": "Milan Linate Airport",
      "note": "❌ 2027-01-02 開放免費線上報到"
    },
    {
      "id": "BK_TK1",
      "type": "🎟️ 必搶門票",
      "status": "🟢 已確認",
      "dateRange": "1/21 (四) 09:00 場",
      "title": "羅馬競技場 Attic 頂層閣樓聯票",
      "code": "OCO5245895",
      "detail": "3 人實名 €72 已付；08:45 Valadier 安檢",
      "mapQuery": "Colosseum Valadier Entrance",
      "note": "必帶全員護照正本"
    },
    {
      "id": "BK_CI063",
      "type": "✈️ 國際／歐陸航班",
      "status": "🟢 已確認",
      "dateRange": "2027/01/17–02/02",
      "title": "中華航空 CI063 / CI064（TPE ↔ VIE 直飛來回）",
      "code": "CI063 / CI064",
      "detail": "去程 1/17 23:20 TPE→1/18 06:15 VIE；回程 2/1 11:00 VIE→2/2 05:30 TPE",
      "mapQuery": "Vienna International Airport",
      "note": "起飛前 48h 線上預辦登機與選位確認"
    },
    {
      "id": "BK_CAR",
      "type": "🚗 跨城租車",
      "status": "🟡 待預訂",
      "dateRange": "2027/01/24–01/27",
      "title": "義大利跨城自駕租車（羅馬取車 → 佛羅倫斯／威尼斯前還車）",
      "code": "待訂",
      "detail": "涵蓋天空之城、西恩納、比薩、法拉利＆藍寶堅尼博物館路段",
      "mapQuery": "Roma Termini Car Rental",
      "note": "取車必備：護照正本＋台灣駕照正本＋國際駕照正本＋駕駛本人實體信用卡；嚴格避開各城 ZTL"
    },
    {
      "id": "BK_HTL_ROM",
      "type": "🏨 住宿飯店",
      "status": "🟡 待預訂",
      "dateRange": "2027/01/21–01/24（3晚）",
      "title": "羅馬歌劇院／Termini 北側飯店（3 晚・三人房）",
      "code": "待訂",
      "detail": "建議 Termini 北側／歌劇院步行圈四星飯店、有電梯，方便 1/24 取車",
      "mapQuery": "Teatro dell'Opera di Roma Hotel",
      "note": "指定禁菸房（Non-smoking）"
    },
    {
      "id": "BK_HTL_FLR",
      "type": "🏨 住宿飯店",
      "status": "🟡 待預訂",
      "dateRange": "2027/01/24–01/28（4晚）",
      "title": "托斯卡尼／佛羅倫斯住宿（4 晚・三人房）",
      "code": "待訂",
      "detail": "注意佛羅倫斯 ZTL 禁行區，優先選外圍好停車或可登錄白名單車牌飯店",
      "mapQuery": "Firenze Santa Maria Novella Hotel",
      "note": "指定禁菸房（Non-smoking）"
    },
    {
      "id": "BK_HTL_MES",
      "type": "🏨 住宿飯店",
      "status": "🟡 待預訂",
      "dateRange": "2027/01/28–01/30（2晚）",
      "title": "威尼斯梅斯特雷 Mestre 車站飯店（2 晚・三人房）",
      "code": "待訂",
      "detail": "住 Venezia Mestre 車站旁免扛大行李過石橋，搭火車 10 分鐘進本島",
      "mapQuery": "Venezia Mestre Station Hotel",
      "note": "指定禁菸房（Non-smoking）"
    },
    {
      "id": "BK_HTL_MIL",
      "type": "🏨 住宿飯店",
      "status": "🟡 待預訂",
      "dateRange": "2027/01/30–01/31（1晚）",
      "title": "米蘭中央車站周邊飯店（1 晚・三人房）",
      "code": "待訂",
      "detail": "方便隔日搭 Malpensa Express 前往 MXP 機場飛維也納",
      "mapQuery": "Milano Centrale Hotel",
      "note": "指定禁菸房（Non-smoking）"
    },
    {
      "id": "BK_HTL_VIE",
      "type": "🏨 住宿飯店",
      "status": "🟡 待預訂",
      "dateRange": "2027/01/31–02/01（1晚）",
      "title": "維也納機場周邊飯店（1 晚・三人房）",
      "code": "待訂",
      "detail": "無縫銜接 2/1 上午 11:00 華航 CI064 直飛返台班機",
      "mapQuery": "Vienna Airport Hotel",
      "note": "指定禁菸房（Non-smoking）"
    }
  ],
  "expenses": [
    {
      "id": "EXP_INIT_1",
      "date": "2026-12-22",
      "title": "羅馬競技場 Attic 頂層聯票 (3人)",
      "category": "🎟️ 門票",
      "amount": 72.0,
      "currency": "EUR",
      "payer": "Mo爸",
      "taxFree": false,
      "note": "官網原價 €24×3"
    },
    {
      "id": "EXP_INIT_2",
      "date": "2026-12-23",
      "title": "easyJet 米蘭飛維也納 (含3×26kg託運)",
      "category": "🚗 交通/油資",
      "amount": 239.91,
      "currency": "EUR",
      "payer": "Mo爸",
      "taxFree": false,
      "note": "PNR: KDWQDKK"
    }
  ],
  "checklist": [
    {
      "id": "CHK_1",
      "group": "🔥 行前預訂與預辦登機",
      "title": "Ryanair FR 6515 (T474YC) App 線上預辦登機＆存 3 人登機證",
      "done": false,
      "note": "最遲 1/20 17:20 前完成",
      "updatedBy": "系統"
    },
    {
      "id": "CHK_2",
      "group": "🔥 行前預訂與預辦登機",
      "title": "2027/01/02 開放：easyJet EJU5445 (KDWQDKK) 免費線上報到",
      "done": false,
      "note": "1/2 一開放即辦",
      "updatedBy": "系統"
    },
    {
      "id": "CK_3",
      "group": "🔥 行前預訂與預辦登機",
      "title": "中華航空 CI063 / CI064 起飛前 48h 線上預辦登機與選位確認",
      "done": false,
      "note": "維也納直飛來回",
      "updatedBy": ""
    },
    {
      "id": "CK_4",
      "group": "🪪 護照與自駕三證",
      "title": "3 人護照正本效期檢查（須逾 2027/08/03，至少 6 個月以上效期）",
      "done": false,
      "note": "羅馬競技場實名制入場亦須查驗護照正本",
      "updatedBy": ""
    },
    {
      "id": "CK_5",
      "group": "🪪 護照與自駕三證",
      "title": "義大利租車必備三證：護照正本＋台灣駕照正本＋國際駕照正本（＋駕駛實體信用卡）",
      "done": false,
      "note": "缺任何一證租車櫃檯無法取車",
      "updatedBy": ""
    },
    {
      "id": "CK_6",
      "group": "🪪 護照與自駕三證",
      "title": "申根旅遊平安險英文投保證明＆歐盟 ETIAS 入境授權確認",
      "done": false,
      "note": "建議同步存入離線憑證保險箱",
      "updatedBy": ""
    },
    {
      "id": "CK_7",
      "group": "🎟️ 門票與飯店確認",
      "title": "羅馬競技場憑證（OCO5245895）PDF 存入本機「離線憑證保險箱」",
      "done": false,
      "note": "地下城／場區訊號弱時可離線秒開",
      "updatedBy": ""
    },
    {
      "id": "CK_8",
      "group": "🎟️ 門票與飯店確認",
      "title": "6 城住宿（布達佩斯／羅馬／佛羅倫斯／梅斯特雷／米蘭／維也納機場）與跨城租車完成預訂",
      "done": false,
      "note": "全數備註禁菸房 Non-smoking 與電梯需求",
      "updatedBy": ""
    },
    {
      "id": "CK_9",
      "group": "💳 金融退稅與通訊",
      "title": "主力信用卡開通海外交易、App 驗證通知＆海外自助機台 4 碼 PIN 碼",
      "done": false,
      "note": "義大利單店滿 €70.01 可開退稅單（集中同箱方便機場查驗）",
      "updatedBy": ""
    },
    {
      "id": "CK_10",
      "group": "💳 金融退稅與通訊",
      "title": "歐洲跨國 eSIM／漫遊流量卡安裝設定（涵蓋奧地利、匈牙利、義大利）",
      "done": false,
      "note": "出發前先掃描綁定並截圖備份 QR Code",
      "updatedBy": ""
    },
    {
      "id": "CK_11",
      "group": "🧳 隨身裝備與防盜",
      "title": "歐規雙圓孔轉接頭（Type C/F）、行動電源（嚴禁託運）與防盜貼身包／常備藥品",
      "done": false,
      "note": "冬天洋蔥式穿搭與好走防滑鞋",
      "updatedBy": ""
    }
  ],
  "emergency": [
    {
      "id": "EM_1",
      "group": "🚨 當地緊急報案",
      "title": "歐盟通用緊急報案／救護車／消防",
      "phone": "112",
      "note": "匈牙利、義大利、奧地利直撥 112"
    },
    {
      "id": "EM_2",
      "group": "🇹🇼 外交部與駐外館處",
      "title": "外交部旅外國人急難救助全球專線",
      "phone": "+886-3-398-2629",
      "note": "桃機 24h 專線"
    },
    {
      "id": "EM_HUN",
      "group": "🇹🇼 外交部與駐外館處",
      "title": "駐匈牙利代表處（布達佩斯）急難救助",
      "phone": "+36-30-964-1546",
      "note": "辦公室：+36-1-266-2884"
    },
    {
      "id": "EM_ITA",
      "group": "🇹🇼 外交部與駐外館處",
      "title": "駐義大利代表處（羅馬）急難救助",
      "phone": "+39-366-806-6434",
      "note": "辦公室：+39-06-9826-2800（轄中南義、托斯卡尼）"
    },
    {
      "id": "EM_VAT",
      "group": "🇹🇼 外交部與駐外館處",
      "title": "駐教廷大使館（梵蒂岡／羅馬）急難救助",
      "phone": "+39-348-725-4036",
      "note": "辦公室：+39-06-681-34305"
    },
    {
      "id": "EM_MIL",
      "group": "🇹🇼 外交部與駐外館處",
      "title": "駐米蘭辦事處（威尼斯／米蘭北義）急難救助",
      "phone": "+39-334-369-1343",
      "note": "辦公室：+39-02-8736-3780（轄北義八大區）"
    },
    {
      "id": "EM_AUT",
      "group": "🇹🇼 外交部與駐外館處",
      "title": "駐奧地利代表處（維也納）急難救助",
      "phone": "+43-664-345-0455",
      "note": "辦公室：+43-1-212-4720"
    },
    {
      "id": "EM_INS",
      "group": "🏥 海外旅平險救援",
      "title": "海外旅平險 24 小時急難醫療救援專線",
      "phone": "+886-2-2345-6789",
      "note": "投保完成後請點右側 ✎ 更新為保單專屬救援電話與保單號碼"
    },
    {
      "id": "EM_CC_HSBC",
      "group": "💳 信用卡海外緊急掛失",
      "title": "滙豐銀行（HSBC）海外信用卡掛失",
      "phone": "+886-2-6616-6000",
      "note": "24 小時海外掛失專線"
    },
    {
      "id": "EM_CC_CTBC",
      "group": "💳 信用卡海外緊急掛失",
      "title": "中國信託（CTBC）海外信用卡掛失",
      "phone": "+886-2-2745-8080",
      "note": "24 小時海外掛失專線"
    },
    {
      "id": "EM_CC_CATHAY",
      "group": "💳 信用卡海外緊急掛失",
      "title": "國泰世華海外信用卡掛失",
      "phone": "+886-2-2383-1000",
      "note": "24 小時海外掛失專線"
    },
    {
      "id": "EM_CC_ESUN",
      "group": "💳 信用卡海外緊急掛失",
      "title": "玉山銀行海外信用卡掛失",
      "phone": "+886-2-2182-1313",
      "note": "24 小時海外掛失專線"
    },
    {
      "id": "EM_CC_TAISHIN",
      "group": "💳 信用卡海外緊急掛失",
      "title": "台新銀行海外信用卡掛失",
      "phone": "+886-2-2655-3355",
      "note": "24 小時海外掛失專線"
    },
    {
      "id": "EM_CC_FUBON",
      "group": "💳 信用卡海外緊急掛失",
      "title": "台北富邦海外信用卡掛失",
      "phone": "+886-2-8751-6665",
      "note": "24 小時海外掛失專線"
    }
  ],
  "discussion": [
    {
      "id": "MSG_WELCOME_V32",
      "sender": "喵特助",
      "author": "喵特助",
      "time": "2027/01/17 00:00",
      "text": "🐾 歡迎打開 2027 布達佩斯＋義大利旅遊手帳 V3.2！可在此直接問路、拍義大利文菜單翻譯、傳 GPS 定位找附近景點，或討論行程調整提案。",
      "navLinks": []
    }
  ],
  "pendingProposals": []
};
