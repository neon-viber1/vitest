import { expect, test } from 'vitest'
import { runInlineTests } from '../../test-utils'

const waitForLateSetup = `
test('wait for late setup', async () => {
  await new Promise(r => setTimeout(r, 400))
})
`

test('fixture whose setup timed out is set up again on retry', async () => {
  const { stdout, stderr, errorTree } = await runInlineTests({
    'basic.test.ts': `
      import { expect, test } from 'vitest'

      let attempts = 0

      const extended = test.extend<{ value: string }>({
        value: async ({}, use) => {
          const attempt = ++attempts
          console.log('>> setup value', attempt)
          if (attempt === 1) {
            await new Promise(r => setTimeout(r, 300))
          }
          await use('ready')
          console.log('>> teardown value', attempt)
        },
      })

      extended('test1', { retry: 1, timeout: 100 }, ({ value }) => {
        console.log('>> test1', value)
        expect(value).toBe('ready')
        expect(attempts).toBe(2)
      })
      ${waitForLateSetup}
    `,
  })

  expect(stderr).toBe('')
  expect(getLogs(stdout)).toMatchInlineSnapshot(`
    ">> setup value 1
    >> setup value 2
    >> test1 ready
    >> teardown value 2
    >> teardown value 1"
  `)
  expect(errorTree()).toMatchInlineSnapshot(`
    {
      "basic.test.ts": {
        "test1": "passed",
        "wait for late setup": "passed",
      },
    }
  `)
})

test('builder fixture whose setup timed out is set up again on retry', async () => {
  const { stdout, stderr, errorTree } = await runInlineTests({
    'basic.test.ts': `
      import { expect, test } from 'vitest'

      let attempts = 0

      const extended = test.extend('value', async () => {
        const attempt = ++attempts
        console.log('>> setup value', attempt)
        if (attempt === 1) {
          await new Promise(r => setTimeout(r, 300))
        }
        return 'ready'
      })

      extended('test1', { retry: 1, timeout: 100 }, ({ value }) => {
        console.log('>> test1', value)
        expect(value).toBe('ready')
        expect(attempts).toBe(2)
      })
      ${waitForLateSetup}
    `,
  })

  expect(stderr).toBe('')
  expect(getLogs(stdout)).toMatchInlineSnapshot(`
    ">> setup value 1
    >> setup value 2
    >> test1 ready"
  `)
  expect(errorTree()).toMatchInlineSnapshot(`
    {
      "basic.test.ts": {
        "test1": "passed",
        "wait for late setup": "passed",
      },
    }
  `)
})

test('dependent fixture whose setup timed out is set up again on retry', async () => {
  const { stdout, stderr, errorTree } = await runInlineTests({
    'basic.test.ts': `
      import { expect, test } from 'vitest'

      let attemptsA = 0
      let attemptsB = 0

      const extended = test.extend<{ a: string; b: string }>({
        a: async ({}, use) => {
          const attempt = ++attemptsA
          console.log('>> setup a', attempt)
          await use('a')
          console.log('>> teardown a', attempt)
        },
        b: async ({ a }, use) => {
          const attempt = ++attemptsB
          console.log('>> setup b', attempt)
          if (attempt === 1) {
            await new Promise(r => setTimeout(r, 300))
          }
          await use(a + 'b')
          console.log('>> teardown b', attempt)
        },
      })

      extended('test1', { retry: 1, timeout: 100 }, ({ b }) => {
        console.log('>> test1', b)
        expect(b).toBe('ab')
      })
      ${waitForLateSetup}
    `,
  })

  expect(stderr).toBe('')
  expect(getLogs(stdout)).toMatchInlineSnapshot(`
    ">> setup a 1
    >> setup b 1
    >> teardown a 1
    >> setup a 2
    >> setup b 2
    >> test1 ab
    >> teardown b 2
    >> teardown a 2
    >> teardown b 1"
  `)
  expect(errorTree()).toMatchInlineSnapshot(`
    {
      "basic.test.ts": {
        "test1": "passed",
        "wait for late setup": "passed",
      },
    }
  `)
})

test('fixture whose setup failed is set up again on retry', async () => {
  const { stdout, stderr, errorTree } = await runInlineTests({
    'basic.test.ts': `
      import { expect, test } from 'vitest'

      let attempts = 0

      const extended = test.extend<{ value: string }>({
        value: async ({}, use) => {
          const attempt = ++attempts
          console.log('>> setup value', attempt)
          if (attempt === 1) {
            throw new Error('setup failed once')
          }
          await use('ready')
          console.log('>> teardown value', attempt)
        },
      })

      extended('test1', { retry: 1 }, ({ value }) => {
        console.log('>> test1', value)
        expect(value).toBe('ready')
        expect(attempts).toBe(2)
      })
    `,
  })

  expect(stderr).toBe('')
  expect(getLogs(stdout)).toMatchInlineSnapshot(`
    ">> setup value 1
    >> setup value 2
    >> test1 ready
    >> teardown value 2"
  `)
  expect(errorTree()).toMatchInlineSnapshot(`
    {
      "basic.test.ts": {
        "test1": "passed",
      },
    }
  `)
})

test('fixture whose setup timed out is set up again by the next test', async () => {
  const { stdout, stderr, errorTree } = await runInlineTests({
    'basic.test.ts': `
      import { expect, test } from 'vitest'

      let attempts = 0

      const extended = test.extend<{ value: string }>({
        value: async ({}, use) => {
          const attempt = ++attempts
          console.log('>> setup value', attempt)
          if (attempt === 1) {
            await new Promise(r => setTimeout(r, 300))
          }
          await use('ready ' + attempt)
          console.log('>> teardown value', attempt)
        },
      })

      extended.fails('test1', { timeout: 100 }, ({ value }) => {
        console.log('>> test1', value)
      })

      extended('test2', ({ value }) => {
        console.log('>> test2', value)
        expect(value).toBe('ready 2')
      })
      ${waitForLateSetup}
    `,
  })

  expect(stderr).toBe('')
  expect(getLogs(stdout)).toMatchInlineSnapshot(`
    ">> setup value 1
    >> setup value 2
    >> test2 ready 2
    >> teardown value 2
    >> teardown value 1"
  `)
  expect(errorTree()).toMatchInlineSnapshot(`
    {
      "basic.test.ts": {
        "test1": "passed",
        "test2": "passed",
        "wait for late setup": "passed",
      },
    }
  `)
})

function getLogs(stdout: string) {
  return stdout
    .split('\n')
    .filter((line) => line.startsWith('>> '))
    .join('\n')
}
