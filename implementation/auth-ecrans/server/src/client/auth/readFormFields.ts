export function readFormFields<const TName extends string>(form: FormData, names: readonly TName[]) {
  return Object.fromEntries(names.map((name) => [name, String(form.get(name) ?? '')])) as Record<TName, string>
}
