/**
 * Pure SVG scene descriptors (5-8 simple shapes per state) for all 9 mini-sims.
 * Qualitative only: zero digits, %, or emoji.
 */

export const SIM_ART = {
  plastic_single_use_bottles: {
    animHarmful: 'grow',
    animAlt: 'calm',
    before: [
      { tag: 'rect', attrs: { x: 0, y: 174, width: 640, height: 66, fill: '#1a222d' } },
      { tag: 'rect', attrs: { x: 110, y: 108, width: 72, height: 66, rx: 6, fill: '#283445', stroke: '#465870', strokeWidth: 2 } },
      { tag: 'rect', attrs: { x: 256, y: 122, width: 22, height: 52, rx: 5, fill: '#355c7d' } },
      { tag: 'rect', attrs: { x: 262, y: 112, width: 10, height: 10, rx: 2, fill: '#62b6cb' } },
      { tag: 'rect', attrs: { x: 420, y: 156, width: 130, height: 24, rx: 6, fill: '#121a22', stroke: '#3a4b60', strokeWidth: 2 } },
      { tag: 'polygon', attrs: { points: '52,174 78,108 104,174', fill: '#244234' } },
    ],
    afterHarmful: [
      { tag: 'rect', attrs: { x: 120, y: 116, width: 18, height: 56, rx: 4, fill: '#d96b52' } },
      { tag: 'rect', attrs: { x: 142, y: 124, width: 18, height: 48, rx: 4, fill: '#e09f3e' } },
      { tag: 'rect', attrs: { x: 432, y: 150, width: 26, height: 14, rx: 3, fill: '#d96b52' } },
      { tag: 'rect', attrs: { x: 468, y: 154, width: 28, height: 12, rx: 3, fill: '#e09f3e' } },
      { tag: 'ellipse', attrs: { cx: 485, cy: 182, rx: 58, ry: 10, fill: '#d96b52', opacity: 0.45 } },
    ],
    afterAlt: [
      { tag: 'rect', attrs: { x: 256, y: 112, width: 26, height: 62, rx: 8, fill: '#284a39', stroke: '#68c179', strokeWidth: 3 } },
      { tag: 'rect', attrs: { x: 263, y: 100, width: 12, height: 10, rx: 3, fill: '#68c179' } },
      { tag: 'path', attrs: { d: 'M430 168 L540 168', stroke: '#62b6cb', strokeWidth: 4, strokeLinecap: 'round' } },
      { tag: 'circle', attrs: { cx: 146, cy: 140, r: 16, fill: '#192f24', stroke: '#68c179', strokeWidth: 2 } },
      { tag: 'path', attrs: { d: 'M139 140 L144 146 L154 134', fill: 'none', stroke: '#68c179', strokeWidth: 3, strokeLinecap: 'round' } },
    ],
  },

  kitchen_food_scraps_bin: {
    animHarmful: 'rise',
    animAlt: 'calm',
    before: [
      { tag: 'rect', attrs: { x: 0, y: 170, width: 640, height: 70, fill: '#1b232e' } },
      { tag: 'rect', attrs: { x: 64, y: 112, width: 200, height: 58, rx: 6, fill: '#253140', stroke: '#3c4d63', strokeWidth: 2 } },
      { tag: 'ellipse', attrs: { cx: 164, cy: 108, rx: 42, ry: 12, fill: '#8a6d3b' } },
      { tag: 'rect', attrs: { x: 340, y: 106, width: 76, height: 64, rx: 6, fill: '#2a3646', stroke: '#485a72', strokeWidth: 2 } },
      { tag: 'rect', attrs: { x: 470, y: 124, width: 92, height: 46, rx: 8, fill: '#1c2b24', stroke: '#3e5e4c', strokeWidth: 2 } },
    ],
    afterHarmful: [
      { tag: 'polygon', attrs: { points: '348,170 378,118 408,170', fill: '#d96b52', opacity: 0.85 } },
      { tag: 'circle', attrs: { cx: 364, cy: 84, r: 4, fill: '#e09f3e' } },
      { tag: 'circle', attrs: { cx: 390, cy: 76, r: 4, fill: '#e09f3e' } },
      { tag: 'circle', attrs: { cx: 378, cy: 62, r: 3, fill: '#f3f5f7' } },
      { tag: 'path', attrs: { d: 'M356 96 Q364 82 356 68 M392 96 Q400 82 392 68', fill: 'none', stroke: '#d96b52', strokeWidth: 2.5, strokeLinecap: 'round' } },
    ],
    afterAlt: [
      { tag: 'rect', attrs: { x: 470, y: 120, width: 92, height: 50, rx: 8, fill: '#20382c', stroke: '#68c179', strokeWidth: 2.5 } },
      { tag: 'ellipse', attrs: { cx: 516, cy: 122, rx: 38, ry: 10, fill: '#4c3824' } },
      { tag: 'path', attrs: { d: 'M516 122 L516 92 M516 104 Q528 92 534 100 M516 102 Q504 90 498 98', fill: 'none', stroke: '#68c179', strokeWidth: 3, strokeLinecap: 'round' } },
      { tag: 'rect', attrs: { x: 340, y: 100, width: 76, height: 6, rx: 3, fill: '#68c179' } },
      { tag: 'circle', attrs: { cx: 378, cy: 138, r: 12, fill: '#192e24', stroke: '#68c179', strokeWidth: 2 } },
    ],
  },

  kitchen_overcooking: {
    animHarmful: 'grow',
    animAlt: 'calm',
    before: [
      { tag: 'rect', attrs: { x: 0, y: 170, width: 640, height: 70, fill: '#1b232e' } },
      { tag: 'rect', attrs: { x: 80, y: 120, width: 480, height: 50, rx: 6, fill: '#242f3e' } },
      { tag: 'rect', attrs: { x: 150, y: 84, width: 94, height: 36, rx: 8, fill: '#39495e', stroke: '#607693', strokeWidth: 2 } },
      { tag: 'ellipse', attrs: { cx: 360, cy: 114, rx: 46, ry: 10, fill: '#334256' } },
      { tag: 'rect', attrs: { x: 460, y: 98, width: 64, height: 72, rx: 6, fill: '#2b3849' } },
    ],
    afterHarmful: [
      { tag: 'ellipse', attrs: { cx: 360, cy: 110, rx: 40, ry: 12, fill: '#e09f3e' } },
      { tag: 'polygon', attrs: { points: '466,170 492,126 518,170', fill: '#d96b52' } },
      { tag: 'circle', attrs: { cx: 180, cy: 66, r: 10, fill: '#d96b52', opacity: 0.7 } },
      { tag: 'circle', attrs: { cx: 204, cy: 56, r: 12, fill: '#e09f3e', opacity: 0.6 } },
      { tag: 'ellipse', attrs: { cx: 492, cy: 174, rx: 44, ry: 8, fill: '#d96b52', opacity: 0.4 } },
    ],
    afterAlt: [
      { tag: 'ellipse', attrs: { cx: 360, cy: 112, rx: 28, ry: 8, fill: '#68c179' } },
      { tag: 'rect', attrs: { x: 468, y: 126, width: 48, height: 34, rx: 6, fill: '#1e362a', stroke: '#68c179', strokeWidth: 2 } },
      { tag: 'circle', attrs: { cx: 196, cy: 102, r: 12, fill: '#1a2f24', stroke: '#68c179', strokeWidth: 2 } },
      { tag: 'path', attrs: { d: 'M190 102 L195 107 L204 97', fill: 'none', stroke: '#68c179', strokeWidth: 2.5, strokeLinecap: 'round' } },
      { tag: 'rect', attrs: { x: 274, y: 96, width: 22, height: 24, rx: 4, fill: '#68c179', opacity: 0.85 } },
    ],
  },

  plastic_bags_mixed: {
    animHarmful: 'grow',
    animAlt: 'calm',
    before: [
      { tag: 'rect', attrs: { x: 0, y: 170, width: 640, height: 70, fill: '#1b222c' } },
      { tag: 'rect', attrs: { x: 88, y: 96, width: 120, height: 74, rx: 6, fill: '#273342' } },
      { tag: 'polygon', attrs: { points: '80,96 148,68 216,96', fill: '#35455a' } },
      { tag: 'rect', attrs: { x: 300, y: 118, width: 68, height: 52, rx: 6, fill: '#2c394b' } },
      { tag: 'rect', attrs: { x: 450, y: 156, width: 116, height: 22, rx: 6, fill: '#111820', stroke: '#3c4e63', strokeWidth: 2 } },
    ],
    afterHarmful: [
      { tag: 'polygon', attrs: { points: '310,164 334,126 358,164', fill: '#d96b52' } },
      { tag: 'polygon', attrs: { points: '396,154 416,132 430,158', fill: '#e09f3e' } },
      { tag: 'ellipse', attrs: { cx: 492, cy: 162, rx: 32, ry: 10, fill: '#d96b52' } },
      { tag: 'ellipse', attrs: { cx: 526, cy: 168, rx: 24, ry: 8, fill: '#e09f3e' } },
      { tag: 'path', attrs: { d: 'M366 144 Q388 130 408 142', fill: 'none', stroke: '#e09f3e', strokeWidth: 2.5, strokeLinecap: 'round' } },
    ],
    afterAlt: [
      { tag: 'rect', attrs: { x: 298, y: 120, width: 52, height: 48, rx: 6, fill: '#213a2e', stroke: '#68c179', strokeWidth: 2.5 } },
      { tag: 'path', attrs: { d: 'M312 120 Q324 98 336 120', fill: 'none', stroke: '#68c179', strokeWidth: 3 } },
      { tag: 'path', attrs: { d: 'M460 167 L556 167', stroke: '#62b6cb', strokeWidth: 4, strokeLinecap: 'round' } },
      { tag: 'circle', attrs: { cx: 410, cy: 140, r: 14, fill: '#192e24', stroke: '#68c179', strokeWidth: 2 } },
      { tag: 'path', attrs: { d: 'M404 140 L409 145 L418 135', fill: 'none', stroke: '#68c179', strokeWidth: 2.5, strokeLinecap: 'round' } },
    ],
  },

  water_running_taps: {
    animHarmful: 'flow',
    animAlt: 'calm',
    before: [
      { tag: 'rect', attrs: { x: 0, y: 170, width: 640, height: 70, fill: '#19222d' } },
      { tag: 'rect', attrs: { x: 190, y: 112, width: 260, height: 58, rx: 10, fill: '#233040', stroke: '#3a4c63', strokeWidth: 2 } },
      { tag: 'path', attrs: { d: 'M300 62 L300 94 Q300 108 316 108 L334 108', fill: 'none', stroke: '#9fb0c4', strokeWidth: 8, strokeLinecap: 'round' } },
      { tag: 'rect', attrs: { x: 288, y: 54, width: 28, height: 10, rx: 4, fill: '#6c8099' } },
      { tag: 'ellipse', attrs: { cx: 334, cy: 162, rx: 26, ry: 6, fill: '#121922' } },
    ],
    afterHarmful: [
      { tag: 'path', attrs: { d: 'M334 114 L334 162', stroke: '#62b6cb', strokeWidth: 10, strokeLinecap: 'round' } },
      { tag: 'ellipse', attrs: { cx: 334, cy: 162, rx: 48, ry: 10, fill: '#62b6cb', opacity: 0.6 } },
      { tag: 'circle', attrs: { cx: 314, cy: 148, r: 5, fill: '#62b6cb' } },
      { tag: 'circle', attrs: { cx: 354, cy: 148, r: 5, fill: '#62b6cb' } },
      { tag: 'rect', attrs: { x: 260, y: 184, width: 148, height: 12, rx: 6, fill: '#d96b52', opacity: 0.7 } },
    ],
    afterAlt: [
      { tag: 'circle', attrs: { cx: 316, cy: 96, r: 16, fill: '#192f24', stroke: '#68c179', strokeWidth: 3 } },
      { tag: 'path', attrs: { d: 'M309 96 L314 102 L324 90', fill: 'none', stroke: '#68c179', strokeWidth: 3, strokeLinecap: 'round' } },
      { tag: 'rect', attrs: { x: 374, y: 126, width: 28, height: 34, rx: 5, fill: '#284a39', stroke: '#68c179', strokeWidth: 2 } },
      { tag: 'rect', attrs: { x: 260, y: 184, width: 148, height: 12, rx: 6, fill: '#68c179', opacity: 0.7 } },
      { tag: 'ellipse', attrs: { cx: 334, cy: 162, rx: 14, ry: 4, fill: '#62b6cb', opacity: 0.45 } },
    ],
  },

  power_standby: {
    animHarmful: 'glow',
    animAlt: 'calm',
    before: [
      { tag: 'rect', attrs: { x: 0, y: 172, width: 640, height: 68, fill: '#1b222e' } },
      { tag: 'rect', attrs: { x: 96, y: 68, width: 192, height: 104, rx: 8, fill: '#1a2431', stroke: '#3a4b61', strokeWidth: 3 } },
      { tag: 'rect', attrs: { x: 344, y: 124, width: 164, height: 48, rx: 6, fill: '#25303f' } },
      { tag: 'rect', attrs: { x: 368, y: 152, width: 112, height: 16, rx: 4, fill: '#313f52' } },
      { tag: 'rect', attrs: { x: 528, y: 118, width: 34, height: 46, rx: 5, fill: '#2a3647', stroke: '#445770', strokeWidth: 2 } },
    ],
    afterHarmful: [
      { tag: 'circle', attrs: { cx: 268, cy: 158, r: 6, fill: '#e09f3e' } },
      { tag: 'circle', attrs: { cx: 268, cy: 158, r: 16, fill: '#e09f3e', opacity: 0.3 } },
      { tag: 'circle', attrs: { cx: 432, cy: 159, r: 7, fill: '#d96b52' } },
      { tag: 'circle', attrs: { cx: 432, cy: 159, r: 18, fill: '#d96b52', opacity: 0.28 } },
      { tag: 'circle', attrs: { cx: 545, cy: 132, r: 8, fill: '#e09f3e', opacity: 0.75 } },
    ],
    afterAlt: [
      { tag: 'rect', attrs: { x: 528, y: 118, width: 34, height: 46, rx: 5, fill: '#192d23', stroke: '#68c179', strokeWidth: 2.5 } },
      { tag: 'rect', attrs: { x: 368, y: 152, width: 112, height: 16, rx: 4, fill: '#1d3629', stroke: '#68c179', strokeWidth: 2 } },
      { tag: 'circle', attrs: { cx: 424, cy: 136, r: 14, fill: '#192e24', stroke: '#68c179', strokeWidth: 2 } },
      { tag: 'path', attrs: { d: 'M417 136 L422 141 L432 130', fill: 'none', stroke: '#68c179', strokeWidth: 2.5, strokeLinecap: 'round' } },
      { tag: 'rect', attrs: { x: 110, y: 82, width: 164, height: 76, rx: 4, fill: '#10161f' } },
    ],
  },

  waste_mixed_wet_dry: {
    animHarmful: 'grow',
    animAlt: 'calm',
    before: [
      { tag: 'rect', attrs: { x: 0, y: 172, width: 640, height: 68, fill: '#1b222b' } },
      { tag: 'rect', attrs: { x: 148, y: 104, width: 78, height: 68, rx: 6, fill: '#2b3847', stroke: '#45586e', strokeWidth: 2 } },
      { tag: 'rect', attrs: { x: 280, y: 104, width: 78, height: 68, rx: 6, fill: '#22382e', stroke: '#68c179', strokeWidth: 2 } },
      { tag: 'rect', attrs: { x: 412, y: 104, width: 78, height: 68, rx: 6, fill: '#25303d', stroke: '#e09f3e', strokeWidth: 2 } },
      { tag: 'ellipse', attrs: { cx: 187, cy: 102, rx: 32, ry: 8, fill: '#3c4d61' } },
    ],
    afterHarmful: [
      { tag: 'polygon', attrs: { points: '150,172 187,114 224,172', fill: '#d96b52', opacity: 0.88 } },
      { tag: 'ellipse', attrs: { cx: 187, cy: 174, rx: 64, ry: 12, fill: '#d96b52', opacity: 0.38 } },
      { tag: 'rect', attrs: { x: 162, y: 132, width: 14, height: 22, rx: 3, fill: '#e09f3e' } },
      { tag: 'circle', attrs: { cx: 196, cy: 136, r: 9, fill: '#8a6d3b' } },
      { tag: 'path', attrs: { d: 'M172 96 Q180 82 172 70 M202 96 Q210 82 202 70', fill: 'none', stroke: '#d96b52', strokeWidth: 2.5, strokeLinecap: 'round' } },
    ],
    afterAlt: [
      { tag: 'rect', attrs: { x: 280, y: 104, width: 78, height: 68, rx: 6, fill: '#1c3a2b', stroke: '#68c179', strokeWidth: 3 } },
      { tag: 'rect', attrs: { x: 412, y: 104, width: 78, height: 68, rx: 6, fill: '#293544', stroke: '#e09f3e', strokeWidth: 3 } },
      { tag: 'circle', attrs: { cx: 319, cy: 136, r: 14, fill: '#152b20', stroke: '#68c179', strokeWidth: 2 } },
      { tag: 'path', attrs: { d: 'M313 136 L318 141 L326 131', fill: 'none', stroke: '#68c179', strokeWidth: 2.5, strokeLinecap: 'round' } },
      { tag: 'rect', attrs: { x: 438, y: 122, width: 26, height: 34, rx: 4, fill: '#e09f3e', opacity: 0.8 } },
    ],
  },

  waste_burning_leaves_garbage: {
    animHarmful: 'rise',
    animAlt: 'calm',
    before: [
      { tag: 'rect', attrs: { x: 0, y: 170, width: 640, height: 70, fill: '#1c242e' } },
      { tag: 'polygon', attrs: { points: '76,170 108,96 140,170', fill: '#264435' } },
      { tag: 'polygon', attrs: { points: '256,170 320,130 384,170', fill: '#8a6d3b' } },
      { tag: 'rect', attrs: { x: 468, y: 108, width: 84, height: 62, rx: 4, fill: '#273342', stroke: '#3e4e63', strokeWidth: 2 } },
      { tag: 'rect', attrs: { x: 492, y: 132, width: 28, height: 22, rx: 2, fill: '#18202b' } },
    ],
    afterHarmful: [
      { tag: 'polygon', attrs: { points: '296,170 320,132 344,170', fill: '#e09f3e' } },
      { tag: 'circle', attrs: { cx: 320, cy: 112, r: 22, fill: '#6c6460', opacity: 0.78 } },
      { tag: 'circle', attrs: { cx: 356, cy: 90, r: 28, fill: '#59524e', opacity: 0.7 } },
      { tag: 'circle', attrs: { cx: 416, cy: 84, r: 26, fill: '#4e4845', opacity: 0.62 } },
      { tag: 'rect', attrs: { x: 492, y: 132, width: 28, height: 22, rx: 2, fill: '#d96b52', opacity: 0.75 } },
    ],
    afterAlt: [
      { tag: 'ellipse', attrs: { cx: 320, cy: 164, rx: 54, ry: 14, fill: '#355342', stroke: '#68c179', strokeWidth: 2 } },
      { tag: 'path', attrs: { d: 'M320 156 L320 124 M320 138 Q332 124 338 134 M320 136 Q308 122 302 132', fill: 'none', stroke: '#68c179', strokeWidth: 3, strokeLinecap: 'round' } },
      { tag: 'rect', attrs: { x: 492, y: 132, width: 28, height: 22, rx: 2, fill: '#68c179', opacity: 0.6 } },
      { tag: 'circle', attrs: { cx: 204, cy: 134, r: 14, fill: '#192e24', stroke: '#68c179', strokeWidth: 2 } },
      { tag: 'path', attrs: { d: 'M198 134 L203 139 L212 129', fill: 'none', stroke: '#68c179', strokeWidth: 2.5, strokeLinecap: 'round' } },
    ],
  },

  waste_ewaste_bin: {
    animHarmful: 'glow',
    animAlt: 'calm',
    before: [
      { tag: 'rect', attrs: { x: 0, y: 172, width: 640, height: 68, fill: '#1b222b' } },
      { tag: 'rect', attrs: { x: 180, y: 108, width: 84, height: 64, rx: 6, fill: '#2a3646', stroke: '#44576e', strokeWidth: 2 } },
      { tag: 'rect', attrs: { x: 316, y: 132, width: 62, height: 34, rx: 6, fill: '#313c4d', stroke: '#60748f', strokeWidth: 2 } },
      { tag: 'rect', attrs: { x: 378, y: 142, width: 8, height: 14, rx: 2, fill: '#9fb0c4' } },
      { tag: 'rect', attrs: { x: 446, y: 112, width: 82, height: 60, rx: 6, fill: '#1d2d26', stroke: '#68c179', strokeWidth: 2 } },
    ],
    afterHarmful: [
      { tag: 'rect', attrs: { x: 196, y: 126, width: 52, height: 28, rx: 5, fill: '#3d2420', stroke: '#d96b52', strokeWidth: 2.5 } },
      { tag: 'ellipse', attrs: { cx: 222, cy: 174, rx: 54, ry: 10, fill: '#d96b52', opacity: 0.52 } },
      { tag: 'circle', attrs: { cx: 222, cy: 112, r: 10, fill: '#e09f3e' } },
      { tag: 'circle', attrs: { cx: 222, cy: 112, r: 20, fill: '#e09f3e', opacity: 0.28 } },
      { tag: 'path', attrs: { d: 'M208 172 L194 188 M236 172 L250 188', stroke: '#d96b52', strokeWidth: 3, strokeLinecap: 'round' } },
    ],
    afterAlt: [
      { tag: 'rect', attrs: { x: 446, y: 112, width: 82, height: 60, rx: 6, fill: '#1e3a2c', stroke: '#68c179', strokeWidth: 3 } },
      { tag: 'rect', attrs: { x: 468, y: 128, width: 38, height: 22, rx: 4, fill: '#2a4f3d', stroke: '#68c179', strokeWidth: 2 } },
      { tag: 'circle', attrs: { cx: 348, cy: 138, r: 14, fill: '#192e24', stroke: '#68c179', strokeWidth: 2 } },
      { tag: 'path', attrs: { d: 'M342 138 L347 143 L356 133', fill: 'none', stroke: '#68c179', strokeWidth: 2.5, strokeLinecap: 'round' } },
      { tag: 'rect', attrs: { x: 196, y: 126, width: 52, height: 28, rx: 5, fill: '#233040', opacity: 0.3 } },
    ],
  },
}

export function getSimArt(simId) {
  return SIM_ART[simId] || SIM_ART.plastic_single_use_bottles
}
