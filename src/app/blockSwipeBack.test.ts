import { describe, expect, it } from "vitest";
import { shouldBlockSwipeBack } from "./blockSwipeBack";

describe("shouldBlockSwipeBack", () => {
  it("blocks cancelable same-document history traversals", () => {
    expect(
      shouldBlockSwipeBack({
        navigationType: "traverse",
        canIntercept: true,
        cancelable: true,
      }),
    ).toBe(true);
  });

  it("leaves normal navigations alone", () => {
    expect(
      shouldBlockSwipeBack({ navigationType: "push", canIntercept: true, cancelable: true }),
    ).toBe(false);
  });

  it("leaves traversals the page cannot intercept alone", () => {
    expect(
      shouldBlockSwipeBack({
        navigationType: "traverse",
        canIntercept: false,
        cancelable: true,
      }),
    ).toBe(false);
  });

  it("leaves non-cancelable traversals alone", () => {
    expect(
      shouldBlockSwipeBack({
        navigationType: "traverse",
        canIntercept: true,
        cancelable: false,
      }),
    ).toBe(false);
  });
});
