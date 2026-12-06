import { cardStatus } from "../lib/deck.js"

const GROUPS = [
  ["unknown", "Unknown"],
  ["partial", "Partial"],
  ["known", "Known"],
  ["unreviewed", "Unreviewed"],
]

function levelLabel(level) {
  if (level === "HSK 1-2") return "HSK 1–2"
  if (level === "Sentences") return "Sentences"
  return level
}

export function SummaryTable({ open, cards, statuses, copyNote, onToggle, onCopy }) {
  const grouped = open
    ? GROUPS.map(([id, label]) => ({
        id,
        label,
        cards: cards.filter((card) => cardStatus(statuses, card.char) === id),
      }))
    : []

  return (
    <section className="summary">
      <div className="summary-bar">
        <button type="button" className="text-button" onClick={onToggle} aria-expanded={open}>
          {open ? "Hide summary" : "Show summary"}
        </button>
        <button type="button" onClick={onCopy}>Copy Unknown & Partial as Anki CSV</button>
        {copyNote ? <span className="copy-note" role="status">{copyNote}</span> : null}
      </div>
      {open ? (
        <div className="summary-body">
          {grouped.map((group) => (
            <div key={group.id} className="summary-group">
              <h3>
                <i className={`dot ${group.id}`} />
                {group.label}
                <span>{group.cards.length}</span>
              </h3>
              {group.cards.length ? (
                <table>
                  <thead>
                    <tr>
                      <th>Character</th>
                      <th>Level</th>
                      <th>Pinyin</th>
                      <th>Meaning</th>
                      <th>Hint</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.cards.map((card) => (
                      <tr key={card.char}>
                        <td className="han">{card.char}</td>
                        <td>{levelLabel(card.level)}</td>
                        <td>{card.pinyin}</td>
                        <td>{card.meaning}</td>
                        <td className="han">{card.hint}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="empty-group">None</p>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="summary-note">Hidden during testing. Opening this list shows every character.</p>
      )}
    </section>
  )
}
