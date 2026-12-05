import { parseAst } from 'vite'
import { describe, expect, it } from 'vitest'
import { generateContextModule } from '../../../packages/browser/src/node/plugins/pluginContext'

const distContextPath =
  "/@fs/tmp/vitest's-browser-path-repro/node_modules/@vitest/browser/dist/context.js"
const userEventPath =
  "/@fs/tmp/vitest's-browser-path-repro/node_modules/@testing-library/user-event/dist/esm/index.js"

function getImportSources(code: string) {
  const ast = parseAst(code)
  return ast.body.flatMap((node) => (node.type === 'ImportDeclaration' ? [node.source.value] : []))
}

describe('generateContextModule', () => {
  it('generates valid code when the context path contains an apostrophe', () => {
    const code = generateContextModule({
      distContextPath,
      userEventPath: undefined,
      providerName: 'playwright',
      commandsCode: '',
    })

    expect(getImportSources(code)).toMatchInlineSnapshot(`
      [
        "/@fs/tmp/vitest's-browser-path-repro/node_modules/@vitest/browser/dist/context.js",
      ]
    `)
  })

  it('generates valid code when the user-event path contains an apostrophe', () => {
    const code = generateContextModule({
      distContextPath,
      userEventPath,
      providerName: 'preview',
      commandsCode: '',
    })

    expect(getImportSources(code)).toMatchInlineSnapshot(`
      [
        "/@fs/tmp/vitest's-browser-path-repro/node_modules/@vitest/browser/dist/context.js",
        "/@fs/tmp/vitest's-browser-path-repro/node_modules/@testing-library/user-event/dist/esm/index.js",
      ]
    `)
  })
})
