import { createAuthenticatedClient } from "@/lib/server-auth"

export async function POST() {
  const client = await createAuthenticatedClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 })
  return Response.json({ error: "Choose an owned form in Team Workspace to create a form invitation." }, { status: 410 })
}
