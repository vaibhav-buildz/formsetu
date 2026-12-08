import { NextResponse } from "next/server"
import { suggestNextFieldsWithAI } from "@/lib/ai"
import { createAuthenticatedClient } from "@/lib/server-auth"

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { formTitle, currentQuestionTitles } = body
    const client = await createAuthenticatedClient()
    const { data: { user } } = await client.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const suggestions = await suggestNextFieldsWithAI(
      formTitle || "Form",
      Array.isArray(currentQuestionTitles) ? currentQuestionTitles : []
    )

    return NextResponse.json({ suggestions })
  } catch (caughtError) {
    const error = caughtError instanceof Error ? caughtError : new Error("Operation failed")
    if (error instanceof SyntaxError) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
    console.error("Request operation failed")
    return NextResponse.json({ suggestions: [] })
  }
}
