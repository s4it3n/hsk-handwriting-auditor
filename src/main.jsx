import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { App } from "./App.jsx"
import { CHARACTERS } from "./data/characters.js"
import "./index.css"

function assertOfficialDeck(cards) {
  if (cards.length !== 250) throw new Error(`Expected 250 handwriting characters, got ${cards.length}`)
  const levels = { "HSK 1-2": 0, "HSK 3": 0 }
  const seen = new Set()
  for (const card of cards) {
    if (seen.has(card.char)) throw new Error("Duplicate handwriting character")
    seen.add(card.char)
    if (card.hint.includes(card.char)) throw new Error("A hint contains its own character")
    if (!card.pinyin || !card.meaning || !card.hint.includes("___") || !card.strokes) {
      throw new Error("Incomplete handwriting card")
    }
    levels[card.level] = (levels[card.level] || 0) + 1
  }
  if (levels["HSK 1-2"] !== 100 || levels["HSK 3"] !== 150) {
    throw new Error("Level counts are not 100 and 150")
  }
}

assertOfficialDeck(CHARACTERS)

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
