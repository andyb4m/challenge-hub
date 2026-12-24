import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { COLLECTIONS } from "@/lib/firebase/collections";

/**
 * Takes a user out of a challenge (Admin SDK): their member doc, all their
 * activities in it, the challenge's memberCount and the entry on their own
 * user doc, in one transaction. Shared by leaving a challenge and account
 * deletion.
 *
 * memberCount only drops when a member doc really existed: `challengeIds`
 * is client-writable, so an id listed there proves nothing. Reads and
 * writes share the transaction, so two calls at once can't both count.
 */
export async function removeMember(
  db: Firestore,
  challengeId: string,
  uid: string
): Promise<void> {
  const challengeRef = db.collection(COLLECTIONS.challenges).doc(challengeId);
  const memberRef = db.collection(COLLECTIONS.members(challengeId)).doc(uid);
  const userRef = db.collection(COLLECTIONS.users).doc(uid);
  const ownActivities = db
    .collection(COLLECTIONS.activities(challengeId))
    .where("uid", "==", uid);

  await db.runTransaction(async (tx) => {
    const [challengeSnap, memberSnap, userSnap] = await tx.getAll(
      challengeRef,
      memberRef,
      userRef
    );
    const activities = await tx.get(ownActivities);

    activities.docs.forEach((activity) => tx.delete(activity.ref));
    if (memberSnap.exists) {
      tx.delete(memberRef);
      if (challengeSnap.exists) {
        tx.update(challengeRef, { memberCount: FieldValue.increment(-1) });
      }
    }
    if (userSnap.exists) {
      tx.update(userRef, { challengeIds: FieldValue.arrayRemove(challengeId) });
    }
  });
}
