import VillageFutures from './VillageFutures'
import { futureText } from './futureText'
import { futureMethods as methods } from '../config/futures.js'
import { useLayoutEffect, useRef, useState } from 'react'
import { useLanguage } from '../../context/LanguageContext'
import { useGame3D } from '../context/Game3DContext'
import { computeChoiceFinancials } from '../config/economy'
import { formatSignedRupees } from '../../utils/formatCurrency'
import { sound } from '../../game/soundManager'
import MethodScene from './MethodScene'
import { farmText } from './farmText'
import './farm-choice.css'

const words = {
  en: ['Compare choices', 'Compare burning with', 'Slide to compare the fields', 'Net change', 'Try another alternative', 'Keep this choice', 'Close'],
  te: ['ఎంపికలను పోల్చండి', 'కాల్చడంతో పోల్చడానికి ఎంచుకోండి', 'పొలాలను పోల్చడానికి జరపండి', 'నికర మార్పు', 'మరో మార్గం ప్రయత్నించండి', 'ఈ ఎంపికను ఉంచండి', 'మూసివేయండి'],
  hi: ['विकल्पों की तुलना करें', 'जलाने से इसकी तुलना करें', 'खेतों की तुलना के लिए खिसकाएँ', 'शुद्ध बदलाव', 'दूसरा विकल्प आज़माएँ', 'यही विकल्प रखें', 'बंद करें']
}


export default function ComparisonSliderModal() {
  const { language } = useLanguage()
  const { showComparison, setShowComparison, triggerRewind, setShowPledgeModal,
    activeAlternative, persistentState, decisionStart, farmConfig, crmSubsidyMode } = useGame3D()
  const [explore, setExplore] = useState(false)
  const [position, move] = useState(50)
  const [other, select] = useState(methods[0])
  const dialog = useRef(null)
  useLayoutEffect(() => {
    if (!showComparison) return
    const node = dialog.current
    setExplore(false)
    move(50)
    select(methods.includes(activeAlternative) ? activeAlternative : methods[0])
    node.showModal()
    return () => node.close()
  }, [showComparison, activeAlternative])
  if (!showComparison) return null
  const text = farmText[language]
  const [title, compare, slide, net, retry, keep, close] = words[language]
  const acres = Number(farmConfig?.acres) || 5
  const totals = id => computeChoiceFinancials(id, { acres, seasonIndex:persistentState?.seasonIndex || 1, crmSubsidyMode })
  const difference = totals(other).decisionRevenue - totals('burn').decisionRevenue
  function finish(action) {
    sound.initAudio()
    sound.playTap()
    setShowComparison(false)
    action()
  }
  return <dialog className="field-compare" ref={dialog} data-testid="comparison-slider-modal"
    onCancel={() => setShowComparison(false)} aria-labelledby="compare-title">
    <header><h2 id="compare-title">{title}</h2>
      <button onClick={() => setShowComparison(false)}>{close}</button>
    </header>
    <label>{compare}
      <select value={other} onChange={e => select(e.target.value)}>
        {methods.map(id => <option key={id} value={id}>{text[id][0]}</option>)}
      </select>
    </label>
    <div className="method-split">
      <MethodScene method={other} label={text[other][0]} />
      <div style={{clipPath:'inset(0 ' + (100-position) + '% 0 0)'}}>
        <MethodScene method="burn" label={text.burn[0]} />
      </div>
      <i style={{left:position+'%'}} />
    </div>
    <label>{slide}
      <input type="range" min="0" max="100" value={position} onChange={e => move(Number(e.target.value))} />
    </label>
    <p style={{background:'#20332e',padding:12,borderRadius:10,margin:'8px 0'}} aria-live="polite">
      {text[other][0]} · {{en:'Net difference vs burning',te:'కాల్చడంతో పోలిస్తే నికర తేడా',hi:'जलाने की तुलना में शुद्ध अंतर'}[language]}
      {' '}({acres} {{en:'acres',te:'ఎకరాలు',hi:'एकड़'}[language]}){' '}
      <strong data-testid="comparison-difference">{formatSignedRupees(difference)}</strong>
    </p>
    <small>{text.model} · {text.total}</small>
    <div className="method-columns">
      {['burn', other].map(id => {
        const financials = totals(id)
        return <section key={id}>
          <h3>{text[id][0]}</h3>
          <dl>{[[text.cost, financials.upfrontCost],[net, financials.decisionRevenue]].map(([label,n]) =>
            <div key={label}><dt>{label}</dt><dd>{label === net ? formatSignedRupees(n) : '₹' + n.toLocaleString('en-IN')}</dd></div>)}</dl>
          <p>{text[id][1]}</p>
        </section>
      })}
    </div>
    <button type="button" data-testid="compare-futures" aria-haspopup="dialog"
      style={{ width: '100%', marginBottom: 12, color: '#99e9bc', background: '#18372e' }}
      onClick={() => setExplore(true)}>{futureText[language].title} →</button>
    {explore && <VillageFutures start={decisionStart || persistentState} acres={farmConfig?.acres}
      crmSubsidyMode={crmSubsidyMode} initialMethod={other} onClose={() => setExplore(false)} />}
    <footer>
      <button data-testid="comparison-try-another-button" onClick={() => finish(triggerRewind)}>{retry}</button>
      {other === activeAlternative && <button data-testid="comparison-keep-choice-button"
        onClick={() => finish(() => setShowPledgeModal(true))}>{keep}</button>}
    </footer>
  </dialog>
}
