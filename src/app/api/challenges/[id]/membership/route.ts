import { NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { COLLECTIONS, isDocId } from "@/lib/firebase/collections";
import { removeMember } from "@/lib/challenges/membership-server";

/**
 * Leave a challenge: removes the caller and their activities from it.
 * Server-side because firestore.rules never let a client delete a member
 * doc or change memberCount. The uid comes from the verified ID token, so
 * a caller can only ever remove themselves.
 *
 * The creator can't leave (nobody could manage the challenge afterwards);
 * they can delete it instead. Leaving twice is a no-op.
 */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const authHeader = request.headers.get("authorization") ?? "";
  const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!idToken) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }

  let uid: string;
  try {
    ({ uid } = await adminAuth().verifyIdToken(idToken));
  } catch {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }

  if (!isDocId(id)) {
    return NextResponse.json({ error: "not-found" }, { status: 404 });
  }

  const db = adminDb();
  const challenge = await db.collection(COLLECTIONS.challenges).doc(id).get();
  if (!challenge.exists) {
    return NextResponse.json({ error: "not-found" }, { status: 404 });
  }
  if (challenge.data()?.createdBy === uid) {
    return NextResponse.json({ error: "creator" }, { status: 409 });
  }

  await removeMember(db, id, uid);
  return NextResponse.json({ ok: true });
}
