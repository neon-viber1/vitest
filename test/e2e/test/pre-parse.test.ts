import type { TestCase } from 'vitest/node'
import { expect, test } from 'vitest'
import { runInlineTests } from '../../test-utils'

test('only runs .only tests across files', async () => {
  const { buildTree, stderr } = await runInlineTests(
    {
      'a.test.js': `
      import { test } from 'vitest'
      test('test 1', { meta: { ran: true } }, () => {})
      test('test 2', { meta: { ran: true } }, () => {})
    `,
      'b.test.js': `
      import { test } from 'vitest'
      test('test 3', { meta: { ran: true } }, () => {})
      test.only('test 4', { meta: { ran: true } }, () => {})
    `,
    },
    {
      experimental: { preParse: true },
      allowOnly: true,
    },
  )

  expect(stderr).toBe('')
  expect(buildTree((t) => ({ state: t.result().state, meta: t.meta() }))).toMatchInlineSnapshot(`
    {
      "a.test.js": {
        "test 1": {
          "meta": {},
          "state": "skipped",
        },
        "test 2": {
          "meta": {},
          "state": "skipped",
        },
      },
      "b.test.js": {
        "test 3": {
          "meta": {
            "ran": true,
          },
          "state": "skipped",
        },
        "test 4": {
          "meta": {
            "ran": true,
          },
          "state": "passed",
        },
      },
    }
  `)
})

test('runs all tests when no .only is present', async () => {
  const { buildTree, stderr } = await runInlineTests(
    {
      'a.test.js': `
      import { test } from 'vitest'
      test('test 1', { meta: { ran: true } }, () => {})
    `,
      'b.test.js': `
      import { test } from 'vitest'
      test('test 2', { meta: { ran: true } }, () => {})
    `,
    },
    {
      experimental: { preParse: true },
    },
  )

  expect(stderr).toBe('')
  expect(buildTree((t) => ({ state: t.result().state, meta: t.meta() }))).toMatchInlineSnapshot(`
    {
      "a.test.js": {
        "test 1": {
          "meta": {
            "ran": true,
          },
          "state": "passed",
        },
      },
      "b.test.js": {
        "test 2": {
          "meta": {
            "ran": true,
          },
          "state": "passed",
        },
      },
    }
  `)
})

test('filters tests by testNamePattern', async () => {
  const { buildTree, stderr } = await runInlineTests(
    {
      'a.test.js': `
      import { test } from 'vitest'
      test('hello world', { meta: { ran: true } }, () => {})
      test('foo bar', { meta: { ran: true } }, () => {})
    `,
      'b.test.js': `
      import { test } from 'vitest'
      test('another foo', { meta: { ran: true } }, () => {})
      test('unrelated', { meta: { ran: true } }, () => {})
    `,
    },
    {
      experimental: { preParse: true },
      testNamePattern: 'foo',
    },
  )

  expect(stderr).toBe('')
  expect(buildTree((t) => ({ state: t.result().state, meta: t.meta() }))).toMatchInlineSnapshot(`
    {
      "a.test.js": {
        "foo bar": {
          "meta": {
            "ran": true,
          },
          "state": "passed",
        },
        "hello world": {
          "meta": {
            "ran": true,
          },
          "state": "skipped",
        },
      },
      "b.test.js": {
        "another foo": {
          "meta": {
            "ran": true,
          },
          "state": "passed",
        },
        "unrelated": {
          "meta": {
            "ran": true,
          },
          "state": "skipped",
        },
      },
    }
  `)
})

test('does not execute files where all tests are filtered by testNamePattern', async () => {
  const { buildTree, stderr } = await runInlineTests(
    {
      'a.test.js': `
      import { test } from 'vitest'
      test('hello world', { meta: { ran: true } }, () => {})
    `,
      'b.test.js': `
      import { test } from 'vitest'
      test('foo bar', { meta: { ran: true } }, () => {})
    `,
    },
    {
      experimental: { preParse: true },
      testNamePattern: 'foo',
    },
  )

  expect(stderr).toBe('')
  expect(buildTree((t: TestCase) => ({ state: t.result().state, meta: t.meta() })))
    .toMatchInlineSnapshot(`
    {
      "a.test.js": {
        "hello world": {
          "meta": {},
          "state": "skipped",
        },
      },
      "b.test.js": {
        "foo bar": {
          "meta": {
            "ran": true,
          },
          "state": "passed",
        },
      },
    }
  `)
})

test('filters tests by tagsFilter', async () => {
  const { buildTree, stderr } = await runInlineTests(
    {
      'a.test.js': `
      import { test } from 'vitest'
      test('unit test', { tags: ['unit'], meta: { ran: true } }, () => {})
      test('e2e test', { tags: ['e2e'], meta: { ran: true } }, () => {})
    `,
      'b.test.js': `
      import { test } from 'vitest'
      test('another unit', { tags: ['unit'], meta: { ran: true } }, () => {})
      test('integration', { tags: ['integration'], meta: { ran: true } }, () => {})
    `,
    },
    {
      experimental: { preParse: true },
      tags: [{ name: 'unit' }, { name: 'e2e' }, { name: 'integration' }],
      tagsFilter: ['unit'],
    },
  )

  expect(stderr).toBe('')
  expect(buildTree((t) => ({ state: t.result().state, meta: t.meta() }))).toMatchInlineSnapshot(`
    {
      "a.test.js": {
        "e2e test": {
          "meta": {
            "ran": true,
          },
          "state": "skipped",
        },
        "unit test": {
          "meta": {
            "ran": true,
          },
          "state": "passed",
        },
      },
      "b.test.js": {
        "another unit": {
          "meta": {
            "ran": true,
          },
          "state": "passed",
        },
        "integration": {
          "meta": {
            "ran": true,
          },
          "state": "skipped",
        },
      },
    }
  `)
})

