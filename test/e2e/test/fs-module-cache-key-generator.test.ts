import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'pathe'
import { expect, test } from 'vitest'
import { runInlineTests } from '#test-utils'

function createFixtures(instances: string) {
  return {
    'vitest.config.ts': /* ts */ `
      import { appendFileSync } from 'node:fs'
      import { playwright } from '@vitest/browser-playwright'
      import { defineConfig } from 'vitest/config'

      export default defineConfig({
        plugins: [{
          name: 'key-generator',
          configureVitest({ project, defineCacheKeyGenerator }) {
            defineCacheKeyGenerator(({ id }) => {
              appendFileSync(
                project.config.root + '/generator.log',
                project.name + '|' + id.split('/').at(-1) + '\\n',
              )
              return false
            })
          },
        }],
        test: {
          fsModuleCache: true,
          fsModuleCachePath: './cache',
          projects: [
            { test: { name: 'node', include: ['node.test.ts'] } },
            {
              test: {
                name: 'browser',
                include: ['browser.test.ts'],
                browser: {
                  enabled: true,
                  provider: playwright(),
                  headless: true,
                  instances: ${instances},
                },
              },
            },
          ],
        },
      })
    `,
    'answer.ts': `export const answer = 42`,
    'node.test.ts': /* ts */ `
      import { expect, test } from 'vitest'
      import { answer } from './answer'

      test('answer', () => expect(answer).toBe(42))
    `,
    'browser.test.ts': /* ts */ `
      import { expect, test } from 'vitest'
      import { answer } from './answer'

      test('answer', () => expect(answer).toBe(42))
    `,
  }
}

async function runRelated(project: string, instances = `[{ browser: 'chromium' }]`) {
  const result = await runInlineTests(createFixtures(instances), {
    config: 'vitest.config.ts',
    related: ['answer.ts'],
    project,
  })
  const logPath = join(result.root, 'generator.log')
  const generated = existsSync(logPath)
    ? [...new Set(readFileSync(logPath, 'utf-8').split('\n').filter(Boolean))]
        .filter((entry) => /\|(answer|node\.test|browser\.test)\.ts$/.test(entry))
        .sort()
    : []
  const cachePath = join(result.root, 'cache')
  const cachedFiles = existsSync(cachePath)
    ? readdirSync(cachePath).filter((file) => /^[\da-f]{40}$/.test(file))
    : []
  return { result, generated, cachedFiles }
}

test('cache key generator runs for node project modules', async () => {
  const { result, generated, cachedFiles } = await runRelated('node')

  expect(result.stderr).toBe('')
  expect(result.testTree()).toMatchInlineSnapshot(`
    {
      "node.test.ts": {
        "answer": "passed",
      },
    }
  `)
  expect(generated).toMatchInlineSnapshot(`
    [
      "node|answer.ts",
      "node|node.test.ts",
    ]
  `)
  expect(cachedFiles).toEqual([])
})

test('cache key generator runs for browser instance modules', async () => {
  const { result, generated, cachedFiles } = await runRelated('browser')

  expect(result.stderr).toBe('')
  expect(result.testTree()).toMatchInlineSnapshot(`
    {
      "browser.test.ts": {
        "answer": "passed",
      },
    }
  `)
  expect(generated).toMatchInlineSnapshot(`
    [
      "browser (chromium)|answer.ts",
      "browser (chromium)|browser.test.ts",
    ]
  `)
  expect(cachedFiles).toEqual([])
})

test('cache key generator runs for modules shared by several browser instances', async () => {
  const { result, generated, cachedFiles } = await runRelated(
    'browser',
    `[{ browser: 'chromium', name: 'first' }, { browser: 'chromium', name: 'second' }]`,
  )

  expect(result.stderr).toBe('')
  expect(result.testTree()).toMatchInlineSnapshot(`
    {
      "browser.test.ts": {
        "answer": "passed",
      },
    }
  `)
  expect(generated).toMatchInlineSnapshot(`
    [
      "first|answer.ts",
      "first|browser.test.ts",
    ]
  `)
  expect(cachedFiles).toEqual([])
})
