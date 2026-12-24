/**
 * Canonical Firestore collection paths.
 *
 * Collections:
 *   users/{uid}
 *   challenges/{challengeId}
 *   challenges/{challengeId}/members/{uid}
 *   challenges/{challengeId}/activities/{activityId}
 *
 * Invite tokens live as a field on the challenge doc (see
 * Challenge.inviteToken), not a separate collection.
 */
export const COLLECTIONS = {
  users: "users",
  challenges: "challenges",
  members: (challengeId: string) => `challenges/${challengeId}/members`,
  activities: (challengeId: string) => `challenges/${challengeId}/activities`,
} as const;

/**
 * Whether a value from a URL can be used as a document id. Next decodes
 * %2F in route params and Firestore's doc() accepts multi-segment paths,
 * so an unchecked "X/members/uid" would reach a nested document.
 */
export function isDocId(id: string): boolean {
  return id.length > 0 && !id.includes("/");
}
