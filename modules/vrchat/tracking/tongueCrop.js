// modules/vrchat/tracking/tongueCrop.js
// Where the tongue model's 256x256 picture comes from: the face, turned so the eyes are
// level, cut out with a margin and stretched to a square. Ported from FoxyFace (Apache-2.0,
// MediaPipeTongueImageProcessing.py). Used by the tracker window and by the tests.

;(function (root) {
  const SIZE = 256
  const EYE_A = 33; const EYE_B = 263 // outer eye corners in MediaPipe's face mesh

  // landmarks: [{ x, y }] in 0..1 · returns canvas.setTransform() values, or null
  function tongueCrop (landmarks, width, height) {
    const a = landmarks && landmarks[EYE_A]; const b = landmarks && landmarks[EYE_B]
    if (!a || !b || !(width > 0) || !(height > 0)) return null
    const angle = Math.atan2((b.y - a.y) * height, (b.x - a.x) * width)
    const cos = Math.cos(angle); const sin = Math.sin(angle)
    let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity
    for (const p of landmarks) {
      const x = p.x * width * cos + p.y * height * sin
      const y = -p.x * width * sin + p.y * height * cos
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
    // FoxyFace adds 64 camera pixels; as a share of the face it also works close up and far away.
    const margin = (x1 - x0) * 0.2
    x0 -= margin; y0 -= margin; x1 += margin; y1 += margin
    if (!(x1 - x0 >= 1) || !(y1 - y0 >= 1)) return null
    const sx = SIZE / (x1 - x0); const sy = SIZE / (y1 - y0)
    return { a: cos * sx, b: -sin * sy, c: sin * sx, d: cos * sy, e: -x0 * sx, f: -y0 * sy }
  }

  const api = { SIZE, tongueCrop }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.KnTongueCrop = api
})(typeof globalThis !== 'undefined' ? globalThis : this)
