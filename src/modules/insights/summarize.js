/**
 * Pure aggregation display helpers for InsightsPanel.
 * No React, no personal data.
 */

export function summarizeMistakeEvents(byMistake) {
  if (!byMistake || typeof byMistake !== 'object') return []
  return Object.entries(byMistake)
    .map(([mistakeId, counts]) => {
      const c = counts && typeof counts === 'object' ? counts : {}
      const started = Number(c.sim_started || 0) + Number(c.minisim_started || 0)
      const choices = Number(c.sim_choice || 0) + Number(c.choice_made || 0)
      const whatElse = Number(c.sim_whatelse || 0)
      const compared = Number(c.sim_compare || 0) + Number(c.compare_opened || 0)
      const pledged = Number(c.sim_pledge || 0)
      return {
        mistakeId,
        started,
        choices,
        whatElse,
        compared,
        pledged,
      }
    })
    .sort((a, b) => b.started - a.started || a.mistakeId.localeCompare(b.mistakeId))
}
