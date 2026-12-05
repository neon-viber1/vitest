import { expect, test } from 'vitest'
import { runInlineTests } from '../../test-utils'

test('ignores test.only inside describe.skip', async () => {
  const { stderr, exitCode, testTree, errorTree } = await runInlineTests(
    {
      'example.test.ts': `
        import { describe, expect, test } from 'vitest'
        describe.skip('temporarily disabled', () => {
          test.only('focused while debugging', () => {})
        })
        test('real test that should run (and fails)', () => {
          expect(1).toBe(2)
        })
      `,
    },
    { allowOnly: false },
  )

  expect(stderr).toMatchInlineSnapshot(`
    "
    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

     FAIL  example.test.ts > real test that should run (and fails)
    AssertionError: expected 1 to be 2 // Object.is equality

    - Expected
    + Received

    - 2
    + 1

     ❯ example.test.ts:7:21
          5|         })
          6|         test('real test that should run (and fails)', () => {
          7|           expect(1).toBe(2)
           |                     ^
          8|         })
          9|

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

    "
  `)
  expect(exitCode).toBe(1)
  expect(testTree()).toMatchInlineSnapshot(`
    {
      "example.test.ts": {
        "real test that should run (and fails)": "failed",
        "temporarily disabled": {
          "focused while debugging": "skipped",
        },
      },
    }
  `)
  expect(errorTree()).toMatchInlineSnapshot(`
    {
      "example.test.ts": {
        "real test that should run (and fails)": [
          "expected 1 to be 2 // Object.is equality",
        ],
        "temporarily disabled": {
          "focused while debugging": "skipped",
        },
      },
    }
  `)
})

test('ignores test.only inside describe.todo', async () => {
  const { stderr, exitCode, testTree } = await runInlineTests(
    {
      'example.test.ts': `
        import { describe, expect, test } from 'vitest'
        describe.todo('temporarily disabled', () => {
          test.only('focused while debugging', () => {})
        })
        test('real test that should run (and fails)', () => {
          expect(1).toBe(2)
        })
      `,
    },
    { allowOnly: false },
  )

  expect(stderr).toMatchInlineSnapshot(`
    "
    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

     FAIL  example.test.ts > real test that should run (and fails)
    AssertionError: expected 1 to be 2 // Object.is equality

    - Expected
    + Received

    - 2
    + 1

     ❯ example.test.ts:7:21
          5|         })
          6|         test('real test that should run (and fails)', () => {
          7|           expect(1).toBe(2)
           |                     ^
          8|         })
          9|

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

    "
  `)
  expect(exitCode).toBe(1)
  expect(testTree()).toMatchInlineSnapshot(`
    {
      "example.test.ts": {
        "real test that should run (and fails)": "failed",
        "temporarily disabled": {
          "focused while debugging": "skipped",
        },
      },
    }
  `)
})

test('ignores test.only nested deeper inside describe.skip', async () => {
  const { stderr, exitCode, testTree } = await runInlineTests(
    {
      'example.test.ts': `
        import { describe, test } from 'vitest'
        describe.skip('outer', () => {
          describe('inner', () => {
            test.only('focused', () => {})
          })
        })
        test('runs', () => {})
      `,
    },
    { allowOnly: false },
  )

  expect(stderr).toBe('')
  expect(exitCode).toBe(0)
  expect(testTree()).toMatchInlineSnapshot(`
    {
      "example.test.ts": {
        "outer": {
          "inner": {
            "focused": "skipped",
          },
        },
        "runs": "passed",
      },
    }
  `)
})

test('ignores describe.only inside describe.skip', async () => {
  const { stderr, exitCode, testTree } = await runInlineTests(
    {
      'example.test.ts': `
        import { describe, test } from 'vitest'
        describe.skip('outer', () => {
          describe.only('focused suite', () => {
            test('inside focused suite', () => {})
          })
        })
        test('runs', () => {})
      `,
    },
    { allowOnly: false },
  )

  expect(stderr).toBe('')
  expect(exitCode).toBe(0)
  expect(testTree()).toMatchInlineSnapshot(`
    {
      "example.test.ts": {
        "outer": {
          "focused suite": {
            "inside focused suite": "skipped",
          },
        },
        "runs": "passed",
      },
    }
  `)
})

test('keeps a genuine test.only next to one inside describe.skip', async () => {
  const { stderr, exitCode, testTree } = await runInlineTests(
    {
      'example.test.ts': `
        import { describe, test } from 'vitest'
        describe.skip('temporarily disabled', () => {
          test.only('focused while debugging', () => {})
        })
        test.only('real focus', () => {})
        test('other', () => {})
      `,
    },
    { allowOnly: true },
  )

  expect(stderr).toBe('')
  expect(exitCode).toBe(0)
  expect(testTree()).toMatchInlineSnapshot(`
    {
      "example.test.ts": {
        "other": "skipped",
        "real focus": "passed",
        "temporarily disabled": {
          "focused while debugging": "skipped",
        },
      },
    }
  `)
})

test('still reports a genuine test.only when allowOnly is false', async () => {
  const { stderr, exitCode, testTree, errorTree } = await runInlineTests(
    {
      'example.test.ts': `
        import { describe, test } from 'vitest'
        describe.skip('temporarily disabled', () => {
          test.only('focused while debugging', () => {})
        })
        test.only('real focus', () => {})
        test('other', () => {})
      `,
    },
    { allowOnly: false },
  )

  expect(stderr).toMatchInlineSnapshot(`
    "
    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

     FAIL  example.test.ts > real focus
    Error: [Vitest] Unexpected .only modifier. Remove it or pass --allowOnly argument to bypass this error
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

    "
  `)
  expect(exitCode).toBe(1)
  expect(testTree()).toMatchInlineSnapshot(`
    {
      "example.test.ts": {
        "other": "skipped",
        "real focus": "failed",
        "temporarily disabled": {
          "focused while debugging": "skipped",
        },
      },
    }
  `)
  expect(errorTree()).toMatchInlineSnapshot(`
    {
      "example.test.ts": {
        "other": "skipped",
        "real focus": [
          "[Vitest] Unexpected .only modifier. Remove it or pass --allowOnly argument to bypass this error",
        ],
        "temporarily disabled": {
          "focused while debugging": "skipped",
        },
      },
    }
  `)
})
