export function publicFormSettings(settings: Record<string, unknown> | null | undefined) {
  const source = settings ?? {}
  const keys = ["collect_email", "email_verification_mode", "conversational_mode", "response_limit", "expires_at"]
  const theme = source.theme && typeof source.theme === "object" ? source.theme as Record<string, unknown> : undefined
  return {
    ...Object.fromEntries(keys.filter(key => key in source).map(key => [key, source[key]])),
    ...(theme ? { theme: Object.fromEntries(["backgroundColor", "background", "fontFamily", "textColor", "primaryColor", "logoUrl", "headerImage", "buttonStyle", "buttonShape", "cardStyle", "logoPosition", "borderRadius"].filter(key => key in theme).map(key => [key, theme[key]])) } : {}),
    password_hash: source.password_hash ? "protected" : null,
  }
}
