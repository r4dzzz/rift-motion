// Font fitting and final drawing use the same CSS and spacing rules.
export function applyType(ctx, spec) {
  const family = spec.family ?? 'sans-serif'
  const size = spec.size ?? 48
  const spacing = spec.letterSpacing ?? 0
  if (!(Number.isFinite(size) && size > 0 && Number.isFinite(spacing)))
    throw Error('Expected positive size and finite letterSpacing in pixels')
  const css = [spec.style, spec.weight, spec.stretch, size + 'px', JSON.stringify(family)]
  ctx.font = spec.font ?? css.filter(Boolean).join(' ')
  ctx.letterSpacing = spacing + 'px'
  ctx.textAlign = spec.align ?? 'center'
  ctx.textBaseline = spec.baseline ?? 'middle'
}

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

// Preserve timed pauses while fitting a different number of visible characters.
// Keep the final word complete even if the replacement is longer than the source.
export function replaceText(spec, text) {
  const length = (value) => [...segmenter.segment(value.replaceAll('\n', ''))].length
  const original = spec.revealLength ?? (spec.text && length(spec.text))
  if (!original || !spec.keys?.some((k) => k.characters != null)) return { ...spec, text }
  if (!Number.isInteger(original) || original < 1) throw Error('Expected a positive revealLength')
  const count = length(text)
  const keys = spec.keys.map((k) =>
    k.characters == null
      ? k
      : {
          ...k,
          characters: Math.round(Math.max(0, Math.min(1, k.characters / original)) * count),
        },
  )
  return { ...spec, text, keys }
}

export function drawText(ctx, spec) {
  applyType(ctx, spec)
  const lines = spec.text.split('\n')
  const leading = spec.lineHeight ?? (spec.size ?? 48) * 1.2
  // Reveal a whole grapheme at a time. Keep the complete line's left edge fixed.
  let remaining = spec.characters == null ? Infinity : Math.max(0, Math.floor(spec.characters))
  for (const [row, line] of lines.entries()) {
    let visible = line
    if (Number.isFinite(remaining)) {
      const chars = [...segmenter.segment(line)]
      visible = line.slice(0, chars[remaining]?.index ?? line.length)
      remaining = Math.max(0, remaining - chars.length)
    }
    if (!visible) continue
    const align = ctx.textAlign
    const factor = align === 'center' ? 0.5 : ['right', 'end'].includes(align) ? 1 : 0
    const offset =
      visible === line ? 0 : factor * (ctx.measureText(visible).width - ctx.measureText(line).width)
    const y = row * leading
    if (spec.stroke && spec.strokeWidth > 0) {
      ctx.strokeStyle = spec.stroke
      ctx.lineWidth = spec.strokeWidth
      ctx.lineJoin = 'round'
      ctx.strokeText(visible, offset, y)
    }
    ctx.fillText(visible, offset, y)
  }
}
