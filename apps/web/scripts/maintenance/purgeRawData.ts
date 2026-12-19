// scripts/maintenance/purgeRawData.ts
// Lance les purges R4 (`docs/PLAN.md` §3) :
//   bun run maintenance:purge
import 'dotenv/config'
import { purgeRawData } from '../../src/modules/maintenance/purgeRawData'

purgeRawData()
  .then((summary) => {
    console.log('✓ Purge R4 terminée :', JSON.stringify(summary))
  })
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
