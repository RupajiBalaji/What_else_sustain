import { createPortal } from 'react-dom'
import { useMemo, useState } from 'react'
import { X, House, Wheat, Map } from 'lucide-react'
import FarmDialog from '../../components/FarmDialog'
import { useLanguage } from '../../context/LanguageContext'
import { futureMethods, futureYears, projectVillage } from '../config/futures.js'
import FutureLandscape from './FutureLandscape'
import { farmText } from './farmText'
import { futureText } from './futureText'
import './village-futures.css'

const money = n => (n < 0 ? '−' : '') + '₹' + Math.abs(n).toLocaleString('en-IN')
const views = [['village', Map], ['health', House], ['soil', Wheat]]

function Trend({ paths, year }) {
  const values = paths.flatMap(path => path.map(p => p.net))
  const low = Math.min(...values)
  const high = Math.max(...values)
  const y = n => 7 + 66 * (high - n) / (high - low || 1)
  return <svg viewBox="0 0 420 96" aria-hidden="true" className="future-trend">
    <path stroke="#63767e" d={'M12 '+y(0)+'h396'} />
    <path stroke="#97aab2" strokeDasharray="3 3" d={'M'+(12+year*19.8)+' 4v72'} />
    {paths.map((path, index) => <g key={index} className={index ? 'future-good' : 'future-fire'}>
      <polyline stroke="currentColor" strokeWidth="2.5" fill="none" strokeDasharray={index ? undefined : '5 3'}
        points={path.map(p => [12+p.year*19.8,y(p.net)].join(',')).join(' ')} />
      <circle cx={12+year*19.8} cy={y(path[year].net)} r="4.5" fill="currentColor" stroke="#13252c" />
    </g>)}
    {[0,5,10,15,20].map(n => <text key={n} x={12+n*19.8} y="93" fill="#dbe9ea" textAnchor="middle" fontSize="13">{n}</text>)}
  </svg>
}

export default function VillageFutures({ start, acres, crmSubsidyMode, initialMethod, onClose }) {
  const { language } = useLanguage()
  const text = futureText[language]
  const names = farmText[language]
  const [method, setMethod] = useState(futureMethods.includes(initialMethod) ? initialMethod : 'mulch')
  const [year, setYear] = useState(5)
  const [focus, setFocus] = useState('village')
  const model = useMemo(() => projectVillage({ start, acres, method, crmSubsidyMode }),
    [start, acres, method, crmSubsidyMode])
  const left = model.burn[year]
  const right = model.alternate[year]
  const rows = ['soil','health','net','cash','cover','clear']
  const diff = right.net - left.net
  return createPortal(<FarmDialog className="futures" onClose={onClose} aria-labelledby="future-title" data-testid="village-futures">
    <header>
      <h2 id="future-title">{text.title}</h2>
      <button type="button" aria-label={text.close} onClick={onClose}><X size={20} aria-hidden="true"/></button>
    </header>
    <div className="future-body">
      <p className="future-source">{start ? text.current : text.baseline} · {model.acres} {text.size}</p>
      <label className="future-method">{text.action}
        <select data-testid="future-method" value={method} onChange={e => setMethod(e.target.value)}>
          {futureMethods.map(m => <option key={m} value={m}>{names[m][0]}</option>)}
        </select>
      </label>
      <fieldset>
        <legend>{text.years}</legend>
        <div className="future-times">{futureYears.map(n => <button key={n} type="button"
          data-testid={'future-year-'+n} aria-pressed={year === n} onClick={() => setYear(n)}>
          {n === 0 ? text.start : '+' + n}
        </button>)}</div>
      </fieldset>
      <div className="future-pair">
        {['burn',method].map((m,i) => <figure key={m} className={i ? 'future-good' : 'future-fire'}>
          <figcaption>{names[m][0]}</figcaption>
          <FutureLandscape point={i ? right : left} method={m} focus={focus} />
        </figure>)}
      </div>
      <div className="future-views">{views.map(([key,Icon],i) =>
        <button type="button" key={key} aria-pressed={key === focus} data-testid={'future-focus-'+key}
          onClick={() => setFocus(key)}><Icon size={16} aria-hidden="true"/>{text.views[i]}</button>)}</div>
      <div className="future-delta" role="status" data-testid="future-difference">
        <span>{text.difference} · {year === 0 ? text.start : '+' + year}</span>
        <strong>{diff > 0 ? '+' : ''}{money(diff)}</strong>
      </div>
      <p>{text.note}</p>
      <table>
        <thead><tr><th scope="col" className="future-fire">{names.burn[0]}</th>
          <td aria-hidden="true"/><th scope="col" className="future-good">{names[method][0]}</th></tr></thead>
        <tbody>{rows.map(key => {
          const cell = (point,style) => {
            const value = key === 'clear' ? point.unburned : point[key]
            const score = key === 'soil' || key === 'health'
            return <td className={style} data-value={value}>
              {key === 'net' || key === 'cash' ? money(value) : score ? value + '/100' : value}
              {score && <i><b style={{width:value+'%'}} /></i>}
            </td>
          }
          return <tr key={key} data-testid={'future-'+key} className={key === focus ? 'future-selected' : ''}>
            {cell(left,'future-fire')}<th scope="row">{text[key]}</th>{cell(right,'future-good')}
          </tr>
        })}</tbody>
      </table>
      <div className="future-chart">
        <strong>{text.trend} · ₹</strong>
        <Trend paths={[model.burn,model.alternate]} year={year}/>
        <div className="future-legend"><span className="future-fire">┄ {names.burn[0]}<br/>{money(left.net)}</span>
          <span className="future-good">━ {names[method][0]}<br/>{money(right.net)}</span></div>
        <label>{text.years}<output>{year === 0 ? text.start : '+' + year}</output>
          <input type="range" data-testid="future-scrubber" min="0" max="20" value={year}
            aria-label={text.years} onChange={e => setYear(Number(e.target.value))}/>
        </label>
      </div>
      <details><summary>{text.rules}</summary><p>{text.explain}</p>
        <p>{text.subsidy} · {model.discount}%</p><p>{text.limits}</p></details>
    </div>
  </FarmDialog>, document.body)
}
