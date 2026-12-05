import { expect, test } from 'vitest'
import { runInlineTests } from '../../test-utils'

test('runOnlyPendingTimers runs timers queued after a pending requestIdleCallback', async () => {
  const { stderr, testTree } = await runInlineTests({
    'idle-callback.test.ts': `
      import { afterEach, expect, test, vi } from 'vitest'

      vi.stubGlobal('requestIdleCallback', () => {})

      afterEach(() => {
        vi.useRealTimers()
      })

      test('sync', () => {
        vi.useFakeTimers()
        const callback = vi.fn()

        requestIdleCallback(() => {})
        setTimeout(callback, 100)

        vi.runOnlyPendingTimers()

        expect(callback).toHaveBeenCalled()
      })

      test('async', async () => {
        vi.useFakeTimers()
        const callback = vi.fn()

        requestIdleCallback(() => {})
        setTimeout(callback, 100)

        await vi.runOnlyPendingTimersAsync()

        expect(callback).toHaveBeenCalled()
      })
    `,
  })

  expect(stderr).toBe('')
  expect(testTree()).toMatchInlineSnapshot(`
    {
      "idle-callback.test.ts": {
        "async": "passed",
        "sync": "passed",
      },
    }
  `)
})
