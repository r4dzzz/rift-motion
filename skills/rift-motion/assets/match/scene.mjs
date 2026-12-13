// Use layers.json, custom drawing, or both. Source coordinates are displayed pixels.
// See timing.json for every shot, observed frame time and audio onset.
import { loadLayers, read } from './motion.mjs'

const specs = read('layers.json')
const paint = await loadLayers(specs)

export function draw(ctx, state) {
  if (!specs.length)
    throw Error('Add layers.json entries or replace this guard with your own scene drawing first.')
  paint(ctx, state)
}
