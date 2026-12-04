//src/lib/auth.ts
import "server-only";

import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { bearer } from "better-auth/plugins";
import { prisma } from "@/lib/prisma";

const baseURL =
  process.env.BETTER_AUTH_URL ??
  process.env.NEXT_PUBLIC_SITE_URL ??
  "http://localhost:3000";

export const auth = betterAuth({
  baseURL,
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  advanced: {
    database: {
      generateId: "uuid",
    },
  },
  emailAndPassword: {
    enabled: true,
  },
  user: {
    additionalFields: {
      firstName: { type: "string", required: false },
      lastName: { type: "string", required: false },
      avatarUrl: { type: "string", required: false },
    },
  },
  session: {
    additionalFields: {
      // input: false → le client ne peut pas l'écrire via Better Auth
      activeSchoolId: { type: "string", required: false, input: false },
    },
  },
  // Inscription libre fermée en HTTP ; auth.api.signUpEmail reste utilisable côté serveur
  disabledPaths: ["/sign-up/email"],
  // Mobile / desktop : Authorization: Bearer <token> au lieu des cookies
  plugins: [bearer()],
});
