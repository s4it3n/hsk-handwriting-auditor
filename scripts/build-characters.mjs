import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { HSK12, HSK3, META, SENTENCE } from "./curated.mjs"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const dictPath = process.env.HSK_DICT || path.join(process.env.TEMP || "/tmp", "hsk-data", "dictionary.txt")

const OPS = new Set(["⿰", "⿱", "⿲", "⿳", "⿴", "⿵", "⿶", "⿷", "⿸", "⿹", "⿺", "⿻"])
const ARITY = { "⿲": 3, "⿳": 3 }
const OP_NAME = {
  "⿰": "left–right",
  "⿱": "top–bottom",
  "⿲": "left–middle–right",
  "⿳": "top–middle–bottom",
  "⿴": "full enclosure",
  "⿵": "top enclosure",
  "⿶": "bottom enclosure",
  "⿷": "left enclosure",
  "⿸": "top-left enclosure",
  "⿹": "top-right enclosure",
  "⿺": "bottom-left enclosure",
  "⿻": "overlay",
}

const RADICAL_EN = {
  "一": "one", "丨": "line", "丶": "dot", "丿": "slash", "乙": "second", "亅": "hook",
  "二": "two", "亠": "lid", "人": "person", "亻": "person", "儿": "legs", "入": "enter",
  "八": "eight", "冂": "borders", "冖": "cover", "冫": "ice", "几": "table", "凵": "container",
  "刀": "knife", "刂": "knife", "力": "power", "勹": "wrap", "匕": "spoon", "匚": "box",
  "匸": "hide", "十": "ten", "卜": "divine", "卩": "seal", "厂": "cliff", "厶": "private",
  "又": "again", "口": "mouth", "囗": "enclosure", "土": "earth", "士": "scholar",
  "夂": "go", "夊": "slow", "夕": "evening", "大": "big", "女": "woman", "子": "child",
  "宀": "roof", "寸": "inch", "小": "small", "尢": "lame", "尸": "corpse", "屮": "sprout",
  "山": "mountain", "巛": "river", "工": "work", "己": "self", "巾": "cloth", "干": "shield",
  "幺": "tiny", "广": "shelter", "廴": "stride", "廾": "two hands", "弋": "shoot",
  "弓": "bow", "彐": "snout", "彡": "bristles", "彳": "step", "心": "heart", "忄": "heart",
  "戈": "halberd", "户": "door", "手": "hand", "扌": "hand", "支": "branch", "攵": "tap",
  "文": "script", "斗": "dipper", "斤": "axe", "方": "square", "无": "not", "日": "sun",
  "曰": "say", "月": "moon", "木": "tree", "欠": "yawn", "止": "stop", "歹": "death",
  "殳": "weapon", "毋": "don't", "比": "compare", "毛": "fur", "氏": "clan", "气": "steam",
  "水": "water", "氵": "water", "火": "fire", "灬": "fire", "爪": "claw", "爫": "claw",
  "父": "father", "爻": "lines", "爿": "plank", "片": "slice", "牙": "tooth", "牛": "ox",
  "牜": "ox", "犬": "dog", "犭": "dog", "玄": "dark", "玉": "jade", "王": "jade",
  "瓜": "melon", "瓦": "tile", "甘": "sweet", "生": "life", "用": "use", "田": "field",
  "疋": "bolt", "疒": "sickness", "癶": "footsteps", "白": "white", "皮": "skin",
  "皿": "dish", "目": "eye", "矛": "spear", "矢": "arrow", "石": "stone", "示": "spirit",
  "礻": "spirit", "禸": "track", "禾": "grain", "穴": "cave", "立": "stand", "竹": "bamboo",
  "⺮": "bamboo", "米": "rice", "糸": "silk", "纟": "silk", "缶": "jar", "网": "net",
  "罒": "net", "羊": "sheep", "羽": "feather", "老": "old", "而": "and", "耒": "plow",
  "耳": "ear", "聿": "brush", "肉": "meat", "⺼": "meat", "臣": "minister", "自": "self",
  "至": "arrive", "臼": "mortar", "舌": "tongue", "舛": "oppose", "舟": "boat",
  "艮": "stopping", "色": "color", "艹": "grass", "虍": "tiger", "虫": "insect",
  "血": "blood", "行": "walk", "衣": "clothes", "衤": "clothes", "西": "west",
  "见": "see", "角": "horn", "言": "speech", "讠": "speech", "谷": "valley", "豆": "bean",
  "豕": "pig", "豸": "beast", "贝": "shell", "赤": "red", "走": "run", "足": "foot",
  "⻊": "foot", "身": "body", "车": "cart", "辛": "bitter", "辰": "morning", "辶": "walk",
  "邑": "city", "阝": "mound", "酉": "wine", "釆": "pick", "里": "village", "金": "metal",
  "钅": "metal", "长": "long", "门": "gate", "阜": "mound", "隶": "slave", "隹": "bird",
  "雨": "rain", "青": "blue", "非": "not", "面": "face", "革": "leather", "韦": "leather",
  "韭": "leek", "音": "sound", "页": "leaf", "风": "wind", "飞": "fly", "食": "food",
  "饣": "food", "首": "head", "香": "fragrant", "马": "horse", "骨": "bone", "高": "tall",
  "髟": "hair", "鬥": "fight", "鬯": "herbs", "鬲": "cauldron", "鬼": "ghost",
  "鱼": "fish", "鸟": "bird", "卤": "salt", "鹿": "deer", "麦": "wheat", "麻": "hemp",
  "覀": "west-cover", "乚": "hook", "丷": "dots", "⺌": "small", "⺀": "ice",
  "氺": "water", "耂": "old",
  "黄": "yellow", "黍": "millet", "黑": "black", "黹": "embroidery", "黾": "frog",
  "鼎": "tripod", "鼓": "drum", "鼠": "rat", "鼻": "nose", "齐": "even", "齿": "tooth",
  "龙": "dragon", "龟": "turtle", "龠": "flute",
}

