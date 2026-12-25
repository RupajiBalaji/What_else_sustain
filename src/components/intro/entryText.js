const names = {
  'Uttar Pradesh': ['ఉత్తర ప్రదేశ్', 'उत्तर प्रदेश'], paddy: ['వరి','धान'], wheat: ['గోధుమ','गेहूँ'],
  'Andhra Pradesh': ['ఆంధ్రప్రదేశ్', 'आंध्र प्रदेश'], Telangana: ['తెలంగాణ', 'तेलंगाना'],
  Punjab: ['పంజాబ్', 'पंजाब'], Haryana: ['హర్యానా', 'हरियाणा'], Other: ['ఇతర', 'अन्य'],
  'Paddy (Rice)': ['వరి', 'धान'], Paddy: ['వరి', 'धान'], Wheat: ['గోధుమ', 'गेहूँ'],
  Cotton: ['పత్తి', 'कपास'], Sugarcane: ['చెరకు', 'गन्ना'], City: ['నగరం', 'शहर'],
  Town: ['పట్టణం', 'कस्बा'], Village: ['గ్రామం', 'गाँव'], 'Under 13': ['13 ఏళ్ల లోపు', '13 साल से कम']
}

export function displayName(value, lang) {
  return names[value]?.[{ te: 0, hi: 1 }[lang]] ?? value
}

export const entryText = {
  en: {
    welcome: 'Try an everyday choice, see what happens and go back to try a better way.',
    menu: 'Menu', role: 'Pick the role closest to your daily life. You can change it later.',
    mini: 'Everyday activities', open: 'Explore activities', about: 'Try short activities about food, water, energy and waste.',
    quick: 'Quick Play in 3D', full: 'Play a full season', choose: 'Start with the straw decision or grow a crop from sowing to harvest.',
    pledges: 'Pledges', tip: 'You can rewind and try another choice.', start: 'Continue'
  },
  te: {
    welcome: 'రోజూ చేసే పనుల్లో ఒకదాన్ని ఎంచుకోండి. ఫలితం చూడండి. వెనక్కి వెళ్లి మరో మార్గం ప్రయత్నించండి.',
    menu: 'మెనూ', role: 'మీ రోజువారీ జీవితానికి దగ్గరగా ఉన్న పాత్రను ఎంచుకోండి. తర్వాత మార్చుకోవచ్చు.',
    mini: 'రోజువారీ పనులు', open: 'పనులు చూడండి', about: 'ఆహారం, నీరు, విద్యుత్, వ్యర్థాల గురించి చిన్న ఆటలు ఆడండి.',
    quick: 'వెంటనే 3Dలో ఆడండి', full: 'పంట కాలం మొత్తం ఆడండి', choose: 'కోత తర్వాత గడ్డితో ఏం చేయాలో ఎంచుకోండి లేదా విత్తనం నుంచి కోత వరకు పంట పండించండి.',
    pledges: 'ప్రతిజ్ఞలు', tip: 'వెనక్కి వెళ్లి మరో మార్గం ప్రయత్నించవచ్చు.', start: 'కొనసాగించండి'
  },
  hi: {
    welcome: 'रोज़ का एक काम चुनें, उसका असर देखें और वापस जाकर दूसरा तरीका आज़माएँ।',
    menu: 'मेन्यू', role: 'अपने रोज़मर्रा के जीवन से मिलती भूमिका चुनें। इसे बाद में बदल सकते हैं।',
    mini: 'रोज़मर्रा के काम', open: 'गतिविधियाँ देखें', about: 'भोजन, पानी, बिजली और कचरे से जुड़े छोटे खेल आज़माएँ।',
    quick: 'अभी 3D में खेलें', full: 'पूरा मौसम खेलें', choose: 'कटाई के बाद पराली का फैसला लें या बुआई से कटाई तक फसल उगाएँ।',
    pledges: 'संकल्प', tip: 'आप वापस जाकर दूसरा विकल्प आज़मा सकते हैं।', start: 'आगे बढ़ें'
  }
}

const formMessages = {
  acres: ['1 నుంచి 500 మధ్య ఎకరాలు నమోదు చేయండి.', '1 से 500 के बीच एकड़ दर्ज करें।'],
  nickname: ['మారుపేరు 2 నుంచి 20 అక్షరాలు ఉండాలి.', 'उपनाम 2 से 20 अक्षरों का होना चाहिए।'],
  consent: ['కొనసాగడానికి గోప్యతా నోటీసును అంగీకరించండి.', 'आगे बढ़ने के लिए गोपनीयता सूचना स्वीकार करें।'],
  submit: ['వివరాలు సేవ్ కాలేదు. మళ్లీ ప్రయత్నించండి.', 'जानकारी सेव नहीं हुई। फिर कोशिश करें।'],
  role: ['మీ పాత్రను ఎంచుకోండి.', 'अपनी भूमिका चुनें।']
}

export function formMessage(errors, key, lang) {
  return formMessages[key]?.[{te: 0, hi: 1}[lang]] ?? errors[key]
}
