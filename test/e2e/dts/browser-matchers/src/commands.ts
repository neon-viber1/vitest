import type { BrowserCommandContext, ProjectBrowser } from 'vitest/node'
import { expect, test } from 'vitest'
import { page } from 'vitest/browser'

declare module 'vitest/browser' {
  interface BrowserCommands {
    myCommand: (arg: string) => Promise<void>
  }
}

export async function trigger(browser: ProjectBrowser, context: BrowserCommandContext) {
  await browser.triggerCommand('myCommand', context, 'value')
  // @ts-expect-error wrong argument type
  await browser.triggerCommand('myCommand', context, 1)
  // @ts-expect-error unknown command
  await browser.triggerCommand('unknownCommand', context, 'value')

  await context.triggerCommand('myCommand', 'value')
  // @ts-expect-error wrong argument type
  await context.triggerCommand('myCommand', 1)
  // @ts-expect-error unknown command
  await context.triggerCommand('unknownCommand', 'value')
}

test('browser matchers are available when importing vitest/browser', async () => {
  await expect.element(page.getByRole('button')).toBeInTheDocument()
  expect(document.body).toBeInTheDocument()
})
