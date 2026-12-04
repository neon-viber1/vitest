import { expect, test } from 'vitest'
import { runInlineTests } from '../../test-utils'

test('spy: true on node:process', async () => {
  const { stderr, testTree } = await runInlineTests({
    'basic.test.js': /* js */ `
      import { expect, test, vi } from 'vitest'
      import process, { cwd, nextTick } from 'node:process'

      vi.mock('node:process', { spy: true })

      test('default export is usable', () => {
        expect(typeof process.cwd).toBe('function')
        expect(process.cwd()).toBe(globalThis.process.cwd())
      })

      test('named exports are spied', () => {
        expect(vi.isMockFunction(cwd)).toBe(true)
        expect(vi.isMockFunction(nextTick)).toBe(true)
        expect(cwd()).toBe(globalThis.process.cwd())
        expect(cwd).toHaveBeenCalledTimes(1)
      })
    `,
  })
  expect(stderr).toBe('')
  expect(testTree()).toMatchInlineSnapshot(`
    {
      "basic.test.js": {
        "default export is usable": "passed",
        "named exports are spied": "passed",
      },
    }
  `)
})
