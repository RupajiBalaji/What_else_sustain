export const AREAS = ['kitchen', 'plastic', 'water_power', 'waste', 'farm']
export const ROLES = ['farmer', 'student', 'homemaker', 'citizen']
export const EFFORTS = ['low', 'medium', 'high']
export const SIM_TIERS = ['3d', 'mini', 'card']
export const MISTAKE_STATUSES = ['draft', 'needs_source', 'reviewed']
export const FLAG_STRENGTHS = ['likely', 'possible']
export const FIGURE_BASES = ['sourced', 'game_estimate']
export const CHOICE_KINDS = ['mistake', 'alternative']
export const LANG_KEYS = ['en', 'te', 'hi']
export const FIGURE_PLACEHOLDER_TOKEN = '{{fig}}'

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
}

function isNonEmptyString(v) {
  return typeof v === 'string' && v.trim().length > 0
}

function isFiniteNumber(v) {
  return typeof v === 'number' && Number.isFinite(v)
}

function countPlaceholders(str) {
  if (typeof str !== 'string') return 0
  return str.split(FIGURE_PLACEHOLDER_TOKEN).length - 1
}

function validateLocalizedString(obj, path, errors, maxPlaceholders = 0) {
  if (!isPlainObject(obj)) {
    errors.push(`${path} must be an object with keys en, te, hi`)
    return
  }
  const counts = {}
  for (const lang of LANG_KEYS) {
    if (!isNonEmptyString(obj[lang])) {
      errors.push(`${path}.${lang} must be a non-empty string`)
      counts[lang] = 0
    } else {
      const count = countPlaceholders(obj[lang])
      counts[lang] = count
      if (count > maxPlaceholders) {
        errors.push(
          maxPlaceholders === 0
            ? `${path}.${lang} must not contain ${FIGURE_PLACEHOLDER_TOKEN} without a matching figure`
            : `${path}.${lang} may contain at most ${maxPlaceholders} ${FIGURE_PLACEHOLDER_TOKEN} token(s)`
        )
      }
    }
  }
  if (
    isNonEmptyString(obj.en) &&
    isNonEmptyString(obj.te) &&
    isNonEmptyString(obj.hi) &&
    (counts.en !== counts.te || counts.en !== counts.hi)
  ) {
    errors.push(`${path}: ${FIGURE_PLACEHOLDER_TOKEN} count must match across en (${counts.en}), te (${counts.te}), hi (${counts.hi})`)
  }
  if (obj.needs_review !== undefined && typeof obj.needs_review !== 'boolean') {
    errors.push(`${path}.needs_review must be a boolean when provided`)
  }
}

function validateRoleArray(roles, path, errors) {
  if (!Array.isArray(roles) || roles.length === 0) {
    errors.push(`${path} must be a non-empty array`)
    return
  }
  for (let i = 0; i < roles.length; i++) {
    if (!ROLES.includes(roles[i])) {
      errors.push(`${path}[${i}] ("${roles[i]}") must be one of: ${ROLES.join(', ')}`)
    }
  }
}

/**
 * Validates a Source contract:
 * { id, title, publisher, year, url, note }
 */
export function validateSource(source) {
  const errors = []
  if (!isPlainObject(source)) {
    return { ok: false, errors: ['Source must be an object'] }
  }
  if (!isNonEmptyString(source.id)) errors.push('source.id must be a non-empty string')
  if (!isNonEmptyString(source.title)) errors.push('source.title must be a non-empty string')
  if (!isNonEmptyString(source.publisher)) errors.push('source.publisher must be a non-empty string')
  if (!Number.isInteger(source.year) || source.year < 1900 || source.year > 2100) {
    errors.push('source.year must be an integer between 1900 and 2100')
  }
  if (typeof source.note !== 'string') {
    errors.push('source.note must be a string')
  }
  const allowsEmptyUrl =
    typeof source.url === 'string' &&
    source.url === '' &&
    typeof source.note === 'string' &&
    source.note.includes('URL to be confirmed by the founder')
  if (!allowsEmptyUrl && (!isNonEmptyString(source.url) || !/^https?:\/\/\S+/.test(source.url))) {
    errors.push('source.url must be a valid http(s) URL (or "" with note "URL to be confirmed by the founder")')
  }
  return { ok: errors.length === 0, errors }
}

