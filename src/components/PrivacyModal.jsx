import { useLayoutEffect, useRef, useState } from 'react'
import { useLanguage } from '../context/LanguageContext'
import { safeStorage } from '../utils/safeStorage'
import { clearDrafts } from '../app/navigation'
import './privacy.css'

const notices = {
  en: {
    title: 'Privacy and session data',
    profile: 'This browser saves your profile. Depending on your role, the server may receive your role, age group, place type, state, crop, farm size, class code and nickname. The form omits the nickname for players under 13.',
    play: 'A session ID links your choices, rewinds and quiz results. Teachers can see class results. Google Gemini may receive advisor questions, farm settings, season and recent game choices. Leave personal details out of questions and nicknames.',
    scope: 'Deletion requests removal of this session’s profile, events and quiz attempts on the server. It resets the profile, class code and farm setup here even when offline. Other saved game progress remains.',
    remove: 'Delete session data', confirm: 'Confirm deletion and reset', close: 'Close',
    busy: 'Deleting…', done: 'Server deletion confirmed.', local: 'Local profile reset.',
    failed: 'Server deletion unconfirmed. Your session ID was kept for retry.',
    missing: 'No session ID found. No server request sent.', blocked: 'Local reset could not be verified.', retry: 'Retry server deletion'
  },
  hi: {
    title: 'गोपनीयता और सत्र का डेटा',
    profile: 'प्रोफ़ाइल इस ब्राउज़र में रहती है। आपकी भूमिका के अनुसार भूमिका, आयु वर्ग, जगह का प्रकार, राज्य, फसल, खेत का आकार, कक्षा कोड और उपनाम सर्वर पर भेजे जा सकते हैं। 13 वर्ष से कम उम्र के लिए फ़ॉर्म उपनाम नहीं पूछता।',
    play: 'सत्र आईडी आपके विकल्प, दोबारा प्रयास और प्रश्नों के नतीजे जोड़ती है। शिक्षक कक्षा के नतीजे देख सकते हैं। सलाहकार के सवाल सर्वर पर जा सकते हैं। सवाल या उपनाम में निजी जानकारी न दें। Google Gemini को सवाल, खेत की सेटिंग, मौसम और हाल के खेल के फैसले भेजे जा सकते हैं।',
    scope: 'इस सत्र की प्रोफ़ाइल, गतिविधियाँ और प्रश्नों के प्रयास सर्वर से हटाने का अनुरोध जाएगा। ऑफ़लाइन भी इस ब्राउज़र की प्रोफ़ाइल, कक्षा कोड और खेत की सेटिंग हटेंगी। खेल की बाकी प्रगति रहेगी।',
    remove: 'सत्र का डेटा हटाएँ', confirm: 'हटाने और रीसेट की पुष्टि करें', close: 'बंद करें',
    busy: 'हटाया जा रहा है…', done: 'सर्वर ने हटाने की पुष्टि की।', local: 'स्थानीय प्रोफ़ाइल हट गई।',
    failed: 'सर्वर से पुष्टि नहीं मिली। फिर कोशिश करने के लिए सत्र आईडी रखी गई है।',
    missing: 'सत्र आईडी नहीं मिली। सर्वर को अनुरोध नहीं भेजा।', blocked: 'स्थानीय रीसेट की पुष्टि नहीं हुई।', retry: 'सर्वर पर फिर कोशिश करें'
  },
  te: {
    title: 'గోప్యత మరియు సెషన్ వివరాలు',
    profile: 'మీ ప్రొఫైల్ ఈ బ్రౌజర్‌లో ఉంటుంది. మీ పాత్రను బట్టి పాత్ర, వయసు వర్గం, ప్రాంతం రకం, రాష్ట్రం, పంట, పొలం విస్తీర్ణం, తరగతి కోడ్, మారుపేరు సర్వర్‌కు వెళ్లవచ్చు. 13 ఏళ్లలోపు వారికి ఫారంలో మారుపేరు అడగము.',
    play: 'మీ ఎంపికలు, మళ్లీ చేసిన ప్రయత్నాలు, ప్రశ్నల ఫలితాలు సెషన్ ఐడీతో అనుసంధానమవుతాయి. ఉపాధ్యాయులు తరగతి ఫలితాలు చూడగలరు. సలహాదారుకు అడిగే ప్రశ్నలు సర్వర్‌కు వెళ్లవచ్చు. ప్రశ్నల్లో, మారుపేరులో వ్యక్తిగత వివరాలు ఇవ్వకండి. ప్రశ్నలు, పొలం సెట్టింగ్‌లు, సీజన్, ఆటలో ఇటీవలి నిర్ణయాలు Google Geminiకి పంపవచ్చు.',
    scope: 'ఈ సెషన్ ప్రొఫైల్, కార్యకలాపాలు, ప్రశ్నల ప్రయత్నాలను తొలగించమని సర్వర్‌కు అభ్యర్థన వెళ్తుంది. ఆఫ్‌లైన్‌లో కూడా ఈ బ్రౌజర్‌లో ప్రొఫైల్, తరగతి కోడ్, పొలం సెట్టింగులు తొలగుతాయి. ఆటలో మిగతా పురోగతి ఉంటుంది.',
    remove: 'సెషన్ డేటా తొలగించండి', confirm: 'తొలగింపు, రీసెట్ నిర్ధారించండి', close: 'మూసివేయండి',
    busy: 'తొలగిస్తున్నాం…', done: 'తొలగింపును సర్వర్ నిర్ధారించింది.', local: 'స్థానిక ప్రొఫైల్ తొలగింది.',
    failed: 'సర్వర్ నిర్ధారణ రాలేదు. మళ్లీ ప్రయత్నించడానికి సెషన్ ఐడీ ఉంచాం.',
    missing: 'సెషన్ ఐడీ లేదు. సర్వర్‌కు అభ్యర్థన పంపలేదు.', blocked: 'స్థానిక రీసెట్ నిర్ధారణ కాలేదు.', retry: 'సర్వర్‌లో మళ్లీ ప్రయత్నించండి'
  }
}

