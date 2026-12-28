import { LAVERNE_CANVAS_SIZE, type SoftMeshSpec } from '../../data/laverneRig'

interface MeshVertex {
  restX: number
  restY: number
  x: number
  y: number
  prevX: number
  prevY: number
  u: number
  v: number
  row: number
  col: number
  pinned: boolean
}

interface DistanceConstraint {
  a: number
  b: number
  restLen: number
}

export interface VerletMeshState {
  spec: SoftMeshSpec
  vertices: MeshVertex[]
  constraints: DistanceConstraint[]
}

/**
 * Creates a Spine 2D-style Verlet cloth/hair strip-grid mesh in 540x540 rig coordinates.
 * Top `pinnedRows` vertices are rigidly locked to the Head/Torso collar anchor,
 * while middle and lower rows bend, wave, and billow visibly with spring-damper inertia.
 */
export function createVerletMesh(spec: SoftMeshSpec): VerletMeshState {
  const { bbox, cols, rows, pinnedRows } = spec
  const vertices: MeshVertex[] = []

  for (let r = 0; r <= rows; r++) {
    const vFrac = r / rows
    const py = bbox.y + vFrac * bbox.h
    for (let c = 0; c <= cols; c++) {
      const uFrac = c / cols
      const px = bbox.x + uFrac * bbox.w
      vertices.push({
        restX: px,
        restY: py,
        x: px,
        y: py,
        prevX: px,
        prevY: py,
        u: px,
        v: py,
        row: r,
        col: c,
        pinned: r < pinnedRows,
      })
    }
  }

  const stride = cols + 1
  const constraints: DistanceConstraint[] = []
  const addLink = (i1: number, i2: number) => {
    const v1 = vertices[i1]
    const v2 = vertices[i2]
    const restLen = Math.hypot(v2.restX - v1.restX, v2.restY - v1.restY)
    constraints.push({ a: i1, b: i2, restLen })
  }

  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const idx = r * stride + c
      if (c < cols) addLink(idx, idx + 1)
      if (r < rows) addLink(idx, idx + stride)
      if (r < rows && c < cols) {
        addLink(idx, idx + stride + 1)
        addLink(idx + 1, idx + stride)
      }
    }
  }

  return { spec, vertices, constraints }
}

/**
 * Updates live physics parameters (stiffness, damping, inertia, breeze, gravity)
 * without losing current vertex momentum, or rebuilds the grid if cols/rows/pinnedRows changed.
 */
export function syncVerletMeshSpec(
  current: VerletMeshState,
  nextSpec: SoftMeshSpec,
): VerletMeshState {
  if (
    current.spec.cols !== nextSpec.cols ||
    current.spec.rows !== nextSpec.rows ||
    current.spec.pinnedRows !== nextSpec.pinnedRows
  ) {
    return createVerletMesh(nextSpec)
  }
  current.spec = nextSpec
  return current
}

export interface MeshPhysicsForce {
  /** Horizontal inertial offset target in local rig px (scaled from walk/drag/flip/gust) */
  inertiaX: number
  /** Vertical inertial offset target in local rig px (from jumps/drops/hops) */
  inertiaY: number
  /** Instantaneous velocity impulse kick (flip/wind gust) in rig px/frame */
  impulseX: number
  /** Elapsed time in seconds for organic Spine S-wave breeze */
  timeSec: number
  /** Extra wave turbulence multiplier (e.g. WALK/DRAG/WIND GUST) */
  turbulence: number
  /** +1 or -1 sign so cloak_l and cloak_r sway to OPPOSITE sides during idle! */
  breezeSign?: number
  /** Outward flare X force (rig px) — flares cloak_l left (-) & cloak_r right (+) on drop/idle */
  outwardFlareX?: number
  /** Upward lift Y (rig px, negative = up) when dropping through the air */
  dropLiftY?: number
}

/**
 * Advances one responsive Spine 2D Verlet spring-damper frame.
 * Produces clearly visible, silky cloth & hair curvature, opposite-side cloak
 * sway on idle & drop, trailing walk billow, and flip whip while keeping
 * pinned top vertices 100% locked.
 */
