import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Eraser,
  Loader2,
  Lock,
  Paintbrush,
  Send,
  Trash2,
  Undo2,
} from 'lucide-react'
import { useFacility } from '../../context/useFacility'
import { isSupabaseConfigured } from '../../lib/supabaseClient'
import { submitAnonymousDoodle } from '../../lib/supabaseCommunity'

const CANVAS_W = 800
const CANVAS_H = 500
const MAX_UNDO_STEPS = 25

const QUICK_SWATCHES = [
  '#111111',
  '#E63946',
  '#F4A236',
  '#F7E82B',
  '#1EF232',
  '#38A8F5',
  '#9D4EDD',
  '#FF7EB6',
  '#8B5A2B',
  '#D4AF37',
] as const

interface Point {
  x: number
  y: number
}

/**
 * Extraction Team (Binah) StrawPage-style private Anonymous Doodle Drop:
 * - Spacious enlarged 800×500 logical HTML5 <canvas> with crisp white background
 * - Exact 1:1 mouse & iPad/touch coordinate mapping + `touch-action: none`
 * - Lightweight compact toolbar cleanly arranged above/beside the canvas
 * - Strictly private: submits PNG directly to `doodle_submissions` (admin-only view)
 */
export function AnonymousDoodlePad() {
  const { playSfx } = useFacility()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const isDrawingRef = useRef(false)
  const lastPointRef = useRef<Point | null>(null)
  const midPointRef = useRef<Point | null>(null)
  const undoStackRef = useRef<ImageData[]>([])

  const [tool, setTool] = useState<'brush' | 'eraser'>('brush')
  const [color, setColor] = useState<string>('#111111')
  const [brushSize, setBrushSize] = useState<number>(6)
  const [undoCount, setUndoCount] = useState<number>(0)
  const [hasInk, setHasInk] = useState<boolean>(false)
  const [senderName, setSenderName] = useState<string>('')

  const [sending, setSending] = useState<boolean>(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [toastMsg, setToastMsg] = useState<string | null>(null)

  const fillWhite = useCallback((ctx: CanvasRenderingContext2D) => {
    ctx.save()
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)
    ctx.restore()
  }, [])

  // Initialize crisp 800×500 white canvas on mount
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    fillWhite(ctx)
  }, [fillWhite])

  const pushUndoSnapshot = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    const snap = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H)
    const stack = undoStackRef.current
    stack.push(snap)
    if (stack.length > MAX_UNDO_STEPS) {
      stack.shift()
    }
    setUndoCount(stack.length)
  }

  const getCanvasPoint = (e: ReactPointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) * CANVAS_W) / Math.max(1, rect.width),
      y: ((e.clientY - rect.top) * CANVAS_H) / Math.max(1, rect.height),
    }
  }

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return

    e.preventDefault()
    canvas.setPointerCapture(e.pointerId)
    pushUndoSnapshot()

    const pt = getCanvasPoint(e)
    isDrawingRef.current = true
    lastPointRef.current = pt
    midPointRef.current = pt

    const activeColor = tool === 'eraser' ? '#FFFFFF' : color
    ctx.save()
    ctx.fillStyle = activeColor
    ctx.beginPath()
    ctx.arc(pt.x, pt.y, brushSize / 2, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    if (tool === 'brush') setHasInk(true)
    setErrorMsg(null)
  }

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return

    e.preventDefault()
    const pt = getCanvasPoint(e)
    const last = lastPointRef.current ?? pt
    const prevMid = midPointRef.current ?? last
    const nextMid = { x: (last.x + pt.x) / 2, y: (last.y + pt.y) / 2 }

    ctx.save()
    ctx.strokeStyle = tool === 'eraser' ? '#FFFFFF' : color
    ctx.lineWidth = brushSize
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(prevMid.x, prevMid.y)
    ctx.quadraticCurveTo(last.x, last.y, nextMid.x, nextMid.y)
    ctx.stroke()
    ctx.restore()

    lastPointRef.current = pt
    midPointRef.current = nextMid
    if (tool === 'brush') setHasInk(true)
  }

  const finishStroke = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return
    isDrawingRef.current = false
    lastPointRef.current = null
    midPointRef.current = null
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId)
    } catch {
      // ignore if already released
    }
  }

  const handleUndo = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    const prev = undoStackRef.current.pop()
    if (!prev) return
    playSfx('click')
    ctx.putImageData(prev, 0, 0)
    setUndoCount(undoStackRef.current.length)
  }

  const handleClear = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    playSfx('click')
    pushUndoSnapshot()
    fillWhite(ctx)
    setHasInk(false)
    setErrorMsg(null)
  }

  const handleSendDoodle = async () => {
    setErrorMsg(null)
    if (!hasInk) {
      setErrorMsg('Draw something on the canvas first before sending!')
      return
    }
    if (!isSupabaseConfigured) {
      setErrorMsg('Supabase is not configured in this environment yet.')
      return
    }
    const canvas = canvasRef.current
    if (!canvas) return

    setSending(true)
    try {
      const pngDataUrl = canvas.toDataURL('image/png')
      await submitAnonymousDoodle({
        sender_name: senderName.trim() || 'Anonymous',
        image_data: pngDataUrl,
      })

      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (ctx) fillWhite(ctx)
      undoStackRef.current = []
      setUndoCount(0)
      setHasInk(false)
      setSenderName('')
      playSfx('copySuccess')

      setToastMsg("Doodle transmitted to Aki's private terminal!")
      window.setTimeout(() => setToastMsg(null), 4500)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send doodle. Please try again.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div
      id="extraction-doodle-drop"
      className="flex flex-col border-2 border-[#D4AF37]/75 bg-[#0B0A08]/95 shadow-[0_0_34px_rgba(212,175,55,0.12)]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#3A3016] bg-[#120F09] px-5 py-3">
        <div className="flex items-center gap-2.5">
          <Paintbrush className="h-4 w-4 text-[#D4AF37]" />
          <div>
            <h3 className="font-display text-lg font-bold tracking-[0.08em] text-[#F4E3A1] uppercase">
              ANONYMOUS DOODLE AREA // 800×500 CANVAS
            </h3>
            <p className="font-mono text-[11px] text-[#C8B268]">
              Draw something here and send it to me anonymously!
            </p>
          </div>
        </div>
        <span
          title="Doodles are private and only visible to Aki in /admin"
          className="inline-flex items-center gap-1 border border-[#D4AF37]/65 bg-[#1B160B] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#F4E3A1] uppercase"
        >
          <Lock className="h-3 w-3 text-[#D4AF37]" />
          <span>PRIVATE TO ADMIN</span>
        </span>
      </div>

      {/* Spacious Layout: Compact Top Toolbar + Full-Width Enlarged 800×500 Canvas */}
      <div className="flex flex-col gap-4 p-4 sm:p-5">
        {/* Sleek Single-Bar Drawing Controls above Canvas for Maximum Drawing Room */}
        <div className="flex flex-wrap items-center justify-between gap-3 border border-[#352C15] bg-[#100E09] px-3.5 py-2.5">
          {/* Tools: Brush / Eraser */}
          <div className="flex items-center gap-1.5">
            <button
              id="doodle-tool-brush"
              type="button"
              onClick={() => {
                playSfx('click')
                setTool('brush')
              }}
              className={`clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border px-3 py-1.5 font-mono text-[11px] font-bold uppercase transition-colors ${
                tool === 'brush'
                  ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0A0A0A]'
                  : 'border-[#3D3319] bg-[#16130C] text-[#E6D69E] hover:border-[#D4AF37]'
              }`}
            >
              <Paintbrush className="h-3.5 w-3.5" />
              <span>Brush</span>
            </button>

            <button
              id="doodle-tool-eraser"
              type="button"
              onClick={() => {
                playSfx('click')
                setTool('eraser')
              }}
              className={`clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border px-3 py-1.5 font-mono text-[11px] font-bold uppercase transition-colors ${
                tool === 'eraser'
                  ? 'border-[#F4F39E] bg-[#F4F39E] text-[#0A0A0A]'
                  : 'border-[#3D3319] bg-[#16130C] text-[#E6D69E] hover:border-[#F4F39E]'
              }`}
            >
              <Eraser className="h-3.5 w-3.5" />
              <span>Eraser</span>
            </button>
          </div>

          {/* Color Wheel + Quick Swatches */}
          <div className="flex flex-wrap items-center gap-2">
            <label
              title="Color Wheel / Custom Color Picker"
              className="inline-flex cursor-pointer items-center gap-1.5 border border-[#4D3F1C] bg-[#16130C] px-2 py-1 font-mono text-[10px] font-bold text-[#F4E3A1] uppercase"
            >
              <input
                id="doodle-color-picker"
                type="color"
                value={color}
                onChange={(e) => {
                  setColor(e.target.value)
                  setTool('brush')
                }}
                className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
              />
              <span>Color</span>
            </label>

            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_SWATCHES.map((swatch) => {
                const active = tool === 'brush' && color.toLowerCase() === swatch.toLowerCase()
                return (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={`Select color ${swatch}`}
                    onClick={() => {
                      setColor(swatch)
                      setTool('brush')
                    }}
                    className={`h-6 w-6 cursor-pointer border transition-transform hover:scale-110 ${
                      active
                        ? 'scale-110 border-2 border-[#F4F39E] ring-1 ring-white'
                        : 'border-[#4D3F1C]'
                    }`}
                    style={{ backgroundColor: swatch }}
                  />
                )
              })}
            </div>
          </div>

          {/* Brush Size Slider + Live Preview */}
          <div className="flex min-w-[180px] flex-1 items-center gap-2.5 sm:max-w-[230px]">
            <label
              htmlFor="doodle-size-slider"
              className="shrink-0 font-mono text-[10px] font-bold tracking-[0.08em] text-[#D4AF37] uppercase"
            >
              {brushSize}px
            </label>
            <input
              id="doodle-size-slider"
              type="range"
              min={1}
              max={42}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="h-1.5 flex-1 cursor-pointer accent-[#D4AF37]"
            />
            <div className="flex h-7 w-7 shrink-0 items-center justify-center border border-[#4D3F1C] bg-white">
              <span
                className="rounded-full"
                style={{
                  width: `${Math.min(22, Math.max(3, brushSize * 0.6))}px`,
                  height: `${Math.min(22, Math.max(3, brushSize * 0.6))}px`,
                  backgroundColor: tool === 'eraser' ? '#D1D5DB' : color,
                }}
              />
            </div>
          </div>

          {/* Undo & Clear */}
          <div className="flex items-center gap-1.5">
            <button
              id="doodle-undo-btn"
              type="button"
              disabled={undoCount === 0}
              onClick={handleUndo}
              className="inline-flex cursor-pointer items-center gap-1 border border-[#3D3319] bg-[#16130C] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#E6D69E] uppercase transition-colors hover:border-[#D4AF37] hover:text-[#F4E3A1] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>Undo</span>
            </button>

            <button
              id="doodle-clear-btn"
              type="button"
              onClick={handleClear}
              className="inline-flex cursor-pointer items-center gap-1 border border-[#522429] bg-[#1D0D0F] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#FF8A93] uppercase transition-colors hover:bg-[#E63946] hover:text-[#0A0A0A]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        {/* Enlarged Spacious 800×500 Crisp White Canvas (mouse + iPad/touch with touch-action: none) */}
        <div className="mx-auto w-full max-w-[960px] overflow-hidden border-2 border-[#D4AF37]/75 bg-white shadow-[0_0_32px_rgba(212,175,55,0.18)]">
          <canvas
            ref={canvasRef}
            id="doodle-canvas"
            width={CANVAS_W}
            height={CANVAS_H}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
            style={{ touchAction: 'none' }}
            className="block aspect-[800/500] w-full cursor-crosshair select-none"
          />
        </div>

        {/* Bottom Bar: Optional Anonymous Nickname + SEND DOODLE */}
        <div className="mx-auto flex w-full max-w-[960px] flex-col gap-2.5 sm:flex-row sm:items-center">
          <input
            id="doodle-sender-input"
            type="text"
            maxLength={32}
            value={senderName}
            onChange={(e) => setSenderName(e.target.value)}
            placeholder="Optional anonymous nickname (defaults to Anonymous)"
            className="flex-1 border border-[#3D3319] bg-[#080705] px-3.5 py-2.5 font-mono text-xs text-[#F4E3A1] placeholder:text-[#7A6B42] focus:border-[#D4AF37] focus:outline-none"
          />
          <button
            id="doodle-send-btn"
            type="button"
            disabled={sending}
            onClick={() => void handleSendDoodle()}
            className="clip-chamfer-sm inline-flex cursor-pointer items-center justify-center gap-2 bg-[#D4AF37] px-6 py-2.5 font-display text-base font-bold tracking-[0.14em] text-[#0A0A0A] uppercase transition-colors hover:bg-[#1EF232] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span>{sending ? 'TRANSMITTING...' : 'SEND DOODLE'}</span>
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mx-auto flex w-full max-w-[960px] items-start gap-2 border border-[#E63946] bg-[#240B0D] px-3.5 py-2.5 font-mono text-xs text-[#FF9CA4]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E63946]" />
            <span>{errorMsg}</span>
          </div>
        )}

        {toastMsg && (
          <div
            id="doodle-toast-banner"
            role="status"
            className="mx-auto flex w-full max-w-[960px] items-center gap-2 border border-[#1EF232] bg-[#0B2010] px-3.5 py-2.5 font-mono text-xs font-bold text-[#A8FFB1]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1EF232]" />
            <span>{toastMsg}</span>
          </div>
        )}

        <p className="mx-auto w-full max-w-[960px] text-center font-mono text-[10px] text-[#8E7D4F]">
          Extraction Protocol: submitted doodles are strictly private, encrypted straight to
          Aki&apos;s admin console, and never displayed publicly.
        </p>
      </div>
    </div>
  )
}
