import { adminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type { Challenge } from "@/types";

/**
 * Public invite preview lookup (Admin SDK). Shared by the /api/invite/[token]
 * route, the join route and /join/[token]'s generateMetadata — all need to
 * resolve a challenge for a non-member, which firestore.rules forbid
 * client-side.
 *
 * Fails closed on a duplicate token. Clients create challenge docs (and
 * their inviteToken) themselves, so an invitee could copy a real token into
 * a challenge of their own; with `limit(1)` the lookup would then pick
 * whichever doc sorts first and send everyone with the real link into the
 * copy. Returning null for 2+ matches means a copy can only break a link,
 * never take it over.
 */
export async function findChallengeByTokenServer(
  token: string
): Promise<Challenge | null> {
  const snapshot = await adminDb()
    .collection(COLLECTIONS.challenges)
    .where("inviteToken", "==", token)
    .limit(2)
    .get();

  if (snapshot.size !== 1) return null;

  const doc = snapshot.docs[0];
  return { id: doc.id, ...doc.data() } as Challenge;
}