/**
 * Validates a Figure contract:
 * null | { value | range:[min,max], unit, basis:'sourced'|'game_estimate', sourceId? }
 * @param {unknown} figure
 * @param {{ sourceIds?: Set<string> }} [options]
 */
export function validateFigure(figure, options = {}) {
  if (figure === null) {
    return { ok: true, errors: [] }
  }
  const errors = []
  if (!isPlainObject(figure)) {
    return { ok: false, errors: ['figure must be null or an object'] }
  }

  const hasValue = figure.value !== undefined
  const hasRange = figure.range !== undefined
  if (hasValue === hasRange) {
    errors.push('figure must specify either value or range (not both or neither)')
  } else if (hasValue) {
    if (!isFiniteNumber(figure.value)) {
      errors.push('figure.value must be a finite number')
    }
  } else if (hasRange) {
    if (
      !Array.isArray(figure.range) ||
      figure.range.length !== 2 ||
      !isFiniteNumber(figure.range[0]) ||
      !isFiniteNumber(figure.range[1]) ||
      figure.range[0] > figure.range[1]
    ) {
      errors.push('figure.range must be a [min, max] tuple of finite numbers with min <= max')
    }
  }

  if (!isNonEmptyString(figure.unit)) {
    errors.push('figure.unit must be a non-empty string')
  }

  if (!FIGURE_BASES.includes(figure.basis)) {
    errors.push(`figure.basis must be one of: ${FIGURE_BASES.join(', ')}`)
  } else if (figure.basis === 'sourced') {
    if (!isNonEmptyString(figure.sourceId)) {
      errors.push('figure.sourceId is required when figure.basis is "sourced"')
    } else if (options.sourceIds && !options.sourceIds.has(figure.sourceId)) {
      errors.push(`figure.sourceId "${figure.sourceId}" does not exist in sources.json`)
    }
  }

  return { ok: errors.length === 0, errors }
}

/**
 * Validates a Mistake contract.
 * @param {unknown} mistake
 * @param {{ sourceIds?: Set<string> }} [options]
 */
