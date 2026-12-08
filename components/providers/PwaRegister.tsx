"use client"

import { useEffect } from "react"

export function PwaRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => console.log("FormSetu ServiceWorker registered:"))
        .catch(() => console.warn("FormSetu ServiceWorker registration failed:"))
    }
  }, [])

  return null
}
