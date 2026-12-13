import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SYSTEM_FUNCTIONS } from '../src/modules/registration/provisionSchool.ts'
import {
  PERSONNEL_ASSIGNABLE_FUNCTION_NAMES,
  parsePersonnelAssignableFunctionNames,
} from '../src/services/user-function/policy.ts'

const functionByName = new Map(SYSTEM_FUNCTIONS.map((systemFunction) => [systemFunction.name, systemFunction]))

test('all personnel-assignable functions have defaults and no delete grants', () => {
  for (const name of PERSONNEL_ASSIGNABLE_FUNCTION_NAMES) {
    const systemFunction = functionByName.get(name)
    assert.ok(systemFunction, `Missing system function: ${name}`)
    for (const actions of Object.values(systemFunction.grants)) {
      assert.ok(!actions?.includes('DELETE'), `${name} must not grant DELETE`)
    }
  }
})

test('cash cannot update payments and administration resources are not assigned to personnel', () => {
  const cash = functionByName.get('Caisse')!
  const accounting = functionByName.get('Comptabilité')!

  assert.deepEqual(cash.grants.PAYMENT, ['READ', 'CREATE'])
  assert.deepEqual(accounting.grants.PAYMENT, ['READ', 'UPDATE', 'EXPORT'])

  for (const name of PERSONNEL_ASSIGNABLE_FUNCTION_NAMES) {
    const systemFunction = functionByName.get(name)!
    for (const resource of ['USER', 'INVITATION', 'APPROVAL', 'SETTINGS', 'FUNCTION'] as const) {
      assert.equal(systemFunction.grants[resource], undefined, `${name} grants ${resource}`)
    }
  }
})

test('personnel function assignment accepts only the allowlist and removes duplicates', () => {
  assert.deepEqual(
    parsePersonnelAssignableFunctionNames(['Caisse', 'Scolarité', 'Caisse']),
    ['Caisse', 'Scolarité'],
  )
  assert.equal(parsePersonnelAssignableFunctionNames(['Ressources humaines']), null)
  assert.equal(parsePersonnelAssignableFunctionNames('Caisse'), null)
})
