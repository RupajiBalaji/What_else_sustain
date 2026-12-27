const labels = {
  en: ['Pass', 'sown'],
  hi: ['चक्कर', 'बुवाई पूरी'],
  te: ['విడత', 'విత్తడం పూర్తయింది']
}

export default function SeederStatus({ coverage, language }) {
  const [passLabel, sown] = labels[language] || labels.en
  const { pass, total, percent } = coverage
  return <div data-testid="seeder-status" style={{ color: '#ade9ae', fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
    {passLabel} {pass}/{total} · {percent}% {sown}
  </div>
}
