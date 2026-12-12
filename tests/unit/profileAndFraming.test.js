import test from 'node:test'
import assert from 'node:assert/strict'
import {
  validateProfileForm,
  saveUserProfile,
  loadUserProfile,
  clearUserProfile,
  getRoleFraming
} from '../../src/utils/profileStorage.js'

test('R6: getRoleFraming returns Farmer vs non-Farmer copy', () => {
  const farmer = getRoleFraming('farmer')
  assert.equal(farmer.isFarmer, true)
  assert.equal(farmer.decisionHeadline, 'Your farm')
  assert.match(farmer.reportHeadline, /Your Farm/i)

  const student = getRoleFraming('student')
  assert.equal(student.isFarmer, false)
  assert.equal(student.decisionHeadline, "Step into a farmer's shoes")
  assert.match(student.reportHeadline, /Step into a farmer's shoes/i)

  const citizen = getRoleFraming('citizen')
  assert.equal(citizen.isFarmer, false)
  assert.equal(citizen.decisionHeadline, "Step into a farmer's shoes")
})

test('R6: validateProfileForm enforces bounds and Under-13 minimization', () => {
  // Missing consent fails
  const noConsent = validateProfileForm('farmer', {
    state: 'Punjab',
    crop: 'Paddy (Rice)',
    acres: 5,
    nickname: 'Ravi',
    consentAccepted: false
  })
  assert.equal(noConsent.valid, false)
  assert.ok(noConsent.errors.consent)

  // Out-of-bounds acres fails
  const badAcres = validateProfileForm('farmer', {
    state: 'Telangana',
    crop: 'Paddy (Rice)',
    acres: 999,
    nickname: 'Ravi',
    consentAccepted: true
  })
  assert.equal(badAcres.valid, false)
  assert.ok(badAcres.errors.acres)

  // Under-13 passes without nickname or placeType
  const under13 = validateProfileForm('student', {
    ageBand: 'under_13',
    nickname: '',
    consentAccepted: true
  })
  assert.equal(under13.valid, true)

  // Valid citizen
  const citizen = validateProfileForm('citizen', {
    ageBand: '25_plus',
    placeType: 'City',
    nickname: 'Asha',
    consentAccepted: true
  })
  assert.equal(citizen.valid, true)
})

test('R13 ITEM 1: homemaker validates, saves, reloads, and unknown role is rejected', () => {
  clearUserProfile()
  const validHomemaker = {
    role: 'homemaker',
    ageBand: '25_plus',
    placeType: 'Town',
    nickname: 'AshaHome',
    language: 'en',
    consentAccepted: true
  }
  const check = validateProfileForm('homemaker', validHomemaker)
  assert.equal(check.valid, true)

  const saved = saveUserProfile(validHomemaker)
  assert.ok(saved)
  assert.equal(saved.role, 'homemaker')
  assert.equal(saved.placeType, 'Town')

  const reloaded = loadUserProfile()
  assert.ok(reloaded)
  assert.equal(reloaded.role, 'homemaker')
  assert.equal(reloaded.nickname, 'AshaHome')

  // Negative control: unknown role rejected
  const badRole = validateProfileForm('admin', validHomemaker)
  assert.equal(badRole.valid, false)
  assert.equal(saveUserProfile({ ...validHomemaker, role: 'admin' }), null)
  clearUserProfile()
})
