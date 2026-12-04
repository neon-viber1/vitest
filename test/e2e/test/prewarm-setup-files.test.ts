import { expect, test } from 'vitest'
import { runInlineTests } from '../../test-utils'

test.for(['forks', 'threads'] as const)(
  '%s: test file imports are warm when a setup file imports a module',
  async (pool) => {
    const { stderr, testTree } = await runInlineTests(
      {
        'count-fetches.js': /* js */ `
          const state = globalThis.__vitest_worker__
          const rpc = state.rpc
          globalThis.__fetched = []
          state.rpc = new Proxy(rpc, {
            get(target, key) {
              const value = target[key]
              if (key !== 'fetch') {
                return value
              }
              return (id, ...args) => {
                globalThis.__fetched.push(id)
                return value(id, ...args)
              }
            },
          })
        `,
        'setup.js': /* js */ `
          import './setup-dep.js'
        `,
        'setup-dep.js': /* js */ `
          export const value = 1
        `,
        'a.js': /* js */ `
          import { b } from './b.js'
          export const a = b + 1
        `,
        'b.js': /* js */ `
          import { c } from './c.js'
          export const b = c + 1
        `,
        'c.js': `export const c = 1`,
        'chain.test.js': /* js */ `
          import { expect, test } from 'vitest'
          import { a } from './a.js'

          test('graph is served from the warm snapshot', () => {
            expect(a).toBe(3)
            const fetched = globalThis.__fetched.map((id) => id.replace(/.*\\//, ''))
            expect(fetched.filter((id) => ['a.js', 'b.js', 'c.js'].includes(id))).toEqual([])
          })
        `,
        'vitest.config.js': {
          test: {
            pool,
            isolate: true,
            setupFiles: ['./count-fetches.js', './setup.js'],
          },
        },
      },
      { pool },
    )

    expect(stderr).toBe('')
    expect(testTree()).toMatchInlineSnapshot(`
      {
        "chain.test.js": {
          "graph is served from the warm snapshot": "passed",
        },
      }
    `)
  },
)
