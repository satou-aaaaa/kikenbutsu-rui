// 危険物の類あての問題を作る（ブラウザと node の両方で使う）。
// 中身は、e-Gov 法令検索の消防法 別表第一（類別・性質・品名・備考）に書いてあることだけ（2026-11-17 に読んだ。下の SRC）。
// 1問は、品名（物質の名前）や性質の説明を見て、危険物の類（第一類〜第六類）を選ぶ。正解したら2段目「この類の物品は、固体？液体？」を選ぶ。
// 指定数量・貯蔵や取扱いの基準・試験の細目（政令・規則で決めるもの）は扱わない。危険物取扱者の試験対策の代わりにしない。
// 乱数 R は呼ぶ回数が毎回同じになるように使う（sort の比較の中では引かない）。同じ tag なら、どの端末でも同じ問題になる。
// KINDS は最後に足すだけにし、足す種類には since:"YYYY-MM-DD"（出し始める日・公開の翌日以降）を付ける。
// 日の抽選はその日にあった種類だけから選ぶので、過去の日と今日の5問は変わらない。言い回し（選び肢・問いの文）は足さない（保存ずみの tag から別の文ができるため）。
(function (root) {
  "use strict";
  const LV = ["やさしい", "ふつう", "むずかしい"];
  const SHOBO = "https://laws.e-gov.go.jp/law/323AC1000000186";

  // 出典（画面の「なぜ」に出す）
  const SRC = {
    beppyo: ["e-Gov 法令検索「消防法」別表第一", SHOBO],
  };

  // 選び肢になる類（6。別表第一の順）
  const LEVELS = ["第一類", "第二類", "第三類", "第四類", "第五類", "第六類"];
  const SEISHITSU = { "第一類": "酸化性固体", "第二類": "可燃性固体", "第三類": "自然発火性物質及び禁水性物質", "第四類": "引火性液体", "第五類": "自己反応性物質", "第六類": "酸化性液体" };
  // 類 → 固体か液体か（別表第一 備考：第一類・第二類は「固体であつて」、第四類・第六類は「液体であつて」、第三類・第五類は「固体又は液体であつて」）
  const GRP_OF = { "第一類": "kotai", "第二類": "kotai", "第三類": "ryoho", "第四類": "ekitai", "第五類": "ryoho", "第六類": "ekitai" };
  // 2段目「この類の物品は、固体？液体？」の3つ
  const GROUPS = {
    kotai: { name: "固体", sub: "固体だけの類" },
    ekitai: { name: "液体", sub: "液体だけの類" },
    ryoho: { name: "固体または液体", sub: "どちらもある類" },
  };
  const GRP_WHY = {
    kotai: "第一類（酸化性固体）と第二類（可燃性固体）は、固体です（消防法 別表第一 備考一・二）。",
    ekitai: "第四類（引火性液体）と第六類（酸化性液体）は、液体です（消防法 別表第一 備考十・二十）。",
    ryoho: "第三類と第五類は、固体または液体です（消防法 別表第一 備考八・十八）。",
  };

  // part:ri:begin（shared-workflows の template/parts/data/ri.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  const ri = (R, a, b) => a + Math.floor(R() * (b - a + 1));
  // part:ri:end
  // part:shuffle:begin（shared-workflows の template/parts/data/shuffle.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function shuffle(R, a) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = ri(R, 0, i); [b[i], b[j]] = [b[j], b[i]]; } return b; }
  // part:shuffle:end
  // part:pickN:begin（shared-workflows の template/parts/data/pickN.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function pickN(R, a, n) { return shuffle(R, a).slice(0, n); }
  // part:pickN:end

  // 選び肢：やさしいは3つ（まぎらわしい類 near を入れない）、ふつうは4つ、むずかしいは4つ（near を1つ必ず入れる）
  function distract(R, a, lv, near) {
    const all = LEVELS.map((_, i) => i).filter((i) => i !== a);
    if (lv === 0) return pickN(R, all.filter((i) => !near.includes(i)), 2);
    if (lv === 1) return pickN(R, all, 3);
    const nb = all.filter((i) => near.includes(i)), rest = all.filter((i) => !near.includes(i));
    return [...pickN(R, nb, 1), ...pickN(R, rest, 2)];
  }
  function ruiQ(a, sit, near) {
    return (R, lv) => {
      const si = ri(R, 0, sit.length - 1), ds = distract(R, a, lv, near);
      const q = sit[si] + "　危険物の第何類？";
      return { type: "act", media: sit.media, q, opts: shuffle(R, [a, ...ds]).map((i) => LEVELS[i]), ans: LEVELS[a], rev: false, v: `${si}:${ds.join(".")}` };
    };
  }
  // id：種類、lv：難しさ、ans：答えの類、name：帳に出す名前、look：1回目のヒント、key：2回目のヒント（条文の言葉）、why：説明、sit：言い方、near：まぎらわしい類、media：問いの見出し
  const K = (id, lv, ans, name, look, key, why, sit, near = [], media = "品名") => {
    const a = LEVELS.indexOf(ans), nr = near.map((n) => LEVELS.indexOf(n));
    if (a < 0 || nr.some((i) => i < 0)) throw new Error("類の名前がちがう: " + id);
    sit.media = media;
    return { id, lv, a, ans, grp: GRP_OF[ans], near: nr, name, look, key, why, src: ["beppyo"], make: ruiQ(a, sit, nr) };
  };

  const KINDS = [
    // ---- やさしい（性質の名前・よく知られた品名） ----
    K("sanka-k", 0, "第一類", "酸化性固体", "「酸化性」と「固体」に注目しましょう。", "第一類　酸化性固体",
      "第一類の性質は「酸化性固体」です（消防法 別表第一）。",
      ["性質が「酸化性固体」の危険物。", "酸化力の危険性がある固体の危険物。"], ["第六類"], "性質"),
    K("kanen-k", 0, "第二類", "可燃性固体", "「可燃性」と「固体」に注目しましょう。", "第二類　可燃性固体",
      "第二類の性質は「可燃性固体」です（消防法 別表第一）。",
      ["性質が「可燃性固体」の危険物。", "火炎で着火しやすい固体の危険物。"], ["第四類"], "性質"),
    K("inka-e", 0, "第四類", "引火性液体", "「引火性」と「液体」に注目しましょう。", "第四類　引火性液体",
      "第四類の性質は「引火性液体」です（消防法 別表第一）。",
      ["性質が「引火性液体」の危険物。", "引火の危険性がある液体の危険物。"], ["第二類"], "性質"),
    K("sanka-e", 0, "第六類", "酸化性液体", "「酸化性」と「液体」に注目しましょう。", "第六類　酸化性液体",
      "第六類の性質は「酸化性液体」です（消防法 別表第一）。",
      ["性質が「酸化性液体」の危険物。", "酸化力の危険性がある液体の危険物。"], ["第一類"], "性質"),
    K("gasoline", 0, "第四類", "ガソリン", "引火しやすい液体です。", "第一石油類とは、アセトン、ガソリンその他…",
      "ガソリンは第一石油類で、第四類（引火性液体）です（消防法 別表第一 備考十二）。",
      ["「ガソリン」（第一石油類）。", "車の燃料のガソリン。"], ["第六類"]),
    K("toyu", 0, "第四類", "灯油・軽油", "引火しやすい液体です。", "第二石油類とは、灯油、軽油その他…",
      "灯油・軽油は第二石油類で、第四類（引火性液体）です（消防法 別表第一 備考十四）。",
      ["「灯油」（第二石油類）。", "「軽油」（第二石油類）。"], ["第六類"]),
    // ---- ふつう（品名） ----
    K("enso", 1, "第一類", "塩素酸塩類", "「〜酸塩類」は、どの類に多い？", "第一類　一　塩素酸塩類",
      "塩素酸塩類は、第一類（酸化性固体）の品名です（消防法 別表第一）。",
      ["「塩素酸塩類」。", "「過マンガン酸塩類」。"]),
    K("iou", 1, "第二類", "硫黄・赤りん・硫化りん", "燃えやすい固体です。", "第二類　二　赤りん　三　硫黄",
      "硫黄・赤りんは、第二類（可燃性固体）の品名です（消防法 別表第一）。",
      ["「硫黄」。", "「赤りん」。", "「硫化りん」。"]),
    K("natrium", 1, "第三類", "カリウム・ナトリウム", "水とふれると危ない物です。", "第三類　一　カリウム　二　ナトリウム",
      "カリウム・ナトリウムは、第三類（自然発火性物質及び禁水性物質）の品名です（消防法 別表第一）。",
      ["「カリウム」。", "「ナトリウム」。"]),
    K("yuki-ka", 1, "第五類", "有機過酸化物", "爆発や加熱分解が激しい物です。", "第五類　一　有機過酸化物",
      "有機過酸化物は、第五類（自己反応性物質）の品名です（消防法 別表第一）。",
      ["「有機過酸化物」。", "「ニトロ化合物」。", "「アゾ化合物」。"]),
    K("kasankasuiso", 1, "第六類", "過酸化水素", "酸化力のある液体です。", "第六類　二　過酸化水素",
      "過酸化水素は、第六類（酸化性液体）の品名です（消防法 別表第一）。",
      ["「過酸化水素」。", "「硝酸」。"]),
    K("kokei-al", 1, "第二類", "引火性固体（固形アルコール）", "固体だけれど、引火します。", "引火性固体とは、固形アルコールその他…引火点が四〇度未満のもの",
      "固形アルコールなどの引火性固体は、第二類（可燃性固体）の品名です（消防法 別表第一 備考七）。液体ではないので第四類ではありません。",
      ["「固形アルコール」（引火性固体）。", "1気圧で引火点が40度未満の固体（引火性固体）。"], ["第四類"]),
    // ---- むずかしい（まぎらわしい組・性質の決まり） ----
    K("kaenso-en", 2, "第一類", "過塩素酸塩類", "最後の「塩類」に注目しましょう。", "第一類　二　過塩素酸塩類",
      "過塩素酸塩類は第一類（酸化性固体）です。「塩類」が付かない過塩素酸は第六類（酸化性液体）です（消防法 別表第一）。",
      ["「過塩素酸塩類」。", "「塩類」が付く「過塩素酸塩類」。"], ["第六類"]),
    K("kaenso", 2, "第六類", "過塩素酸", "「塩類」が付かないことに注目しましょう。", "第六類　一　過塩素酸",
      "過塩素酸は第六類（酸化性液体）です。過塩素酸塩類は第一類（酸化性固体）です（消防法 別表第一）。",
      ["「過塩素酸」（「塩類」は付かない）。", "「過塩素酸」。"], ["第一類"]),
    K("shosan-en", 2, "第一類", "硝酸塩類", "最後の「塩類」に注目しましょう。", "第一類　六　硝酸塩類",
      "硝酸塩類は第一類（酸化性固体）です。硝酸は第六類、硝酸エステル類は第五類です（消防法 別表第一）。",
      ["「硝酸塩類」。", "「塩類」が付く「硝酸塩類」。"], ["第六類", "第五類"]),
    K("shosan-es", 2, "第五類", "硝酸エステル類", "「エステル類」に注目しましょう。", "第五類　二　硝酸エステル類",
      "硝酸エステル類は第五類（自己反応性物質）です。硝酸は第六類、硝酸塩類は第一類です（消防法 別表第一）。",
      ["「硝酸エステル類」。", "硝酸塩類とも硝酸ともちがう「硝酸エステル類」。"], ["第一類", "第六類"]),
    K("korin", 2, "第三類", "黄りん", "赤りんとくらべましょう。", "第三類　五　黄りん",
      "黄りんは第三類（自然発火性物質及び禁水性物質）です。赤りんは第二類（可燃性固体）です（消防法 別表第一）。",
      ["「黄りん」。", "赤りんとはちがう類の「黄りん」。"], ["第二類"]),
    K("muki-ka", 2, "第一類", "無機過酸化物", "「無機」に注目しましょう。", "第一類　三　無機過酸化物",
      "無機過酸化物は第一類（酸化性固体）です。有機過酸化物は第五類、過酸化水素は第六類です（消防法 別表第一）。",
      ["「無機過酸化物」。", "有機過酸化物とはちがう類の「無機過酸化物」。"], ["第五類", "第六類"]),
    K("tetsufun", 2, "第二類", "鉄粉・金属粉・マグネシウム", "燃えやすい固体です。", "第二類　四　鉄粉　五　金属粉　六　マグネシウム",
      "鉄粉・金属粉・マグネシウムは第二類（可燃性固体）です。カリウム・ナトリウムなどは第三類です（消防法 別表第一）。",
      ["「鉄粉」。", "「マグネシウム」。", "「金属粉」（アルカリ金属などをのぞく金属の粉）。"], ["第三類"]),
    K("tokushu", 2, "第四類", "特殊引火物", "引火点がとても低い液体です。", "特殊引火物とは、ジエチルエーテル、二硫化炭素その他…",
      "ジエチルエーテル・二硫化炭素は特殊引火物で、第四類（引火性液体）です（消防法 別表第一 備考十一）。",
      ["「ジエチルエーテル」（特殊引火物）。", "「二硫化炭素」（特殊引火物）。"], ["第三類"]),
    K("doshoku", 2, "第四類", "動植物油類", "油は引火する液体です。", "動植物油類とは、動物の脂肉等又は植物の種子若しくは果肉から抽出したもの…",
      "動物の脂肉や植物の種・果肉からとった油（引火点250度未満）は、動植物油類で第四類（引火性液体）です（消防法 別表第一 備考十七）。",
      ["植物の種からとった油（動植物油類）。", "動物の脂肉などからとった油（動植物油類）。"], ["第五類"]),
  ];
  const BY = Object.fromEntries(KINDS.map((k) => [k.id, k]));
  const kindsOf = (lv, date) => KINDS.filter((k) => k.lv === lv && (!date || !k.since || k.since <= date)).map((k) => k.id);

  // part:seedOf:begin（shared-workflows の template/parts/data/seedOf.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function seedOf(str) { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  // part:seedOf:end
  // part:rng:begin（shared-workflows の template/parts/data/rng.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // part:rng:end

  // 1問を作る。tag は「種類|種」（例 "gasoline|2026-11-18:d0"）。同じ tag ならいつも同じ問題
  function make(tag) {
    const [kind] = String(tag).split("|"), k = Object.prototype.hasOwnProperty.call(BY, kind) ? BY[kind] : null;
    if (!k) return null;
    const p = k.make(rng(seedOf(tag)), k.lv);
    return { tag, kind, lv: k.lv, name: k.name, look: k.look, key: k.key, why: k.why, grp: k.grp, gwhy: GRP_WHY[k.grp], src: k.src.map((s) => SRC[s]), ...p };
  }
  // 同じ問題かを見分ける鍵（種類・言い方・選び肢の組）
  const keyOf = (P) => `${P.kind}:${P.q}:${P.opts.slice().sort().join("/")}`;

  // part:hardPick:begin（shared-workflows の template/parts/data/hardPick.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function hardPick(date, pool, extra, n) { const ord = (a) => a.slice().sort((x, y) => seedOf("hard-order:" + x) - seedOf("hard-order:" + y)), p = ord(pool), e = ord(extra || []); while (p.length < 2 * n && e.length) p.push(e.shift()); const s = (Math.floor(Date.parse(date) / 864e5) * n) % p.length; return Array.from({ length: Math.min(n, p.length) }, (_, i) => p[(s + i) % p.length]); }
  // part:hardPick:end
  // 2026-12-24 から：上級の種類は前の日と重ならないよう回して選ぶ（2026-12-22 上級が前の日と同じ種類 63%。5種類から3つをでたらめに選ぶと6割重なる）。
  // 足りない種類は「ふつう」から足す。今日のむずかしい1問は上級の3種類のほかから選ぶ。過去の日の問題は変えない
  const HARD_ROT_FROM = "2026-12-24";
  const hardWin = (date) => hardPick(date, kindsOf(2, date), kindsOf(1, date), 3);
  // 今日の5問（やさしい2・ふつう2・むずかしい1）。種類は重ねない
  function dailyTags(date) {
    const R = rng(seedOf("day:" + date)), e = pickN(R, kindsOf(0, date), 2), n = pickN(R, kindsOf(1, date), 2), h = pickN(R, date >= HARD_ROT_FROM ? kindsOf(2, date).filter((x) => !hardWin(date).includes(x)) : kindsOf(2, date), 1);
    return [...e, ...n, ...h].map((id, i) => `${id}|${date}:d${i}`);
  }
  // 上級の3問（むずかしい中心・今日の5問のむずかしいとは別の種類）
  function hardTags(date) {
    if (date >= HARD_ROT_FROM) return hardWin(date).map((id, i) => `${id}|${date}:h${i}`);
    const dh = dailyTags(date)[4].split("|")[0], R = rng(seedOf("hard:" + date)), h = pickN(R, kindsOf(2, date).filter((x) => x !== dh), 3);
    return h.map((id, i) => `${id}|${date}:h${i}`);
  }

  const KBR = { KINDS, BY, GROUPS, GRP_OF, GRP_WHY, LV, SRC, LEVELS, ORGS: LEVELS, SEISHITSU, kindsOf, seedOf, rng, make, keyOf, dailyTags, hardTags, pickN };
  if (typeof module !== "undefined" && module.exports) module.exports = KBR; else root.KBR = KBR;
})(typeof self !== "undefined" ? self : this);
