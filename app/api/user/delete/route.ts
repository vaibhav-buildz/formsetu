import { createServerClient } from "@supabase/ssr"
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"

export async function POST(req: Request) {
  try {
    const cookieStore = await cookies()

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll()
          },
          setAll(cookiesToSet) {
            try {
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options)
              )
            } catch {}
          },
        },
      }
    )

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized. User session not found." },
        { status: 401 }
      )
    }

    const body = await req.json().catch(() => ({}))
    const confirmation = body.confirmation?.trim()

    // Confirmation must match "DELETE" or user's email
    if (
      confirmation !== "DELETE" &&
      confirmation?.toLowerCase() !== user.email?.toLowerCase()
    ) {
      return NextResponse.json(
        { error: "Invalid confirmation text. Must match 'DELETE' or your email." },
        { status: 400 }
      )
    }

    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!serviceRoleKey) return NextResponse.json({ error: "Account deletion unavailable" }, { status: 503 })
    const supabaseAdmin = createSupabaseAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceRoleKey)

    // The auth deletion and foreign-key cascades execute as one database transaction.
    // Never erase application data before the identity deletion has succeeded.
    // 3. Delete auth user record via Admin API
    const { error: deleteUserError } =
      await supabaseAdmin.auth.admin.deleteUser(user.id)

    if (deleteUserError) {
      console.error("Request operation failed")
      return NextResponse.json(
        { error: "Failed to delete user account." },
        { status: 500 }
      )
    }

    // 4. Sign out session
    await supabase.auth.signOut().catch(() => {})

    return NextResponse.json({ success: true, message: "Account deleted successfully." })
  } catch  {
    
    console.error("Request operation failed")
    return NextResponse.json(
      { error: "Unable to complete request" },
      { status: 500 }
    )
  }
}
