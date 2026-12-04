// src/utils/server/form/action.ts
import { redirect } from "next/navigation";
import { ERRORS } from "@/config";
import { formDataToObject } from "./data";

// ── Protocole d'URL : ?status=<verb> | ?error=<verb|quota|failed> (jamais de message)
export type FormVerb = "create" | "update" | "remove";
export type FeedbackError = FormVerb | "quota" | "failed";

export function withParams(path: string, params: Record<string, string>) {
  return `${path}${path.includes("?") ? "&" : "?"}${new URLSearchParams(params)}`;
}

// Messages rangés par entité (class, course, ...), puis par genre (error, status).
type FeedbackEntity = keyof typeof ERRORS.UI.FEEDBACK;
type FeedbackKind = keyof (typeof ERRORS.UI.FEEDBACK)[FeedbackEntity];

function getMessage(messages: unknown, code?: string) {
  if (!code || typeof messages !== "object" || messages === null) return undefined;
  const message = (messages as Record<string, unknown>)[code];
  return typeof message === "string" ? message : undefined;
}

// (entité, searchParams) -> { error, status } : messages affichables de cette
// entité, undefined si le code est inconnu pour elle.
export function getFeedback(
  entity: FeedbackEntity,
  query: Partial<Record<FeedbackKind, string>>,
) {
  return Object.fromEntries(
    Object.entries(ERRORS.UI.FEEDBACK[entity]).map(([kind, messages]) => [
      kind,
      getMessage(messages, query[kind as FeedbackKind]),
    ]),
  ) as Record<FeedbackKind, string | undefined>;
}

// Erreur de limite (quota), produite par la contrainte DB (via tryConstraint).
// Seul endroit qui dépend du mot « limite » dans ce message.
export function isLimitError(message: string) {
  return /limite/i.test(message);
}

// Chemin résolu par l'appelant — statique, ou calculé (slug, id, contexte
// métier quelconque). Le module de redirection ne connaît jamais de path
// en dur : c'est exactement ce qui manquait pour réutiliser ce système
// avec un autre service que `class`.
type PathResolver = string | (() => Promise<string | null> | string | null);

async function resolvePath(path: PathResolver): Promise<string | null> {
  return typeof path === "function" ? await path() : path;
}

// succès -> ?status=<verb> | échec -> ?error=<verb> (ou quota si limite atteinte)
function redirectWithResult(path: string, res: { error?: string }, verb: FormVerb): never {
  redirect(
    withParams(path, res.error ? { error: isLimitError(res.error) ? "quota" : verb } : { status: verb }),
  );
}

// FormData -> action de service existante. Pas de redirection ici : cette
// fonction ne fait que la conversion FormData -> appel d'action, pour
// rester composable avec n'importe quelle stratégie de redirection (ou
// aucune, pour un test par exemple). Le cast `as I` est sûr : l'action
// refait un safeParse sur ce qui traverse la frontière client/serveur.
export function toFormAction<I = unknown>(
  action: (input: I) => Promise<{ error?: string }>,
  input: (formData: FormData) => I = (formData) => formDataToObject(formData) as I,
) {
  return (formData: FormData) => action(input(formData));
}

// Compose un formAction (toFormAction) avec une redirection. `path` est
// fourni par l'appelant — jamais déduit ici. redirect() lève une exception :
// dernière instruction, hors try/catch.
export function withRedirect(
  formAction: (formData: FormData) => Promise<{ error?: string }>,
  verb: FormVerb,
  path: PathResolver,
) {
  return async (formData: FormData) => {
    const res = await formAction(formData);
    const target = await resolvePath(path);

    // null/undefined : aucune destination, la page reste telle quelle.
    // "" : redirection relative vers la page courante (?status=... ou ?error=...).
    if (target == null) return;

    redirectWithResult(target, res, verb);
  };
}