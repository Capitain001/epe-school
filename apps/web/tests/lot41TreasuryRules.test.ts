import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { computeCashClosure } from '../src/services/cash-session/policy.ts'
import {
  canActorApproveExpense,
  canTransitionExpense,
} from '../src/services/expense/policy.ts'
import { computeTreasurySummary } from '../src/modules/finance/treasuryPolicy.ts'

describe('Lot 4.1 — Caisse (computeCashClosure)', () => {
  it('exclut les paiements annulés et non-CASH et calcule un écart nul', () => {
    const res = computeCashClosure(
      25000,
      [
        { amount: 50000, method: 'CASH', isCanceled: false },
        { amount: 15000, method: 'CASH', isCanceled: true },
        { amount: 30000, method: 'MOBILE_MONEY', isCanceled: false },
        { amount: 12500.5, method: 'CASH', isCanceled: false },
      ],
      87500.5,
    )
    assert.equal(res.cashReceiptsTotal, 62500.5)
    assert.equal(res.theoreticalBalance, 87500.5)
    assert.equal(res.difference, 0)
  })

  it('calcule un excédent positif et un manquant négatif sans dérive flottante', () => {
    const surplus = computeCashClosure(
      1000.1,
      [{ amount: 2000.2, method: 'CASH', isCanceled: false }],
      3005.3,
    )
    assert.equal(surplus.theoreticalBalance, 3000.3)
    assert.equal(surplus.difference, 5)

    const shortage = computeCashClosure(
      10000,
      [{ amount: 5000, method: 'CASH', isCanceled: false }],
      14250,
    )
    assert.equal(shortage.theoreticalBalance, 15000)
    assert.equal(shortage.difference, -750)
  })
})

describe('Lot 4.1 — Dépenses (machine à états & séparation des tâches)', () => {
  it('autorise uniquement PENDING→APPROVED|REJECTED et APPROVED→PAID', () => {
    const statuses = ['PENDING', 'APPROVED', 'REJECTED', 'PAID'] as const
    const expectedAllowed = new Set(['PENDING->APPROVED', 'PENDING->REJECTED', 'APPROVED->PAID'])

    for (const from of statuses) {
      for (const to of statuses) {
        const key = `${from}->${to}`
        assert.equal(
          canTransitionExpense(from, to),
          expectedAllowed.has(key),
          `Transition inattendue pour ${key}`,
        )
      }
    }
  })

  it('refuse que le créateur approuve ou rejette sa propre dépense', () => {
    assert.equal(canActorApproveExpense('user-1', 'user-1'), false)
    assert.equal(canActorApproveExpense('user-1', 'user-2'), true)
  })
})

describe('Lot 4.1 — Synthèse de trésorerie (computeTreasurySummary)', () => {
  it('retourne des zéros sur une période vide', () => {
    const summary = computeTreasurySummary([], [])
    assert.equal(summary.totalReceipts, 0)
    assert.deepEqual(summary.receiptsByMethod, {})
    assert.equal(summary.totalPaidExpenses, 0)
    assert.deepEqual(summary.paidExpensesByCategory, [])
    assert.equal(summary.committedApprovedExpenses, 0)
    assert.equal(summary.pendingExpenses, 0)
    assert.equal(summary.netBalance, 0)
  })

  it('sépare encaissements par méthode, dépenses PAID et engagé APPROVED, et exclut les annulés/rejetés', () => {
    const summary = computeTreasurySummary(
      [
        { amount: 100000, method: 'CASH', isCanceled: false },
        { amount: 45000, method: 'MOBILE_MONEY', isCanceled: false },
        { amount: 20000, method: 'CASH', isCanceled: true },
        { amount: 55000, method: 'CASH', isCanceled: false },
      ],
      [
        { amount: 30000, status: 'PAID', categoryId: 'c1', categoryName: 'Fournitures' },
        { amount: 15000, status: 'PAID', categoryId: 'c1', categoryName: 'Fournitures' },
        { amount: 60000, status: 'PAID', categoryId: 'c2', categoryName: 'Électricité' },
        { amount: 25000, status: 'APPROVED', categoryId: 'c2', categoryName: 'Électricité' },
        { amount: 12000, status: 'PENDING', categoryId: 'c1', categoryName: 'Fournitures' },
        { amount: 99000, status: 'REJECTED', categoryId: 'c2', categoryName: 'Électricité' },
      ],
    )

    assert.equal(summary.totalReceipts, 200000)
    assert.deepEqual(summary.receiptsByMethod, { CASH: 155000, MOBILE_MONEY: 45000 })
    assert.equal(summary.totalPaidExpenses, 105000)
    assert.deepEqual(summary.paidExpensesByCategory, [
      { categoryId: 'c2', categoryName: 'Électricité', total: 60000 },
      { categoryId: 'c1', categoryName: 'Fournitures', total: 45000 },
    ])
    assert.equal(summary.committedApprovedExpenses, 25000)
    assert.equal(summary.pendingExpenses, 12000)
    assert.equal(summary.netBalance, 95000)
  })

  it('évite la dérive flottante sur 0,10 + 0,20 et les grands montants proches de 10^10 (A2)', () => {
    const small = computeTreasurySummary(
      [
        { amount: 0.1, method: 'CASH', isCanceled: false },
        { amount: 0.2, method: 'CASH', isCanceled: false },
      ],
      [{ amount: 0.1, status: 'PAID', categoryId: 'c1', categoryName: 'Divers' }],
    )
    assert.equal(small.totalReceipts, 0.3)
    assert.equal(small.totalPaidExpenses, 0.1)
    assert.equal(small.netBalance, 0.2)

    const large = computeTreasurySummary(
      [
        { amount: 9_999_999_999.99, method: 'BANK_TRANSFER', isCanceled: false },
        { amount: 0.01, method: 'CASH', isCanceled: false },
      ],
      [{ amount: 5_000_000_000.0, status: 'PAID', categoryId: 'c1', categoryName: 'Travaux' }],
    )
    assert.equal(large.totalReceipts, 10_000_000_000)
    assert.equal(large.netBalance, 5_000_000_000)
  })
})
