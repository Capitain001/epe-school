import assert from 'node:assert/strict'
import { test } from 'node:test'
import { computeEffectiveDiscount, validateDiscountPolicy } from '../src/services/discount-policy/policy.ts'
import { computeFeeBalance, validateInstallmentsTotal } from '../src/services/student-fee/policy.ts'
import { nextReceiptNumber, validatePaymentAllocations } from '../src/services/payment/policy.ts'

test('discount-policy : validation PERCENT [0..100], FIXED >= 0, calcul plafonné', () => {
  assert.deepEqual(validateDiscountPolicy({ kind: 'PERCENT', value: 25 }), { ok: true })
  assert.equal(validateDiscountPolicy({ kind: 'PERCENT', value: 120 }).ok, false)
  assert.equal(validateDiscountPolicy({ kind: 'FIXED', value: -5 }).ok, false)

  assert.equal(computeEffectiveDiscount(150000, { kind: 'PERCENT', value: 10 }), 15000)
  assert.equal(computeEffectiveDiscount(150000, { kind: 'FIXED', value: 200000 }), 150000)
})

test('student-fee : solde négatif accepté (crédit D3) et Σ échéances = net à payer', () => {
  assert.equal(computeFeeBalance(100000, 10000, 60000), 30000)
  // Trop-perçu = crédit négatif
  assert.equal(computeFeeBalance(100000, 10000, 110000), -20000)

  assert.deepEqual(
    validateInstallmentsTotal(90000, [{ amount: 30000 }, { amount: 30000 }, { amount: 30000 }]),
    { ok: true },
  )
  assert.equal(validateInstallmentsTotal(90000, [{ amount: 50000 }, { amount: 30000 }]).ok, false)
  assert.equal(validateInstallmentsTotal(90000, []).ok, false)
})

test('payment : Σ imputations === montant du paiement et numérotation des reçus', () => {
  assert.deepEqual(
    validatePaymentAllocations(75000, [{ amount: 50000 }, { amount: 25000 }]),
    { ok: true },
  )
  assert.equal(validatePaymentAllocations(75000, [{ amount: 50000 }]).ok, false)
  assert.equal(validatePaymentAllocations(0, [{ amount: 0 }]).ok, false)
  assert.equal(validatePaymentAllocations(50000, []).ok, false)

  assert.equal(nextReceiptNumber(2026, null), 'REC-2026-00001')
  assert.equal(nextReceiptNumber(2026, 'REC-2026-00042'), 'REC-2026-00043')
  assert.equal(nextReceiptNumber(2027, 'REC-2026-00042'), 'REC-2027-00001')
})
