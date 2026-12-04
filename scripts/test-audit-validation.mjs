import assert from 'node:assert/strict'
import test from 'node:test'
import { forgotPasswordSchema, loginSchema, resetPasswordSchema, signupSchema } from '../lib/validations/auth.ts'
import { orgProfileSchema } from '../lib/validations/org-profile.ts'

const email = 'fixture@example.invalid'

test('login validates email and the minimum password length', () => {
  assert.equal(loginSchema.safeParse({ email, password: '123456' }).success, true)
  assert.equal(loginSchema.safeParse({ email, password: '12345' }).success, false)
  assert.equal(loginSchema.safeParse({ email: 'invalid', password: '123456' }).success, false)
})

test('signup rejects missing and malformed fields', () => {
  assert.equal(signupSchema.safeParse({ email, password: '123456' }).success, true)
  assert.equal(signupSchema.safeParse({ email }).success, false)
  assert.equal(signupSchema.safeParse({ email, password: 123456 }).success, false)
})

test('forgot password requires a valid email', () => {
  assert.equal(forgotPasswordSchema.safeParse({ email }).success, true)
  assert.equal(forgotPasswordSchema.safeParse({}).success, false)
  assert.equal(forgotPasswordSchema.safeParse({ email: 'fixture' }).success, false)
})

test('reset rejects mismatched passwords and identifies the confirmation field', () => {
  assert.equal(resetPasswordSchema.safeParse({ password: '123456', confirmPassword: '123456' }).success, true)
  const result = resetPasswordSchema.safeParse({ password: '123456', confirmPassword: '654321' })
  assert.equal(result.success, false)
  assert.deepEqual(result.error.issues[0].path, ['confirmPassword'])
})

test('organization branding enforces required fields and the tagline length', () => {
  const org = { org_name: 'Audit fixture', org_type: 'Other' }
  assert.equal(orgProfileSchema.safeParse({ ...org, tagline: 'a'.repeat(100) }).success, true)
  assert.equal(orgProfileSchema.safeParse({ ...org, tagline: 'a'.repeat(101) }).success, false)
  assert.equal(orgProfileSchema.safeParse({ ...org, org_type: 'Unlisted' }).success, false)
  assert.equal(orgProfileSchema.safeParse({ ...org, org_name: '' }).success, false)
  assert.equal(orgProfileSchema.safeParse({ ...org, logo_url: 'invalid' }).success, false)
})
