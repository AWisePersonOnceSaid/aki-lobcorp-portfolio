export const MAX_COMMENT_IMAGE_WIDTH = 480
export const MAX_COMMENT_GIF_BYTES = Math.round(1.5 * 1024 * 1024) // 1.5 MB
export const MAX_COMMENT_RAW_IMAGE_BYTES = 12 * 1024 * 1024 // 12 MB raw upload guard before downscaling

export interface PreparedCommentMedia {
  blob: Blob
  extension: string
  contentType: string
  fileNameBase: string
}

/**
 * Validates a direct image/GIF URL pasted by a visitor.
 * Only permits standard http(s) URLs (rejects javascript: / data: injection).
 */
export function validateDirectMediaUrl(rawUrl: string): { ok: boolean; url?: string; error?: string } {
  const trimmed = rawUrl.trim()
  if (!trimmed) return { ok: true, url: undefined }
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, error: 'Image URL must start with https:// or http://' }
    }
    return { ok: true, url: parsed.toString() }
  } catch {
    return { ok: false, error: 'Please paste a valid image or GIF URL (starting with https://).' }
  }
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('Could not decode image file. Please try another PNG, JPG, WebP, or GIF.'))
    }
    img.src = objectUrl
  })
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality)
  })
}

/**
 * Client-side comment attachment optimizer:
 * - Animated GIFs: kept intact as GIF, strictly capped at 1.5 MB.
 * - Static images (PNG/JPG/WebP): auto-downscaled to max 480px wide and encoded
 *   as compact WebP (or JPEG fallback) so comment attachments stay ultra-lightweight.
 */
export async function prepareCommentMediaFile(file: File): Promise<PreparedCommentMedia> {
  const isGif = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif')
  const baseName =
    file.name
      .replace(/\.[^/.]+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '_')
      .slice(0, 32) || 'comment_img'

  if (!file.type.startsWith('image/') && !isGif) {
    throw new Error('Only PNG, JPG, WebP, or GIF files can be attached.')
  }

  if (isGif) {
    if (file.size > MAX_COMMENT_GIF_BYTES) {
      const mb = (file.size / (1024 * 1024)).toFixed(2)
      throw new Error(`GIF is ${mb} MB — please keep GIF attachments under 1.5 MB.`)
    }
    return {
      blob: file,
      extension: 'gif',
      contentType: 'image/gif',
      fileNameBase: baseName,
    }
  }

  if (file.size > MAX_COMMENT_RAW_IMAGE_BYTES) {
    throw new Error('Image file is too large (max 12 MB before downscaling).')
  }

  const img = await loadImageElement(file)
  const srcW = img.naturalWidth || img.width
  const srcH = img.naturalHeight || img.height
  if (!srcW || !srcH) {
    throw new Error('Invalid image dimensions.')
  }

  const scale = srcW > MAX_COMMENT_IMAGE_WIDTH ? MAX_COMMENT_IMAGE_WIDTH / srcW : 1
  const outW = Math.max(1, Math.round(srcW * scale))
  const outH = Math.max(1, Math.round(srcH * scale))

  const canvas = document.createElement('canvas')
  canvas.width = outW
  canvas.height = outH
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable for image optimization.')
  }

  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, outW, outH)

  // Prefer crisp compact WebP; fall back to JPEG if browser cannot encode WebP
  const webpBlob = await canvasToBlob(canvas, 'image/webp', 0.8)
  if (webpBlob && webpBlob.type === 'image/webp' && webpBlob.size > 0) {
    return {
      blob: webpBlob,
      extension: 'webp',
      contentType: 'image/webp',
      fileNameBase: baseName,
    }
  }

  // Fill white background before JPEG fallback for transparent PNGs
  ctx.globalCompositeOperation = 'destination-over'
  ctx.fillStyle = '#0A0A0A'
  ctx.fillRect(0, 0, outW, outH)

  const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', 0.82)
  if (!jpegBlob) {
    throw new Error('Failed to encode compressed comment image.')
  }

  return {
    blob: jpegBlob,
    extension: 'jpg',
    contentType: 'image/jpeg',
    fileNameBase: baseName,
  }
}
