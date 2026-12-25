import guide from '../../backend/app/services/farm_guidance.json' with { type: 'json' }

export function nextSeasonQuestion(query) {
  return guide.next.some(word => query.toLowerCase().includes(word))
}

export function recommendation({ state, crop = 'paddy', acres = 5, choices = [] }, lang = 'en') {
  const recent = choices.filter(c => c === 'burn' || Object.hasOwn(guide.action, c)).slice(-3)
  const wheat = crop.toLowerCase() === 'wheat'
  let reason = wheat ? 'wheat' : acres <= 2 ? 'small' : 'regional'
  const regional = Object.hasOwn(guide.regions, state) ? guide.regions[state] : 'mulch'
  const preferred = reason === 'regional' ? regional : 'mulch'
  const order = [preferred, 'mulch', 'compost', 'bale_sell']
  if (!wheat) order.push('happy_seeder')
  let choice = order.find(c => !recent.includes(c)) || preferred
  if (choice !== preferred) reason = 'new'
  if (recent.slice(-2).join(',') === 'burn,burn') {
    reason = 'burn'
    choice = 'mulch'
  }
  const language = ['en', 'te', 'hi'].includes(lang) ? lang : 'en'
  return {
    choice, hint: guide.hints[choice],
    text: guide.reason[reason][language] + ' ' + guide.action[choice][language]
  }
}
