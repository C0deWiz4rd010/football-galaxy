import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'

import { LocaleProvider, useLocale } from './LocaleContext'

function Probe() {
  const { setLocale } = useLocale()
  return <button onClick={() => setLocale('en')}>{document.documentElement.lang}</button>
}

it('switches the document language before the texts render', () => {
  localStorage.clear()
  render(<LocaleProvider><Probe /></LocaleProvider>)
  const button = screen.getByRole('button')
  expect(button.textContent).toBe('de')
  fireEvent.click(button)
  expect(button.textContent).toBe('en')
})
