import { getRecommendedAreas } from '../../core/roles.js'
import { getQuestions, getMistakes, getSim, hasSim, formatFigureDisplay } from '../../content/index.js'

export function pickLang(localized, language = 'en') {
  if (!localized) return ''
  if (typeof localized === 'string') return localized
  return localized[language] || localized.en || ''
}

/**
 * Returns questions filtered by role and ordered by core/roles recommendedArea.
 */
export function getQuestionsForRole(role, allQuestions = getQuestions()) {
  const areaOrder = getRecommendedAreas(role)
  const rankMap = new Map(areaOrder.map((area, idx) => [area, idx]))
  const filtered = allQuestions.filter((q) => !role || !Array.isArray(q.roles) || q.roles.includes(role))

  return [...filtered].sort((a, b) => {
    const rA = rankMap.get(a.area) ?? 99
    const rB = rankMap.get(b.area) ?? 99
    if (rA !== rB) return rA - rB
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
  })
}

/**
 * Looks up selected option labels for "Because you said: ...".
 */
export function getSelectedOptionLabels(becauseQuestionIds = [], answers = {}, allQuestions = getQuestions(), language = 'en') {
  const qById = new Map(allQuestions.map((q) => [q.id, q]))
  const labels = []

  for (const qId of becauseQuestionIds) {
    const q = qById.get(qId)
    if (!q) continue
    const rawAns = answers[qId]
    const selectedIds = Array.isArray(rawAns) ? rawAns : rawAns ? [rawAns] : []
    for (const opt of q.options || []) {
      if (selectedIds.includes(opt.id)) {
        labels.push(pickLang(opt.label, language))
      }
    }
  }
  return labels
}

/**
 * Formats localized text containing {{fig}} with its Figure display metadata.
 */
export function renderTextWithFigure(localizedText, figure, language = 'en') {
  const raw = pickLang(localizedText, language)
  const display = formatFigureDisplay(figure)
  if (!display) {
    return {
      text: raw.replace('{{fig}}', '').trim(),
      basisText: null,
    }
  }
  const text = raw.includes('{{fig}}')
    ? raw.replace('{{fig}}', display.valueText)
    : `${raw} (${display.valueText})`
  const basisText =
    display.basisLabel === 'sourced'
      ? display.sourceTitle
      : display.basisLabel

  return { text, basisText }
}

export function isMistakePlayable(mistake) {
  if (!mistake?.simulation) return false
  if (mistake.simulation.tier === '3d') return true
  if (mistake.simulation.tier === 'mini' || mistake.simulation.tier === 'card') {
    return Boolean(getSim(mistake.simulation.ref) || hasSim(mistake.simulation.ref || mistake.id))
  }
  return false
}

export function getMistakesForRoleOrAll(role, allMistakes = getMistakes()) {
  if (!role) return allMistakes
  const matching = allMistakes.filter((m) => Array.isArray(m.roles) && m.roles.includes(role))
  return matching.length > 0 ? matching : allMistakes
}
