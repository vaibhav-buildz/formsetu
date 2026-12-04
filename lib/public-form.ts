export function publicFormSettings(settings: Record<string, unknown> | null | undefined) {
  const source = settings ?? {}
  const keys = ["theme", "collect_email", "email_verification_mode", "conversational_mode", "response_limit", "expires_at"]
  return {
    ...Object.fromEntries(keys.filter(key => key in source).map(key => [key, source[key]])),
    password_hash: source.password_hash ? "protected" : null,
  }
}
