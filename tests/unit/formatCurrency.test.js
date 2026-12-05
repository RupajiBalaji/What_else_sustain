import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { formatSignedRupees } from '../../src/utils/formatCurrency.js'

describe('formatSignedRupees', () => {
  it('formats positive amounts with +₹ and Indian grouping', () => {
    assert.equal(formatSignedRupees(1167), '+₹1,167')
    assert.equal(formatSignedRupees(1), '+₹1')
  })

  it('formats negative amounts with true Unicode minus −₹ (never +₹-)', () => {
    assert.equal(formatSignedRupees(-1000), '−₹1,000')
    assert.ok(!formatSignedRupees(-1000).includes('+₹-'))
    assert.equal(formatSignedRupees(-500), '−₹500')
  })

  it('formats zero and -0 as ₹0 without sign', () => {
    assert.equal(formatSignedRupees(0), '₹0')
    assert.equal(formatSignedRupees(-0), '₹0')
  })

  it('formats large numbers with Indian lakh/crore separators', () => {
    assert.equal(formatSignedRupees(150000), '+₹1,50,000')
    assert.equal(formatSignedRupees(-1250000), '−₹12,50,000')
  })
})
