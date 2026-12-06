import { escapeHtml } from '../lib/html.ts'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { randomInt } from 'node:crypto'
import vm from 'node:vm'
import test from 'node:test'
import ts from 'typescript'
import { z } from 'zod'
import { otpVerifier, matchesOtp } from '../lib/otp.ts'
import { formAccessProof } from '../lib/form-access.ts'

process.env.SUPABASE_SERVICE_ROLE_KEY = 'fixture'

function loadRoute(name, state) {
  const source = readFileSync(`app/api/forms/[id]/${name}/route.ts`, 'utf8')
  const logs = []
  const client = {
    rpc: async () => ({ data: state.rateAllowed ?? true, error: null }),
    from(table) {
      const chain = new Proxy({}, { get(_target, method) {
        if (method === 'then') return resolve => resolve(table === 'forms'
          ? { data: { id: 'fixture-form', title: state.title || 'Fixture', status: 'published', settings: {} }, error: null }
          : state.result)
        return (...args) => {
          if (method === 'insert') state.insert = args[0]
          return chain
        }
      } })
      return chain
    },
  }
  const imports = {
    'node:crypto': { randomInt },
    '@supabase/ssr': { createServerClient: () => client },
    '@supabase/supabase-js': { createClient: () => client },
    'next/headers': { cookies: async () => ({ getAll: () => [] }) },
    'next/server': { NextResponse: { json: (body, options) => Response.json(body, options) } },
    zod: { z },
    '@/lib/html': { escapeHtml },
    '@/lib/otp': { otpVerifier, matchesOtp },
    '@/lib/form-access': { formAccessProof },
    '@/lib/email/resend': { resend: { emails: { send: async payload => {
      state.email = payload
      if (state.throwDelivery) throw new Error('SECRET_PROVIDER_DETAIL')
      return { error: state.deliveryError }
    } } } },
  }
  const exports = {}
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
    exports, require: id => { assert.ok(id in imports, `Unexpected import ${id}`); return imports[id] },
    process: { env: { NEXT_PUBLIC_SUPABASE_URL: 'http://fixture.invalid', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'fixture', SUPABASE_SERVICE_ROLE_KEY: 'fixture', RESEND_API_KEY: 'fixture', RESEND_FROM_EMAIL: state.sender } },
    console: { error: (...args) => logs.push(args.join(' ')), log: (...args) => logs.push(args.join(' ')), warn: (...args) => logs.push(args.join(' ')) },
    Response, Date,
  })
  return { post: body => exports.POST(new Request('http://localhost/test', { method: 'POST', body: JSON.stringify(body) }), { params: Promise.resolve({ id: 'fixture-form' }) }), logs }
}

test('OTP delivery sends the stored code and excludes private values from logs', async () => {
  const state = { result: { error: null }, sender: 'FormSetu <mail@example.invalid>' }
  const route = loadRoute('send-otp', state)
  const response = await route.post({ email: 'private-fixture@example.invalid' })
  assert.equal(response.status, 200)
  assert.equal(state.email.from, state.sender)
  const code = state.email.html.match(/>\s*(\d{6})\s*<\/div>/)?.[1]
  assert.ok(code)
  assert.match(state.insert[0].otp, /^hmac:/)
  assert.equal(matchesOtp(state.insert[0].otp, 'fixture-form', 'private-fixture@example.invalid', code), true)
  assert.equal(route.logs.join('').includes(state.insert[0].otp), false)
  assert.equal(route.logs.join('').includes('private-fixture'), false)
})

test('OTP throttling returns 429 without issuing a new code', async () => {
  const state = { result: { error: null }, rateAllowed: false }
  const route = loadRoute('send-otp', state)
  assert.equal((await route.post({ email: 'private-fixture@example.invalid' })).status, 429)
  assert.equal(state.insert, undefined)
  assert.equal(state.email, undefined)
})

test('OTP provider errors are opaque and delivery failure does not report success', async () => {
  for (const throwDelivery of [false, true]) {
    const route = loadRoute('send-otp', { result: { error: null }, deliveryError: { message: 'SECRET_PROVIDER_DETAIL' }, throwDelivery })
    const response = await route.post({ email: 'private-fixture@example.invalid' })
    assert.equal(response.status, throwDelivery ? 500 : 503)
    assert.equal((await response.text()).includes('SECRET_PROVIDER_DETAIL'), false)
    assert.equal(route.logs.join('').includes('SECRET_PROVIDER_DETAIL'), false)
  }
})

test('OTP verification database failure is opaque', async () => {
  const route = loadRoute('verify-otp', { result: { data: null, error: { message: 'SECRET_DATABASE_DETAIL' } } })
  const response = await route.post({ email: 'private-fixture@example.invalid', code: '123456' })
  assert.equal(response.status, 400)
  assert.equal((await response.text()).includes('SECRET_DATABASE_DETAIL'), false)
  assert.equal(route.logs.join('').includes('123456'), false)
})


test('OTP emails escape stored form titles', async () => {
  const state = { title: '<img src=x onerror=alert(1)>', result: { error: null } }
  const route = loadRoute('send-otp', state)
  assert.equal((await route.post({ email: 'private-fixture@example.invalid' })).status, 200)
  assert.equal(state.email.html.includes('<img'), false)
  assert.ok(state.email.html.includes('&lt;img'))
})
