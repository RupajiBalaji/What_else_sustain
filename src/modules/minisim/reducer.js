/**
 * Pure state machine for MiniSimPlayer.
 * Phases: situation -> playing -> outcome -> what_else | compare -> pledge
 */

export function createInitialState() {
  return {
    phase: 'situation',
    selectedChoiceId: null,
    stepIndex: 0,
    triedChoiceIds: [],
    lastMistakeId: null,
    lastAlternativeId: null,
    pledgedChoiceId: null,
  }
}

export function minisimReducer(state, action) {
  switch (action.type) {
    case 'START_CHOICE': {
      const { choiceId, kind, reducedMotion } = action
      const tried = state.triedChoiceIds.includes(choiceId)
        ? state.triedChoiceIds
        : [...state.triedChoiceIds, choiceId]
      const nextMistake = kind === 'mistake' ? choiceId : state.lastMistakeId
      const nextAlt = kind === 'alternative' ? choiceId : state.lastAlternativeId
      return {
        ...state,
        phase: reducedMotion ? 'outcome' : 'playing',
        selectedChoiceId: choiceId,
        stepIndex: 0,
        triedChoiceIds: tried,
        lastMistakeId: nextMistake,
        lastAlternativeId: nextAlt,
      }
    }

    case 'STEP_TICK': {
      if (state.phase !== 'playing') return state
      return {
        ...state,
        stepIndex: action.stepIndex,
      }
    }

    case 'FINISH_PLAYING':
    case 'SKIP_PLAYING': {
      if (state.phase !== 'playing') return state
      return {
        ...state,
        phase: 'outcome',
      }
    }

    case 'OPEN_WHAT_ELSE': {
      return {
        ...state,
        phase: 'what_else',
      }
    }

    case 'OPEN_COMPARE': {
      if (!state.lastMistakeId || !state.lastAlternativeId) return state
      return {
        ...state,
        phase: 'compare',
      }
    }

    case 'REWIND': {
      return {
        ...state,
        phase: 'situation',
        selectedChoiceId: null,
        stepIndex: 0,
        pledgedChoiceId: null,
      }
    }

    case 'TAKE_PLEDGE': {
      return {
        ...state,
        phase: 'pledge',
        pledgedChoiceId: action.choiceId || state.selectedChoiceId || state.lastAlternativeId,
      }
    }

    case 'RESET': {
      return createInitialState()
    }

    default:
      return state
  }
}
