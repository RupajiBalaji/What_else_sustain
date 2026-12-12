import React from 'react'
import { summarizeMistakeEvents } from './summarize'
import './insights.css'

const LABELS = {
  en: {
    heading: 'Simulation insights by mistake',
    empty: 'No data yet',
    mistake: 'Mistake',
    started: 'Started',
    choices: 'Choices',
    whatElse: 'What else',
    compared: 'Compared',
    pledged: 'Pledged',
  },
  te: {
    heading: 'పొరపాటు వారీగా సిమ్యులేషన్ వివరాలు',
    empty: 'ఇంకా డేటా లేదు',
    mistake: 'పొరపాటు',
    started: 'ప్రారంభం',
    choices: 'ఎంపికలు',
    whatElse: 'మరి ఏమిటి',
    compared: 'పోలికలు',
    pledged: 'ప్రతిజ్ఞలు',
  },
  hi: {
    heading: 'गलती के अनुसार सिमुलेशन विवरण',
    empty: 'अभी कोई डेटा नहीं है',
    mistake: 'गलती',
    started: 'शुरू',
    choices: 'विकल्प',
    whatElse: 'और क्या',
    compared: 'तुलना',
    pledged: 'संकल्प',
  },
}

export default function InsightsPanel({ data, language = 'en' }) {
  const ui = LABELS[language] || LABELS.en
  const rows = summarizeMistakeEvents(data?.by_mistake)

  return (
    <section className="in-root" data-testid="insights-panel">
      <h2 className="in-title">{ui.heading}</h2>
      {rows.length === 0 ? (
        <p className="in-empty" data-testid="insights-empty">
          {ui.empty}
        </p>
      ) : (
        <div className="in-table-wrap">
          <table className="in-table">
            <thead>
              <tr>
                <th>{ui.mistake}</th>
                <th>{ui.started}</th>
                <th>{ui.choices}</th>
                <th>{ui.whatElse}</th>
                <th>{ui.compared}</th>
                <th>{ui.pledged}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.mistakeId}>
                  <td>{r.mistakeId}</td>
                  <td>{r.started}</td>
                  <td>{r.choices}</td>
                  <td>{r.whatElse}</td>
                  <td>{r.compared}</td>
                  <td>{r.pledged}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
