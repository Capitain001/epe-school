import { afterEach, describe, expect, test } from 'bun:test'
import { act, createElement, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { FullScreenInfoDialogButton, HelpDrawerButton, HelpPopover, Popover } from './help.tsx'
import { findIncompleteHelpEntries, getHelpEntry, type HelpCatalog } from './helpRules.ts'

// Catalogue de test : le composant ne contient jamais le texte, il le lit dans l'entrée reçue.
const CATALOG: HelpCatalog = {
  status: {
    title: 'Statut de l’élève',
    short: 'Actif : l’élève fréquente l’école cette année.',
    paragraphs: ['Le statut dit où en est l’élève dans l’école.', 'Il change à la sortie ou à la réadmission.'],
    items: ['Actif', 'Transféré'],
  },
}
const entry = getHelpEntry(CATALOG, 'status')!

let root: Root | null = null
let host: HTMLDivElement | null = null

function mount(element: ReactElement) {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => root!.render(element))
  return host
}
afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
  root = null
  host = null
})

const press = (key: string) => act(() => void document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })))
const click = (element: Element) => act(() => void element.dispatchEvent(new MouseEvent('click', { bubbles: true })))

describe('catalogue d’aide', () => {
  test('clé inconnue : null (jamais d’exception) ; clé héritée de Object ignorée', () => {
    expect(getHelpEntry(CATALOG, 'absent')).toBeNull()
    expect(getHelpEntry(CATALOG, 'constructor')).toBeNull()
  })
  test('une entrée vide ou sans paragraphe est signalée', () => {
    const bad: HelpCatalog = { a: { title: '', short: 'x', paragraphs: ['y'] }, b: { title: 't', short: 's', paragraphs: [] }, ok: entry }
    expect(findIncompleteHelpEntries(bad)).toEqual(['a', 'b'])
  })
})

describe('Popover', () => {
  test('le nom accessible du déclencheur est obligatoire et le contenu apparaît au clic', () => {
    const node = mount(createElement(HelpPopover, { entry }))
    const trigger = node.querySelector('button')!
    expect(trigger.getAttribute('aria-label')).toBe('Aide : Statut de l’élève')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(node.textContent).not.toContain('fréquente')
    click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(node.textContent).toContain(entry.short)
  })

  test('Échap ferme le popover et le focus revient sur le déclencheur', () => {
    const node = mount(createElement(Popover, { label: 'Aide sur le statut' }, 'Texte court'))
    const trigger = node.querySelector('button')!
    click(trigger)
    expect(node.textContent).toContain('Texte court')
    act(() => trigger.blur())
    press('Escape')
    expect(node.textContent).not.toContain('Texte court')
    expect(document.activeElement).toBe(trigger)
  })

  test('un clic ailleurs ferme le popover', () => {
    const node = mount(createElement(Popover, { label: 'Aide' }, 'Texte court'))
    click(node.querySelector('button')!)
    act(() => void document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })))
    expect(node.textContent).not.toContain('Texte court')
  })
})

describe('FullScreenInfoDialogButton', () => {
  const open = () => {
    const node = mount(createElement(FullScreenInfoDialogButton, { entry, label: 'Aide détaillée sur le statut' }))
    const trigger = node.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]')!
    act(() => trigger.focus())
    click(trigger)
    return { node, trigger, dialog: node.querySelector('dialog')! }
  }

  test('le contenu affiché est celui de l’entrée du catalogue', () => {
    const { dialog, trigger } = open()
    expect(trigger.getAttribute('aria-label')).toBe('Aide détaillée sur le statut')
    expect(dialog.hasAttribute('open')).toBe(true)
    expect(dialog.textContent).toContain(entry.title)
    for (const paragraph of entry.paragraphs) expect(dialog.textContent).toContain(paragraph)
    for (const item of entry.items ?? []) expect(dialog.textContent).toContain(item)
  })

  test('Échap (événement cancel du dialogue natif) ferme et rend le focus au déclencheur', () => {
    const { dialog, trigger } = open()
    act(() => void dialog.dispatchEvent(new Event('cancel', { cancelable: true })))
    expect(dialog.hasAttribute('open')).toBe(false)
    expect(document.activeElement).toBe(trigger)
  })

  test('le bouton Fermer ferme et rend le focus au déclencheur', () => {
    const { dialog, trigger } = open()
    click(dialog.querySelector('[data-dialog-close]')!)
    expect(dialog.hasAttribute('open')).toBe(false)
    expect(document.activeElement).toBe(trigger)
  })
})

describe('HelpDrawerButton', () => {
  test('ouvre le panneau avec l’entrée ; Échap le ferme et rend le focus', () => {
    const node = mount(createElement(HelpDrawerButton, { entry, label: 'Aide sur le statut' }))
    const trigger = node.querySelector('button')!
    act(() => trigger.focus())
    click(trigger)
    expect(document.body.textContent).toContain(entry.paragraphs[0])
    act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })))
    expect(document.body.textContent).not.toContain(entry.paragraphs[0])
    expect(document.activeElement).toBe(trigger)
  })
})
