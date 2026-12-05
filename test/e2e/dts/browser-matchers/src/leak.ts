import { expect, test } from 'vitest'

test('browser matchers are not available outside of browser mode', () => {
  // @ts-expect-error browser matchers are registered only in browser mode
  expect(null).not.toBeInTheDocument()
})
