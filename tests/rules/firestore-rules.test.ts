import { readFileSync } from "fs";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  increment,
  setDoc,
  setLogLevel,
  updateDoc,
  writeBatch,
  type Firestore,
} from "firebase/firestore";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { buildNewUser } from "@/lib/auth/user-doc";
import {
  buildNewChallenge,
  buildNewMember,
  buildZoneActivity,
} from "@/lib/challenges/challenge-doc";
import { DEFAULT_ZONE_CONFIG } from "@/lib/challenges/zone";

/**
 * Runs the real firestore.rules in the emulator. Documents come from the
 * app's own builders, so a new field that the rules would reject fails
 * here instead of in production. Every rules change needs a case below:
 * what must still work, and what must be refused.
 */
let env: RulesTestEnvironment;

const CREATOR = "creator";
const MEMBER = "member";
const STRANGER = "stranger";
const CH = "ch1";

const as = (uid: string) => env.authenticatedContext(uid).firestore() as unknown as Firestore;
const signedOut = () => env.unauthenticatedContext().firestore() as unknown as Firestore;

const user = (uid: string) =>
  buildNewUser({ uid, displayName: uid, email: `${uid}@example.com`, photoURL: null });
const challenge = (createdBy: string) =>
  buildNewChallenge(
    {
      name: "Winter base",
      description: "",
      scoring: "zone",
      sportType: null,
      goal: null,
      varietyConfig: null,
      zoneConfig: DEFAULT_ZONE_CONFIG,
      startDate: "2026-12-01",
      endDate: "2026-12-31",
    },
    createdBy,
    "AbCdEfGhIjKlMnOpQrSt"
  );
const activity = (uid: string) =>
  buildZoneActivity(
    { kind: "zone-training", date: "2026-12-10", zones: { z2: 40, z3: 5, z4: 3, z5: 0 } },
    { id: CH, zoneConfig: DEFAULT_ZONE_CONFIG },
    uid
  );

/** The batch createChallenge() in src/lib/challenges/service.ts commits. */
function createBatch(db: Firestore, id: string, uid: string, createdBy = uid) {
  const batch = writeBatch(db);
  batch.set(doc(db, COLLECTIONS.challenges, id), challenge(createdBy));
  batch.set(doc(db, COLLECTIONS.members(id), uid), buildNewMember(user(uid), "zone"));
  batch.update(doc(db, COLLECTIONS.users, uid), { challengeIds: arrayUnion(id) });
  return batch.commit();
}

beforeAll(async () => {
  setLogLevel("silent"); // refused writes are the point, not noise
  env = await initializeTestEnvironment({
    projectId: "demo-challenge-hub",
    firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8085 },
  });
});

afterAll(() => env.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore;
    for (const uid of [CREATOR, MEMBER, STRANGER]) await setDoc(doc(db, "users", uid), user(uid));
    await setDoc(doc(db, "challenges", CH), challenge(CREATOR));
    for (const uid of [CREATOR, MEMBER]) {
      await setDoc(doc(db, COLLECTIONS.members(CH), uid), buildNewMember(user(uid), "zone"));
      await setDoc(doc(db, COLLECTIONS.activities(CH), `a-${uid}`), activity(uid));
    }
  });
});

describe("users/{uid}", () => {
  it("is private to its owner", async () => {
    await assertSucceeds(getDoc(doc(as(MEMBER), "users", MEMBER)));
    await assertFails(getDoc(doc(as(CREATOR), "users", MEMBER)));
    await assertFails(updateDoc(doc(as(CREATOR), "users", MEMBER), { displayName: "x" }));
    await assertFails(getDoc(doc(signedOut(), "users", MEMBER)));
  });

  it("lets a new user create their profile and edit it", async () => {
    await assertSucceeds(setDoc(doc(as("new"), "users", "new"), user("new")));
    const mine = doc(as(MEMBER), "users", MEMBER);
    await assertSucceeds(updateDoc(mine, { displayName: "New name" }));
    await assertSucceeds(updateDoc(mine, { maxHeartRate: 190 }));
  });

  it("only lets the server set strava; the client may clear it", async () => {
    const mine = doc(as(MEMBER), "users", MEMBER);
    await assertFails(updateDoc(mine, { strava: { athleteId: 5 } }));
    await assertFails(updateDoc(mine, { "strava.athleteId": 5 }));
    await assertFails(setDoc(doc(as("new"), "users", "new"), { ...user("new"), strava: { athleteId: 5 } }));
    await env.withSecurityRulesDisabled((ctx) =>
      updateDoc(doc(ctx.firestore() as unknown as Firestore, "users", MEMBER), { strava: { athleteId: 7 } })
    );
    await assertFails(updateDoc(mine, { "strava.athleteId": 5 }));
    await assertSucceeds(updateDoc(mine, { displayName: "Still editable" }));
    await assertSucceeds(updateDoc(mine, { strava: null }));
  });

  it("never lets the client touch the paid-scan counter", async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      updateDoc(doc(ctx.firestore() as unknown as Firestore, "users", MEMBER), {
        screenshotScans: { date: "2026-12-10", count: 9 },
      })
    );
    const mine = doc(as(MEMBER), "users", MEMBER);
    await assertFails(updateDoc(mine, { screenshotScans: { date: "2026-12-10", count: 0 } }));
    await assertFails(updateDoc(mine, { screenshotScans: deleteField() }));
    await assertFails(
      setDoc(doc(as("new"), "users", "new"), { ...user("new"), screenshotScans: { date: "", count: -9 } })
    );
  });
});

