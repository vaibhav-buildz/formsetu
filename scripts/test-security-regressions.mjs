import assert from 'node:assert/strict'
import test from 'node:test'
import { formAccessProof, verifyFormAccess } from '../lib/form-access.ts'
import { createApprovalToken, verifyApprovalToken } from '../lib/approval-token.ts'
import { publicFormSettings, publicQuestion } from '../lib/public-form.ts'

process.env.SUPABASE_SERVICE_ROLE_KEY = 'isolated-regression-key'

test('public question projection removes unknown internal fields and nested settings', () => {
  const value = publicQuestion({ id: 'q', title: 'Visible', type: 'short_text', position: 0, required: true, internal_token: 'secret', settings: { placeholder: 'Your answer', providerKey: 'secret' }, rules: [{ ifQuestionId: 'other', operator: 'equals', value: 'yes', action: 'show', auditEmail: 'secret' }] })
  assert.equal(JSON.stringify(value).includes('secret'), false)
  assert.equal(value.settings.placeholder, 'Your answer')
  assert.equal(value.rules[0].value, 'yes')
})

test('password proof is scoped to form and password version and expires', () => {
  const proof = formAccessProof('form-a', 'hash-a')
  assert.equal(verifyFormAccess('form-a', 'hash-a', proof), true)
  assert.equal(verifyFormAccess('form-b', 'hash-a', proof), false)
  assert.equal(verifyFormAccess('form-a', 'hash-b', proof), false)
  assert.equal(verifyFormAccess('form-a', 'hash-a', formAccessProof('form-a', 'hash-a', Date.now() - 1)), false)
  assert.equal(verifyFormAccess('form-a', 'hash-a', `${proof}x`), false)
})

test('approval token rejects modification, extra segments and expiry', () => {
  const token = createApprovalToken({ formId: 'form-a', responseId: 'response-a', stage: 1, action: 'approve', approverEmail: 'fixture@example.invalid' })
  assert.equal(verifyApprovalToken(token)?.action, 'approve')
  assert.equal(verifyApprovalToken(`${token}x`), null)
  assert.equal(verifyApprovalToken(`${token}.extra`), null)
  const originalNow = Date.now
  try {
    Date.now = () => originalNow() + 15 * 24 * 60 * 60 * 1000
    assert.equal(verifyApprovalToken(token), null)
  } finally { Date.now = originalNow }
})

test('public settings omit secrets and internal workflow data', () => {
  const projected = publicFormSettings({ password_hash: 'secret', developer_api_key: 'secret', webhookUrl: 'private', approvalWorkflow: {}, collect_email: true, conversational_mode: false })
  assert.deepEqual(projected, { collect_email: true, conversational_mode: false, password_hash: 'protected' })
  assert.equal(JSON.stringify(projected).includes('secret'), false)
})

test('public themes preserve display settings and omit nested credentials', () => {
  const projected = publicFormSettings({ theme: { background: 'sand', fontFamily: 'Inter', developer_api_key: 'private' } })
  assert.deepEqual(projected.theme, { background: 'sand', fontFamily: 'Inter' })
})
