/**
 * Best-effort guard against the mobile browser's edge-swipe back gesture.
 *
 * Every history traversal is cancelled when the Navigation API is available
 * (Chromium). CSS overscroll containment in global.css covers the scroll-chain
 * part. OS-level gestures in browsers that expose neither cannot be disabled
 * from web code.
 */

type NavigateEventLike = {
  navigationType?: string;
  canIntercept?: boolean;
  cancelable: boolean;
  preventDefault(): void;
};

type NavigationLike = {
  addEventListener(type: "navigate", listener: (event: NavigateEventLike) => void): void;
  removeEventListener(
    type: "navigate",
    listener: (event: NavigateEventLike) => void,
  ): void;
};

export function shouldBlockSwipeBack(event: {
  navigationType?: string;
}): boolean {
  return event.navigationType === "traverse";
}

const GUARD_KEY = "__chatterSwipeGuard";

export function isSwipeGuardState(state: unknown): boolean {
  return (
    typeof state === "object" &&
    state !== null &&
    (state as Record<string, unknown>)[GUARD_KEY] === true
  );
}

/**
 * Keeps one guard entry on the history stack. This cannot stop the first
 * traversal, but it keeps the app from being left through repeated back
 * gestures on browsers without the Navigation API.
 */
export function installHistoryGuard(): () => void {
  pushHistoryGuard();
  const onPopState = () => pushHistoryGuard();
  window.addEventListener("popstate", onPopState);
  return () => window.removeEventListener("popstate", onPopState);
}

function pushHistoryGuard(): void {
  const current =
    typeof history.state === "object" && history.state !== null
      ? (history.state as Record<string, unknown>)
      : {};
  history.pushState({ ...current, [GUARD_KEY]: true }, "", window.location.href);
}

export function installSwipeBackGuard(): () => void {
  const removeHistoryGuard = installHistoryGuard();
  const navigation = (window as Window & { navigation?: NavigationLike }).navigation;
  if (!navigation) return removeHistoryGuard;

  const onNavigate = (event: NavigateEventLike) => {
    if (shouldBlockSwipeBack(event)) event.preventDefault();
  };

  navigation.addEventListener("navigate", onNavigate);
  return () => {
    navigation.removeEventListener("navigate", onNavigate);
    removeHistoryGuard();
  };
}
