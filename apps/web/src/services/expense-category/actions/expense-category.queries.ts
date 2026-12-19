'use server'

import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getExpenseCategories } from '../database'

export async function getExpenseCategoriesAction() {
  const auth = await authAccess({ permission: { resource: 'EXPENSE', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  try {
    return { data: await getExpenseCategories(auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}
