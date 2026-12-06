import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderConstraints } from './constraints-render'

test('rend les noms réels de contraintes PostgreSQL et les messages métiers', () => {
  const output = renderConstraints([
    {
      name: 'School_organizationId_name_key',
      modelName: 'School',
      fields: ['organizationId', 'name'],
    },
    {
      name: 'AcademicYear_id_schoolId_key',
      modelName: 'AcademicYear',
      fields: ['id', 'schoolId'],
    },
  ])

  assert.match(output, /"AcademicYear_id_schoolId_key": "Cette valeur existe déjà dans cette école"/)
  assert.match(
    output,
    /"School_organizationId_name_key": "Une école porte déjà ce nom dans cette organisation"/,
  )
})