export function PrivacyModal({ onClose }) {
  const { language } = useLanguage()
  const copy = notices[language]
  const dialog = useRef(null)
  const [status, setStatus] = useState('remove')
  const [reset, setReset] = useState(null)
  useLayoutEffect(() => {
    const el = dialog.current
    el.showModal()
    return () => el.close()
  }, [])

  const close = () => {
    if (status === 'busy') return
    if (reset) window.location.replace('/')
    else onClose()
  }

  async function remove() {
    if (status === 'remove') return setStatus('confirm')
    setStatus('busy')
    const sid = safeStorage.getItem('wes_session_id')
    let result = 'missing'
    if (sid) {
      result = 'failed'
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 10000)
      try {
        const response = await fetch('/api/sessions/' + encodeURIComponent(sid), {
          method: 'DELETE', signal: controller.signal
        })
        if (response.ok && (await response.json()).status === 'deleted') result = 'done'
      } catch {
        // Keep the ID available if offline or the server response was incomplete.
      } finally {
        clearTimeout(timer)
      }
    }
    const keys = ['wes_user_profile', 'wes_student_class_code', 'wes_farm_config']
    if (result === 'done') keys.push('wes_session_id')
    keys.forEach(key => safeStorage.removeItem(key))
    clearDrafts()
    try {
      setReset(keys.every(key => localStorage.getItem(key) === null) ? 'local' : 'blocked')
    } catch {
      setReset('blocked')
    }
    setStatus(result)
  }

  return (
    <dialog className="wes-privacy" ref={dialog} aria-labelledby="privacy-title"
      onCancel={e => { e.preventDefault(); close() }}>
      <h2 id="privacy-title">{copy.title}</h2>
      <p>{copy.profile}</p>
      <p>{copy.play}</p>
      <p>{copy.scope}</p>
      <div role="status">{reset && <strong>{copy[reset]} {copy[status]}</strong>}</div>
      <footer>
        <button type="button" disabled={status === 'busy'} onClick={close}>{copy.close}</button>
        {!['done','missing'].includes(status) && (
          <button type="button" data-testid="privacy-delete-data-button" disabled={status === 'busy'} onClick={remove}>
            {copy[status === 'failed' ? 'retry' : status]}
          </button>
        )}
      </footer>
    </dialog>
  )
}

export default PrivacyModal
