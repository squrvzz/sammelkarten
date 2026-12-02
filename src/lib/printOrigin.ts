export function resolvePrintRenderOrigin(
  requestUrl: string,
  configuredOrigin?: string,
  vercelUrl?: string,
): string {
  if (configuredOrigin) return new URL(configuredOrigin).origin;
  const requestOrigin = new URL(requestUrl).origin;
  const requestHostname = new URL(requestOrigin).hostname;
  if (!["localhost", "127.0.0.1"].includes(requestHostname)) return requestOrigin;
  if (vercelUrl) return new URL(`https://${vercelUrl}`).origin;
  return requestOrigin;
}
