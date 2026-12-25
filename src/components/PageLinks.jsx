import React from 'react'
import LanguagePicker from './LanguagePicker'
import { useLanguage } from '../context/LanguageContext'
import './language-picker.css'

export const links = {
  en: ['Back', 'Home', 'Activities', 'Find my mistakes', 'Farm', 'Loading…', 'Change role'],
  te: ['వెనక్కి', 'మొదటి పేజీ', 'కార్యకలాపాలు', 'నా పొరపాట్లు', 'పొలం', 'లోడ్ అవుతోంది…', 'పాత్ర మార్చండి'],
  hi: ['वापस', 'मुखपृष्ठ', 'गतिविधियाँ', 'मेरी गलतियाँ', 'खेत', 'लोड हो रहा है…', 'भूमिका बदलें']
}

export default function PageLinks({ onBack, onHome, picker = false }) {
  const { language } = useLanguage()
  const labels = links[language]
  return <div className="wes-links">
    {onBack && <button type="button" onClick={onBack} data-testid="page-back">← {labels[0]}</button>}
    {onHome && <button type="button" onClick={onHome} data-testid="page-home">{labels[1]}</button>}
    {picker && <LanguagePicker testId="page-language" />}
  </div>
}
