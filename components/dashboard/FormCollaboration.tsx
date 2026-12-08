"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { createClient } from "@/lib/supabase"

type Role = "editor" | "viewer"
type Entry = { id: string; email: string; role: Role; expiresAt?: string }
type Shared = { id: string; title: string; role: Role }
type FormContent = Shared & { description: string | null; revision: string | null; status: string; questions: { id: string; title: string; description: string }[] }
type Access = { members: Entry[]; invitations: Entry[] }

async function collaboration<T>(action: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await createClient().rpc("formsetu_collaboration", { action, args })
  if (error) {
    if (error.code === "42501") throw new Error("You do not have access, or the invitation is unavailable.")
    if (error.code === "40001") throw new Error("The draft changed. Open it again before saving.")
    throw new Error("Could not complete the collaboration request.")
  }
  return data as T
}

export function FormCollaboration({ forms }: { forms: { id: string; title: string }[] }) {
  const [shared, setShared] = useState<Shared[]>([])
  const [content, setContent] = useState<FormContent | null>(null)
  const [access, setAccess] = useState<Access | null>(null)
  const [formId, setFormId] = useState("")
  const [inviteCode, setInviteCode] = useState("")
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  useEffect(() => {
    let active = true
    collaboration<Shared[]>("list").then(rows => { if (active) setShared(rows) })
      .catch(() => { if (active) setError("Could not load shared forms.") })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  async function run(work: () => Promise<void>) {
    setBusy(true)
    setError("")
    setNotice("")
    setInviteCode("")
    try { await work() } catch (error) { setError(error instanceof Error ? error.message : "Request failed.") }
    finally { setBusy(false) }
  }

  async function manage(action: string, args: Record<string, unknown>) {
    const result = await collaboration<{ code?: string }>(action, { ...args, formId })
    if (result.code) setInviteCode(result.code)
    setAccess(await collaboration<Access>("manage", { formId }))
    setNotice("Form access updated.")
  }

  return <div className="space-y-4">
    {loading || busy ? <p role="status">Loading collaboration…</p> : null}
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    <fieldset disabled={busy || loading} className="space-y-4">
      <form className="flex gap-2" onSubmit={event => {
        event.preventDefault()
        const code = String(new FormData(event.currentTarget).get("code")).trim()
        void run(async () => {
          await collaboration("accept", { code })
          setShared(await collaboration<Shared[]>("list"))
          setNotice("Invitation accepted.")
        })
      }}>
        <Input name="code" aria-label="Invitation code" placeholder="Invitation code" required autoComplete="off" />
        <Button type="submit">Accept invitation</Button>
      </form>
      <h3 className="font-semibold">Shared with you</h3>
      {shared.map(form => <Button key={form.id} variant="outline" className="mr-2" onClick={() => void run(async () => {
        setContent(null)
        setContent(await collaboration<FormContent>("read", { formId: form.id }))
      })}>{form.title} ({form.role})</Button>)}
      {content && <section className="space-y-2 rounded-md border p-3" aria-label="Shared form content">
        <h4 className="font-semibold">{content.title}</h4>
        {content.role === "editor" && content.status === "draft" ? <form key={content.id + content.revision} className="space-y-2" onSubmit={event => {
          event.preventDefault()
          const fields = new FormData(event.currentTarget)
          void run(async () => {
            const questionId = fields.get("questionId")
            await collaboration("edit", { formId: content.id, revision: content.revision, title: fields.get("title"), description: fields.get("description"), ...(questionId ? { questionId, questionTitle: fields.get("questionTitle") } : {}) })
            setContent(await collaboration<FormContent>("read", { formId: content.id }))
            setShared(await collaboration<Shared[]>("list"))
            setNotice("Draft saved.")
          })
        }}>
          <Input aria-label="Draft title" name="title" defaultValue={content.title} maxLength={200} required />
          <Input aria-label="Draft description" name="description" defaultValue={content.description ?? ""} maxLength={5000} />
          <label className="block">Question to rename
            <select name="questionId" className="ml-2 rounded border bg-background p-2">
              <option value="">Keep question titles</option>
              {content.questions.map(question => <option key={question.id} value={question.id}>{question.title}</option>)}
            </select>
          </label>
          <Input aria-label="New question title" name="questionTitle" maxLength={500} />
          <Button type="submit">Save draft details</Button>
        </form> : <p>{content.description}</p>}
        <ul className="list-disc pl-5">{content.questions.map(question => <li key={question.id}>{question.title}</li>)}</ul>
      </section>}
      {forms.length > 0 && <label className="block">Manage access as owner
        <select aria-label="Owned form" className="ml-2 rounded border bg-background p-2" value={formId} onChange={event => {
          const selected = event.target.value
          setFormId(selected)
          setAccess(null)
          if (selected) void run(async () => setAccess(await collaboration<Access>("manage", { formId: selected })))
        }}>
          <option value="">Select a form</option>
          {forms.map(form => <option key={form.id} value={form.id}>{form.title}</option>)}
        </select>
      </label>}
      {access && <>
        <form className="flex flex-wrap gap-2" onSubmit={event => {
          event.preventDefault()
          const fields = new FormData(event.currentTarget)
          void run(() => manage("invite", { email: fields.get("email"), role: fields.get("role") }))
        }}>
          <Input type="email" name="email" aria-label="Invitee email" placeholder="colleague@example.com" required />
          <select name="role" aria-label="Invite role" className="rounded border bg-background p-2"><option value="editor">Editor</option><option value="viewer">Viewer</option></select>
          <Button type="submit">Create invitation</Button>
        </form>
        {inviteCode && <label className="block">Share this one-time code privately with the invitee
          <Input readOnly value={inviteCode} onFocus={event => event.target.select()} />
        </label>}
        {access.members.map(member => <div key={member.id} className="flex flex-wrap items-center gap-2">
          <span>{member.email}</span>
          <select aria-label={`Role for ${member.email}`} className="rounded border bg-background p-2" value={member.role} onChange={event => {
            const role = event.target.value
            void run(() => manage("role", { id: member.id, role }))
          }}><option value="editor">Editor</option><option value="viewer">Viewer</option></select>
          <Button variant="outline" onClick={() => void run(() => manage("remove", { id: member.id }))}>Remove</Button>
        </div>)}
        {access.invitations.map(invite => <div key={invite.id} className="flex flex-wrap items-center gap-2">
          <span>{invite.email} ({invite.role}) · expires {new Date(invite.expiresAt!).toLocaleString()}</span>
          <Button variant="outline" onClick={() => void run(() => manage("revoke", { id: invite.id }))}>Revoke</Button>
        </div>)}
      </>}
    </fieldset>
  </div>
}
