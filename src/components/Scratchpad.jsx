import { useEffect, useRef, useState } from "react"

function drawGrid(ctx, width, height) {
  const size = Math.min(width, height) - 28
  const x = (width - size) / 2
  const y = (height - size) / 2
  ctx.save()
  ctx.strokeStyle = "rgba(216, 90, 76, 0.95)"
  ctx.lineWidth = 1.6
  ctx.setLineDash([])
  ctx.strokeRect(x, y, size, size)
  ctx.setLineDash([7, 6])
  ctx.lineWidth = 1.15
  ctx.beginPath()
  ctx.moveTo(x + size / 2, y)
  ctx.lineTo(x + size / 2, y + size)
  ctx.moveTo(x, y + size / 2)
  ctx.lineTo(x + size, y + size / 2)
  ctx.stroke()
  ctx.restore()
}

function strokePath(ctx, points) {
  if (!points.length) return
  ctx.fillStyle = "#f4efe4"
  ctx.strokeStyle = "#f4efe4"
  ctx.lineWidth = 2.7
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  if (points.length === 1) {
    ctx.beginPath()
    ctx.arc(points[0].x, points[0].y, 1.35, 0, Math.PI * 2)
    ctx.fill()
    return
  }
  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y)
  ctx.stroke()
}

export function Scratchpad() {
  const canvasRef = useRef(null)
  const strokesRef = useRef([])
  const currentRef = useRef(null)
  const drawRef = useRef(() => {})
  const [count, setCount] = useState(0)

  useEffect(() => {
    const canvas = canvasRef.current
    const frame = canvas.parentElement
    const ctx = canvas.getContext("2d")

    function draw() {
      const width = frame.clientWidth
      const height = frame.clientHeight
      ctx.clearRect(0, 0, width, height)
      ctx.fillStyle = "#12151c"
      ctx.fillRect(0, 0, width, height)
      drawGrid(ctx, width, height)
      for (const stroke of strokesRef.current) strokePath(ctx, stroke)
      if (currentRef.current) strokePath(ctx, currentRef.current)
    }
    drawRef.current = draw

    function resize() {
      const width = frame.clientWidth
      const height = frame.clientHeight
      const dpr = window.devicePixelRatio || 1
      canvas.width = Math.max(1, Math.floor(width * dpr))
      canvas.height = Math.max(1, Math.floor(height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      draw()
    }

    function pointOf(event) {
      const rect = canvas.getBoundingClientRect()
      return { x: event.clientX - rect.left, y: event.clientY - rect.top }
    }

    function down(event) {
      if (event.button != null && event.button !== 0) return
      event.preventDefault()
      try { canvas.setPointerCapture(event.pointerId) } catch { /* already released */ }
      currentRef.current = [pointOf(event)]
      draw()
    }
    function move(event) {
      if (!currentRef.current) return
      currentRef.current.push(pointOf(event))
      draw()
    }
    function up() {
      if (!currentRef.current) return
      if (currentRef.current.length) strokesRef.current.push(currentRef.current)
      currentRef.current = null
      setCount(strokesRef.current.length)
      draw()
    }

    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(frame)
    canvas.addEventListener("pointerdown", down)
    canvas.addEventListener("pointermove", move)
    canvas.addEventListener("pointerup", up)
    canvas.addEventListener("pointercancel", up)
    return () => {
      observer.disconnect()
      canvas.removeEventListener("pointerdown", down)
      canvas.removeEventListener("pointermove", move)
      canvas.removeEventListener("pointerup", up)
      canvas.removeEventListener("pointercancel", up)
    }
  }, [])

  function undo() {
    strokesRef.current.pop()
    setCount(strokesRef.current.length)
    drawRef.current()
  }

  function clear() {
    strokesRef.current = []
    currentRef.current = null
    setCount(0)
    drawRef.current()
  }

  return (
    <div className="pad">
      <div className="pad-frame">
        <canvas ref={canvasRef} aria-label="Handwriting scratchpad" />
      </div>
      <div className="pad-bar">
        <p>Write here, or on paper beside the desk.</p>
        <div className="pad-actions">
          <button type="button" onClick={undo} disabled={!count}>Undo</button>
          <button type="button" onClick={clear} disabled={!count}>Clear</button>
        </div>
      </div>
    </div>
  )
}
