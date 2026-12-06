export const STORAGE_KEY = "hsk30-handwriting-auditor-v1"

const STATUS_ALIAS = {
  known: "known",
  mastered: "known",
  master: "known",
  "3": "known",
  partial: "partial",
  "2": "partial",
  unknown: "unknown",
  "1": "unknown",
  unreviewed: "unreviewed",
  "0": "unreviewed",
  clear: "unreviewed",
}

export function normalizeStatus(value) {
  const key = String(value ?? "").trim().toLowerCase()
  return STATUS_ALIAS[key] || null
}

export function cardStatus(statuses, char) {
  return statuses[char] || "unreviewed"
}

export function levelRank(level) {
  if (level === "HSK 1-2") return 1
  if (level === "HSK 3") return 2
  if (level === "Sentences") return 3
  return 9
}

export function normalizeLevel(value) {
  const compact = String(value || "").replace(/–/g, "-").toLowerCase().replace(/\s+/g, "")
  if (!compact) return "Custom"
  if (compact.includes("1-2") || compact === "hsk1" || compact === "hsk2") return "HSK 1-2"
  if (compact === "hsk3" || compact === "3") return "HSK 3"
  if (compact === "sentences" || compact === "sentence") return "Sentences"
  return String(value).trim()
}

export function matches(card, filters, statuses) {
  if (filters.level === "all") {
    if (card.level === "Sentences") return false
  } else if (card.level !== filters.level) return false
  const state = cardStatus(statuses, card.char)
  if (filters.status === "all") return true
  if (filters.status === "weak") return state === "unknown" || state === "partial"
  return state === filters.status
}

export function shuffle(list) {
  const next = list.slice()
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[next[i], next[j]] = [next[j], next[i]]
  }
  return next
}

export function buildQueue(deck, filters, statuses) {
  const items = deck.filter((card) => matches(card, filters, statuses))
  if (filters.order === "sequential") {
    return items.slice().sort((a, b) => levelRank(a.level) - levelRank(b.level) || a.order - b.order)
  }
  return shuffle(items)
}

export function tally(cards, statuses) {
  const counts = { known: 0, partial: 0, unknown: 0, unreviewed: 0, total: cards.length }
  for (const card of cards) counts[cardStatus(statuses, card.char)] += 1
  return counts
}

export function percent(count, total) {
  if (!total || !count) return 0
  const value = (count / total) * 100
  if (value < 10 || (value > 99 && value < 100)) return Math.round(value * 10) / 10
  return Math.round(value)
}

export function advanceQueue(queue, index, card, filters, statuses) {
  const next = queue.slice()
  let nextIndex = index
  if (filters.order === "sequential") {
    if (!matches(card, filters, statuses)) {
      next.splice(index, 1)
      if (nextIndex >= next.length) nextIndex = 0
    } else {
      nextIndex = index + 1
      if (nextIndex >= next.length) nextIndex = 0
    }
  } else {
    next.splice(index, 1)
    if (nextIndex >= next.length) nextIndex = 0
    if (matches(card, filters, statuses)) next.push(card)
    if (next.length === 0) nextIndex = 0
  }
  return { queue: next, index: nextIndex }
}

function csvCell(value) {
  const text = String(value ?? "")
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

export function parseCsv(text) {
  const rows = []
  let row = []
  let cell = ""
  let quoted = false
  const source = text.replace(/^\uFEFF/, "")
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i]
    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          cell += '"'
          i += 1
        } else quoted = false
      } else cell += char
    } else if (char === '"') quoted = true
    else if (char === ",") {
      row.push(cell)
      cell = ""
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i += 1
      row.push(cell)
      cell = ""
      if (row.some((item) => item.trim())) rows.push(row)
      row = []
    } else cell += char
  }
  if (cell.length || row.length) {
    row.push(cell)
    if (row.some((item) => item.trim())) rows.push(row)
  }
  return rows
}

const HEADER_ALIAS = {
  character: "char",
  char: "char",
  hanzi: "char",
  汉字: "char",
  pinyin: "pinyin",
  meaning: "meaning",
  english: "meaning",
  gloss: "meaning",
  hint: "hint",
  compound: "hint",
  maskedhint: "hint",
  level: "level",
  radical: "radical",
  strokes: "strokes",
  breakdown: "breakdown",
  alt: "alt",
  note: "note",
  status: "status",
}

function headerKey(value) {
  return HEADER_ALIAS[String(value || "").trim().toLowerCase().replace(/\s+/g, "")] || null
}

export function sanitizeCard(raw, index) {
  const char = String(raw?.char || raw?.character || "").trim()
  if ([...char].length !== 1) return null
  const hint = String(raw?.hint || "___")
  if (hint.includes(char)) return { skipped: char }
  return {
    card: {
      char,
      level: normalizeLevel(raw?.level),
      pinyin: String(raw?.pinyin || "—"),
      meaning: String(raw?.meaning || "—"),
      hint,
      alt: String(raw?.alt || ""),
      note: String(raw?.note || ""),
      strokes: Number(raw?.strokes) || 0,
      radical: String(raw?.radical || "—"),
      breakdown: String(raw?.breakdown || "—"),
      order: Number.isFinite(Number(raw?.order)) ? Number(raw.order) : index,
    },
  }
}

