import { describe, expect, it } from "vitest";
import { isSwipeGuardState, shouldBlockSwipeBack } from "./blockSwipeBack";

describe("shouldBlockSwipeBack", () => {
  it("blocks history traversals", () => {
    expect(shouldBlockSwipeBack({ navigationType: "traverse" })).toBe(true);
  });

  it("leaves normal navigations alone", () => {
    expect(shouldBlockSwipeBack({ navigationType: "push" })).toBe(false);
  });

  it("blocks every traversal, even when interception is uncertain", () => {
    expect(shouldBlockSwipeBack({ navigationType: "traverse" })).toBe(true);
  });

  it("recognizes its own history guard state", () => {
    expect(isSwipeGuardState({ __chatterSwipeGuard: true })).toBe(true);
    expect(isSwipeGuardState({})).toBe(false);
    expect(isSwipeGuardState(null)).toBe(false);
  });
});
