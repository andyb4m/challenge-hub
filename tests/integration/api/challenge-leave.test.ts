import { describe, it, expect, vi, beforeEach } from "vitest";
import { store } from "./fake-firestore";

const { mockVerifyIdToken } = vi.hoisted(() => ({ mockVerifyIdToken: vi.fn() }));

vi.mock("firebase-admin/firestore", async () => ({
  FieldValue: (await import("./fake-firestore")).FieldValue,
}));

vi.mock("@/lib/firebase/admin", async () => {
  const { fakeDb } = await import("./fake-firestore");
  return {
    adminAuth: () => ({ verifyIdToken: mockVerifyIdToken }),
    adminDb: () => fakeDb,
  };
});

import { DELETE } from "@/app/api/challenges/[id]/membership/route";

function leave(id = "c1", token: string | null = "good") {
  const req = new Request(`http://localhost/api/challenges/${id}/membership`, {
    method: "DELETE",
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  return DELETE(req, { params: Promise.resolve({ id }) });
}

describe("DELETE /api/challenges/[id]/membership", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.clear();
    mockVerifyIdToken.mockResolvedValue({ uid: "u1" });
    store.set("users/u1", { displayName: "Maria", challengeIds: ["c1", "c2"] });
    store.set("challenges/c1", { createdBy: "creator", memberCount: 2 });
    for (const uid of ["creator", "u1"]) {
      store.set(`challenges/c1/members/${uid}`, { uid });
      store.set(`challenges/c1/activities/a-${uid}`, { uid });
    }
  });

  it("returns 401 without a valid ID token", async () => {
    expect((await leave("c1", null)).status).toBe(401);
    mockVerifyIdToken.mockRejectedValue(new Error("bad"));
    expect((await leave()).status).toBe(401);
    expect(store.has("challenges/c1/members/u1")).toBe(true);
  });

  it("returns 404 for an unknown challenge", async () => {
    expect((await leave("ghost")).status).toBe(404);
  });

  it("refuses an id that is really a path into a nested document", async () => {
    expect((await leave("c1/members/u1")).status).toBe(404);
    expect(store.has("challenges/c1/members/u1")).toBe(true);
  });

  it("doesn't let the creator leave", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "creator" });
    const res = await leave();
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "creator" });
    expect(store.has("challenges/c1/members/creator")).toBe(true);
  });

  it("removes only the caller: member doc, activities, count, challengeIds", async () => {
    expect((await leave()).status).toBe(200);
    expect(store.has("challenges/c1/members/u1")).toBe(false);
    expect(store.has("challenges/c1/activities/a-u1")).toBe(false);
    expect(store.get("challenges/c1")!.memberCount).toBe(1);
    expect(store.get("users/u1")).toEqual({ displayName: "Maria", challengeIds: ["c2"] });

    expect(store.has("challenges/c1/members/creator")).toBe(true);
    expect(store.has("challenges/c1/activities/a-creator")).toBe(true);
  });

  it("counts once when left twice, and not at all for a non-member", async () => {
    await leave();
    expect((await leave()).status).toBe(200);
    expect(store.get("challenges/c1")!.memberCount).toBe(1);

    mockVerifyIdToken.mockResolvedValue({ uid: "stranger" });
    expect((await leave()).status).toBe(200);
    expect(store.get("challenges/c1")!.memberCount).toBe(1);
  });
});
