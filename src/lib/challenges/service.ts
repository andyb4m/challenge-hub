"use client";

import {
  arrayUnion,
  collection,
  doc,
  FieldPath,
  getDoc,
  getDocs,
  increment,
  orderBy,
  query,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { firestoreDb } from "@/lib/firebase/client";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type {
  Activity,
  Challenge,
  CreateChallengeInput,
  User,
  VarietyKindConfig,
  ZoneConfig,
} from "@/types";
import { generateInviteToken } from "@/lib/challenges/invite";
import { sortByRecency } from "@/lib/challenges/scoring";
import {
  buildManualActivity,
  buildNewChallenge,
  buildNewMember,
  buildVarietyActivity,
  buildZoneActivity,
  type ManualActivityInput,
} from "@/lib/challenges/challenge-doc";
import type { ZoneActivityInput } from "@/lib/challenges/zone";
import type { ZoneScreenshotResult } from "@/lib/challenges/zone-screenshot";

type MemberProfile = Pick<User, "uid" | "displayName" | "photoURL">;

/**
 * Creates the challenge and enrols the creator as its first member,
 * atomically: challenge doc + member doc + challengeIds on the user doc.
 */
export async function createChallenge(
  input: CreateChallengeInput,
  profile: MemberProfile
): Promise<string> {
  const db = firestoreDb();
  const challengeRef = doc(collection(db, COLLECTIONS.challenges));
  const batch = writeBatch(db);

  batch.set(
    challengeRef,
    buildNewChallenge(input, profile.uid, generateInviteToken())
  );
  batch.set(
    doc(db, COLLECTIONS.members(challengeRef.id), profile.uid),
    buildNewMember(profile, input.scoring)
  );
  batch.update(doc(db, COLLECTIONS.users, profile.uid), {
    challengeIds: arrayUnion(challengeRef.id),
  });

  await batch.commit();
  return challengeRef.id;
}

/**
 * Looks up a challenge by its invite token via the server (Admin SDK), not
 * a client Firestore query — challenges/{id} reads are member-only, and a
 * non-member must be able to preview a challenge before joining it.
 */
export async function findChallengeByToken(
  token: string
): Promise<Challenge | null> {
  const res = await fetch(`/api/invite/${encodeURIComponent(token)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Failed to look up invite");
  return (await res.json()) as Challenge;
}

export type JoinResult =
  | { ok: true; challengeId: string }
  | { ok: false; reason: "ended" | "not-found" | "failed" };

/**
 * Joins via the invite token, server-side (/api/invite/[token]/join): the
 * server checks the token, so a client can't add itself to a challenge by
 * id alone (firestore.rules forbid client-created member docs).
 */
export async function joinChallenge(
  inviteToken: string,
  idToken: string
): Promise<JoinResult> {
  const res = await fetch(
    `/api/invite/${encodeURIComponent(inviteToken)}/join`,
    { method: "POST", headers: { Authorization: `Bearer ${idToken}` } }
  );
  if (res.ok) {
    const { challengeId } = (await res.json()) as { challengeId: string };
    return { ok: true, challengeId };
  }
  if (res.status === 409) {
    const { error } = (await res.json().catch(() => ({}))) as { error?: string };
    if (error === "ended") return { ok: false, reason: "ended" };
  }
  if (res.status === 404) return { ok: false, reason: "not-found" };
  return { ok: false, reason: "failed" };
}

/** One-shot fetch of the user's challenges (ids come from their user doc). */
export async function fetchChallengesByIds(
  challengeIds: string[]
): Promise<Challenge[]> {
  const db = firestoreDb();
  const snapshots = await Promise.all(
    challengeIds.map((id) => getDoc(doc(db, COLLECTIONS.challenges, id)))
  );
  return snapshots
    .filter((snap) => snap.exists())
    .map((snap) => ({ id: snap.id, ...snap.data() }) as Challenge);
}

/**
 * Writes the activity and updates the member's running totals atomically —
 * the same totals the Strava webhook will maintain server-side later.
 */
export async function logManualActivity(
  input: ManualActivityInput,
  challenge: Pick<Challenge, "id" | "sportType">,
  uid: string
): Promise<void> {
  const db = firestoreDb();
  const activity = buildManualActivity(input, challenge, uid);
  const batch = writeBatch(db);

  batch.set(doc(collection(db, COLLECTIONS.activities(challenge.id))), activity);
  batch.update(doc(db, COLLECTIONS.members(challenge.id), uid), {
    totalDistance: increment(activity.distance),
    totalDuration: increment(activity.movingTime),
    activityCount: increment(1),
  });

  await batch.commit();
}

/**
 * Writes a zone-challenge entry and updates the member's point/zone totals
 * atomically. The 80/20 bonus is derived from these totals at render time.
 */
export async function logZoneActivity(
  input: ZoneActivityInput & { date: string },
  challenge: Pick<Challenge, "id" | "zoneConfig">,
  uid: string
): Promise<void> {
  const db = firestoreDb();
  const activity = buildZoneActivity(input, challenge, uid);
  const zones = activity.zones ?? { z2: 0, z3: 0, z4: 0, z5: 0 };
  const batch = writeBatch(db);

  batch.set(doc(collection(db, COLLECTIONS.activities(challenge.id))), activity);
  batch.update(doc(db, COLLECTIONS.members(challenge.id), uid), {
    totalPoints: increment(activity.points ?? 0),
    totalDuration: increment(activity.movingTime),
    activityCount: increment(1),
    "zoneMinutes.z2": increment(zones.z2),
    "zoneMinutes.z3": increment(zones.z3),
    "zoneMinutes.z4": increment(zones.z4),
    "zoneMinutes.z5": increment(zones.z5),
    recoveryCount: increment(input.kind === "recovery" ? 1 : 0),
  });

  await batch.commit();
}

/**
 * Writes a variety-challenge entry and bumps the member's per-kind count.
 * Kind ids can contain hyphens, so the nested field uses FieldPath (string
 * dot-paths only allow identifier characters).
 */
export async function logVarietyActivity(
  input: { kindId: string; label: string; date: string },
  challengeId: string,
  uid: string
): Promise<void> {
  const db = firestoreDb();
  const activity = buildVarietyActivity(input, challengeId, uid);
  const batch = writeBatch(db);

  batch.set(doc(collection(db, COLLECTIONS.activities(challengeId))), activity);
  batch.update(
    doc(db, COLLECTIONS.members(challengeId), uid),
    new FieldPath("kindCounts", input.kindId),
    increment(1),
    "activityCount",
    increment(1)
  );

  await batch.commit();
}

export type ChallengeDetails = Pick<
  Challenge,
  "name" | "description" | "startDate" | "endDate"
>;

/** Creator-only: rename the challenge or change its description and dates. */
export async function updateChallengeDetails(
  challengeId: string,
  details: ChallengeDetails
): Promise<void> {
  const { name, description, startDate, endDate } = details;
  await updateDoc(doc(firestoreDb(), COLLECTIONS.challenges, challengeId), {
    name,
    description,
    startDate,
    endDate,
  });
}

/** Creator-only: replace the variety challenge's kind list. */
export async function updateVarietyKinds(
  challengeId: string,
  kinds: VarietyKindConfig[]
): Promise<void> {
  await updateDoc(doc(firestoreDb(), COLLECTIONS.challenges, challengeId), {
    varietyConfig: { kinds },
  });
}

export async function updateZoneConfig(
  challengeId: string,
  zoneConfig: ZoneConfig
): Promise<void> {
  await updateDoc(doc(firestoreDb(), COLLECTIONS.challenges, challengeId), {
    zoneConfig,
  });
}

/**
 * Deletes an activity — manual or Strava-synced — and reverses its
 * contribution to the member's totals (including per-kind counts and
 * zone/point totals). Firestore rules only check ownership here, not
 * source, so a Strava-synced entry can be removed the same way.
 *
 * Caveat for Strava-synced entries: this doesn't touch Strava itself. If
 * the activity still exists there and a future webhook event touches it
 * again (an edit, etc.), syncStravaActivity's self-healing logic will
 * recreate it, since there's no tombstone tracking an intentional in-app
 * delete. Delete it on Strava too if you want it gone for good.
 */
export async function deleteActivity(activity: Activity): Promise<void> {
  const db = firestoreDb();
  const zones = activity.zones ?? { z2: 0, z3: 0, z4: 0, z5: 0 };
  const memberRef = doc(
    db,
    COLLECTIONS.members(activity.challengeId),
    activity.uid
  );
  const batch = writeBatch(db);

  batch.delete(doc(db, COLLECTIONS.activities(activity.challengeId), activity.id));

  if (activity.varietyKind) {
    batch.update(
      memberRef,
      new FieldPath("kindCounts", activity.varietyKind),
      increment(-1),
      "activityCount",
      increment(-1)
    );
  } else {
    batch.update(memberRef, {
      totalDistance: increment(-activity.distance),
      totalDuration: increment(-activity.movingTime),
      activityCount: increment(-1),
      ...(activity.zoneKind
        ? {
            totalPoints: increment(-(activity.points ?? 0)),
            "zoneMinutes.z2": increment(-zones.z2),
            "zoneMinutes.z3": increment(-zones.z3),
            "zoneMinutes.z4": increment(-zones.z4),
            "zoneMinutes.z5": increment(-zones.z5),
            recoveryCount: increment(activity.zoneKind === "recovery" ? -1 : 0),
          }
        : {}),
    });
  }

  await batch.commit();
}

export interface RecentActivity {
  id: string;
  challengeId: string;
  challengeName: string;
  name: string;
  startDate: string;
  /** Real log timestamp — used to break startDate ties (see useActivities). */
  syncedAt: string;
  source: Activity["source"];
  stravaActivityId: number | null;
}

/**
 * The user's own most recent activities across all of their challenges,
 * newest first. Fetches each challenge's full activity feed (ordered by
 * startDate, same single-field index useActivities already relies on)
 * and filters to this user's entries client-side, rather than a
 * where(uid==).orderBy(startDate) query, which would need a composite
 * index this project doesn't define.
 */
export async function fetchMyRecentActivities(
  challenges: Pick<Challenge, "id" | "name">[],
  uid: string,
  limitCount = 5
): Promise<RecentActivity[]> {
  const db = firestoreDb();
  const perChallenge = await Promise.all(
    challenges.map(async (challenge) => {
      const snapshot = await getDocs(
        query(
          collection(db, COLLECTIONS.activities(challenge.id)),
          orderBy("startDate", "desc")
        )
      );
      return snapshot.docs
        .filter((d) => (d.data() as Activity).uid === uid)
        .map((d) => {
          const activity = d.data() as Activity;
          return {
            id: d.id,
            challengeId: challenge.id,
            challengeName: challenge.name,
            name: activity.name,
            startDate: activity.startDate,
            syncedAt: activity.syncedAt,
            source: activity.source,
            stravaActivityId: activity.stravaActivityId,
          };
        });
    })
  );

  return sortByRecency(perChallenge.flat()).slice(0, limitCount);
}

/**
 * Creator-only: permanently deletes a challenge and every member's data in
 * it. Goes through /api/challenges/[id] (Admin SDK) rather than a client
 * batch, since removing this challengeId from other members' own user docs
 * is a cross-user write the client can't make under the Firestore rules.
 */
export async function deleteChallenge(
  challengeId: string,
  idToken: string
): Promise<void> {
  const res = await fetch(`/api/challenges/${challengeId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) {
    throw new Error("Failed to delete challenge");
  }
}

/**
 * Leaves a challenge, removing the user's own activities from it. Goes
 * through /api/challenges/[id]/membership: the rules never let a client
 * delete a member doc.
 */
export async function leaveChallenge(
  challengeId: string,
  idToken: string
): Promise<void> {
  const res = await fetch(`/api/challenges/${challengeId}/membership`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) {
    throw new Error("Failed to leave challenge");
  }
}

/**
 * Sends a fitness-tracker screenshot to the server for zone-minutes
 * extraction. The file never touches Firestore/Storage — it's forwarded
 * to Claude's vision API in memory and discarded.
 */
export async function parseZoneScreenshot(
  file: File,
  idToken: string
): Promise<ZoneScreenshotResult> {
  const formData = new FormData();
  formData.append("image", file);

  const res = await fetch("/api/zones/parse-screenshot", {
    method: "POST",
    headers: { Authorization: `Bearer ${idToken}` },
    body: formData,
  });
  if (!res.ok) {
    // Surface the route's error code (rate-limited, too-large,
    // unsupported-type, unauthenticated, parse-failed) so the form can say
    // what actually went wrong. A 413 comes from Netlify's own body-size
    // limit, before the route runs, so it carries no JSON.
    let code = res.status === 413 ? "too-large" : "failed";
    try {
      const body = (await res.json()) as { error?: unknown };
      if (typeof body.error === "string") code = body.error;
    } catch {
      // Non-JSON error body (platform error page); keep the fallback code
    }
    throw new Error(code);
  }
  return (await res.json()) as ZoneScreenshotResult;
}
