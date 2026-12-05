/**
 * Best-effort guard against the mobile browser's edge-swipe back gesture.
 *
 * Same-document history traversals are cancelled when the Navigation API is
 * available (Chromium). CSS overscroll containment in global.css covers the
 * scroll-chain part; browsers that expose neither cannot be controlled from
 * web code.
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
  canIntercept?: boolean;
  cancelable: boolean;
}): boolean {
  return (
    event.navigationType === "traverse" &&
    event.canIntercept !== false &&
    event.cancelable
  );
}

export function installSwipeBackGuard(): () => void {
  const navigation = (window as Window & { navigation?: NavigationLike }).navigation;
  if (!navigation) return () => {};

  const onNavigate = (event: NavigateEventLike) => {
    if (shouldBlockSwipeBack(event)) event.preventDefault();
  };

  navigation.addEventListener("navigate", onNavigate);
  return () => navigation.removeEventListener("navigate", onNavigate);
}
