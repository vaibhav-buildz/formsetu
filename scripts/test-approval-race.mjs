import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import ts from 'typescript'
import { escapeHtml } from '../lib/html.ts'

test('approval compare-and-swap permits one concurrent decision and escapes stored HTML', async () => {
  let metadata = { approvals: { status: 'pending', currentStage: 1, history: [] } }
  const snapshot = structuredClone(metadata)
  let reads = 0
  let release
  const barrier = new Promise(resolve => { release = resolve })
  const client = { from(table) {
    let update
    let expected
    const chain = new Proxy({}, { get(_target, method) {
      if (method === 'then') return async resolve => {
        if (table === 'forms') return resolve({ data: { title: '<script>private()</script>', settings: { approvalWorkflow: { enabled: true, stages: [{ stage: 1, approverEmail: 'fixture@example.invalid' }] } } } })
        if (!update) {
          if (++reads === 2) release()
          await barrier
          return resolve({ data: { id: 'response', form_id: 'form', metadata: structuredClone(snapshot) } })
        }
        assert.equal(typeof expected, 'string', 'PostgREST JSON equality must receive serialized JSON')
        if (JSON.stringify(metadata) !== expected) return resolve({ data: null, error: null })
        metadata = update.metadata
        return resolve({ data: { id: 'response' }, error: null })
      }
      return (...args) => {
        if (method === 'update') update = args[0]
        if (method === 'eq' && args[0] === 'metadata') expected = args[1]
        return chain
      }
    } })
    return chain
  } }
  const payload = { responseId: 'response', formId: 'form', stage: 1, approverEmail: 'fixture@example.invalid', action: 'approve' }
  const imports = {
    '@supabase/supabase-js': { createClient: () => client },
    '@/lib/approval-token': { verifyApprovalToken: () => payload, createApprovalToken: () => 'fixture' },
    '@/lib/email/resend': { resend: { emails: { send() { throw new Error('No next stage should notify') } } } },
    '@/lib/html': { escapeHtml },
  }
  const exports = {}
  const source = readFileSync('app/api/approvals/[token]/route.ts', 'utf8')
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
    exports, require: name => { assert.ok(name in imports); return imports[name] },
    URL, Response, structuredClone, Date, process: { env: {} }, console,
  })
  const request = () => exports.POST(new Request('http://localhost/api/approvals/fixture', { method: 'POST' }), { params: Promise.resolve({ token: 'fixture' }) })
  const responses = await Promise.all([request(), request()])
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 409])
  assert.equal(metadata.approvals.history.length, 1)
  const html = await responses.find(r => r.status === 200).text()
  assert.equal(html.includes('<script>'), false)
  assert.ok(html.includes('&lt;script&gt;'))
})
