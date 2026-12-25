import React from 'react'
import { useLanguage } from '../context/LanguageContext'
import './language-picker.css'

export default function LanguagePicker({ id, testId }) {
  const { language, setLanguage, t } = useLanguage()
  return (
    <label className="wes-language">
      <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5" />
        <ellipse cx="12" cy="12" rx="4" ry="9.5" />
        <path d="M3 12h18" />
      </svg>
      <select id={id} aria-label={t('profile.languageLabel')} data-testid={testId}
        value={language} onChange={event => setLanguage(event.target.value)}>
        <option lang="en" value="en">English</option>
        <option lang="te" value="te">తెలుగు</option>
        <option lang="hi" value="hi">हिन्दी</option>
      </select>
    </label>
  )
}
