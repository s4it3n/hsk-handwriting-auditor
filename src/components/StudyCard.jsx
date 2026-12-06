import { Scratchpad } from "./Scratchpad.jsx"
import { TianZiGe } from "./TianZiGe.jsx"

function levelLabel(level) {
  if (level === "HSK 1-2") return "HSK 1–2"
  if (level === "Sentences") return "Sentences"
  return level
}

function HintLine({ hint }) {
  const match = String(hint).match(/^(.*?)(?:\s*\((.*)\))?\s*$/)
  const word = (match?.[1] || hint).trim()
  const gloss = match?.[2] || ""
  const parts = word.split("___")
  return (
    <div className="hint-block">
      <p className="hint-word">
        {parts.map((part, index) => (
          <span key={index}>
            {part}
            {index < parts.length - 1 ? <span className="blank" aria-hidden="true" /> : null}
          </span>
        ))}
      </p>
      {gloss ? <p className="hint-gloss">{gloss}</p> : null}
    </div>
  )
}

export function StudyCard({ prompt, revealedCard, position, attempt, onReveal, onGrade }) {
  return (
    <section className="card" aria-label="Handwriting prompt">
      <div className="card-top">
        <span className={prompt.level === "Sentences" ? "badge extra" : "badge"}>{levelLabel(prompt.level)}</span>
        <span className="pos">{position}</span>
      </div>
      <p className="pinyin">{prompt.pinyin}</p>
      <p className="meaning">{prompt.meaning}</p>
      <HintLine hint={prompt.hint} />
      <Scratchpad key={attempt} />
      {revealedCard ? (
        <div className="revealed">
          <div className="reveal-body">
            <TianZiGe char={revealedCard.char} />
            <div className="facts">
              <p><span>Radical</span> {revealedCard.radical}</p>
              <p><span>Components</span> {revealedCard.breakdown}</p>
              {revealedCard.strokes ? (
                <p className="stroke-count"><strong>{revealedCard.strokes}</strong> strokes</p>
              ) : null}
              {revealedCard.alt ? (
                <p className="alt"><span>Also</span> {revealedCard.alt}</p>
              ) : null}
              {revealedCard.note ? <p className="note">{revealedCard.note}</p> : null}
            </div>
          </div>
          <div className="grades">
            <button type="button" className="grade unknown" onClick={() => onGrade("unknown")}>
              <kbd>1</kbd>
              <span>Can't write</span>
              <small>Unknown</small>
            </button>
            <button type="button" className="grade partial" onClick={() => onGrade("partial")}>
              <kbd>2</kbd>
              <span>Partial</span>
              <small>Missed a stroke</small>
            </button>
            <button type="button" className="grade known" onClick={() => onGrade("known")}>
              <kbd>3</kbd>
              <span>Mastered</span>
              <small>Known</small>
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="reveal" onClick={onReveal}>
          Reveal
          <kbd>Space</kbd>
        </button>
      )}
      <p className="keys">Space reveals. After that, 1 unknown, 2 partial, 3 known.</p>
    </section>
  )
}
