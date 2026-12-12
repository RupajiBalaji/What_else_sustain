import React from 'react'
import { getSimArt } from './simArt'

function renderShapes(shapes = []) {
  return shapes.map((shape, idx) => {
    const Tag = shape.tag
    return <Tag key={idx} {...shape.attrs} />
  })
}

export default function MiniSimScene({
  simId,
  phase = 'situation',
  isHarmful = false,
  reducedMotion = false,
  caption,
  modelCaption,
}) {
  const art = getSimArt(simId)
  const showAfter = phase !== 'situation'
  const animKind = !showAfter || reducedMotion ? 'none' : isHarmful ? art.animHarmful : art.animAlt
  const animClass =
    animKind === 'rise'
      ? 'ms-anim-rise'
      : animKind === 'flow'
        ? 'ms-anim-flow'
        : animKind === 'glow'
          ? 'ms-anim-glow'
          : animKind === 'grow'
            ? 'ms-anim-grow'
            : animKind === 'calm'
              ? 'ms-anim-calm'
              : ''

  return (
    <div className="ms-stage-card" data-testid="minisim-scene" data-anim={animKind}>
      <div className="ms-svg-wrap">
        <svg viewBox="0 0 640 240" role="img" aria-label={caption}>
          <rect width="640" height="240" fill="#10161e" />
          <g data-testid="minisim-art-before">{renderShapes(art.before)}</g>
          {showAfter && (
            <g className={animClass} data-testid="minisim-art-after">
              {renderShapes(isHarmful ? art.afterHarmful : art.afterAlt)}
            </g>
          )}
        </svg>
      </div>
      <p className="ms-scene-caption" aria-live="polite">
        {caption}
      </p>
      <p className="ms-model-caption" data-testid="minisim-model-caption">
        {modelCaption}
      </p>
    </div>
  )
}
