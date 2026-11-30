import { CHARACTERS } from "../src/data/characters.js"
import { advanceQueue, buildQueue, parseImport, tally, toAnkiCsv } from "../src/lib/deck.js"

const filters = { level: "all", status: "all", order: "sequential" }
const queue = buildQueue(CHARACTERS, filters, {})
if (queue[0].char !== "爱" || queue[99].char !== "作" || queue[100].char !== "安" || queue.at(-1).char !== "总") {
  throw new Error("official order drifted")
}

const kept = advanceQueue(queue, 0, queue[0], filters, { 爱: "known" })
if (kept.index !== 1 || kept.queue[1].char !== "八" || kept.queue.length !== 250) throw new Error("sequential keep failed")

const fresh = buildQueue(CHARACTERS, { level: "all", status: "unreviewed", order: "sequential" }, {})
const dropped = advanceQueue(fresh, 0, fresh[0], { level: "all", status: "unreviewed", order: "sequential" }, { 爱: "known" })
if (dropped.queue[0].char !== "八" || dropped.queue.some((card) => card.char === "爱") || dropped.index !== 0) {
  throw new Error("sequential drop failed")
}

const sample = CHARACTERS.filter((card) => card.char === "爱" || card.char === "八")
const rotated = advanceQueue(sample, 0, sample[0], { level: "all", status: "weak", order: "random" }, { 爱: "unknown" })
if (rotated.queue.at(-1).char !== "爱" || rotated.queue[0].char !== "八") throw new Error("random rotate failed")

const imported = parseImport("Character,Pinyin,Meaning,Hint,Level\n测,cè,test,___试 (test),HSK 3\n坏,huài,bad,坏___ (bad),Custom\n")
if (imported.cards?.length !== 1 || imported.cards[0].pinyin !== "cè" || imported.cards[0].level !== "HSK 3") {
  throw new Error(`csv import ${JSON.stringify(imported)}`)
}
if (imported.skipped?.length !== 1) throw new Error("leaking hint was not skipped")

const jsonDeck = parseImport(JSON.stringify({ cards: [{ char: "问", pinyin: "wèn", meaning: "ask", hint: "___题 (question)", level: "Custom", strokes: 6 }] }))
if (jsonDeck.cards?.[0]?.hint !== "___题 (question)") throw new Error("json deck")

const progress = parseImport(JSON.stringify({ statuses: { 爱: "mastered", 八: "2", 不: "unreviewed" } }))
if (progress.statuses.爱 !== "known" || progress.statuses.八 !== "partial" || progress.statuses.不 !== "unreviewed") {
  throw new Error(`progress ${JSON.stringify(progress)}`)
}

const csv = toAnkiCsv(CHARACTERS, { 爱: "unknown", 八: "partial", 不: "known" })
const lines = csv.replace(/^\uFEFF/, "").trim().split(/\r\n/)
if (lines.length !== 3 || lines[0] !== "Character,Pinyin,MaskedHint") throw new Error(lines.join(" | "))
if (lines.some((line) => line.startsWith("不,"))) throw new Error("known card was exported")

const counts = tally(CHARACTERS, { 爱: "known" })
if (counts.total !== 250 || counts.known !== 1 || counts.unreviewed !== 249) throw new Error(JSON.stringify(counts))

console.log("checks passed")
