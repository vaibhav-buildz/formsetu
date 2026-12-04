import { NextResponse } from "next/server"
import { auditFormWithAI } from "@/lib/ai"
import { createAuthenticatedClient } from "@/lib/server-auth"

export async function POST(request: Request) {
  try {
    const raw = await request.text()
    if (new TextEncoder().encode(raw).byteLength > 128 * 1024) return NextResponse.json({ error: "Request too large" }, { status: 413 })
    const body = JSON.parse(raw)
    const { formTitle, formDescription, questions } = body

    if (!questions || !Array.isArray(questions)) {
      return NextResponse.json(
        { error: "Questions array is required." },
        { status: 400 }
      )
    }

    const client = await createAuthenticatedClient()
    const { data: { user } } = await client.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const audit = await auditFormWithAI(
      formTitle || "Untitled Form",
      formDescription || "",
      questions
    )

    return NextResponse.json(audit)
  } catch (caughtError) {
    const error = caughtError instanceof Error ? caughtError : new Error("Operation failed")
    if (error instanceof SyntaxError) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
    console.error("Request operation failed")
    return NextResponse.json(
      { error: "Unable to complete request" },
      { status: 500 }
    )
  }
}
