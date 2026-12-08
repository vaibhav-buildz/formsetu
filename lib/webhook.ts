import { lookup } from "node:dns/promises"
import { BlockList, isIP } from "node:net"
import { request as httpRequest } from "node:http"
import { request as httpsRequest } from "node:https"

const denied = new BlockList()
for (const [address, prefix] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3]] as const) denied.addSubnet(address, prefix, "ipv4")
const globalV6 = new BlockList()
globalV6.addSubnet("2000::", 3, "ipv6")
denied.addSubnet("2001::", 23, "ipv6")
denied.addSubnet("2002::", 16, "ipv6")
denied.addSubnet("2001:db8::", 32, "ipv6")

export function isPublicWebhookAddress(address: string) {
  const family = isIP(address)
  return family === 4 ? !denied.check(address, "ipv4") : family === 6 && globalV6.check(address, "ipv6") && !denied.check(address, "ipv6")
}

export async function dispatchWebhook(destination: string, payload: unknown, secret?: string | null) {
  const url = new URL(destination)
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) throw new Error("Invalid webhook destination")
  const hostname = url.hostname.replace(/^\[|\]$/g, "")
  const addresses = await lookup(hostname, { all: true })
  if (!addresses.length || addresses.some(item => !isPublicWebhookAddress(item.address))) throw new Error("Webhook destination denied")
  const pinned = addresses[0]
  const body = JSON.stringify(payload)
  // Pin the validated address on the actual connection; redirects are never followed.
  await new Promise<void>((resolve, reject) => {
    const request = (url.protocol === "https:" ? httpsRequest : httpRequest)(url, {
      method: "POST", agent: false, family: pinned.family,
      lookup: (_host, _options, callback) => callback(null, pinned.address, pinned.family),
      headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body), ...(secret ? { "X-FormSetu-Webhook-Secret": secret } : {}) },
    }, response => {
      response.resume()
      if (response.statusCode && response.statusCode >= 200 && response.statusCode < 300) resolve()
      else reject(new Error("Webhook delivery failed"))
    })
    const timer = setTimeout(() => request.destroy(new Error("Webhook delivery timed out")), 5000)
    request.once("close", () => clearTimeout(timer))
    request.once("error", reject)
    request.end(body)
  })
}
