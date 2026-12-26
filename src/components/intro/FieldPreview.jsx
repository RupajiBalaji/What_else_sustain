import React, { useState } from 'react'
import { HERO_SCREENSHOTS } from './landingConfig'
import { useLanguage } from '../../context/LanguageContext'

const copy = {
  en: ['After the rice harvest', 'Straw covers your field. What will you do?', 'Burn it', 'Sow through it',
    'Smoke drifts towards nearby homes. The soil loses nutrients.',
    'A tractor pulls a Happy Seeder. It plants wheat through the straw, leaving a cover that helps the soil hold water.',
    'Rewind', 'Game model, not a measurement'],
  te: ['వరి కోత తర్వాత', 'పొలంలో గడ్డి మిగిలింది. మీరేం చేస్తారు?', 'కాల్చండి', 'గడ్డిలోనే విత్తండి',
    'పొగ ఊరిలోని ఇళ్ల వైపు వెళ్తుంది. నేలలో పోషకాలు తగ్గుతాయి.',
    'ట్రాక్టర్‌కు అమర్చిన హ్యాపీ సీడర్ గడ్డిని తీయకుండానే గోధుమ విత్తనాలు వేస్తుంది. గడ్డి నేలలో తేమను నిలుపుతుంది.',
    'మళ్లీ ఎంచుకోండి', 'ఇది ఆటలోని నమూనా, నిజమైన కొలత కాదు'],
  hi: ['धान की कटाई के बाद', 'खेत में पराली बची है। आप क्या करेंगे?', 'जलाएँ', 'पराली में ही बोएँ',
    'धुआँ पास के घरों तक जाता है। मिट्टी में पोषक तत्व घटते हैं।',
    'ट्रैक्टर से जुड़ा हैप्पी सीडर पराली हटाए बिना गेहूँ बोता है। पराली मिट्टी में नमी बनाए रखती है।',
    'फिर से चुनें', 'यह खेल का मॉडल है, वास्तविक माप नहीं']
}

export default function FieldPreview() {
  const { language, t } = useLanguage()
  const [result, choose] = useState(0)
  const words = copy[language]
  const shot = HERO_SCREENSHOTS[result === 1 ? 0 : 2]
  return <section id="field-choice" className="field-preview" aria-label={words[0]}>
    <img loading="lazy" key={result} src={result ? shot.src : '/intro/hero.webp'} alt={result ? t(shot.altKey) : ''} />
    <div>
      <h2 className="l1-h2">{words[0]}</h2>
      <p aria-live="polite" data-testid="preview-result">{words[result ? result + 3 : 1]}</p>
      <div className="field-controls">
        <button type="button" data-testid="preview-burn" aria-pressed={result === 1} onClick={() => choose(1)}>{words[2]}</button>
        <button type="button" data-testid="preview-seed" aria-pressed={result === 2} onClick={() => choose(2)}>{words[3]}</button>
        {result !== 0 && <button type="button" data-testid="preview-reset" onClick={() => choose(0)}>{words[6]}</button>}
      </div>
      <small>{words[7]}</small>
    </div>
  </section>
}
