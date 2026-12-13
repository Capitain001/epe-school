// Seed starter — idempotent (upserts sur clés uniques).
// Lancer : bunx --bun prisma db seed  (ou bun run prisma/seed.ts)
import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaPGlite } from "pglite-prisma-adapter";
import { openPgliteDatabase } from "../src/lib/database/openPgliteDatabase";
import { resolveDatabaseDriver } from "../src/lib/database/resolveDatabaseDriver";

const config = resolveDatabaseDriver(process.env);
const pglite = config.driver === "pglite" ? openPgliteDatabase(config.dataDir) : null;
const adapter = pglite
  ? new PrismaPGlite(pglite)
  : new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  // ─── Plans SaaS ────────────────────────────────────────────────────────────
  const starter = await prisma.plan.upsert({
    where: { code: "STARTER" },
    update: {},
    create: {
      code: "STARTER",
      name: "Starter",
      priceMonthly: 0,
      features: { maxStudents: 100, modules: ["academic", "attendance", "evaluation"] },
    },
  });
  await prisma.plan.upsert({
    where: { code: "STANDARD" },
    update: {},
    create: {
      code: "STANDARD",
      name: "Standard",
      priceMonthly: 25000,
      features: {
        maxStudents: 500,
        modules: ["academic", "attendance", "evaluation", "finance"],
      },
    },
  });
  await prisma.plan.upsert({
    where: { code: "PREMIUM" },
    update: {},
    create: {
      code: "PREMIUM",
      name: "Premium",
      priceMonthly: 60000,
      features: { maxStudents: null, modules: ["*"] },
    },
  });

  // ─── Organisation + École de démo ──────────────────────────────────────────
  const org = await prisma.organization.upsert({
    where: { slug: "gs-espoir" }, // name n'est plus unique (B1) — le slug discrimine
    update: {},
    create: { name: "Groupe Scolaire Espoir", slug: "gs-espoir" },
  });

  const school = await prisma.school.upsert({
    where: { organizationId_name: { organizationId: org.id, name: "Collège-Lycée Espoir" } },
    update: {},
    create: {
      organizationId: org.id,
      name: "Collège-Lycée Espoir",
      slug: "college-lycee-espoir",
      type: "PRIVE",
      country: "TG",
    },
  });

  const existingSub = await prisma.subscription.findFirst({
    where: { schoolId: school.id },
  });
  if (!existingSub) {
    await prisma.subscription.create({
      data: {
        schoolId: school.id,
        planId: starter.id,
        status: "TRIALING",
        trialEndsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });
  }

  // ─── Année scolaire + trimestres ───────────────────────────────────────────
  const year = await prisma.academicYear.upsert({
    where: { schoolId_name: { schoolId: school.id, name: "2026-2027" } },
    update: {},
    create: {
      schoolId: school.id,
      name: "2026-2027",
      startDate: new Date("2026-09-07"),
      endDate: new Date("2027-06-30"),
      isCurrent: true,
    },
  });

  const terms: [string, string, string][] = [
    ["Trimestre 1", "2026-09-07", "2026-12-18"],
    ["Trimestre 2", "2027-01-04", "2027-03-26"],
    ["Trimestre 3", "2027-04-12", "2027-06-30"],
  ];
  for (const [name, start, end] of terms) {
    const existingTerm = await prisma.term.findFirst({
      where: { academicYearId: year.id, name },
      select: { id: true },
    });
    if (!existingTerm) {
      await prisma.term.create({
        data: {
          schoolId: school.id,
          academicYearId: year.id,
          name,
          startDate: new Date(start),
          endDate: new Date(end),
        },
      });
    }
  }

  // ─── Cycles + niveaux ──────────────────────────────────────────────────────
  const college = await prisma.cycle.upsert({
    where: { schoolId_name: { schoolId: school.id, name: "Collège" } },
    update: {},
    create: { schoolId: school.id, name: "Collège", order: 1 },
  });
  const lycee = await prisma.cycle.upsert({
    where: { schoolId_name: { schoolId: school.id, name: "Lycée" } },
    update: {},
    create: { schoolId: school.id, name: "Lycée", order: 2 },
  });

  const levels: [string, number, string][] = [
    ["6e", 1, college.id],
    ["5e", 2, college.id],
    ["4e", 3, college.id],
    ["3e", 4, college.id],
    ["2nde", 5, lycee.id],
    ["1ère", 6, lycee.id],
    ["Tle", 7, lycee.id],
  ];
  for (const [name, order, cycleId] of levels) {
    await prisma.gradeLevel.upsert({
      where: { schoolId_name: { schoolId: school.id, name } },
      update: {},
      create: { schoolId: school.id, cycleId, name, order },
    });
  }

  // ─── Séries (lycée) ────────────────────────────────────────────────────────
  for (const name of ["A4", "C", "D"]) {
    await prisma.series.upsert({
      where: { schoolId_name: { schoolId: school.id, name } },
      update: {},
      create: { schoolId: school.id, name },
    });
  }

  // ─── Matières ──────────────────────────────────────────────────────────────
  const subjects = [
    "Mathématiques",
    "Français",
    "Anglais",
    "Histoire-Géographie",
    "SVT",
    "Physique-Chimie",
    "Philosophie",
    "EPS",
  ];
  for (const name of subjects) {
    await prisma.subject.upsert({
      where: { schoolId_name: { schoolId: school.id, name } },
      update: {},
      create: { schoolId: school.id, name },
    });
  }

  // ─── Salles ────────────────────────────────────────────────────────────────
  for (const [name, capacity] of [["Salle A1", 60], ["Salle A2", 60], ["Labo Sciences", 30]] as const) {
    await prisma.room.upsert({
      where: { schoolId_name: { schoolId: school.id, name } },
      update: {},
      create: { schoolId: school.id, name, capacity },
    });
  }

  const counts = {
    plans: await prisma.plan.count(),
    schools: await prisma.school.count(),
    gradeLevels: await prisma.gradeLevel.count(),
    subjects: await prisma.subject.count(),
    terms: await prisma.term.count(),
  };
  console.log("Seed OK:", counts);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pglite?.close(); // écrit le dossier de données avant de quitter
  });
