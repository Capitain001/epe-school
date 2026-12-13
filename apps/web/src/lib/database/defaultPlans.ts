// src/lib/database/defaultPlans.ts
// Plans SaaS de référence. Idempotent : sert au seed de dev ET au démarrage d'un hub d'école
// (base PGlite vide : sans le plan STARTER, l'inscription d'une école est impossible).
import type { PrismaClient } from "../../generated/prisma/client";

const DEFAULT_PLANS = [
  {
    code: "STARTER",
    name: "Starter",
    priceMonthly: 0,
    features: { maxStudents: 100, modules: ["academic", "attendance", "evaluation"] },
  },
  {
    code: "STANDARD",
    name: "Standard",
    priceMonthly: 25000,
    features: { maxStudents: 500, modules: ["academic", "attendance", "evaluation", "finance"] },
  },
  {
    code: "PREMIUM",
    name: "Premium",
    priceMonthly: 60000,
    features: { maxStudents: null, modules: ["*"] },
  },
] as const;

/** Crée les plans manquants (ne modifie jamais un plan existant) et rend le plan STARTER. */
export async function ensureDefaultPlans(prisma: PrismaClient) {
  const plans = [];
  for (const plan of DEFAULT_PLANS) {
    plans.push(
      await prisma.plan.upsert({
        where: { code: plan.code },
        update: {},
        create: { code: plan.code, name: plan.name, priceMonthly: plan.priceMonthly, features: plan.features },
      }),
    );
  }
  return plans[0];
}