function parseIDS(source) {
  const arr = Array.from(source || "")
  if (!arr.length || arr[0] === "？" || arr[0] === "?") return null
  let i = 0
  function parse() {
    const c = arr[i++]
    if (!c) throw new Error(`truncated IDS: ${source}`)
    if (!OPS.has(c)) return c
    const n = ARITY[c] || 2
    const parts = []
    for (let k = 0; k < n; k++) parts.push(parse())
    return { op: c, parts }
  }
  const tree = parse()
  return tree
}

function flatten(node) {
  if (node == null) return []
  if (typeof node === "string") return node === "？" || node === "?" ? [] : [node]
  return node.parts.flatMap(flatten)
}

// Makemeahanzi marks unknown pieces with ？. Those rows get a hand breakdown
// so the reveal panel never shows a partial component list.
const BREAKDOWN_FIX = {
  不: "横 + 撇 + 竖 + 点",
  后: "cliff + 口",
  今: "人-cover + 横折",
  那: "(刀 through 二) + 阝",
  年: "丿 + a 干 shape",
  书: "横折 + 横折钩 + 竖 + 点",
  五: "横 + 竖 + 横折 + 横",
  习: "横折钩 + 冫",
  也: "横折 + 竖 + 乚",
  以: "raised stroke + 人",
  有: "left hand + 月",
  长: "丿 + 横 + 竖提 + 捺",
  北: "back-to-back strokes + 匕",
  才: "single component · 才",
  春: "three-person top + 日",
  单: "丷 + 日 + 十",
  段: "left stack + 殳",
  发: "⺍ shape + 又",
  方: "点 + 横 + 横折钩 + 撇",
  瓜: "outer frame + 厶",
  节: "艹 + 横折钩 + 竖",
  久: "勹 + 撇",
  力: "撇 + 横折钩",
  马: "single component · 马",
  片: "single component · 片",
  伞: "人 + (丷 through 十)",
  声: "士 + 尸 shape",
  向: "丿 + 冂 around 口",
  羊: "丷 + three 横 crossed by 丨",
  业: "two 丨 + 丷 + 一",
  页: "cover + 贝",
  用: "冂 around (二 + 丨)",
  耳: "single component · 耳",
  而: "一 over 冂 with two inner strokes",
  八: "single component · 八",
  人: "single component · 人",
  女: "single component · 女",
  心: "single component · 心",
  又: "single component · 又",
  牙: "single component · 牙",
}

function breakdownOf(char, decomposition) {
  if (BREAKDOWN_FIX[char]) return BREAKDOWN_FIX[char]
  let tree = null
  try {
    tree = parseIDS(decomposition)
  } catch {
    tree = null
  }
  const shown = flatten(tree)
  if (!tree || typeof tree === "string" || shown.length === 0 || String(decomposition).includes("？")) {
    return "single component"
  }
  const name = OP_NAME[tree.op] || "components"
  return `${name} · ${shown.join(" + ")}`
}

function radicalLabel(radical) {
  if (!radical || radical === "？" || radical === "?") return "—"
  const en = RADICAL_EN[radical]
  return en ? `${radical} (${en})` : radical
}

