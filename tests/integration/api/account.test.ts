import { describe, it, expect, vi, beforeEach } from "vitest";
import { store } from "./fake-firestore";

const { mockVerifyIdToken, mockDeleteUser } = vi.hoisted(() => ({
  mockVerifyIdToken: vi.fn(),
  mockDeleteUser: vi.fn(),
}));

vi.mock("firebase-admin/firestore", async () => ({
  FieldValue: (await import("./fake-firestore")).FieldValue,
}));

vi.mock("@/lib/firebase/admin", async () => {
  const { fakeDb } = await import("./fake-firestore");
  return {
    adminAuth: () => ({ verifyIdToken: mockVerifyIdToken, deleteUser: mockDeleteUser }),
    adminDb: () => fakeDb,
  };
});

import { DELETE } from "@/app/api/account/route";

function makeRequest(token?: string) {
  return new Request("http://localhost/api/account", {
    method: "DELETE",
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
}

describe("DELETE /api/account", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.clear();
    mockVerifyIdToken.mockResolvedValue({ uid: "u1" });
    store.set("users/u1", { challengeIds: ["c1", "c2"] });
    for (const c of ["c1", "c2", "c3"]) store.set(`challenges/${c}`, { memberCount: 3 });
    for (const c of ["c1", "c2"]) {
      store.set(`challenges/${c}/members/u1`, { uid: "u1" });
      store.set(`challenges/${c}/activities/mine`, { uid: "u1" });
      store.set(`challenges/${c}/activities/other`, { uid: "u2" });
    }
  });

  it("returns 401 without a valid ID token, deleting nothing", async () => {
    expect((await DELETE(makeRequest())).status).toBe(401);
    mockVerifyIdToken.mockRejectedValue(new Error("bad token"));
    expect((await DELETE(makeRequest("bad"))).status).toBe(401);
    expect(store.has("users/u1")).toBe(true);
    expect(mockDeleteUser).not.toHaveBeenCalled();
  });

  it("removes the user from every challenge, then the user doc and auth account", async () => {
    expect((await DELETE(makeRequest("good"))).status).toBe(200);

    for (const c of ["c1", "c2"]) {
      expect(store.has(`challenges/${c}/members/u1`)).toBe(false);
      expect(store.has(`challenges/${c}/activities/mine`)).toBe(false);
      expect(store.has(`challenges/${c}/activities/other`)).toBe(true);
      expect(store.get(`challenges/${c}`)!.memberCount).toBe(2);
    }
    expect(store.has("users/u1")).toBe(false);
    expect(mockDeleteUser).toHaveBeenCalledWith("u1");
  });

  it("doesn't touch memberCount for a listed challenge the user isn't a member of", async () => {
    store.set("users/u1", { challengeIds: ["c3"] });
    expect((await DELETE(makeRequest("good"))).status).toBe(200);
    expect(store.get("challenges/c3")!.memberCount).toBe(3);
  });

  it("isn't blocked by a challenge that no longer exists", async () => {
    store.delete("challenges/c1");
    expect((await DELETE(makeRequest("good"))).status).toBe(200);
    expect(store.has("challenges/c1/members/u1")).toBe(false);
    expect(mockDeleteUser).toHaveBeenCalledWith("u1");
  });

  it("works for a user without challenges", async () => {
    store.set("users/u1", {});
    expect((await DELETE(makeRequest("good"))).status).toBe(200);
    expect(store.has("users/u1")).toBe(false);
  });
});
