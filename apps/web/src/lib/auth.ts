//src/lib/auth.ts
import "server-only";

import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError } from "better-auth/api";
import { bearer } from "better-auth/plugins";
import { getLoginRefusal } from "@/modules/login-tracking/guardLogin";
import { recordLogin } from "@/modules/login-tracking/recordLogin";
import { deleteAuthSessions } from "@/services/session/server";
import { prisma } from "@/lib/prisma";
import { parseAllowedOrigins } from "@/lib/rpc/handle";

// Les hooks reçoivent le contexte de la requête de connexion : on y lit les en-têtes d'appareil.
function requestHeaders(context: unknown): Headers {
  const ctx = context as { request?: { headers?: Headers }; headers?: Headers } | null;
  return ctx?.request?.headers ?? ctx?.headers ?? new Headers();
}

const baseURL =
  process.env.BETTER_AUTH_URL ??
  process.env.NEXT_PUBLIC_SITE_URL ??
  "http://localhost:3000";

export const auth = betterAuth({
  baseURL,
  // Webviews Tauri (+ RPC_ALLOWED_ORIGINS) : sans cela Better Auth refuse leurs requêtes d'origine inconnue.
  trustedOrigins: parseAllowedOrigins(process.env.RPC_ALLOWED_ORIGINS),
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  advanced: {
    database: {
      // La base génère les ids de Session / Account / Verification ; celui d'AuthUser est User.id.
      generateId: false,
    },
  },
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
  },
  user: {
    // Le « user » de Better Auth est le compte (schéma auth) ; `User` est la personne métier.
    modelName: "authUser",
    additionalFields: {
      status: { type: "string", required: false, input: false },
      // Posé par l'école à la création d'un compte ; levé uniquement par /api/session/change-password.
      mustChangePassword: { type: "boolean", required: false, input: false, defaultValue: false },
    },
  },
  databaseHooks: {
    session: {
      create: {
        // Chaque ouverture de session est vérifiée puis journalisée côté serveur, quel que soit le client.
        before: async (session, context) => {
          const refusal = await getLoginRefusal(session.userId, session.userAgent ?? null, requestHeaders(context));
          if (refusal) throw new APIError("FORBIDDEN", { message: refusal });
        },
        after: async (session, context) => {
          try {
            await recordLogin(session, requestHeaders(context));
          } catch (error) {
            // Pas de connexion sans trace : la session qui vient d'être créée est retirée.
            await deleteAuthSessions([session.id]);
            throw error;
          }
        },
      },
    },
  },
  session: {
    additionalFields: {
      // input: false → le client ne peut pas l'écrire via Better Auth
      activeSchoolId: { type: "string", required: false, input: false },
    },
  },
  // Mobile / desktop : Authorization: Bearer <token> au lieu des cookies
  plugins: [bearer()],
});