describe("challenges/{id}", () => {
  it("can be read by members only, and never listed", async () => {
    await assertSucceeds(getDoc(doc(as(MEMBER), "challenges", CH)));
    await assertFails(getDoc(doc(as(STRANGER), "challenges", CH)));
    await assertFails(getDoc(doc(signedOut(), "challenges", CH)));
    await assertFails(getDocs(collection(as(MEMBER), "challenges")));
  });

  it("can be created together with the creator's own member doc", async () => {
    await assertSucceeds(createBatch(as(STRANGER), "ch2", STRANGER));
  });

  it("can't be created in someone else's name", async () => {
    await assertFails(createBatch(as(STRANGER), "ch2", STRANGER, CREATOR));
  });

  it("can be edited and deleted by its creator only", async () => {
    const edit = { name: "Renamed", description: "x", startDate: "2026-12-02", endDate: "2027-01-05" };
    await assertSucceeds(updateDoc(doc(as(CREATOR), "challenges", CH), edit));
    await assertFails(updateDoc(doc(as(MEMBER), "challenges", CH), edit));
    await assertFails(updateDoc(doc(as(STRANGER), "challenges", CH), { memberCount: increment(1) }));
    await assertFails(deleteDoc(doc(as(MEMBER), "challenges", CH)));
    await assertSucceeds(deleteDoc(doc(as(CREATOR), "challenges", CH)));
  });
});

describe("members/{uid}", () => {
  it("can't be created by hand: joining needs the invite link", async () => {
    const mine = buildNewMember(user(STRANGER), "zone");
    await assertFails(setDoc(doc(as(STRANGER), COLLECTIONS.members(CH), STRANGER), mine));
    // Nor by overwriting the challenge in the same batch
    await assertFails(createBatch(as(STRANGER), CH, STRANGER));
    // Nor on a challenge that doesn't exist
    await assertFails(setDoc(doc(as(STRANGER), COLLECTIONS.members("ghost"), STRANGER), mine));
  });

  it("can be read by members only", async () => {
    await assertSucceeds(getDocs(collection(as(MEMBER), COLLECTIONS.members(CH))));
    await assertFails(getDocs(collection(as(STRANGER), COLLECTIONS.members(CH))));
  });

  it("lets members update their own totals, not others', and never delete", async () => {
    const db = as(MEMBER);
    await assertSucceeds(updateDoc(doc(db, COLLECTIONS.members(CH), MEMBER), { totalPoints: increment(5) }));
    await assertFails(updateDoc(doc(db, COLLECTIONS.members(CH), CREATOR), { totalPoints: 0 }));
    await assertFails(deleteDoc(doc(db, COLLECTIONS.members(CH), MEMBER)));
  });
});

describe("activities/{id}", () => {
  it("can be logged by members, as themselves, manually", async () => {
    const add = (uid: string, data: object) =>
      addDoc(collection(as(uid), COLLECTIONS.activities(CH)), data);
    await assertSucceeds(add(MEMBER, activity(MEMBER)));
    await assertFails(add(MEMBER, activity(CREATOR)));
    await assertFails(add(MEMBER, { ...activity(MEMBER), source: "strava" }));
    await assertFails(add(STRANGER, activity(STRANGER)));
  });

  it("can be read by members, deleted by their owner, and never edited", async () => {
    const db = as(MEMBER);
    await assertSucceeds(getDocs(collection(db, COLLECTIONS.activities(CH))));
    await assertFails(getDocs(collection(as(STRANGER), COLLECTIONS.activities(CH))));
    await assertFails(updateDoc(doc(db, COLLECTIONS.activities(CH), `a-${MEMBER}`), { points: 999 }));
    await assertFails(deleteDoc(doc(db, COLLECTIONS.activities(CH), `a-${CREATOR}`)));
    await assertSucceeds(deleteDoc(doc(db, COLLECTIONS.activities(CH), `a-${MEMBER}`)));
  });
});
