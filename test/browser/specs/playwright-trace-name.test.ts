import { expect, test } from 'vitest'
import { provider, runInlineBrowserTests } from './utils'

const traceZipPattern = /^chromium-(.+?)-(-?\d+-\d+)-(\d+)-(\d+)\.trace\.zip$/

test.runIf(provider.name === 'playwright')(
  'tests with the same name in different files get different traces',
  async () => {
    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
    const { stderr, testTree, fs } = await runInlineBrowserTests(
      Object.fromEntries(
        files.map((file) => [
          `${file}.test.ts`,
          /* ts */ `
            import { test } from 'vitest'

            test('Default', async () => {
              await new Promise((resolve) => setTimeout(resolve, 50))
            })
          `,
        ]),
      ),
      {
        maxWorkers: files.length,
        fileParallelism: true,
        browser: {
          instances: [{ browser: 'chromium' }],
          trace: { mode: 'on', tracesDir: './traces' },
        },
      },
    )

    expect(stderr).toBe('')
    expect(testTree()).toMatchInlineSnapshot(`
      {
        "a.test.ts": {
          "Default": "passed",
        },
        "b.test.ts": {
          "Default": "passed",
        },
        "c.test.ts": {
          "Default": "passed",
        },
        "d.test.ts": {
          "Default": "passed",
        },
        "e.test.ts": {
          "Default": "passed",
        },
        "f.test.ts": {
          "Default": "passed",
        },
        "g.test.ts": {
          "Default": "passed",
        },
        "h.test.ts": {
          "Default": "passed",
        },
      }
    `)

    const traces = fs
      .readdir('traces')
      .filter((file) => file.endsWith('.trace.zip'))
      .sort()
    expect(new Set(traces).size).toBe(files.length)
    expect(traces.map((file) => file.replace(traceZipPattern, 'chromium-$1-<id>-$3-$4')))
      .toMatchInlineSnapshot(`
      [
        "chromium-Default-<id>-0-0",
        "chromium-Default-<id>-0-0",
        "chromium-Default-<id>-0-0",
        "chromium-Default-<id>-0-0",
        "chromium-Default-<id>-0-0",
        "chromium-Default-<id>-0-0",
        "chromium-Default-<id>-0-0",
        "chromium-Default-<id>-0-0",
      ]
    `)
  },
)

test.runIf(provider.name === 'playwright')('trace name of a long test name is cut', async () => {
  const longName = 'x'.repeat(300)
  const { stderr, testTree, fs } = await runInlineBrowserTests(
    {
      'long.test.ts': /* ts */ `
        import { test } from 'vitest'

        test('${longName}', () => {})
      `,
    },
    {
      browser: {
        instances: [{ browser: 'chromium' }],
        trace: 'on',
      },
    },
  )

  expect(stderr).toBe('')
  expect(testTree()).toEqual({ 'long.test.ts': { [longName]: 'passed' } })

  const traces = fs.readdir('__traces__/long.test.ts')
  expect(traces).toHaveLength(1)
  const [trace] = traces
  expect(Buffer.byteLength(trace)).toBeLessThan(255)
  expect(trace.startsWith(`chromium-${'x'.repeat(100)}-`)).toBe(true)
  expect(trace.slice(`chromium-${'x'.repeat(100)}-`.length)).toMatch(/^-?\d+-\d+-0-0\.trace\.zip$/)
})
