import { spawn } from 'node:child_process'
import { createWriteStream } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'

const directory = 'coverage/formsetu-audit/final'
await mkdir(directory, { recursive: true })
const results = []
async function run(name, command, args, env = process.env) {
  console.log(`START ${name}`)
  const log = createWriteStream(`${directory}/${name}.log`)
  const child = spawn(command, args, { env, windowsHide: true, stdio: ['ignore','pipe','pipe'] })
  child.stdout.pipe(log, { end: false }); child.stderr.pipe(log, { end: false })
  const code = await new Promise((resolve, reject) => { child.once('error', reject); child.once('close', code => log.end(() => resolve(code))) })
  results.push({ name, exitCode: code })
  await writeFile(`${directory}/commands.json`, JSON.stringify(results, null, 2))
  console.log(`DONE ${name}: exit ${code}`)
  if (code !== 0) process.exitCode = code === 2 && process.exitCode !== 1 ? 2 : 1
  return code
}
const npm = (name, args) => process.platform === 'win32' ? run(name, process.env.ComSpec || 'cmd.exe', ['/d','/s','/c',`npm.cmd ${args}`]) : run(name, 'npm', args.split(' '))
if (await npm('clean-install','ci --cache coverage/formsetu-audit/npm-cache --prefer-offline') !== 0) throw Error('Clean installation failed; inspect the private evidence log')
await npm('dependency-audit','audit --json --cache coverage/formsetu-audit/npm-cache')
await npm('lint','run lint')
await npm('types','run typecheck')
await npm('unit','run test:unit')
await npm('database','run test:db')
await run('form-collaboration',process.execPath,['scripts/test-form-collaboration.mjs'])
await npm('real-browser','run test:e2e:real')
await npm('fixture','run test:e2e:fixture')
const config = JSON.parse(await readFile('coverage/formsetu-audit/supabase-local-env.json', 'utf8'))
if (new URL(config.API_URL).hostname !== '127.0.0.1') throw Error('Only the disposable local stack is permitted')
const buildEnv = { ...process.env, NEXT_PUBLIC_SUPABASE_URL: config.API_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY: config.ANON_KEY, SUPABASE_SERVICE_ROLE_KEY: config.SERVICE_ROLE_KEY, NEXT_PUBLIC_APP_URL: 'http://127.0.0.1:3101', APPROVAL_SIGNING_SECRET: randomBytes(32).toString('hex'), GEMINI_API_KEY: '', RESEND_API_KEY: '', NEXT_TELEMETRY_DISABLED: '1' }
delete buildEnv.NEXT_FONT_GOOGLE_MOCKED_RESPONSES
const built = await run('standard-production-build', process.execPath, ['node_modules/next/dist/bin/next','build'], buildEnv)
if (built === 0) await run('production-startup',process.execPath,['scripts/verify-production-start.mjs'],buildEnv)
