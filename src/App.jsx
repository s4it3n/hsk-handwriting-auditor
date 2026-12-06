import { useEffect, useMemo, useRef, useState } from "react"
import { CHARACTERS, SENTENCE_CHARACTERS } from "./data/characters.js"
import { StudyCard } from "./components/StudyCard.jsx"
import { SummaryTable } from "./components/SummaryTable.jsx"
import {
  advanceQueue,
  buildQueue,
  deckToCsv,
  deckToJson,
  downloadFile,
  loadState,
  parseImport,
  percent,
  progressToJson,
  saveState,
  tally,
  toAnkiCsv,
  weakCards,
} from "./lib/deck.js"

const saved = loadState()
const BUILTIN = [...CHARACTERS, ...SENTENCE_CHARACTERS]
const LEVELS = ["all", "HSK 1-2", "HSK 3", "Sentences"]
const STATUSES = ["all", "unreviewed", "unknown", "partial", "known", "weak"]
const ORDERS = ["random", "sequential"]
const initialFilters = {
  level: pick(saved.filters?.level, LEVELS, "all"),
  status: pick(saved.filters?.status, STATUSES, "all"),
  order: pick(saved.filters?.order, ORDERS, "random"),
}
const initialDeck = saved.customCards ?? BUILTIN

function pick(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback
}

function levelName(level) {
  if (level === "HSK 1-2") return "HSK 1–2"
  if (level === "Sentences") return "Sentences"
  return level
}

function Meter({ label, counts }) {
  const total = counts.total
  const width = (key) => (total ? `${(counts[key] / total) * 100}%` : "0%")
  return (
    <div className="meter">
      <div className="meter-head">
        <strong>{label}</strong>
        <span>{total}</span>
      </div>
      <div className="bar" aria-hidden="true">
        <span className="known" style={{ width: width("known") }} />
        <span className="partial" style={{ width: width("partial") }} />
        <span className="unknown" style={{ width: width("unknown") }} />
        <span className="unreviewed" style={{ width: width("unreviewed") }} />
      </div>
      <dl>
        <div><dt>Known</dt><dd>{counts.known} · {percent(counts.known, total)}%</dd></div>
        <div><dt>Partial</dt><dd>{counts.partial} · {percent(counts.partial, total)}%</dd></div>
        <div><dt>Unknown</dt><dd>{counts.unknown} · {percent(counts.unknown, total)}%</dd></div>
        <div><dt>Unreviewed</dt><dd>{counts.unreviewed} · {percent(counts.unreviewed, total)}%</dd></div>
      </dl>
    </div>
  )
}