function skeleton(pinyin) {
  return String(pinyin)
    .toLowerCase()
    .replace(/u:/g, "v")
    .replace(/ü/g, "v")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/v/g, "u")
    .replace(/[^a-z]/g, "")
}

function loadDict(file) {
  const map = new Map()
  for (const line of fs.readFileSync(file, "utf8").split(/\n/)) {
    if (!line.trim()) continue
    const row = JSON.parse(line)
    map.set(row.character, row)
  }
  return map
}

const dict = loadDict(dictPath)
const errors = []
const warnings = []
const cards = []
const sentenceCards = []

function addLevel(list, level, target = cards) {
  list.forEach((char, order) => {
    const meta = META[char]
    const row = dict.get(char)
    if (!meta) errors.push(`missing curated data for ${char}`)
    if (!row) errors.push(`missing dictionary row for ${char}`)
    if (!meta || !row) return
    const [pinyin, meaning, hint, alt, note] = meta
    if (hint.includes(char)) errors.push(`hint leaks ${char}: ${hint}`)
    if (meaning.includes(char)) errors.push(`meaning leaks ${char}`)
    if (pinyin.includes(char)) errors.push(`pinyin leaks ${char}`)
    if (!hint.includes("___")) errors.push(`hint has no blank for ${char}: ${hint}`)
    const readings = Array.isArray(row.pinyin) ? row.pinyin : []
    const base = skeleton(pinyin)
    if (readings.length && !readings.some((item) => skeleton(item) === base)) {
      warnings.push(`pinyin ${pinyin} for ${char} not in dictionary [${readings.join(", ")}]`)
    }
    const strokes = Array.isArray(row.matches) ? row.matches.length : 0
    if (!strokes) errors.push(`no stroke count for ${char}`)
    target.push({
      char,
      level,
      pinyin,
      meaning,
      hint,
      alt: alt || "",
      note: note || "",
      strokes,
      radical: radicalLabel(row.radical),
      breakdown: breakdownOf(char, row.decomposition),
      order,
    })
  })
}

addLevel(HSK12, "HSK 1-2")
addLevel(HSK3, "HSK 3")
addLevel(SENTENCE, "Sentences", sentenceCards)

const seen = new Set()
for (const card of cards) {
  if (seen.has(card.char)) errors.push(`duplicate ${card.char}`)
  seen.add(card.char)
}
const sentenceSeen = new Set()
for (const card of sentenceCards) {
  if (seen.has(card.char) || sentenceSeen.has(card.char)) errors.push(`sentence duplicates official or itself: ${card.char}`)
  sentenceSeen.add(card.char)
}
if (HSK12.length !== 100) errors.push(`HSK 1-2 count ${HSK12.length}`)
if (HSK3.length !== 150) errors.push(`HSK 3 count ${HSK3.length}`)
if (cards.length !== 250) errors.push(`deck count ${cards.length}`)

const knownStrokes = { 一: 1, 人: 2, 口: 3, 日: 4, 爱: 10, 国: 8, 这: 7, 为: 4, 长: 4, 女: 3, 作: 7 }
for (const [char, strokes] of Object.entries(knownStrokes)) {
  const card = cards.find((item) => item.char === char)
  if (card && card.strokes !== strokes) errors.push(`${char} strokes ${card.strokes}, expected ${strokes}`)
}

if (warnings.length) console.warn(warnings.join("\n"))
if (errors.length) {
  console.error(errors.join("\n"))
  process.exit(1)
}

const out = `// Generated by scripts/build-characters.mjs — official HSK 3.0 书写字, levels 1–3.
// Do not render card.char until the learner reveals the card.

export const DECK_META = {
  source: "HSK 3.0 syllabus 书写字: shared levels 1–2 (100) plus level 3 (150)",
  total: 250,
  levels: { "HSK 1-2": 100, "HSK 3": 150 },
}

export const CHARACTERS = ${JSON.stringify(cards, null, 2)}

export const SENTENCE_META = {
  source: "HSK 1–3 vocabulary characters that are not on the levels 1–3 书写字 lists",
  total: ${sentenceCards.length},
}

export const SENTENCE_CHARACTERS = ${JSON.stringify(sentenceCards, null, 2)}
`

const dest = path.join(root, "src", "data", "characters.js")
fs.mkdirSync(path.dirname(dest), { recursive: true })
fs.writeFileSync(dest, out)
console.log(`wrote ${cards.length} official and ${sentenceCards.length} sentence characters to ${dest}`)