test('does not execute files where all tests are filtered by tagsFilter', async () => {
  const { buildTree, stderr } = await runInlineTests(
    {
      'a.test.js': `
      import { test } from 'vitest'
      test('e2e test', { tags: ['e2e'], meta: { ran: true } }, () => {})
    `,
      'b.test.js': `
      import { test } from 'vitest'
      test('unit test', { tags: ['unit'], meta: { ran: true } }, () => {})
    `,
    },
    {
      experimental: { preParse: true },
      tags: [{ name: 'unit' }, { name: 'e2e' }],
      tagsFilter: ['unit'],
    },
  )

  expect(stderr).toBe('')
  expect(buildTree((t) => ({ state: t.result().state, meta: t.meta() }))).toMatchInlineSnapshot(`
    {
      "a.test.js": {
        "e2e test": {
          "meta": {},
          "state": "skipped",
        },
      },
      "b.test.js": {
        "unit test": {
          "meta": {
            "ran": true,
          },
          "state": "passed",
        },
      },
    }
  `)
})

test('filters tests by testLines', async () => {
  const { fs, ctx, buildTree } = await runInlineTests(
    {
      // line 1: import
      // line 2: test 1
      // line 3: test 2
      'a.test.js': `import { test } from 'vitest'
test('test 1', { meta: { ran: true } }, () => {})
test('test 2', { meta: { ran: true } }, () => {})
`,
      'b.test.js': `import { test } from 'vitest'
test('test 3', { meta: { ran: true } }, () => {})
test('test 4', { meta: { ran: true } }, () => {})
`,
    },
    {
      experimental: { preParse: true },
      includeTaskLocation: true,
      standalone: true,
      watch: true,
    },
  )

  const vitest = ctx!
  const project = vitest.getRootProject()
  const specifications = [
    project.createSpecification(fs.resolveFile('./a.test.js'), { testLines: [3] }),
    project.createSpecification(fs.resolveFile('./b.test.js')),
  ]

  await vitest.parseSpecifications(specifications)

  expect(buildTree((t) => t.task.mode)).toMatchInlineSnapshot(`
    {
      "a.test.js": {
        "test 1": "skip",
        "test 2": "run",
      },
      "b.test.js": {
        "test 3": "run",
        "test 4": "run",
      },
    }
  `)
})

test('handles describe.only across files', async () => {
  const { buildTree, stderr } = await runInlineTests(
    {
      'a.test.js': `
      import { describe, test } from 'vitest'
      describe('suite a', () => {
        test('test 1', { meta: { ran: true } }, () => {})
      })
    `,
      'b.test.js': `
      import { describe, test } from 'vitest'
      describe.only('suite b', () => {
        test('test 2', { meta: { ran: true } }, () => {})
      })
    `,
    },
    {
      experimental: { preParse: true },
      allowOnly: true,
    },
  )

  expect(stderr).toBe('')
  expect(buildTree((t: TestCase) => ({ state: t.result().state, meta: t.meta() })))
    .toMatchInlineSnapshot(`
    {
      "a.test.js": {
        "suite a": {
          "test 1": {
            "meta": {},
            "state": "skipped",
          },
        },
      },
      "b.test.js": {
        "suite b": {
          "test 2": {
            "meta": {
              "ran": true,
            },
            "state": "passed",
          },
        },
      },
    }
  `)
})

test('ignores .only inside describe.skip across files', async () => {
  const { buildTree, stderr, exitCode } = await runInlineTests(
    {
      'a.test.js': `
      import { describe, expect, test } from 'vitest'
      describe.skip('temporarily disabled', () => {
        test.only('focused while debugging', () => {})
      })
      test('real test that should run (and fails)', () => {
        expect(1).toBe(2)
      })
    `,
      'b.test.js': `
      import { test } from 'vitest'
      test('b runs', () => {})
    `,
    },
    {
      experimental: { preParse: true },
      allowOnly: false,
    },
  )

  expect(stderr).toMatchInlineSnapshot(`
    "
    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

     FAIL  a.test.js > real test that should run (and fails)
    AssertionError: expected 1 to be 2 // Object.is equality

    - Expected
    + Received

    - 2
    + 1

     ❯ a.test.js:7:19
          5|       })
          6|       test('real test that should run (and fails)', () => {
          7|         expect(1).toBe(2)
           |                   ^
          8|       })
          9|

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

    "
  `)
  expect(exitCode).toBe(1)
  expect(buildTree((t: TestCase) => t.result().state)).toMatchInlineSnapshot(`
    {
      "a.test.js": {
        "real test that should run (and fails)": "failed",
        "temporarily disabled": {
          "focused while debugging": "skipped",
        },
      },
      "b.test.js": {
        "b runs": "passed",
      },
    }
  `)
})

test('keeps one test module per file', async () => {
  const { results, stderr } = await runInlineTests(
    {
      'a.test.js': `
      import { test } from 'vitest'
      test('test 1', () => {})
    `,
      'b.test.js': `
      import { test } from 'vitest'
      test('test 2', () => {})
    `,
    },
    {
      experimental: { preParse: true },
    },
  )

  expect(stderr).toBe('')
  expect(
    results.map((testModule) => `${testModule.relativeModuleId}: ${testModule.state()}`).sort(),
  ).toMatchInlineSnapshot(`
      [
        "a.test.js: passed",
        "b.test.js: passed",
      ]
    `)
})