export function stepVerletMesh(mesh: VerletMeshState, dt: number, force: MeshPhysicsForce): void {
  const { spec, vertices, constraints } = mesh
  const stepScale = Math.min(2.0, Math.max(0.4, dt * 60))
  const damping = Math.max(0.65, Math.min(0.97, spec.damping))
  const springK = (0.04 + spec.stiffness * 0.22) * stepScale
  const maxDisp = spec.maxDisp
  const bSign = force.breezeSign ?? 1
  const flareX = force.outwardFlareX ?? 0
  const liftY = force.dropLiftY ?? 0

  for (let i = 0; i < vertices.length; i++) {
    const v = vertices[i]
    if (v.pinned) {
      v.x = v.restX
      v.y = v.restY
      v.prevX = v.restX
      v.prevY = v.restY
      continue
    }

    const freeRow = Math.max(0, v.row - (spec.pinnedRows - 1))
    const freeTotal = Math.max(1, spec.rows - (spec.pinnedRows - 1))
    const depth = freeRow / freeTotal
    const curveW = Math.pow(depth, 1.28)

    const vx = (v.x - v.prevX) * damping
    const vy = (v.y - v.prevY) * damping
    v.prevX = v.x
    v.prevY = v.y

    // Traveling Spine 2D S-wave along rows & columns (breezeSign flips cloak_l vs cloak_r!)
    const phase = force.timeSec * 3.1 - v.row * 0.7 + v.col * 0.5
    const breezeX = Math.sin(phase) * spec.breeze * bSign * (1 + force.turbulence * 0.5)
    const breezeY = Math.cos(phase * 0.85) * spec.breeze * 0.22

    // Target rest position shifted by breeze + outward drop/idle flare + inertia + gravity
    const targetX = v.restX + (breezeX + flareX + force.inertiaX * spec.inertia) * curveW
    const targetY =
      v.restY + (breezeY + spec.gravity + liftY + force.inertiaY * spec.inertia) * curveW

    v.x += vx + (targetX - v.x) * springK + force.impulseX * spec.inertia * curveW
    v.y += vy + (targetY - v.y) * springK

    const dx = v.x - v.restX
    const dy = v.y - v.restY
    const dist = Math.hypot(dx, dy)
    if (dist > maxDisp) {
      const s = maxDisp / dist
      v.x = v.restX + dx * s
      v.y = v.restY + dy * s
    }
  }

  // Distance constraint relaxation preserves fabric/hair arc length smoothly
  for (let iter = 0; iter < 3; iter++) {
    for (let i = 0; i < constraints.length; i++) {
      const c = constraints[i]
      const va = vertices[c.a]
      const vb = vertices[c.b]
      const dx = vb.x - va.x
      const dy = vb.y - va.y
      const dist = Math.hypot(dx, dy)
      if (dist < 0.0001) continue
      const diff = (dist - c.restLen) / dist

      if (va.pinned && vb.pinned) continue
      if (va.pinned) {
        vb.x -= dx * diff * 0.72
        vb.y -= dy * diff * 0.72
      } else if (vb.pinned) {
        va.x += dx * diff * 0.72
        va.y += dy * diff * 0.72
      } else {
        const half = diff * 0.36
        va.x += dx * half
        va.y += dy * half
        vb.x -= dx * half
        vb.y -= dy * half
      }
    }
  }

  // Hard post-constraint clamp: guarantees pinned top 25% NEVER drifts and bottom stays within ±maxDisp
  for (let i = 0; i < vertices.length; i++) {
    const v = vertices[i]
    if (v.pinned) {
      v.x = v.restX
      v.y = v.restY
      continue
    }
    const dx = v.x - v.restX
    const dy = v.y - v.restY
    const dist = Math.hypot(dx, dy)
    if (dist > maxDisp) {
      const s = maxDisp / dist
      v.x = v.restX + dx * s
      v.y = v.restY + dy * s
    }
  }
}

/**
 * Draws one affine-mapped textured triangle onto a 2D Canvas with subtle
 * 0.75px bleed expansion so adjacent quads blend with zero seam gaps.
 */
