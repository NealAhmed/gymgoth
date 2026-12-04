/**
 * The origin the browser actually used (e.g. your phone's Tailscale or Wi-Fi address).
 * `req.url` can report the server's own bind address (localhost), so redirects built from it
 * would send other devices to "localhost", which on a phone means the phone itself.
 */
export function requestOrigin(req: Request): string {
  const h = req.headers;
  const host = h.get("x-forwarded-host")?.split(",")[0].trim() || h.get("host");
  if (!host) return new URL(req.url).origin;
  const proto = h.get("x-forwarded-proto")?.split(",")[0].trim() || new URL(req.url).protocol.replace(":", "");
  return `${proto}://${host}`;
}
