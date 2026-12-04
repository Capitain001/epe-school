import type { InputHTMLAttributes } from 'react'

export function TextField({ label, ...props }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label>
      {label}
      <input required {...props} />
    </label>
  )
}

export function AccountNameFields() {
  return (
    <>
      <TextField label="Prénom" name="firstName" autoComplete="given-name" />
      <TextField label="Nom" name="lastName" autoComplete="family-name" />
    </>
  )
}
