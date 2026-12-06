import { Resend } from "resend"

const getResendClient = () => {
  const apiKey = process.env.RESEND_API_KEY || "re_dummy_key_for_build"
  return new Resend(apiKey)
}

export const resend = {
  get emails() {
    return getResendClient().emails
  },
}

