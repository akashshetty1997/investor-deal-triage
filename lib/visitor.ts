// Anonymous visitor identity for the shortlist: a random UUID in an httpOnly cookie. No login.
export const VID_COOKIE = "nw_vid";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(s: unknown): s is string {
  return typeof s === "string" && UUID.test(s);
}

export function isPropertyId(s: unknown): s is string {
  return typeof s === "string" && s.length >= 1 && s.length <= 20;
}

export const vidCookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  maxAge: 31536000,
  path: "/",
} as const;
