export function TianZiGe({ char }) {
  return (
    <div className="tzg">
      <svg className="tzg-svg" viewBox="0 0 100 100" aria-hidden="true">
        <rect x="1.6" y="1.6" width="96.8" height="96.8" />
        <path d="M50 2.4 V97.6 M2.4 50 H97.6" />
      </svg>
      <span className="tzg-char">{char}</span>
    </div>
  )
}
