import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import ts from 'typescript'

test('auth callback uses canonical HTTPS origin and rejects redirect authority injection', async () => {
  const exports = {}
  vm.runInNewContext(ts.transpileModule(readFileSync('app/auth/callback/route.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
    exports, URL, process: { env: { NEXT_PUBLIC_APP_URL: 'https://forms.example' } },
    require: name => name === 'next/server' ? { NextResponse: { redirect: value => Response.redirect(value) } } : name === 'next/headers' ? { cookies: async () => ({ getAll: () => [] }) } : { createServerClient: () => ({ auth: { exchangeCodeForSession: async () => ({ error: null }) } }) },
  })
  for (const next of ['@attacker.invalid', '//attacker.invalid', '/\\attacker.invalid', 'https://attacker.invalid', '/reset-password']) {
    const response = await exports.GET(new Request('http://127.0.0.1:3100/auth/callback?code=synthetic&next=' + encodeURIComponent(next)))
    const destination = new URL(response.headers.get('location'))
    assert.equal(destination.origin, 'https://forms.example')
    assert.equal(destination.pathname, next === '/reset-password' ? next : '/dashboard')
  }
})
