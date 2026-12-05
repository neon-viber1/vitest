import { expect, test } from 'vitest'

test('jest-dom matchers keep their own signatures', () => {
  const el = document.createElement('div')
  expect(el).toHaveTextContent(/foo/)
  expect(el).toHaveStyle('color: red')
  expect(el).toBeInTheDocument()
})