function cardsFromObjects(list) {
  const cards = []
  const skipped = []
  const seen = new Set()
  list.forEach((raw, index) => {
    const result = sanitizeCard(raw, index)
    if (!result) return
    if (result.skipped) {
      skipped.push(result.skipped)
      return
    }
    if (seen.has(result.card.char)) return
    seen.add(result.card.char)
    cards.push(result.card)
  })
  return { cards, skipped }
}

function statusesFromObject(raw) {
  const statuses = {}
  if (!raw || typeof raw !== "object") return statuses
  for (const [char, value] of Object.entries(raw)) {
    if ([...char].length !== 1) continue
    const status = normalizeStatus(value)
    if (status) statuses[char] = status
  }
  return statuses
}

function isStatusMap(raw) {
  const keys = Object.keys(raw)
  if (!keys.length) return false
  return keys.every((key) => [...key].length === 1 && normalizeStatus(raw[key]))
}

function parseJsonImport(raw) {
  if (Array.isArray(raw)) {
    const { cards, skipped } = cardsFromObjects(raw)
    if (!cards.length) return { error: "No usable characters in that JSON file." }
    return { cards, skipped }
  }
  if (!raw || typeof raw !== "object") return { error: "That JSON file is not a deck or a progress file." }
  if (Array.isArray(raw.cards)) {
    const { cards, skipped } = cardsFromObjects(raw.cards)
    const statuses = statusesFromObject(raw.statuses)
    if (!cards.length) return { error: "No usable characters in that JSON file." }
    return { cards, statuses, skipped }
  }
  if (raw.statuses && typeof raw.statuses === "object") {
    return { statuses: statusesFromObject(raw.statuses) }
  }
  if (isStatusMap(raw)) return { statuses: statusesFromObject(raw) }
  return { error: "That JSON file is not a deck or a progress file." }
}

function parseCsvImport(text) {
  const table = parseCsv(text)
  if (!table.length) return { error: "That CSV file is empty." }
  const header = table[0].map(headerKey)
  const hasHeader = header.some(Boolean)
  const start = hasHeader ? 1 : 0
  const objects = []
  for (let r = start; r < table.length; r += 1) {
    const cells = table[r]
    if (hasHeader) {
      const raw = {}
      header.forEach((key, index) => {
        if (key) raw[key] = cells[index] || ""
      })
      objects.push(raw)
    } else {
      objects.push({
        char: cells[0],
        pinyin: cells[1],
        meaning: cells[2],
        hint: cells[3],
        level: cells[4],
        radical: cells[5],
        strokes: cells[6],
      })
    }
  }
  const { cards, skipped } = cardsFromObjects(objects)
  if (!cards.length) return { error: "No usable characters in that CSV file." }
  return { cards, skipped }
}

export function parseImport(text, filename = "") {
  const trimmed = String(text || "").replace(/^\uFEFF/, "").trim()
  if (!trimmed) return { error: "That file is empty." }
  const looksJson = trimmed.startsWith("{") || trimmed.startsWith("[")
  if (looksJson || filename.toLowerCase().endsWith(".json")) {
    try {
      return parseJsonImport(JSON.parse(trimmed))
    } catch {
      if (looksJson || filename.toLowerCase().endsWith(".json")) {
        return { error: "Could not read that JSON file." }
      }
    }
  }
  return parseCsvImport(trimmed)
}

export function deckToJson(cards) {
  return JSON.stringify({ version: 1, cards }, null, 2)
}

export function progressToJson(statuses) {
  return JSON.stringify({ version: 1, statuses }, null, 2)
}

export function deckToCsv(cards) {
  const header = ["Character", "Pinyin", "Meaning", "Hint", "Level", "Radical", "Strokes", "Breakdown", "Alt"]
  const lines = [header.join(",")]
  for (const card of cards) {
    lines.push(
      [card.char, card.pinyin, card.meaning, card.hint, card.level, card.radical, card.strokes, card.breakdown, card.alt]
        .map(csvCell)
        .join(","),
    )
  }
  return `\uFEFF${lines.join("\r\n")}`
}

export function weakCards(cards, statuses) {
  return cards
    .filter((card) => {
      const state = cardStatus(statuses, card.char)
      return state === "unknown" || state === "partial"
    })
    .sort((a, b) => {
      const rank = (card) => (cardStatus(statuses, card.char) === "unknown" ? 0 : 1)
      return rank(a) - rank(b) || levelRank(a.level) - levelRank(b.level) || a.order - b.order
    })
}

export function toAnkiCsv(cards, statuses) {
  const lines = ["Character,Pinyin,MaskedHint"]
  for (const card of weakCards(cards, statuses)) {
    lines.push([card.char, card.pinyin, card.hint].map(csvCell).join(","))
  }
  return `\uFEFF${lines.join("\r\n")}`
}

export function loadState() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null")
    if (!raw || typeof raw !== "object") return { statuses: {}, customCards: null, filters: null }
    const statuses = {}
    for (const [char, value] of Object.entries(raw.statuses || {})) {
      const status = normalizeStatus(value)
      if ([...char].length === 1 && status && status !== "unreviewed") statuses[char] = status
    }
    let customCards = null
    if (Array.isArray(raw.customCards)) {
      customCards = cardsFromObjects(raw.customCards).cards
    }
    const filters = raw.filters && typeof raw.filters === "object" ? raw.filters : null
    return { statuses, customCards, filters }
  } catch {
    return { statuses: {}, customCards: null, filters: null }
  }
}

export function saveState(statuses, customCards, filters) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ version: 1, statuses, customCards, filters }),
  )
}

export function downloadFile(filename, text, type) {
  const blob = new Blob([text], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
