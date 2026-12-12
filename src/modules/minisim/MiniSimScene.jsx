import React from 'react'

function SceneBackground({ preset }) {
  switch (preset) {
    case 'kitchen':
      return (
        <g>
          <rect width="640" height="240" fill="#131922" />
          <rect x="0" y="168" width="640" height="72" fill="#1c2430" />
          <rect x="48" y="116" width="220" height="54" rx="6" fill="#232d3b" stroke="#344256" strokeWidth="2" />
          <rect x="330" y="42" width="120" height="74" rx="6" fill="#19222d" stroke="#344256" strokeWidth="2" />
          <line x1="390" y1="42" x2="390" y2="116" stroke="#344256" strokeWidth="2" />
          <rect x="490" y="106" width="84" height="64" rx="6" fill="#283342" />
        </g>
      )
    case 'bathroom_tap':
      return (
        <g>
          <rect width="640" height="240" fill="#111821" />
          <rect x="0" y="168" width="640" height="72" fill="#19232f" />
          <rect x="180" y="110" width="280" height="58" rx="10" fill="#222e3d" stroke="#37485e" strokeWidth="2" />
          <path d="M310 64 L310 92 Q310 108 326 108 L342 108" fill="none" stroke="#9fb0c4" strokeWidth="8" strokeLinecap="round" />
        </g>
      )
    case 'living_room':
      return (
        <g>
          <rect width="640" height="240" fill="#121720" />
          <rect x="0" y="172" width="640" height="68" fill="#1b222e" />
          <rect x="96" y="70" width="190" height="102" rx="8" fill="#1b2633" stroke="#39495e" strokeWidth="3" />
          <rect x="350" y="122" width="170" height="50" rx="6" fill="#263140" />
          <rect x="370" y="152" width="120" height="16" rx="4" fill="#324054" />
        </g>
      )
    case 'bin_area':
      return (
        <g>
          <rect width="640" height="240" fill="#10151d" />
          <rect x="0" y="172" width="640" height="68" fill="#1b222b" />
          <rect x="150" y="104" width="76" height="68" rx="6" fill="#2b3847" stroke="#45586e" strokeWidth="2" />
          <rect x="276" y="104" width="76" height="68" rx="6" fill="#243a31" stroke="#68c179" strokeWidth="2" />
          <rect x="402" y="104" width="76" height="68" rx="6" fill="#25303d" stroke="#e09f3e" strokeWidth="2" />
        </g>
      )
    case 'yard_street':
    default:
      return (
        <g>
          <rect width="640" height="240" fill="#111720" />
          <rect x="0" y="170" width="640" height="70" fill="#1d252f" />
          <rect x="0" y="196" width="640" height="44" fill="#242c37" />
          <polygon points="84,170 112,96 140,170" fill="#264334" />
          <rect x="108" y="156" width="8" height="16" fill="#4f3e2d" />
          <rect x="470" y="108" width="64" height="62" rx="6" fill="#273240" stroke="#3e4d60" strokeWidth="2" />
        </g>
      )
  }
}

function EffectOverlay({ effect, isHarmful }) {
  if (!effect) return null
  const accent = isHarmful ? '#d96b52' : '#68c179'

  switch (effect) {
    case 'smoke_rise':
      return (
        <g className="ms-anim-effect">
          <circle cx="320" cy="140" r="24" fill="#6f6763" opacity="0.7" />
          <circle cx="338" cy="108" r="30" fill="#5b5450" opacity="0.65" />
          <circle cx="305" cy="76" r="26" fill="#4a4441" opacity="0.55" />
          <polygon points="300,170 320,136 340,170" fill="#e09f3e" />
        </g>
      )
    case 'drip':
    case 'flow':
      return (
        <g className="ms-anim-effect">
          <path d="M342 114 L342 158" stroke="#62b6cb" strokeWidth={effect === 'flow' ? '10' : '4'} strokeLinecap="round" />
          <circle cx="342" cy="162" r={effect === 'flow' ? '14' : '6'} fill="#62b6cb" opacity="0.75" />
        </g>
      )
    case 'tap_close':
      return (
        <g>
          <circle cx="326" cy="96" r="14" fill="none" stroke="#68c179" strokeWidth="3" />
          <path d="M318 96 L324 102 L334 90" fill="none" stroke="#68c179" strokeWidth="3" strokeLinecap="round" />
        </g>
      )
    case 'standby_glow':
    case 'glow_on':
      return (
        <g className="ms-anim-effect">
          <circle cx="430" cy="158" r="8" fill="#e09f3e" />
          <circle cx="430" cy="158" r="18" fill="#e09f3e" opacity="0.25" />
        </g>
      )
    case 'plug_pull':
      return (
        <g>
          <rect x="405" y="144" width="50" height="22" rx="6" fill="#17241d" stroke="#68c179" strokeWidth="2" />
          <path d="M420 155 L428 161 L440 149" fill="none" stroke="#68c179" strokeWidth="3" strokeLinecap="round" />
        </g>
      )
    case 'bottle_stack':
      return (
        <g className="ms-anim-effect">
          <rect x="440" y="138" width="18" height="32" rx="4" fill="#d96b52" opacity="0.85" />
          <rect x="462" y="128" width="18" height="42" rx="4" fill="#e09f3e" opacity="0.85" />
          <rect x="484" y="142" width="18" height="28" rx="4" fill="#d96b52" opacity="0.75" />
        </g>
      )
    case 'bottle_refill':
      return (
        <g className="ms-anim-effect">
          <rect x="306" y="114" width="28" height="54" rx="8" fill="#2a4638" stroke="#68c179" strokeWidth="3" />
          <rect x="312" y="102" width="16" height="10" rx="3" fill="#68c179" />
          <path d="M314 142 L320 148 L328 134" fill="none" stroke="#68c179" strokeWidth="3" strokeLinecap="round" />
        </g>
      )
    case 'bin_mixed_pile':
    case 'bin_fill':
    case 'food_waste_pile':
      return (
        <g className="ms-anim-effect">
          <ellipse cx="320" cy="166" rx="66" ry="18" fill={accent} opacity="0.35" />
          <polygon points="276,166 320,122 364,166" fill={accent} opacity="0.8" />
        </g>
      )
    case 'bin_sorted':
    case 'bag_reuse':
    case 'compost_heap':
    case 'sprout':
      return (
        <g className="ms-anim-effect">
          <circle cx="314" cy="144" r="24" fill="#172a20" stroke="#68c179" strokeWidth="2.5" />
          <path d="M314 156 L314 134 M314 144 Q326 132 332 140 M314 142 Q302 130 296 138" fill="none" stroke="#68c179" strokeWidth="3" strokeLinecap="round" />
        </g>
      )
    case 'battery_leak':
      return (
        <g className="ms-anim-effect">
          <rect x="292" y="132" width="56" height="32" rx="6" fill="#3b2622" stroke="#d96b52" strokeWidth="2.5" />
          <ellipse cx="320" cy="172" rx="44" ry="8" fill="#d96b52" opacity="0.5" />
        </g>
      )
    case 'leaf_curl':
    default:
      return (
        <g className="ms-anim-effect">
          <circle cx="320" cy="136" r="20" fill={accent} opacity="0.65" />
        </g>
      )
  }
}

export default function MiniSimScene({ preset, effect, isHarmful, caption, modelCaption }) {
  return (
    <div className="ms-stage-card" data-testid="minisim-scene">
      <div className="ms-svg-wrap">
        <svg viewBox="0 0 640 240" role="img" aria-label={caption}>
          <SceneBackground preset={preset} />
          <EffectOverlay effect={effect} isHarmful={isHarmful} />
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