export function validateMistake(mistake, options = {}) {
  const errors = []
  if (!isPlainObject(mistake)) {
    return { ok: false, errors: ['Mistake must be an object'] }
  }

  if (!isNonEmptyString(mistake.id)) errors.push('mistake.id must be a non-empty string')
  if (!AREAS.includes(mistake.area)) {
    errors.push(`mistake.area must be one of: ${AREAS.join(', ')}`)
  }
  validateRoleArray(mistake.roles, 'mistake.roles', errors)
  validateLocalizedString(mistake.title, 'mistake.title', errors)
  validateLocalizedString(mistake.summary, 'mistake.summary', errors)

  if (!Array.isArray(mistake.whatHappens) || mistake.whatHappens.length === 0) {
    errors.push('mistake.whatHappens must be a non-empty array')
  } else {
    mistake.whatHappens.forEach((item, idx) => {
      if (!isPlainObject(item)) {
        errors.push(`mistake.whatHappens[${idx}] must be an object`)
        return
      }
      const hasFig = item.figure !== null && item.figure !== undefined
      validateLocalizedString(item.text, `mistake.whatHappens[${idx}].text`, errors, hasFig ? 1 : 0)
      const figRes = validateFigure(item.figure, options)
      if (!figRes.ok) {
        for (const err of figRes.errors) {
          errors.push(`mistake.whatHappens[${idx}].${err}`)
        }
      }
    })
  }

  if (!Array.isArray(mistake.alternatives) || mistake.alternatives.length === 0) {
    errors.push('mistake.alternatives must be a non-empty array')
  } else {
    mistake.alternatives.forEach((alt, idx) => {
      if (!isPlainObject(alt)) {
        errors.push(`mistake.alternatives[${idx}] must be an object`)
        return
      }
      if (!isNonEmptyString(alt.id)) errors.push(`mistake.alternatives[${idx}].id must be a non-empty string`)
      const hasCost = alt.cost !== null && alt.cost !== undefined
      validateLocalizedString(alt.title, `mistake.alternatives[${idx}].title`, errors, hasCost ? 1 : 0)
      if (!EFFORTS.includes(alt.effort)) {
        errors.push(`mistake.alternatives[${idx}].effort must be one of: ${EFFORTS.join(', ')}`)
      }
      const costRes = validateFigure(alt.cost, options)
      if (!costRes.ok) {
        for (const err of costRes.errors) {
          errors.push(`mistake.alternatives[${idx}].cost.${err}`)
        }
      }
      validateLocalizedString(alt.note, `mistake.alternatives[${idx}].note`, errors, hasCost ? 1 : 0)
    })
  }

  if (!isPlainObject(mistake.simulation)) {
    errors.push('mistake.simulation must be an object')
  } else {
    if (!SIM_TIERS.includes(mistake.simulation.tier)) {
      errors.push(`mistake.simulation.tier must be one of: ${SIM_TIERS.join(', ')}`)
    }
    if (!isNonEmptyString(mistake.simulation.ref)) {
      errors.push('mistake.simulation.ref must be a non-empty string')
    }
  }

  if (!Array.isArray(mistake.sdg) || !mistake.sdg.every((n) => Number.isInteger(n) && n >= 1 && n <= 17)) {
    errors.push('mistake.sdg must be an array of integers between 1 and 17')
  }

  if (![1, 2, 3].includes(mistake.editorialPriority)) {
    errors.push('mistake.editorialPriority must be 1, 2, or 3')
  }

  if (!MISTAKE_STATUSES.includes(mistake.status)) {
    errors.push(`mistake.status must be one of: ${MISTAKE_STATUSES.join(', ')}`)
  } else if (mistake.status === 'reviewed') {
    if (!isNonEmptyString(mistake.reviewedBy)) {
      errors.push('mistake.reviewedBy is required when status is "reviewed"')
    }
    if (!isNonEmptyString(mistake.reviewedAt)) {
      errors.push('mistake.reviewedAt is required when status is "reviewed"')
    }
  }

  return { ok: errors.length === 0, errors }
}

/**
 * Validates a Question contract.
 * @param {unknown} question
 * @param {{ mistakeIds?: Set<string> }} [options]
 */
export function validateQuestion(question, options = {}) {
  const errors = []
  if (!isPlainObject(question)) {
    return { ok: false, errors: ['Question must be an object'] }
  }

  if (!isNonEmptyString(question.id)) errors.push('question.id must be a non-empty string')
  if (!AREAS.includes(question.area)) {
    errors.push(`question.area must be one of: ${AREAS.join(', ')}`)
  }
  validateRoleArray(question.roles, 'question.roles', errors)
  validateLocalizedString(question.text, 'question.text', errors)
  if (typeof question.multi !== 'boolean') {
    errors.push('question.multi must be a boolean')
  }

  if (!Array.isArray(question.options) || question.options.length === 0) {
    errors.push('question.options must be a non-empty array')
  } else {
    question.options.forEach((opt, idx) => {
      if (!isPlainObject(opt)) {
        errors.push(`question.options[${idx}] must be an object`)
        return
      }
      if (!isNonEmptyString(opt.id)) errors.push(`question.options[${idx}].id must be a non-empty string`)
      validateLocalizedString(opt.label, `question.options[${idx}].label`, errors)
      if (!Array.isArray(opt.flags)) {
        errors.push(`question.options[${idx}].flags must be an array`)
      } else {
        opt.flags.forEach((flag, fIdx) => {
          if (!isPlainObject(flag)) {
            errors.push(`question.options[${idx}].flags[${fIdx}] must be an object`)
            return
          }
          if (!isNonEmptyString(flag.mistakeId)) {
            errors.push(`question.options[${idx}].flags[${fIdx}].mistakeId must be a non-empty string`)
          } else if (options.mistakeIds && !options.mistakeIds.has(flag.mistakeId)) {
            errors.push(`question.options[${idx}].flags[${fIdx}].mistakeId "${flag.mistakeId}" does not exist`)
          }
          if (!FLAG_STRENGTHS.includes(flag.strength)) {
            errors.push(`question.options[${idx}].flags[${fIdx}].strength must be one of: ${FLAG_STRENGTHS.join(', ')}`)
          }
        })
      }
    })
  }

  return { ok: errors.length === 0, errors }
}

