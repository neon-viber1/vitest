import type { Vitest } from 'vitest/node'
import { expect, test } from 'vitest'
import { runInlineTests, StableTestFileOrderSorter } from '../../test-utils'

const indexes = Array.from({ length: 10 }, (_, i) => i)

function createImportLog(index: number) {
  return `appendFileSync(new URL('./imports.log', import.meta.url), 'f${index}\\n')`
}

function createBailFixture() {
  return {
    './setup.js': `
import { appendFileSync } from 'node:fs'
appendFileSync(new URL('./imports.log', import.meta.url), 'setup\\n')
`,
    ...Object.fromEntries(
      indexes.map((i) => [
        `./f${i}.test.js`,
        `
import { appendFileSync } from 'node:fs'
import { expect, test } from 'vitest'
${createImportLog(i)}
test('t${i}', () => { expect(${i}).toBe(${i === 0 ? 1 : i}) })
`,
      ]),
    ),
  }
}

function getTestFilesSummary(stdout: string) {
  return stdout.match(/Test Files .*/)?.[0]
}

test.for(['threads', 'forks'] as const)(
  'bail stops importing test files with isolate: false (%s)',
  async (pool) => {
    const config = {
      pool,
      bail: 1,
      maxWorkers: 1,
      setupFiles: ['./setup.js'],
      sequence: { sequencer: StableTestFileOrderSorter },
    }

    const nonIsolated = await runInlineTests(createBailFixture(), { ...config, isolate: false })

    expect(nonIsolated.fs.readFile('./imports.log')).toBe('setup\nf0\n')
    expect(nonIsolated.errorTree()).toMatchInlineSnapshot(`
      {
        "f0.test.js": {
          "t0": [
            "expected +0 to be 1 // Object.is equality",
          ],
        },
        "f1.test.js": {},
        "f2.test.js": {},
        "f3.test.js": {},
        "f4.test.js": {},
        "f5.test.js": {},
        "f6.test.js": {},
        "f7.test.js": {},
        "f8.test.js": {},
        "f9.test.js": {},
      }
    `)
    expect(getTestFilesSummary(nonIsolated.stdout)).toMatchInlineSnapshot(
      `"Test Files  1 failed (10)"`,
    )

    const isolated = await runInlineTests(createBailFixture(), { ...config, isolate: true })

    expect(isolated.fs.readFile('./imports.log')).toBe('setup\nf0\n')
    expect(isolated.errorTree()).toEqual(nonIsolated.errorTree())
    expect(getTestFilesSummary(isolated.stdout)).toBe(getTestFilesSummary(nonIsolated.stdout))
  },
)

test('cancelCurrentRun stops importing test files with isolate: false', async () => {
  let vitest: Vitest | undefined
  let cancelled = false

  const { stderr, fs, testTree, ctx } = await runInlineTests(
    Object.fromEntries(
      indexes.map((i) => [
        `./f${i}.test.js`,
        i === 0
          ? `
import { appendFileSync, existsSync, writeFileSync } from 'node:fs'
import { test } from 'vitest'
${createImportLog(i)}
const marker = new URL('./cancelled.marker', import.meta.url)
test('t0', async ({ signal }) => {
  if (!existsSync(marker)) {
    writeFileSync(marker, '')
    await new Promise((resolve) => signal.addEventListener('abort', resolve))
  }
})
`
          : `
import { appendFileSync } from 'node:fs'
import { test } from 'vitest'
${createImportLog(i)}
test('t${i}', () => {})
`,
      ]),
    ),
    {
      isolate: false,
      maxWorkers: 1,
      sequence: { sequencer: StableTestFileOrderSorter },
      reporters: [
        {
          onInit(ctx) {
            vitest = ctx
          },
          onTestCaseReady(testCase) {
            if (testCase.name === 't0' && !cancelled) {
              cancelled = true
              void vitest!.cancelCurrentRun('keyboard-input')
            }
          },
        },
      ],
    },
  )

  expect(stderr).toBe('')
  expect(fs.readFile('./imports.log')).toBe('f0\n')
  expect(testTree()).toMatchInlineSnapshot(`
    {
      "f0.test.js": {
        "t0": "skipped",
      },
      "f1.test.js": {},
      "f2.test.js": {},
      "f3.test.js": {},
      "f4.test.js": {},
      "f5.test.js": {},
      "f6.test.js": {},
      "f7.test.js": {},
      "f8.test.js": {},
      "f9.test.js": {},
    }
  `)

  // the next run is not affected by the previous cancel
  await ctx!.start()

  expect(fs.readFile('./imports.log')).toBe(`f0\n${indexes.map((i) => `f${i}\n`).join('')}`)
  expect(testTree()).toMatchInlineSnapshot(`
    {
      "f0.test.js": {
        "t0": "passed",
      },
      "f1.test.js": {
        "t1": "passed",
      },
      "f2.test.js": {
        "t2": "passed",
      },
      "f3.test.js": {
        "t3": "passed",
      },
      "f4.test.js": {
        "t4": "passed",
      },
      "f5.test.js": {
        "t5": "passed",
      },
      "f6.test.js": {
        "t6": "passed",
      },
      "f7.test.js": {
        "t7": "passed",
      },
      "f8.test.js": {
        "t8": "passed",
      },
      "f9.test.js": {
        "t9": "passed",
      },
    }
  `)
})
