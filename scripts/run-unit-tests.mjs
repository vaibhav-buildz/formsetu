import { spawn } from 'node:child_process'

const files = ['account-deletion', 'ai-authorization', 'ai-fallbacks', 'approval-race', 'audit-validation', 'auth-callback', 'certificate-access', 'csv', 'developer-authorization', 'form-update-race', 'form-validation', 'origin-protection', 'otp-routes', 'owner-authorization', 'public-slots', 'security-regressions', 'voice-input', 'webhook']
const child = spawn(process.execPath, ['--test', ...files.map(name => `scripts/test-${name}.mjs`)], { stdio: 'inherit', windowsHide: true })
child.once('error', error => { console.error(error.message); process.exitCode = 1 })
child.once('close', code => { process.exitCode = code ?? 1 })
