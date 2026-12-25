import { lazy, Suspense, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '../context/LanguageContext'

const Passport = lazy(() => import('./Passport'))
const titles = { en: 'Sustainability Passport', hi: 'पर्यावरण पासपोर्ट', te: 'పర్యావరణ పాస్‌పోర్ట్' }

export default function PassportButton(props) {
  const [open, setOpen] = useState(false)
  const { language } = useLanguage()
  return <>
    <button type="button" aria-haspopup="dialog" data-testid="open-passport"
      style={{ background: '#282519', color: '#ffda91', border: '1px solid #876934', borderRadius: 14,
        minHeight: 44, padding: '9px 16px', font: 'inherit', fontWeight: 600, cursor: 'pointer', maxWidth: '100%' }}
      onClick={() => setOpen(true)}>
      {titles[language]} <span aria-hidden="true">↗</span>
    </button>
    {open && createPortal(<Suspense fallback={null}>
      <Passport {...props} title={titles[language]} onClose={() => setOpen(false)} />
    </Suspense>, document.body)}
  </>
}
