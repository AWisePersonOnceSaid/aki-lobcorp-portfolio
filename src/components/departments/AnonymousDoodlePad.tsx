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

const CANVAS_W = 520
const CANVAS_H = 380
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
] as const

interface Point {
  x: number
  y: number
}

/**
 * StrawPage-style private anonymous Doodle Drop:
 * - 520x380 crisp white HTML5 <canvas> supporting mouse & iPad/touch (`touch-action: none`)
 * - Smooth round brush, eraser, color wheel + swatches, size slider, Undo & Clear
 * - Strictly private: submits compact PNG data URL directly to `doodle_submissions`
 *   (admin-only view in `/admin` -> `6. DOODLES`), never rendered publicly.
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

  // Initialize crisp white canvas on mount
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

      // Reset canvas cleanly after transmission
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
      id="welfare-doodle-drop"
      className="flex flex-col border-2 border-[#38A8F5]/75 bg-[#0C0F12]/95"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#263440] bg-[#10161D] px-4 py-3">
        <div className="flex items-center gap-2">
          <Paintbrush className="h-4 w-4 text-[#F4F39E]" />
          <div>
            <h3 className="font-display text-lg font-bold tracking-[0.08em] text-[#F4F39E] uppercase">
              ANONYMOUS DOODLE DROP
            </h3>
            <p className="font-mono text-[11px] text-[#8BBCE0]">
              Draw something here and send it to me anonymously!
            </p>
          </div>
        </div>
        <span
          title="Doodles are private and only visible to Aki in /admin"
          className="inline-flex items-center gap-1 border border-[#F4F39E]/55 bg-[#191912] px-2 py-0.5 font-mono text-[10px] font-bold text-[#F4F39E] uppercase"
        >
          <Lock className="h-3 w-3" />
          <span>PRIVATE</span>
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        {/* Toolbar: Brush / Eraser / Undo / Clear */}
        <div className="flex flex-wrap items-center justify-between gap-2 border border-[#23303B] bg-[#0A0D10] p-2.5">
          <div className="flex items-center gap-1.5">
            <button
              id="doodle-tool-brush"
              type="button"
              onClick={() => {
                playSfx('click')
                setTool('brush')
              }}
              className={`clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase transition-colors ${
                tool === 'brush'
                  ? 'border-[#F4F39E] bg-[#F4F39E] text-[#0A0A0A]'
                  : 'border-[#2E3C48] bg-[#10161D] text-[#C8C794] hover:border-[#F4F39E]'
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
              className={`clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase transition-colors ${
                tool === 'eraser'
                  ? 'border-[#38A8F5] bg-[#38A8F5] text-[#0A0A0A]'
                  : 'border-[#2E3C48] bg-[#10161D] text-[#C8C794] hover:border-[#38A8F5]'
              }`}
            >
              <Eraser className="h-3.5 w-3.5" />
              <span>Eraser</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              id="doodle-undo-btn"
              type="button"
              disabled={undoCount === 0}
              onClick={handleUndo}
              className="inline-flex cursor-pointer items-center gap-1 border border-[#2E3C48] bg-[#10161D] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#C8C794] uppercase transition-colors hover:border-[#F4F39E] hover:text-[#F4F39E] disabled:cursor-not-allowed disabled:opacity-40"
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

        {/* Color Wheel + Preset Swatches + Brush Size Slider */}
        <div className="space-y-2.5 border border-[#23303B] bg-[#0A0D10] p-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <label
              title="Color Wheel / Custom Color Picker"
              className="inline-flex cursor-pointer items-center gap-1.5 border border-[#384A59] bg-[#10161D] px-2 py-1 font-mono text-[10px] font-bold text-[#F4F39E] uppercase"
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
                      active ? 'scale-110 border-2 border-[#F4F39E] ring-1 ring-white' : 'border-[#384A59]'
                    }`}
                    style={{ backgroundColor: swatch }}
                  />
                )
              })}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <label
              htmlFor="doodle-size-slider"
              className="shrink-0 font-mono text-[10px] font-bold tracking-[0.1em] text-[#8BBCE0] uppercase"
            >
              Size: {brushSize}px
            </label>
            <input
              id="doodle-size-slider"
              type="range"
              min={1}
              max={36}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="h-1.5 flex-1 cursor-pointer accent-[#38A8F5]"
            />
            <div className="flex h-7 w-7 shrink-0 items-center justify-center border border-[#2E3C48] bg-white">
              <span
                className="rounded-full"
                style={{
                  width: `${Math.min(22, Math.max(3, brushSize * 0.65))}px`,
                  height: `${Math.min(22, Math.max(3, brushSize * 0.65))}px`,
                  backgroundColor: tool === 'eraser' ? '#D1D5DB' : color,
                }}
              />
            </div>
          </div>
        </div>

        {/* Crisp 520x380 White HTML5 Canvas (touch-action: none prevents iPad/touch scrolling) */}
        <div className="relative w-full overflow-hidden border-2 border-[#38A8F5]/65 bg-white shadow-[0_0_24px_rgba(56,168,245,0.16)]">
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
            className="block aspect-[520/380] w-full cursor-crosshair select-none"
          />
        </div>

        {/* Optional Nickname + SEND DOODLE */}
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id="doodle-sender-input"
            type="text"
            maxLength={32}
            value={senderName}
            onChange={(e) => setSenderName(e.target.value)}
            placeholder="Nickname (optional — defaults to Anonymous)"
            className="flex-1 border border-[#2D3B47] bg-[#07090B] px-3 py-2 font-mono text-xs text-[#F4F39E] placeholder:text-[#5B6875] focus:border-[#38A8F5] focus:outline-none"
          />
          <button
            id="doodle-send-btn"
            type="button"
            disabled={sending}
            onClick={() => void handleSendDoodle()}
            className="clip-chamfer-sm inline-flex cursor-pointer items-center justify-center gap-1.5 bg-[#F4F39E] px-4 py-2 font-display text-sm font-bold tracking-[0.12em] text-[#0A0A0A] uppercase transition-colors hover:bg-[#1EF232] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>{sending ? 'SENDING...' : 'SEND DOODLE'}</span>
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 border border-[#E63946] bg-[#240B0D] px-3 py-2 font-mono text-[11px] text-[#FF9CA4]"
          >
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E63946]" />
            <span>{errorMsg}</span>
          </div>
        )}

        {toastMsg && (
          <div
            id="doodle-toast-banner"
            role="status"
            className="flex items-center gap-2 border border-[#1EF232] bg-[#0B2010] px-3 py-2.5 font-mono text-xs font-bold text-[#A8FFB1]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1EF232]" />
            <span>{toastMsg}</span>
          </div>
        )}

        <p className="font-mono text-[10px] text-[#6C7A88]">
          Doodles are delivered privately straight to Aki&apos;s admin console and never shown
          publicly.
        </p>
      </div>
    </div>
  )
}