export function App() {
  const [statuses, setStatuses] = useState(saved.statuses)
  const [customCards, setCustomCards] = useState(saved.customCards)
  const [level, setLevel] = useState(initialFilters.level)
  const [status, setStatus] = useState(initialFilters.status)
  const [order, setOrder] = useState(initialFilters.order)
  const [queue, setQueue] = useState(() => buildQueue(initialDeck, initialFilters, saved.statuses))
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [summaryOpen, setSummaryOpen] = useState(false)
  const [copyNote, setCopyNote] = useState("")
  const [message, setMessage] = useState("")
  const [confirm, setConfirm] = useState(null)
  const fileRef = useRef(null)

  const deck = customCards ?? BUILTIN
  const filters = useMemo(() => ({ level, status, order }), [level, status, order])

  const deckRef = useRef(deck)
  const filtersRef = useRef(filters)
  const statusesRef = useRef(statuses)
  const customRef = useRef(customCards)
  const queueRef = useRef(queue)
  const indexRef = useRef(index)
  const revealedRef = useRef(revealed)
  const revealRef = useRef(() => {})
  const gradeRef = useRef(() => {})

  deckRef.current = deck
  filtersRef.current = filters
  statusesRef.current = statuses
  customRef.current = customCards
  queueRef.current = queue
  indexRef.current = index
  revealedRef.current = revealed

  function persist(nextStatuses = statusesRef.current, nextCustom = customRef.current, nextFilters = filtersRef.current) {
    saveState(nextStatuses, nextCustom, nextFilters)
  }

  function showQueue(nextDeck, nextFilters, nextStatuses) {
    const items = buildQueue(nextDeck, nextFilters, nextStatuses)
    queueRef.current = items
    indexRef.current = 0
    revealedRef.current = false
    setQueue(items)
    setIndex(0)
    setRevealed(false)
    setAttempt((n) => n + 1)
    setSummaryOpen(false)
  }

  function applyFilters(partial, { force = false } = {}) {
    const changed = Object.entries(partial).some(([key, value]) => filtersRef.current[key] !== value)
    if (!changed && !force) return
    const next = { ...filtersRef.current, ...partial }
    if (partial.level != null) setLevel(partial.level)
    if (partial.status != null) setStatus(partial.status)
    if (partial.order != null) setOrder(partial.order)
    filtersRef.current = next
    showQueue(deckRef.current, next, statusesRef.current)
    persist(statusesRef.current, customRef.current, next)
  }

  function scrollPrompt() {
    requestAnimationFrame(() => {
      const target = document.querySelector(".revealed") || document.querySelector(".pinyin")
      target?.scrollIntoView({ block: "center" })
    })
  }

  function reveal() {
    if (!queueRef.current.length || revealedRef.current) return
    revealedRef.current = true
    setRevealed(true)
    setSummaryOpen(false)
    scrollPrompt()
  }
  revealRef.current = reveal

  function grade(value) {
    if (!revealedRef.current) return
    const currentQueue = queueRef.current
    const currentIndex = indexRef.current
    const card = currentQueue[currentIndex]
    if (!card) return
    const nextStatuses = { ...statusesRef.current, [card.char]: value }
    const moved = advanceQueue(currentQueue, currentIndex, card, filtersRef.current, nextStatuses)
    statusesRef.current = nextStatuses
    queueRef.current = moved.queue
    indexRef.current = moved.index
    revealedRef.current = false
    setStatuses(nextStatuses)
    setQueue(moved.queue)
    setIndex(moved.index)
    setRevealed(false)
    setAttempt((n) => n + 1)
    setSummaryOpen(false)
    persist(nextStatuses, customRef.current, filtersRef.current)
    scrollPrompt()
  }
  gradeRef.current = grade

  useEffect(() => {
    function onKey(event) {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const tag = event.target?.tagName
      if (tag === "INPUT" || tag === "TEXTAREA" || event.target?.isContentEditable) return
      if (event.code === "Space" || event.key === " ") {
        event.preventDefault()
        revealRef.current()
        return
      }
      if (event.key === "1" || event.code === "Numpad1") {
        event.preventDefault()
        gradeRef.current("unknown")
      } else if (event.key === "2" || event.code === "Numpad2") {
        event.preventDefault()
        gradeRef.current("partial")
      } else if (event.key === "3" || event.code === "Numpad3") {
        event.preventDefault()
        gradeRef.current("known")
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  async function onImport(event) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    const text = await file.text()
    const result = parseImport(text, file.name)
    if (result.error) {
      setMessage(result.error)
      return
    }
    let nextCustom = customRef.current
    let nextStatuses = statusesRef.current
    if (result.cards) {
      nextCustom = result.cards
      customRef.current = nextCustom
      setCustomCards(nextCustom)
    }
    if (result.statuses) {
      nextStatuses = { ...nextStatuses }
      for (const [char, value] of Object.entries(result.statuses)) {
        if (value === "unreviewed") delete nextStatuses[char]
        else nextStatuses[char] = value
      }
      statusesRef.current = nextStatuses
      setStatuses(nextStatuses)
    }
    const skipped = result.skipped?.length ? ` Skipped ${result.skipped.length} whose hint contained the character.` : ""
    if (result.cards) setMessage(`Imported ${result.cards.length} characters.${skipped}`)
    else setMessage("Progress imported.")
    persist(nextStatuses, nextCustom, filtersRef.current)
    showQueue(result.cards || deckRef.current, filtersRef.current, nextStatuses)
  }

  async function copyAnki() {
    const rows = weakCards(deck, statuses)
    if (!rows.length) {
      setCopyNote("No unknown or partial cards.")
      return
    }
    const csv = toAnkiCsv(deck, statuses)
    const noun = rows.length === 1 ? "row" : "rows"
    try {
      await navigator.clipboard.writeText(csv)
      setCopyNote(`Copied ${rows.length} ${noun}.`)
    } catch {
      downloadFile("hsk-unknown-partial-anki.csv", csv, "text/csv;charset=utf-8")
      setCopyNote(`Saved ${rows.length} ${noun} as a CSV file.`)
    }
  }

  function resetProgress() {
    const next = {}
    statusesRef.current = next
    setStatuses(next)
    setConfirm(null)
    setMessage("Progress cleared. The deck is unchanged.")
    persist(next, customRef.current, filtersRef.current)
    showQueue(deckRef.current, filtersRef.current, next)
  }

  function restoreOfficial() {
    customRef.current = null
    setCustomCards(null)
    setConfirm(null)
    setMessage("Built-in deck restored.")
    persist(statusesRef.current, null, filtersRef.current)
    showQueue(BUILTIN, filtersRef.current, statusesRef.current)
  }

  const card = queue[index] || null
  const officialCards = deck.filter((item) => item.level !== "Sentences")
  const sentenceCards = deck.filter((item) => item.level === "Sentences")
  const overall = tally(officialCards, statuses)
  const band12 = tally(deck.filter((item) => item.level === "HSK 1-2"), statuses)
  const band3 = tally(deck.filter((item) => item.level === "HSK 3"), statuses)
  const bandSentences = tally(sentenceCards, statuses)
  const inLevel = (item) => level === "all" ? item.level !== "Sentences" : item.level === level
  const statusCount = (name) => deck.filter((item) => inLevel(item) && (statuses[item.char] || "unreviewed") === name).length
  const weakCount = statusCount("unknown") + statusCount("partial")

  const position = !queue.length
    ? "Empty queue"
    : order === "sequential"
      ? `${index + 1} / ${queue.length}`
      : `${queue.length} in queue`

  return (
    <div className="app">
      <header className="top">
        <div className="title-row">
          <div>
            <p className="eyebrow">HSK 3.0 · 书写字</p>
            <h1>Blind Handwriting Auditor</h1>
            <p className="lede">
              {customCards
                ? `${deck.length} characters in the imported deck.`
                : `250 official handwriting characters, plus ${SENTENCE_CHARACTERS.length} sentence words that are not on that list.`}
            </p>
          </div>
          <details className="menu">
            <summary><span className="menu-long">Deck & progress</span><span className="menu-short">Deck</span></summary>
            <div className="menu-body">
              <p>Import a deck as JSON or CSV. Columns: Character, Pinyin, Meaning, Hint, Level, Radical, Strokes. Hide the character in the hint with ___.</p>
              <div className="menu-actions">
                <button type="button" onClick={() => fileRef.current?.click()}>Import</button>
                <button type="button" onClick={() => downloadFile("hsk-handwriting-deck.json", deckToJson(deck), "application/json")}>Export deck JSON</button>
                <button type="button" onClick={() => downloadFile("hsk-handwriting-deck.csv", deckToCsv(deck), "text/csv;charset=utf-8")}>Export deck CSV</button>
                <button type="button" onClick={() => downloadFile("hsk-handwriting-progress.json", progressToJson(statuses), "application/json")}>Export progress</button>
                {confirm === "progress" ? (
                  <button type="button" className="danger" onClick={resetProgress}>Confirm reset</button>
                ) : (
                  <button type="button" onClick={() => setConfirm("progress")}>Reset progress</button>
                )}
                {confirm === "deck" ? (
                  <button type="button" className="danger" onClick={restoreOfficial}>Confirm restore</button>
                ) : (
                  <button type="button" onClick={() => setConfirm("deck")} disabled={!customCards}>Restore built-in deck</button>
                )}
              </div>
              <input ref={fileRef} className="file" type="file" accept=".json,.csv,application/json,text/csv" onChange={onImport} />
              {message ? <p className="menu-note" role="status">{message}</p> : null}
            </div>
          </details>
        </div>
        <div className="meters">
          <Meter label="All" counts={overall} />
          <Meter label="HSK 1–2" counts={band12} />
          <Meter label="HSK 3" counts={band3} />
          {sentenceCards.length ? <Meter label="Sentences" counts={bandSentences} /> : null}
        </div>
      </header>

      <main>
        <div className="filters">
          <fieldset>
            <legend>Level</legend>
            {[
              ["all", `All (${officialCards.length})`],
              ["HSK 1-2", `HSK 1–2 (${band12.total})`],
              ["HSK 3", `HSK 3 (${band3.total})`],
              ...(sentenceCards.length ? [["Sentences", `Sentences (${bandSentences.total})`]] : []),
            ].map(([id, label]) => (
              <button type="button" key={id} aria-pressed={level === id} onClick={() => applyFilters({ level: id })}>{label}</button>
            ))}
          </fieldset>
          <fieldset>
            <legend>Status</legend>
            {[
              ["all", "All"],
              ["unreviewed", `Unreviewed (${statusCount("unreviewed")})`],
              ["unknown", `Unknown (${statusCount("unknown")})`],
              ["partial", `Partial (${statusCount("partial")})`],
              ["known", `Known (${statusCount("known")})`],
            ].map(([id, label]) => (
              <button type="button" key={id} aria-pressed={status === id} onClick={() => applyFilters({ status: id })}>{label}</button>
            ))}
          </fieldset>
          <fieldset>
            <legend>Order</legend>
            <button type="button" aria-pressed={order === "random"} onClick={() => applyFilters({ order: "random" }, { force: true })}>Random</button>
            <button type="button" aria-pressed={order === "sequential"} onClick={() => applyFilters({ order: "sequential" }, { force: true })}>Sequential</button>
          </fieldset>
          <button type="button" className="drill" aria-pressed={status === "weak"} onClick={() => applyFilters({ status: status === "weak" ? "all" : "weak" })}>
            Drill weak characters
            <small>{weakCount}</small>
          </button>
        </div>
        {level === "Sentences" ? (
          <p className="section-note">Not on the official handwriting list. These are HSK 1–3 words for writing a simple sentence from the given word.</p>
        ) : null}

        {card ? (
          <StudyCard
            prompt={{ level: card.level, pinyin: card.pinyin, meaning: card.meaning, hint: card.hint }}
            revealedCard={revealed ? card : null}
            position={position}
            attempt={attempt}
            onReveal={reveal}
            onGrade={grade}
          />
        ) : (
          <section className="card empty">
            <h2>Nothing in this queue</h2>
            <p>
              {status === "weak"
                ? `No unknown or partial characters${level === "all" ? "" : ` in ${levelName(level)}`}.`
                : "Change the level or status filter to bring cards back."}
            </p>
          </section>
        )}

        <SummaryTable
          open={summaryOpen}
          cards={summaryOpen ? deck : []}
          statuses={statuses}
          copyNote={copyNote}
          onToggle={() => setSummaryOpen((open) => !open)}
          onCopy={copyAnki}
        />
      </main>
    </div>
  )
}
