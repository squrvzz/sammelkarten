export function resolvePrintRenderOrigin(
  requestUrl: string,
  configuredOrigin?: string,
  vercelUrl?: string,
): string {
  if (configuredOrigin) return new URL(configuredOrigin).origin;
  if (vercelUrl) return new URL(`https://${vercelUrl}`).origin;
  return new URL(requestUrl).origin;
}
