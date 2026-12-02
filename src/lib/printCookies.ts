export interface ForwardedCookie {
  name: string;
  value: string;
  url: string;
  secure: boolean;
  httpOnly: boolean;
  sameSite: "Lax";
}

export function parseForwardedCookies(cookieHeader: string, origin: string, secure: boolean): ForwardedCookie[] {
  return cookieHeader
    .split(";")
    .map((part) => part.trim())
    .filter((part) => {
      const separator = part.indexOf("=");
      return separator > 0;
    })
    .map((part) => {
      const separator = part.indexOf("=");
      return {
        name: part.slice(0, separator),
        value: part.slice(separator + 1),
        url: origin,
        secure,
        httpOnly: true,
        sameSite: "Lax",
      };
    });
}
