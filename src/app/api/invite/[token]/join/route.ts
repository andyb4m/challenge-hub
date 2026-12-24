import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { findChallengeByTokenServer } from "@/lib/challenges/invite-server";
import {
  hasEndedEverywhere,
  isWellFormedInviteToken,
} from "@/lib/challenges/invite";
import { buildNewMember } from "@/lib/challenges/challenge-doc";
import { challengeScoring } from "@/lib/challenges/scoring";
import type { User } from "@/types";

/**
 * Joins the signed-in user to the challenge behind an invite token. This
 * is the only way to become a member of someone else's challenge:
 * firestore.rules don't let a client create its own member doc (except the
 * creator's, when the challenge is created), so knowing a challenge id is
 * not enough without its invite link.
 *
 * Member doc + the user's challengeIds + memberCount are written in one
 * transaction. Joining twice is a no-op that reports `alreadyMember`. The
 * member's name and photo come from their own user doc, never the request.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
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

  if (!isWellFormedInviteToken(token)) {
    return NextResponse.json({ error: "not-found" }, { status: 404 });
  }
  const challenge = await findChallengeByTokenServer(token);
  if (!challenge) {
    return NextResponse.json({ error: "not-found" }, { status: 404 });
  }
  if (hasEndedEverywhere(challenge.endDate, new Date())) {
    return NextResponse.json({ error: "ended" }, { status: 409 });
  }

  const db = adminDb();
  const userRef = db.collection(COLLECTIONS.users).doc(uid);
  const memberRef = db.collection(COLLECTIONS.members(challenge.id)).doc(uid);
  const challengeRef = db.collection(COLLECTIONS.challenges).doc(challenge.id);

  const outcome = await db.runTransaction(async (tx) => {
    const [userSnap, memberSnap] = await tx.getAll(userRef, memberRef);
    if (!userSnap.exists) return "no-profile" as const;

    if (memberSnap.exists) {
      // Already a member: only make sure the user doc lists the challenge.
      tx.update(userRef, { challengeIds: FieldValue.arrayUnion(challenge.id) });
      return "already-member" as const;
    }

    const user = userSnap.data() as User;
    tx.create(
      memberRef,
      buildNewMember(
        { uid, displayName: user.displayName, photoURL: user.photoURL ?? null },
        challengeScoring(challenge)
      )
    );
    tx.update(userRef, { challengeIds: FieldValue.arrayUnion(challenge.id) });
    tx.update(challengeRef, { memberCount: FieldValue.increment(1) });
    return "joined" as const;
  });

  if (outcome === "no-profile") {
    return NextResponse.json({ error: "no-profile" }, { status: 409 });
  }
  return NextResponse.json({
    challengeId: challenge.id,
    alreadyMember: outcome === "already-member",
  });
}
