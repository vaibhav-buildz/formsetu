// Provider fixtures by default. Owner mailbox mode requires explicit opt-in.
import { readFile, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { dispatchWebhook } from '../lib/webhook.ts'

const source = await readFile('.env.local', 'utf8')
const line = source.split(/\r?\n/).find(value => value.startsWith('RESEND_API_KEY='))
if (line) process.env.RESEND_API_KEY = line.slice('RESEND_API_KEY='.length).trim().replace(/^['"]|['"]$/g, '')
const results = []
const ownerMode = process.argv.includes('--account-owner')
const recipient = ownerMode ? process.env.RESEND_ACCOUNT_OWNER_EMAIL?.trim() : 'delivered@resend.dev'
if (!recipient || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(recipient)) {
  console.error('Configure the authorized Resend account-owner inbox before using --account-owner.')
  process.exit(2)
}
const mailCheck = ownerMode ? 'Resend account-owner test' : 'Resend official delivery simulation'
try {
  if (!process.env.RESEND_API_KEY) throw Error('Missing provider configuration')
  const { resend } = await import('../lib/email/resend.ts')
  const sent = await resend.emails.send({ from: 'FormSetu QA <onboarding@resend.dev>', to: [recipient], subject: 'Synthetic FormSetu provider acceptance', html: '<p>Synthetic automated integration test. No personal or application data.</p>' }, { idempotencyKey: randomUUID() })
  if (sent.error || !sent.data?.id) {
    results.push({ name: mailCheck, status: 'BLOCKED', reason: 'Provider did not accept the test recipient', ...(sent.error?.statusCode ? { httpStatus: sent.error.statusCode } : {}) })
  } else {
    let event
    for (let attempt = 0; attempt < 10; attempt++) {
      const email = await resend.emails.get(sent.data.id)
      event = email.data?.last_event
      if (event === 'delivered' || email.error) break
      await delay(1000)
    }
    results.push({ name: mailCheck, status: event === 'delivered' ? 'PASS' : 'BLOCKED', accepted: true, providerEvent: event || 'unavailable', realMailboxDeliveryVerified: false })
  }
} catch {
  results.push({ name: mailCheck, status: 'BLOCKED', reason: 'Provider fixture unavailable' })
}
if (!ownerMode) try {
  await dispatchWebhook('https://postman-echo.com/post', { event: 'form_response.submitted', synthetic: true, testId: randomUUID() })
  results.push({ name: 'Public HTTPS echo webhook acceptance', status: 'PASS', customerEndpointVerified: false })
} catch {
  results.push({ name: 'Public HTTPS echo webhook acceptance', status: 'BLOCKED', reason: 'Public test receiver did not accept delivery' })
}
for (const result of results) console.log(JSON.stringify(result))
await writeFile(`coverage/formsetu-audit/${ownerMode ? 'account-owner-delivery' : 'live-delivery'}-results.json`, JSON.stringify(results, null, 2))
if (results.some(result => result.status !== 'PASS')) process.exitCode = 2
