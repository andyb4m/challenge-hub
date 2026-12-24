import { describe, it, expect, vi, beforeEach } from "vitest";

// In-memory Firestore fake: just enough of a transaction (getAll / create /
// update) to run the route's real logic end to end.
const { mockVerifyIdToken, mockFindByToken, store } = vi.hoisted(() => ({
  mockVerifyIdToken: vi.fn(),
  mockFindByToken: vi.fn(),
  store: new Map<string, Record<string, unknown>>(),
}));

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    arrayUnion: (v: string) => ({ __arrayUnion: v }),
    increment: (n: number) => ({ __increment: n }),
  },
}));

function applyField(current: unknown, value: unknown): unknown {
  if (value && typeof value === "object" && "__arrayUnion" in value) {
    const list = Array.isArray(current) ? current : [];
    const item = (value as { __arrayUnion: string }).__arrayUnion;
    return list.includes(item) ? list : [...list, item];
  }
  if (value && typeof value === "object" && "__increment" in value) {
    return ((current as number) ?? 0) + (value as { __increment: number }).__increment;
  }
  return value;
}

vi.mock("@/lib/firebase/admin", () => {
  const ref = (path: string) => ({ path });
  return {
    adminAuth: () => ({ verifyIdToken: mockVerifyIdToken }),
    adminDb: () => ({
      collection: (col: string) => ({ doc: (id: string) => ref(`${col}/${id}`) }),
      runTransaction: async (fn: (tx: unknown) => Promise<unknown>) => {
        const ops: (() => void)[] = [];
        const tx = {
          getAll: async (...refs: { path: string }[]) =>
            refs.map((r) => ({
              exists: store.has(r.path),
              data: () => store.get(r.path),
            })),
          create: (r: { path: string }, data: Record<string, unknown>) =>
            ops.push(() => {
              if (store.has(r.path)) throw new Error("already exists");
              store.set(r.path, data);
            }),
          update: (r: { path: string }, data: Record<string, unknown>) =>
            ops.push(() => {
              const doc = store.get(r.path);
              if (!doc) throw new Error(`no doc ${r.path}`);
              for (const [k, v] of Object.entries(data)) doc[k] = applyField(doc[k], v);
            }),
        };
        const result = await fn(tx);
        ops.forEach((op) => op());
        return result;
      },
    }),
  };
});

vi.mock("@/lib/challenges/invite-server", () => ({
  findChallengeByTokenServer: mockFindByToken,
}));

import { POST } from "@/app/api/invite/[token]/join/route";

const TOKEN = "AbCdEfGhIjKlMnOpQrSt";
const CHALLENGE = {
  id: "ch1",
  scoring: "zone",
  inviteToken: TOKEN,
  endDate: "2999-12-31",
  createdBy: "creator",
};

function call(token = TOKEN, idToken: string | null = "good") {
  const req = new Request(`http://localhost/api/invite/${token}/join`, {
    method: "POST",
    headers: idToken ? { authorization: `Bearer ${idToken}` } : {},
  });
  return POST(req, { params: Promise.resolve({ token }) });
}

describe("POST /api/invite/[token]/join", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.clear();
    store.set("users/u1", { uid: "u1", displayName: "Maria", photoURL: null, challengeIds: [] });
    store.set("challenges/ch1", { ...CHALLENGE, memberCount: 1 });
    mockVerifyIdToken.mockResolvedValue({ uid: "u1" });
    mockFindByToken.mockResolvedValue(CHALLENGE);
  });

  it("returns 401 without a valid ID token", async () => {
    expect((await call(TOKEN, null)).status).toBe(401);
    mockVerifyIdToken.mockRejectedValue(new Error("bad"));
    expect((await call()).status).toBe(401);
    expect(mockFindByToken).not.toHaveBeenCalled();
  });

  it("returns 404 for a malformed or unknown invite token, without writing", async () => {
    expect((await call("not/a-token")).status).toBe(404);
    mockFindByToken.mockResolvedValue(null);
    expect((await call()).status).toBe(404);
    expect(store.has("challenges/ch1/members/u1")).toBe(false);
  });

  it("returns 409 ended once the end date has passed everywhere", async () => {
    mockFindByToken.mockResolvedValue({ ...CHALLENGE, endDate: "2000-01-01" });
    const res = await call();
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "ended" });
    expect(store.has("challenges/ch1/members/u1")).toBe(false);
  });

  it("joins: member doc from the user's own profile, challengeIds, memberCount", async () => {
    const res = await call();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ challengeId: "ch1", alreadyMember: false });

    const member = store.get("challenges/ch1/members/u1")!;
    expect(member).toMatchObject({ uid: "u1", displayName: "Maria", totalPoints: 0 });
    expect(store.get("users/u1")!.challengeIds).toEqual(["ch1"]);
    expect(store.get("challenges/ch1")!.memberCount).toBe(2);
  });

  it("joining twice is a no-op that reports alreadyMember (no double count)", async () => {
    await call();
    const res = await call();
    expect(await res.json()).toEqual({ challengeId: "ch1", alreadyMember: true });
    expect(store.get("challenges/ch1")!.memberCount).toBe(2);
    expect(store.get("users/u1")!.challengeIds).toEqual(["ch1"]);
  });

  it("returns 409 no-profile when the caller has no user doc", async () => {
    store.delete("users/u1");
    const res = await call();
    expect(res.status).toBe(409);
    expect(store.has("challenges/ch1/members/u1")).toBe(false);
  });
});
