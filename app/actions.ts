"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { addShortlist, removeShortlist } from "@/lib/db";
import { isPropertyId, isUuid, vidCookieOptions, VID_COOKIE } from "@/lib/visitor";

// Add or remove one listing from this visitor's shortlist. Never throws to the client.
export async function toggleShortlist(propertyId: string, on: boolean): Promise<{ ok: boolean }> {
  if (!isPropertyId(propertyId) || typeof on !== "boolean") return { ok: false };
  const jar = await cookies();
  let vid = jar.get(VID_COOKIE)?.value;
  if (!isUuid(vid)) {
    if (!on) return { ok: true }; // nothing saved for an unknown visitor, so nothing to remove
    vid = crypto.randomUUID();
    jar.set(VID_COOKIE, vid, vidCookieOptions);
  }
  try {
    await (on ? addShortlist(vid, propertyId) : removeShortlist(vid, propertyId));
  } catch (err) {
    console.error("toggleShortlist failed", err); // e.g. unknown property id (FK) or DB down
    return { ok: false };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
