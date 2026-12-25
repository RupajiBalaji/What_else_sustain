import React, { useEffect } from 'react'
import { getMistake } from '../../content/index.js'
import { getStrings } from './strings'
import MistakeCard from './MistakeCard'
import './finder.css'

export default function MistakeDetail({
  mistakeId,
  language = 'en',
  onSeeIt,
  onBack, navigation,
  onEvent,
}) {
  const str = getStrings(language)
  const mistake = getMistake(mistakeId)

  useEffect(() => {
    if (mistake) {
      onEvent?.('mistake_viewed', { mistakeId: mistake.id })
    }
  }, [mistake, onEvent])

  return (
    <div className="f-root" data-testid="finder-mistake-detail">
      <div className="f-container">
        <div className="f-topbar">
          {navigation}
          <button
            type="button"
            data-testid="finder-detail-back"
            className="f-btn f-btn-secondary"
            onClick={onBack}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
            <span>{str.back}</span>
          </button>
        </div>

        <main>
          {mistake ? (
            <MistakeCard
              mistake={mistake}
              language={language}
              onSeeIt={onSeeIt}
              onEvent={onEvent}
              HeadingTag="h1"
            />
          ) : (
            <div className="f-card">
              <h1 className="f-h1">{str.notFound}</h1>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
