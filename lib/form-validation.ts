import type { Question } from "@/components/form-builder/QuestionCard"

export function validateSubmissionAnswers(questions: Question[], answers: Record<string, unknown>): string | null {
  const ids = new Set(questions.filter(q => q.type !== "section_break").map(q => q.id))
  if (Object.keys(answers).some(id => !ids.has(id))) return "Response contains an unknown question"
  for (const question of questions) {
    const error = validateQuestion(question, answers)
    if (error) return error
    const value = answers[question.id]
    if (value == null || value === "" || question.type === "section_break") continue
    if (question.type === "checkbox") {
      if (!Array.isArray(value) || value.some(item => typeof item !== "string") || new Set(value).size !== value.length) return "Invalid checkbox answer"
      if (question.options?.length && value.some(item => !question.options!.includes(item))) return "Invalid choice"
    } else {
      if (typeof value !== "string") return "Invalid answer type"
      if (["multiple_choice", "dropdown"].includes(question.type) && question.options?.length && !question.options.includes(value)) return "Invalid choice"
    }
  }
  return null
}

/**
 * Evaluates conditional logic rules for a question against current form answers.
 *
 * Rule Precedence Strategy:
 * 1. If a question has NO rules, it is visible by default (returns true).
 * 2. If a question HAS rules, it starts hidden by default unless evaluated:
 *    - If ANY matching rule has action === 'hide', the question is HIDDEN (returns false) — 'hide' rules override.
 *    - Otherwise, if there is at least one 'show' rule and any 'show' rule condition matches, the question is VISIBLE (returns true).
 *    - If there are ONLY 'hide' rules and none matched, the question is VISIBLE (returns true).
 *    - If there are 'show' rules and none matched, the question is HIDDEN (returns false).
 */
export function evaluateRules(question: Question, answers: Record<string, unknown>): boolean {
  if (!question.rules || question.rules.length === 0) {
    return true
  }

  let hasHideMatch = false
  let hasShowRule = false
  let hasShowMatch = false

  for (const rule of question.rules) {
    const answerVal = answers[rule.ifQuestionId]
    let isMatch = false

    if (answerVal !== undefined && answerVal !== null) {
      if (Array.isArray(answerVal)) {
        if (rule.operator === "equals") {
          isMatch = answerVal.includes(rule.value)
        } else if (rule.operator === "not_equals") {
          isMatch = !answerVal.includes(rule.value)
        } else if (rule.operator === "contains") {
          const target = (rule.value || "").toLowerCase()
          isMatch = answerVal.some((item) => String(item).toLowerCase().includes(target))
        }
      } else {
        const strVal = String(answerVal).trim()
        const target = (rule.value || "").trim()

        if (rule.operator === "equals") {
          isMatch = strVal === target
        } else if (rule.operator === "not_equals") {
          isMatch = strVal !== target
        } else if (rule.operator === "contains") {
          isMatch = strVal.toLowerCase().includes(target.toLowerCase())
        }
      }
    } else {
      if (rule.operator === "not_equals" && rule.value) {
        isMatch = true
      }
    }

    if (rule.action === "hide") {
      if (isMatch) {
        hasHideMatch = true
      }
    } else if (rule.action === "show") {
      hasShowRule = true
      if (isMatch) {
        hasShowMatch = true
      }
    }
  }

  if (hasHideMatch) {
    return false
  }

  if (hasShowRule) {
    return hasShowMatch
  }

  return true
}

export interface FormSection {
  header?: Question
  questions: Question[]
}

export function parseSections(questions: Question[]): FormSection[] {
  const sections: FormSection[] = []
  let currentSection: FormSection = { questions: [] }

  for (const q of questions) {
    if (q.type === "section_break") {
      if (currentSection.header || currentSection.questions.length > 0) {
        sections.push(currentSection)
      }
      currentSection = { header: q, questions: [] }
    } else {
      currentSection.questions.push(q)
    }
  }

  if (currentSection.header || currentSection.questions.length > 0 || sections.length === 0) {
    sections.push(currentSection)
  }

  return sections
}

export function validateQuestion(question: Question, answers: Record<string, unknown>): string | null {
  if (question.type === "section_break" || !evaluateRules(question, answers)) {
    return null
  }

  // Non-required questions MUST NEVER fail validation or block navigation/submission
  if (!question.required) {
    return null
  }

  const value = answers[question.id]

  switch (question.type) {
    case "short_text":
    case "long_text": {
      const strVal = typeof value === "string" ? value.trim() : ""
      const rawLen = typeof value === "string" ? value.length : 0

      if (!strVal) {
        return "This question is required"
      }

      const minChars = question.settings?.minChars ?? question.settings?.min_chars
      if (minChars && typeof minChars === "number" && minChars > 0 && rawLen < minChars) {
        return `Minimum ${minChars} characters required`
      }

      const maxChars =
        question.settings?.maxChars ??
        question.settings?.maxCharacterCount ??
        question.settings?.max_chars
      if (maxChars && typeof maxChars === "number" && maxChars > 0 && rawLen > maxChars) {
        return `Maximum ${maxChars} characters allowed`
      }

      return null
    }

    case "multiple_choice":
    case "dropdown": {
      const strVal = typeof value === "string" ? value.trim() : ""
      if (!strVal) {
        return "Please select an option"
      }
      return null
    }

    case "checkbox": {
      const arr = Array.isArray(value) ? value : []
      const min = question.settings?.minSelect
      const max = question.settings?.maxSelect

      const requiredMin = min && typeof min === "number" && min > 0 ? min : 1
      if (arr.length < requiredMin) {
        return requiredMin === 1
          ? "Please select at least 1 option"
          : `Please select at least ${requiredMin} options`
      }

      if (max && typeof max === "number" && max > 0 && arr.length > max) {
        return `Please select at most ${max} options`
      }

      return null
    }

    case "file_upload": {
      if (!value || typeof value !== "string" || !value.trim()) {
        return "This question is required"
      }
      return null
    }

    case "phone": {
      const strVal = typeof value === "string" ? value.trim() : ""
      if (!strVal) {
        return "This question is required"
      }
      const digitsOnly = strVal.replace(/\D/g, "")
      const last10 = digitsOnly.length > 10 ? digitsOnly.slice(-10) : digitsOnly
      if (question.settings?.strictIndianPhone !== false) {
        if (!/^[6-9]\d{9}$/.test(last10)) {
          return "Please enter a valid 10-digit Indian phone number (e.g. 9876543210)"
        }
      }
      return null
    }

    case "signature": {
      if (!value || typeof value !== "string" || !value.trim()) {
        return "Signature is required"
      }
      return null
    }

    case "slot_booking": {
      if (!value || typeof value !== "string" || !value.trim()) {
        return "Please select an appointment date and slot"
      }
      return null
    }

    default: {

      if (!value || (typeof value === "string" && !value.trim())) {
        return "This question is required"
      }
      return null
    }
  }
}

