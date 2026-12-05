import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { stripVTControlCharacters } from 'node:util'
import { resolve } from 'pathe'
import { describe, expect, onTestFinished, test } from 'vitest'
import { useTmpFS } from '../../test-utils'

const globalSetup = (teardown: string) => /* js */ `
import { writeFileSync } from 'node:fs'

export default function () {
  return async () => {
    writeFileSync(new URL('./teardown-marker.txt', import.meta.url), 'teardown')
    ${teardown}
  }
}
`

const slowTest = /* js */ `
import { test } from 'vitest'

test('slow', async () => {
  console.log('test-started')
  await new Promise((resolve) => setTimeout(resolve, 60_000))
})
`

// Windows cannot send POSIX signals that a process can handle
describe.skipIf(process.platform === 'win32')('signals', () => {
  test.for(['SIGTERM', 'SIGINT'] as const)(
    'first %s cancels the run and waits for global teardown',
    async (signal) => {
      const { root } = useTmpFS({
        'globalSetup.js': globalSetup(''),
        'basic.test.js': slowTest,
        'vitest.config.js': { test: { globalSetup: './globalSetup.js' } },
      })
      const vitest = startVitest(root)

      await vitest.waitForOutput('test-started')
      vitest.kill(signal)
      const { exitCode, output } = await vitest.closed

      expect({
        exitCode,
        teardown: existsSync(resolve(root, 'teardown-marker.txt')),
        message: output.match(/SIG\w+ received.*/)?.[0],
      }).toEqual({
        exitCode: signal === 'SIGTERM' ? 143 : 130,
        teardown: true,
        message: `${signal} received. Closing Vitest, send ${signal} again to exit forcefully.`,
      })
    },
  )

  test('keeps the failure code of a test that failed before the signal', async () => {
    const { root } = useTmpFS({
      'globalSetup.js': globalSetup(''),
      'basic.test.js': /* js */ `
        import { expect, test } from 'vitest'

        test('fails', () => {
          expect(1).toBe(2)
        })

        test('slow', async () => {
          console.log('test-started')
          await new Promise((resolve) => setTimeout(resolve, 60_000))
        })
      `,
      'vitest.config.js': { test: { globalSetup: './globalSetup.js' } },
    })
    const vitest = startVitest(root)

    await vitest.waitForOutput('test-started')
    vitest.kill('SIGTERM')
    const { exitCode } = await vitest.closed

    expect({
      exitCode,
      teardown: existsSync(resolve(root, 'teardown-marker.txt')),
    }).toEqual({ exitCode: 1, teardown: true })
  })

  test('second signal exits without waiting for teardown', async () => {
    const { root } = useTmpFS({
      'globalSetup.js': globalSetup(/* js */ `
        console.log('teardown-started')
        await new Promise(() => setInterval(() => {}, 1_000))
      `),
      'basic.test.js': slowTest,
      'vitest.config.js': { test: { globalSetup: './globalSetup.js' } },
    })
    const vitest = startVitest(root)

    await vitest.waitForOutput('test-started')
    vitest.kill('SIGTERM')
    await vitest.waitForOutput('teardown-started')
    const start = performance.now()
    vitest.kill('SIGTERM')
    const { exitCode } = await vitest.closed

    expect(exitCode).toBe(143)
    // much less than the default teardownTimeout of 10s
    expect(performance.now() - start).toBeLessThan(5_000)
  })

  test('single signal is bounded by teardownTimeout when teardown hangs', async () => {
    const { root } = useTmpFS({
      'globalSetup.js': globalSetup(/* js */ `
        console.log('teardown-started')
        await new Promise(() => setInterval(() => {}, 1_000))
      `),
      'basic.test.js': slowTest,
      'vitest.config.js': {
        test: { globalSetup: './globalSetup.js', teardownTimeout: 500 },
      },
    })
    const vitest = startVitest(root)

    await vitest.waitForOutput('test-started')
    vitest.kill('SIGTERM')
    const { exitCode, output } = await vitest.closed

    expect(exitCode).toBe(143)
    expect(output).toMatch('close timed out after 500ms')
  })
})

function startVitest(root: string) {
  const subprocess = spawn(
    process.execPath,
    [resolve('node_modules/vitest/vitest.mjs'), 'run', '--maxWorkers=1', '--reporter=default'],
    {
      cwd: root,
      env: { ...process.env, AI_AGENT: '', NO_COLOR: '1' },
      stdio: ['pipe', 'pipe', 'pipe'],
    },
  )

  let output = ''
  const listeners = new Set<() => void>()
  const onData = (chunk: Buffer) => {
    output += stripVTControlCharacters(chunk.toString())
    listeners.forEach((listener) => listener())
  }
  subprocess.stdout.on('data', onData)
  subprocess.stderr.on('data', onData)

  const closed = new Promise<{ exitCode: number | null; output: string }>((resolve) => {
    subprocess.once('close', (exitCode) => resolve({ exitCode, output }))
  })

  onTestFinished(async () => {
    if (subprocess.exitCode === null) {
      subprocess.kill('SIGKILL')
    }
    await closed
  })

  return {
    closed,
    kill: (signal: NodeJS.Signals) => subprocess.kill(signal),
    waitForOutput: (text: string) =>
      new Promise<void>((resolve, reject) => {
        const check = () => {
          if (output.includes(text)) {
            listeners.delete(check)
            resolve()
          }
        }
        listeners.add(check)
        check()
        closed.then(() => reject(new Error(`Vitest exited before printing "${text}":\n${output}`)))
      }),
  }
}
