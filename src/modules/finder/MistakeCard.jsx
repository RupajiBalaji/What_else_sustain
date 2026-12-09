import React from 'react'
import { getStrings } from './strings'
import {
  pickLang,
  renderTextWithFigure,
  isMistakePlayable,
} from './helpers'

function EffortBadge({ effort, str }) {
  const label =
    effort === 'low'
      ? str.effortLow
      : effort === 'high'
        ? str.effortHigh
        : str.effortMedium
  return <span className="f-badge f-badge-green">{label}</span>
}

export default function MistakeCard({
  mistake,
  level,
  becauseLabels = [],
  language = 'en',
  onSeeIt,
  onEvent,
  HeadingTag = 'h3',
}) {
  const str = getStrings(language)
  const playable = isMistakePlayable(mistake)

  const handleSeeItClick = () => {
    if (!playable) return
    onEvent?.('see_it_happen_clicked', { mistakeId: mistake.id })
    onSeeIt?.(mistake.id)
  }

  return (
    <article
      className="f-mistake-card"
      data-testid={`finder-mistake-card-${mistake.id}`}
    >
      <div className="f-card-head">
        <HeadingTag className="f-h2" style={{ margin: 0 }}>
          {pickLang(mistake.title, language)}
        </HeadingTag>
        {level && (
          <span
            data-testid={`finder-level-${mistake.id}`}
            className={`f-badge ${level === 'likely' ? 'f-badge-likely' : 'f-badge-possible'}`}
          >
            {level === 'likely' ? str.likelyGroup : str.possibleGroup}
          </span>
        )}
      </div>

      <p className="f-muted">{pickLang(mistake.summary, language)}</p>

      {becauseLabels.length > 0 && (
        <div className="f-because" data-testid={`finder-because-${mistake.id}`}>
          <strong>{str.becausePrefix}</strong> {becauseLabels.join(' · ')}
        </div>
      )}

      <div>
        <div style={{ fontSize: '0.82rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--f-text-muted)', marginBottom: '8px' }}>
          {str.whatHappensTitle}
        </div>
        <ul className="f-list">
          {(mistake.whatHappens || []).map((item, idx) => {
            const rendered = renderTextWithFigure(item.text, item.figure, language)
            return (
              <li key={idx}>
                <span>{rendered.text}</span>
                {rendered.basisText && (
                  <span className="f-basis-note">({rendered.basisText})</span>
                )}
              </li>
            )
          })}
        </ul>
      </div>

      <div>
        <div style={{ fontSize: '0.82rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--f-text-muted)', marginBottom: '8px' }}>
          {str.alternativesTitle}
        </div>
        <div className="f-alts-grid">
          {(mistake.alternatives || []).map((alt) => {
            const costDisp = alt.cost ? renderTextWithFigure({ en: '{{fig}}' }, alt.cost, language) : null
            return (
              <div key={alt.id} className="f-alt-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <strong style={{ color: '#ffffff' }}>{pickLang(alt.title, language)}</strong>
                  <EffortBadge effort={alt.effort} str={str} />
                </div>
                {costDisp && (
                  <div style={{ color: 'var(--f-amber)', fontWeight: 700 }}>
                    {costDisp.text} {costDisp.basisText ? `(${costDisp.basisText})` : ''}
                  </div>
                )}
                <p className="f-muted" style={{ fontSize: '0.82rem' }}>
                  {pickLang(alt.note, language)}
                </p>
              </div>
            )
          })}
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
        {playable ? (
          <button
            type="button"
            data-testid={`finder-see-it-${mistake.id}`}
            className="f-btn f-btn-primary"
            onClick={handleSeeItClick}
          >
            {str.seeItHappen}
          </button>
        ) : (
          <button
            type="button"
            aria-disabled="true"
            data-testid={`finder-coming-soon-${mistake.id}`}
            className="f-btn f-btn-secondary"
            onClick={(e) => e.preventDefault()}
          >
            {str.simComingSoon}
          </button>
        )}
      </div>
    </article>
  )
}
