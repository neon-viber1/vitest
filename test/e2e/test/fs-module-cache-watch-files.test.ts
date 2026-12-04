import { readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'pathe'
import { expect, test } from 'vitest'
import { runInlineTests, runVitest } from '#test-utils'

function cacheTimestamps(cachePath: string) {
  return readdirSync(cachePath).map((file) => [file, statSync(join(cachePath, file)).mtimeMs])
}

const structure = (helperValue: string) => ({
  'vitest.config.js': /* js */ `
    import { readFileSync } from 'node:fs'
    import { fileURLToPath } from 'node:url'

    const helperFile = fileURLToPath(new URL('./helper.js', import.meta.url))

    export default {
      plugins: [
        {
          name: 'inline-helper-value',
          transform(code, id) {
            if (id.endsWith('/consumer.js')) {
              this.addWatchFile(helperFile)
              let value = 'missing'
              try {
                value = readFileSync(helperFile, 'utf8').match(/'(.*)'/)[1]
              } catch {}
              return code.replace('HELPER_VALUE', JSON.stringify(value))
            }
          },
        },
      ],
      test: {
        fsModuleCache: true,
        fsModuleCachePath: './node_modules/.vitest-fs-cache',
      },
    }
  `,
  'helper.js': `export const helper = '${helperValue}'`,
  'consumer.js': `export const value = HELPER_VALUE`,
  'consumer.test.js': /* js */ `
    import { expect, test } from 'vitest'
    import { value } from './consumer.js'
    test('value', () => {
      expect(value).toBe(process.env.EXPECTED_VALUE)
    })
  `,
})

async function rerun(root: string, expected: string) {
  process.env.EXPECTED_VALUE = expected
  try {
    return await runVitest({ root })
  } finally {
    delete process.env.EXPECTED_VALUE
  }
}

async function coldRun(helperValue: string) {
  process.env.EXPECTED_VALUE = helperValue
  try {
    const cold = await runInlineTests(structure(helperValue))
    await cold.ctx?.close()
    return cold
  } finally {
    delete process.env.EXPECTED_VALUE
  }
}

test('a changed watched file is a cache miss', async () => {
  const cold = await coldRun('one')
  expect(cold.stderr).toBe('')
  expect(cold.errorTree()).toMatchInlineSnapshot(`
    {
      "consumer.test.js": {
        "value": "passed",
      },
    }
  `)

  writeFileSync(join(cold.root, 'helper.js'), `export const helper = 'two'`)
  const warm = await rerun(cold.root, 'two')
  expect(warm.stderr).toBe('')
  expect(warm.errorTree()).toMatchInlineSnapshot(`
    {
      "consumer.test.js": {
        "value": "passed",
      },
    }
  `)
})

test('an unchanged watched file is a cache hit', async () => {
  const cold = await coldRun('one')
  expect(cold.stderr).toBe('')

  const cachePath = join(cold.root, 'node_modules/.vitest-fs-cache')
  const timestamps = cacheTimestamps(cachePath)

  const warm = await rerun(cold.root, 'one')
  expect(warm.stderr).toBe('')
  expect(cacheTimestamps(cachePath)).toEqual(timestamps)
  expect(warm.errorTree()).toMatchInlineSnapshot(`
    {
      "consumer.test.js": {
        "value": "passed",
      },
    }
  `)
})

test('a deleted watched file is a cache miss', async () => {
  const cold = await coldRun('one')
  expect(cold.stderr).toBe('')

  rmSync(join(cold.root, 'helper.js'))
  const warm = await rerun(cold.root, 'missing')
  expect(warm.stderr).toBe('')
  expect(warm.errorTree()).toMatchInlineSnapshot(`
    {
      "consumer.test.js": {
        "value": "passed",
      },
    }
  `)
})
