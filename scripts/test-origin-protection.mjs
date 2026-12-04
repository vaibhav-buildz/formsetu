import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import ts from 'typescript'

test('API middleware rejects foreign-origin mutations and permits normal API clients', async () => {
  const exports = {}
  vm.runInNewContext(ts.transpileModule(readFileSync('middleware.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
    exports, process: { env: {} },
    require: name => name === 'next/server' ? { NextResponse: { next: () => new Response(null), json: Response.json } } : { createServerClient() { throw Error('API guard must not make auth calls') } },
  })
  for (const [origin, expected] of [['https://attacker.invalid', 403], ['null', 403], ['https://formsetu.example', 200], [null, 200]]) {
    const response = await exports.middleware({ method: 'POST', nextUrl: new URL('https://formsetu.example/api/forms/create'), headers: new Headers(origin ? { origin } : {}) })
    assert.equal(response.status, expected)
  }
})
