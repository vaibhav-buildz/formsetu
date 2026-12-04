import type { Question } from "@/components/form-builder/QuestionCard"

export function publicQuestion(question: Question): Question {
  const settings = question.settings ?? {}
  const settingKeys = ["placeholder", "minChars", "min_chars", "maxChars", "maxCharacterCount", "max_chars", "allowedTypes", "maxSizeMB", "minSelect", "maxSelect", "strictIndianPhone", "slotDuration", "startHour", "endHour", "shuffle"]
  return {
    id: question.id, type: question.type, title: question.title, description: question.description,
    required: question.required, position: question.position, options: question.options,
    settings: Object.fromEntries(Object.entries(settings).filter(([key]) => settingKeys.includes(key))),
    rules: question.rules?.map(rule => ({ ifQuestionId: rule.ifQuestionId, operator: rule.operator, value: rule.value, action: rule.action })),
  }
}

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
