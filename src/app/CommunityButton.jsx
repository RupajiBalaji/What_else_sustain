import { lazy, Suspense, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '../context/LanguageContext'

const Community = lazy(() => import('./Community'))
const titles = {en:'Community challenges', hi:'सामुदायिक चुनौतियाँ', te:'సామూహిక సవాళ్లు'}

export default function CommunityButton(props) {
  const [open, setOpen] = useState(false)
  const { language } = useLanguage()
  return <>
    <button className="l1-btn l1-btn-secondary" type="button" data-testid="open-community"
      aria-haspopup="dialog" onClick={() => setOpen(true)}>{titles[language]} ↗</button>
    {open && createPortal(<Suspense fallback={null}>
      <Community {...props} title={titles[language]} onClose={() => setOpen(false)} />
    </Suspense>, document.body)}
  </>
}