export const QUALITATIVE_LEVELS = ['much_worse', 'worse', 'same', 'better', 'much_better']
export const EFFORT_COST_WORDS = ['low', 'medium', 'high']
export const SIM_SCENE_PRESETS = ['kitchen', 'bathroom_tap', 'yard_street', 'living_room', 'bin_area']
export const SIM_EFFECTS = [
  'smoke_rise',
  'drip',
  'flow',
  'glow_on',
  'standby_glow',
  'bin_fill',
  'bin_mixed_pile',
  'bin_sorted',
  'sprout',
  'leaf_curl',
  'bottle_stack',
  'bottle_refill',
  'battery_leak',
  'food_waste_pile',
  'compost_heap',
  'bag_reuse',
  'plug_pull',
  'tap_close',
]

/**
 * Validates a qualitative MiniSimSpec contract (no invented numbers).
 * @param {unknown} spec
 * @param {{ sourceIds?: Set<string>, mistakeIds?: Set<string> }} [options]
 */
export function validateSimSpec(spec, options = {}) {
  const errors = []
  if (!isPlainObject(spec)) {
    return { ok: false, errors: ['MiniSimSpec must be an object'] }
  }

  if (!isNonEmptyString(spec.id)) errors.push('sim.id must be a non-empty string')
  if (!isNonEmptyString(spec.mistakeId)) {
    errors.push('sim.mistakeId must be a non-empty string')
  } else if (options.mistakeIds && !options.mistakeIds.has(spec.mistakeId)) {
    errors.push(`sim.mistakeId "${spec.mistakeId}" does not exist`)
  }

  if (!isPlainObject(spec.scene)) {
    errors.push('sim.scene must be an object')
  } else {
    if (!SIM_SCENE_PRESETS.includes(spec.scene.preset)) {
      errors.push(`sim.scene.preset must be one of: ${SIM_SCENE_PRESETS.join(', ')}`)
    }
    validateLocalizedString(spec.scene.before, 'sim.scene.before', errors)
    validateLocalizedString(spec.scene.after, 'sim.scene.after', errors)
  }

  validateLocalizedString(spec.pledge, 'sim.pledge', errors)

  const meterIds = new Set()
  if (!Array.isArray(spec.meters) || spec.meters.length === 0) {
    errors.push('sim.meters must be a non-empty array')
  } else {
    spec.meters.forEach((meter, idx) => {
      if (!isPlainObject(meter)) {
        errors.push(`sim.meters[${idx}] must be an object`)
        return
      }
      if (!isNonEmptyString(meter.id)) {
        errors.push(`sim.meters[${idx}].id must be a non-empty string`)
      } else {
        meterIds.add(meter.id)
      }
      validateLocalizedString(meter.label, `sim.meters[${idx}].label`, errors)
      if (meter.basis !== 'game_estimate') {
        errors.push(`sim.meters[${idx}].basis must be "game_estimate"`)
      }
      if (meter.min !== undefined || meter.max !== undefined || meter.unit !== undefined) {
        errors.push(`sim.meters[${idx}] must be qualitative (min/max/unit not allowed)`)
      }
    })
  }

  let mistakeCount = 0
  let altCount = 0
  if (!Array.isArray(spec.choices) || spec.choices.length === 0) {
    errors.push('sim.choices must be a non-empty array')
  } else {
    spec.choices.forEach((choice, idx) => {
      if (!isPlainObject(choice)) {
        errors.push(`sim.choices[${idx}] must be an object`)
        return
      }
      if (!isNonEmptyString(choice.id)) errors.push(`sim.choices[${idx}].id must be a non-empty string`)
      if (!CHOICE_KINDS.includes(choice.kind)) {
        errors.push(`sim.choices[${idx}].kind must be one of: ${CHOICE_KINDS.join(', ')}`)
      } else if (choice.kind === 'mistake') {
        mistakeCount += 1
      } else if (choice.kind === 'alternative') {
        altCount += 1
        if (!EFFORT_COST_WORDS.includes(choice.effort)) {
          errors.push(`sim.choices[${idx}].effort must be one of: ${EFFORT_COST_WORDS.join(', ')}`)
        }
        if (!EFFORT_COST_WORDS.includes(choice.cost)) {
          errors.push(`sim.choices[${idx}].cost must be one of: ${EFFORT_COST_WORDS.join(', ')}`)
        }
      }
      validateLocalizedString(choice.label, `sim.choices[${idx}].label`, errors)

      if (!Array.isArray(choice.steps) || choice.steps.length === 0) {
        errors.push(`sim.choices[${idx}].steps must be a non-empty array`)
      } else {
        choice.steps.forEach((step, sIdx) => {
          if (!isPlainObject(step) || !isFiniteNumber(step.atMs) || step.atMs < 0) {
            errors.push(`sim.choices[${idx}].steps[${sIdx}].atMs must be a non-negative number`)
          }
          if (!SIM_EFFECTS.includes(step?.effect)) {
            errors.push(`sim.choices[${idx}].steps[${sIdx}].effect "${step?.effect}" is not in allowed effects`)
          }
          validateLocalizedString(step?.caption, `sim.choices[${idx}].steps[${sIdx}].caption`, errors)
        })
      }

      if (!isPlainObject(choice.outcome)) {
        errors.push(`sim.choices[${idx}].outcome must be an object`)
      } else {
        if (choice.outcome.meterDeltas !== undefined) {
          errors.push(`sim.choices[${idx}].outcome.meterDeltas is not allowed (use qualitative meterEffects)`)
        }
        validateLocalizedString(choice.outcome.summary, `sim.choices[${idx}].outcome.summary`, errors)
        if (!Array.isArray(choice.outcome.meterEffects) || choice.outcome.meterEffects.length === 0) {
          errors.push(`sim.choices[${idx}].outcome.meterEffects must be a non-empty array`)
        } else {
          choice.outcome.meterEffects.forEach((eff, eIdx) => {
            if (!isPlainObject(eff) || !isNonEmptyString(eff.meterId)) {
              errors.push(`sim.choices[${idx}].outcome.meterEffects[${eIdx}].meterId must be a non-empty string`)
            } else if (meterIds.size > 0 && !meterIds.has(eff.meterId)) {
              errors.push(`sim.choices[${idx}].outcome.meterEffects[${eIdx}].meterId "${eff.meterId}" does not match any meter`)
            }
            if (!QUALITATIVE_LEVELS.includes(eff?.level)) {
              errors.push(
                `sim.choices[${idx}].outcome.meterEffects[${eIdx}].level must be one of: ${QUALITATIVE_LEVELS.join(', ')}`
              )
            }
          })
        }
      }
    })
  }

  if (mistakeCount < 1) errors.push('sim.choices must include at least 1 mistake choice')
  if (altCount < 2) errors.push('sim.choices must include at least 2 alternative choices')

  return { ok: errors.length === 0, errors }
}
