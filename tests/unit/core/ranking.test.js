import test from 'node:test'
import assert from 'node:assert/strict'
import { rankFindings } from '../../../src/core/ranking.js'
import { ROLES, getRecommendedAreas } from '../../../src/core/roles.js'

const mistakes = [
  { id: 'm_alpha', area: 'farm', roles: ['farmer', 'citizen'], editorialPriority: 2 },
  { id: 'm_beta', area: 'farm', roles: ['farmer'], editorialPriority: 1 },
  { id: 'm_gamma', area: 'water_power', roles: ['farmer', 'homemaker'], editorialPriority: 3 },
  { id: 'm_home_only', area: 'kitchen', roles: ['homemaker'], editorialPriority: 1 },
]

const questions = [
  {
    id: 'q1',
    area: 'farm',
    roles: ['farmer'],
    options: [
      {
        id: 'o1',
        flags: [
          { mistakeId: 'm_alpha', strength: 'likely' },
          { mistakeId: 'm_beta', strength: 'likely' },
          { mistakeId: 'm_home_only', strength: 'likely' },
        ],
      },
    ],
  },
  {
    id: 'q2',
    area: 'farm',
    roles: ['farmer'],
    options: [
      {
        id: 'o2',
        flags: [
          { mistakeId: 'm_alpha', strength: 'possible' },
          { mistakeId: 'm_gamma', strength: 'possible' },
        ],
      },
    ],
  },
  {
    id: 'q3_home',
    area: 'kitchen',
    roles: ['homemaker'],
    options: [
      {
        id: 'o3',
        flags: [{ mistakeId: 'm_alpha', strength: 'likely' }],
      },
    ],
  },
]

test('rankFindings: sorts by likely desc, possible desc, editorialPriority asc, id asc', () => {
  const answers = { q1: 'o1', q2: 'o2', q3_home: 'o3' }
  const findings = rankFindings(answers, questions, mistakes, 'farmer')

  // m_alpha: 1 likely (q1) + 1 possible (q2) [q3_home filtered out by role]
  // m_beta:  1 likely (q1) + 0 possible
  // m_gamma: 0 likely + 1 possible (q2)
  // m_home_only: filtered out by role='farmer'
  assert.deepEqual(findings, [
    { mistakeId: 'm_alpha', level: 'likely', becauseQuestionIds: ['q1', 'q2'] },
    { mistakeId: 'm_beta', level: 'likely', becauseQuestionIds: ['q1'] },
    { mistakeId: 'm_gamma', level: 'possible', becauseQuestionIds: ['q2'] },
  ])
})

test('rankFindings: tie-breaks by editorialPriority asc then mistakeId asc', () => {
  const tiedMistakes = [
    { id: 'z_item', roles: ['citizen'], editorialPriority: 2 },
    { id: 'b_item', roles: ['citizen'], editorialPriority: 1 },
    { id: 'a_item', roles: ['citizen'], editorialPriority: 1 },
  ]
  const tiedQuestions = [
    {
      id: 'q_tie',
      roles: ['citizen'],
      options: [
        {
          id: 'opt',
          flags: [
            { mistakeId: 'z_item', strength: 'possible' },
            { mistakeId: 'b_item', strength: 'possible' },
            { mistakeId: 'a_item', strength: 'possible' },
          ],
        },
      ],
    },
  ]

  const findings = rankFindings({ q_tie: 'opt' }, tiedQuestions, tiedMistakes, 'citizen')
  assert.deepEqual(
    findings.map((f) => f.mistakeId),
    ['a_item', 'b_item', 'z_item'],
  )
})

test('rankFindings: is deterministic regardless of input array order', () => {
  const answers = { q1: 'o1', q2: 'o2' }
  const run1 = rankFindings(answers, questions, mistakes, 'farmer')
  const run2 = rankFindings(answers, [...questions].reverse(), [...mistakes].reverse(), 'farmer')
  assert.deepEqual(
    run1.map((f) => ({ id: f.mistakeId, level: f.level })),
    run2.map((f) => ({ id: f.mistakeId, level: f.level })),
  )
})

test('rankFindings: multi-select counts each mistake at most once per question and likely beats possible', () => {
  const multiQuestions = [
    {
      id: 'q_multi',
      area: 'farm',
      roles: ['farmer'],
      multi: true,
      options: [
        {
          id: 'opt_a',
          flags: [
            { mistakeId: 'm_alpha', strength: 'possible' },
            { mistakeId: 'm_beta', strength: 'likely' },
          ],
        },
        {
          id: 'opt_b',
          flags: [
            { mistakeId: 'm_alpha', strength: 'likely' },
            { mistakeId: 'm_beta', strength: 'possible' },
          ],
        },
        {
          id: 'opt_c',
          flags: [
            { mistakeId: 'm_gamma', strength: 'possible' },
          ],
        },
        {
          id: 'opt_d',
          flags: [
            { mistakeId: 'm_gamma', strength: 'possible' },
          ],
        },
      ],
    },
    {
      id: 'q_second',
      area: 'farm',
      roles: ['farmer'],
      multi: false,
      options: [
        {
          id: 'opt_e',
          flags: [{ mistakeId: 'm_alpha', strength: 'possible' }],
        },
      ],
    },
  ]

  // In q_multi: m_alpha has possible + likely -> counts ONCE as 'likely'
  //             m_beta has likely + possible  -> counts ONCE as 'likely'
  //             m_gamma has possible + possible -> counts ONCE as 'possible'
  // In q_second: m_alpha gets +1 possible -> total for m_alpha: 1 likely, 1 possible (beats m_beta: 1 likely, 0 possible)
  const findings = rankFindings(
    { q_multi: ['opt_a', 'opt_b', 'opt_c', 'opt_d'], q_second: 'opt_e' },
    multiQuestions,
    mistakes,
    'farmer',
  )

  assert.deepEqual(findings, [
    { mistakeId: 'm_alpha', level: 'likely', becauseQuestionIds: ['q_multi', 'q_second'] },
    { mistakeId: 'm_beta', level: 'likely', becauseQuestionIds: ['q_multi'] },
    { mistakeId: 'm_gamma', level: 'possible', becauseQuestionIds: ['q_multi'] },
  ])

  // Verify two 'possible' options in one multi-select question do NOT beat a priority-1 mistake with one 'possible'
  const singleTie = rankFindings(
    { q_multi: ['opt_c', 'opt_d'] },
    multiQuestions,
    mistakes,
    'farmer',
  )
  assert.deepEqual(singleTie, [
    { mistakeId: 'm_gamma', level: 'possible', becauseQuestionIds: ['q_multi'] },
  ])
})

test('roles: exports ROLES and recommended area lists without numeric weights', () => {
  assert.deepEqual(ROLES, ['farmer', 'student', 'homemaker', 'citizen'])
  for (const r of ROLES) {
    const areas = getRecommendedAreas(r)
    assert.equal(Array.isArray(areas), true)
    assert.equal(areas.length, 5)
    assert.ok(areas.every((a) => typeof a === 'string'))
  }
})