function drawTexturedTriangle(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x0: number,
  y0: number,
  u0: number,
  v0: number,
  x1: number,
  y1: number,
  u1: number,
  v1: number,
  x2: number,
  y2: number,
  u2: number,
  v2: number,
): void {
  const denom = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0)
  if (Math.abs(denom) < 1e-4) return

  const a = ((x1 - x0) * (v2 - v0) - (x2 - x0) * (v1 - v0)) / denom
  const b = ((y1 - y0) * (v2 - v0) - (y2 - y0) * (v1 - v0)) / denom
  const c = ((u1 - u0) * (x2 - x0) - (u2 - u0) * (x1 - x0)) / denom
  const d = ((u1 - u0) * (y2 - y0) - (u2 - u0) * (y1 - y0)) / denom
  const e = x0 - a * u0 - c * v0
  const f = y0 - b * u0 - d * v0

  const cx = (x0 + x1 + x2) / 3
  const cy = (y0 + y1 + y2) / 3
  const pad = 0.75
  const expand = (px: number, py: number): [number, number] => {
    const dx = px - cx
    const dy = py - cy
    const len = Math.hypot(dx, dy) || 1
    return [px + (dx / len) * pad, py + (dy / len) * pad]
  }
  const [ex0, ey0] = expand(x0, y0)
  const [ex1, ey1] = expand(x1, y1)
  const [ex2, ey2] = expand(x2, y2)

  ctx.save()
  ctx.beginPath()
  ctx.moveTo(ex0, ey0)
  ctx.lineTo(ex1, ey1)
  ctx.lineTo(ex2, ey2)
  ctx.closePath()
  ctx.clip()
  ctx.transform(a, b, c, d, e, f)
  ctx.drawImage(img, 0, 0)
  ctx.restore()
}

/**
 * Renders the deformed Verlet triangle mesh to an HTML5 2D Canvas,
 * and optionally draws the live Spine 2D wireframe + pinned/dynamic vertices overlay!
 */
export function renderVerletMeshToCanvas(
  canvas: HTMLCanvasElement,
  mesh: VerletMeshState,
  img: HTMLImageElement,
  showWireframe = false,
  highlightActive = false,
): void {
  if (!img.complete || img.naturalWidth === 0) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const scaleX = canvas.width / LAVERNE_CANVAS_SIZE
  const scaleY = canvas.height / LAVERNE_CANVAS_SIZE

  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0)

  const { cols, rows } = mesh.spec
  const stride = cols + 1
  const verts = mesh.vertices

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i00 = r * stride + c
      const i10 = i00 + 1
      const i01 = i00 + stride
      const i11 = i01 + 1

      const tl = verts[i00]
      const tr = verts[i10]
      const bl = verts[i01]
      const br = verts[i11]

      drawTexturedTriangle(
        ctx,
        img,
        tl.x,
        tl.y,
        tl.u,
        tl.v,
        tr.x,
        tr.y,
        tr.u,
        tr.v,
        bl.x,
        bl.y,
        bl.u,
        bl.v,
      )
      drawTexturedTriangle(
        ctx,
        img,
        tr.x,
        tr.y,
        tr.u,
        tr.v,
        br.x,
        br.y,
        br.u,
        br.v,
        bl.x,
        bl.y,
        bl.u,
        bl.v,
      )
    }
  }

  // Optional Spine 2D live wireframe & vertex visualizer (toggled from Rig Calibrator)
  if (showWireframe) {
    ctx.save()
    ctx.lineWidth = highlightActive ? 2.6 : 1.8
    ctx.strokeStyle = highlightActive ? 'rgba(30, 242, 50, 0.95)' : 'rgba(56, 217, 255, 0.78)'

    ctx.beginPath()
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const idx = r * stride + c
        const v = verts[idx]
        if (c < cols) {
          const right = verts[idx + 1]
          ctx.moveTo(v.x, v.y)
          ctx.lineTo(right.x, right.y)
        }
        if (r < rows) {
          const down = verts[idx + stride]
          ctx.moveTo(v.x, v.y)
          ctx.lineTo(down.x, down.y)
        }
        if (r < rows && c < cols) {
          const diag = verts[idx + stride + 1]
          ctx.moveTo(v.x, v.y)
          ctx.lineTo(diag.x, diag.y)
        }
      }
    }
    ctx.stroke()

    // Draw vertices: Red squares = pinned collar/head anchors, Yellow circles = live Verlet nodes
    for (let i = 0; i < verts.length; i++) {
      const v = verts[i]
      if (v.pinned) {
        ctx.fillStyle = '#FF3B47'
        ctx.fillRect(v.x - 4.5, v.y - 4.5, 9, 9)
      } else {
        ctx.beginPath()
        ctx.arc(v.x, v.y, highlightActive ? 4.2 : 3.2, 0, Math.PI * 2)
        ctx.fillStyle = '#F4F39E'
        ctx.fill()
      }
    }
    ctx.restore()
  }
}
