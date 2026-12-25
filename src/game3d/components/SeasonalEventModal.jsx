import { CloudRain, Sun, Wind, Haze, SunMedium } from 'lucide-react'
import { useLanguage } from '../../context/LanguageContext'
import { useGame3D } from '../context/Game3DContext'
import { eventResponse, previewResponse, villageReaction } from '../config/seasonLife'
import { lifeText } from './lifeText'
import './season-life.css'

const symbols = { rain: CloudRain, gale: Wind, heat: Sun, haze: Haze, clear: SunMedium }

export function VillageVoice({ method }) {
  const { conditions, persistentState, farmConfig, crmSubsidyMode } = useGame3D()
  const { language } = useLanguage()
  const copy = lifeText[language]
  const talk = villageReaction(persistentState, method, farmConfig, crmSubsidyMode)
  const Icon = symbols[conditions.sky]
  return <aside className="village-voice" data-testid="village-voice" data-line={talk.line}>
    <strong>{copy.people[talk.speaker]}</strong>
    <span><Icon size={16} aria-hidden="true"/> {copy.sky[conditions.sky]}</span>
    <p>{copy[talk.line]}{talk.shortfall ? ' ₹' + talk.shortfall.toLocaleString('en-IN') : ''}</p>
  </aside>
}

function impact(changes, copy) {
  return changes.map(([field, amount]) => copy.stats[field] + ' ' + (amount > 0 ? '+' : '−') +
    (field === 'money' ? '₹' : '') + Math.abs(amount).toLocaleString('en-IN')).join(' · ') || copy.same
}

// Embedded in the report so leaving the season never requires a second decision.
export default function SeasonalEventCard() {
  const { conditions, answerVillage, persistentState } = useGame3D()
  const { language } = useLanguage()
  const copy = lifeText[language]
  const { event, sky } = conditions
  const Icon = symbols[sky]
  const response = eventResponse(persistentState)
  const [question, a, b] = copy[event.visualCue]
  return <section className="village-news" data-testid="seasonal-event-card" data-event={event.id}>
    <strong><Icon size={19} aria-hidden="true"/> {copy.heading} · {copy.sky[sky]}</strong>
    {response ? <div role="status" data-testid="season-response" tabIndex={-1}>
      <p>{copy.done} · {response.key === 'optionA' ? a : b}</p>
      <b>{impact(response.changes, copy)}</b>
    </div> : <>
      <p>{question}</p>
      <small>{copy.estimate}</small>
      {['optionA','optionB'].map((key, i) => {
        const preview = previewResponse(persistentState, key)
        return <button type="button" key={key} disabled={!preview.affordable}
          data-testid={'season-' + key} onClick={() => answerVillage(key)}>
          {i ? b : a}
          <small>{preview.affordable ? impact(preview.changes, copy) :
            copy.unavailable + ' · ₹' + preview.cost}</small>
        </button>
      })}
    </>}
  </section>
}
