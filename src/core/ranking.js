/**
 * Normalizes answers into a Map<questionId, string[]> of selected option IDs.
 * Supports either { [questionId]: optionId | optionId[] } or [{ questionId, optionId | optionIds }].
 */
function normalizeAnswers(answers) {
  const map = new Map()
  if (!answers) return map

  if (Array.isArray(answers)) {
    for (const entry of answers) {
      if (!entry || !entry.questionId) continue
      const ids = Array.isArray(entry.optionIds)
        ? entry.optionIds
        : entry.optionId
          ? [entry.optionId]
          : []
      map.set(entry.questionId, ids)
    }
    return map
  }

  if (typeof answers === 'object') {
    for (const [questionId, val] of Object.entries(answers)) {
      if (Array.isArray(val)) {
        map.set(questionId, val)
      } else if (typeof val === 'string' && val.length > 0) {
        map.set(questionId, [val])
      }
    }
  }
  return map
}

/**
 * Deterministic role-aware finding ranking without arbitrary severity numbers.
 *
 * Returns Finding[]: { mistakeId, level: 'likely' | 'possible', becauseQuestionIds: string[] }
 * Sorted by:
 *   1. count of 'likely' flags desc
 *   2. count of 'possible' flags desc
 *   3. editorialPriority asc (1 before 2 before 3)
 *   4. mistakeId asc
 *
 * @param {Record<string, string|string[]>|Array} answers
 * @param {Array} questions
 * @param {Array} mistakes
 * @param {string} role
 * @returns {Array<{ mistakeId: string, level: 'likely'|'possible', becauseQuestionIds: string[] }>}
 */
export function rankFindings(answers, questions = [], mistakes = [], role) {
  const answerMap = normalizeAnswers(answers)
  const mistakesById = new Map()
  for (const m of mistakes) {
    if (!m || !m.id) continue
    if (role && Array.isArray(m.roles) && !m.roles.includes(role)) continue
    mistakesById.set(m.id, m)
  }

  const acc = new Map()

  for (const q of questions) {
    if (!q || !q.id) continue
    if (role && Array.isArray(q.roles) && !q.roles.includes(role)) continue

    const selectedIds = answerMap.get(q.id)
    if (!selectedIds || selectedIds.length === 0) continue

    const selectedSet = new Set(selectedIds)
    // Count each mistake at most ONCE per question; 'likely' beats 'possible' within one question
    const perQuestionBest = new Map()
    for (const opt of q.options || []) {
      if (!opt || !selectedSet.has(opt.id)) continue
      for (const flag of opt.flags || []) {
        if (!flag || !mistakesById.has(flag.mistakeId)) continue
        const prev = perQuestionBest.get(flag.mistakeId)
        if (flag.strength === 'likely' || !prev) {
          perQuestionBest.set(flag.mistakeId, flag.strength === 'likely' ? 'likely' : 'possible')
        }
      }
    }

    for (const [mistakeId, strength] of perQuestionBest.entries()) {
      let entry = acc.get(mistakeId)
      if (!entry) {
        entry = {
          mistakeId,
          likelyCount: 0,
          possibleCount: 0,
          becauseSet: new Set(),
        }
        acc.set(mistakeId, entry)
      }
      if (strength === 'likely') {
        entry.likelyCount += 1
      } else {
        entry.possibleCount += 1
      }
      entry.becauseSet.add(q.id)
    }
  }

  const entries = Array.from(acc.values())
  entries.sort((a, b) => {
    if (b.likelyCount !== a.likelyCount) return b.likelyCount - a.likelyCount
    if (b.possibleCount !== a.possibleCount) return b.possibleCount - a.possibleCount
    const priA = mistakesById.get(a.mistakeId)?.editorialPriority ?? 99
    const priB = mistakesById.get(b.mistakeId)?.editorialPriority ?? 99
    if (priA !== priB) return priA - priB
    return a.mistakeId < b.mistakeId ? -1 : a.mistakeId > b.mistakeId ? 1 : 0
  })

  return entries.map((e) => ({
    mistakeId: e.mistakeId,
    level: e.likelyCount > 0 ? 'likely' : 'possible',
    becauseQuestionIds: Array.from(e.becauseSet),
  }))
}
