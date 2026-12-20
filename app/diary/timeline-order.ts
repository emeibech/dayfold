import { useSyncExternalStore } from "react";

type TimelineOrder = "asc" | "desc";

const storageKey = "dayfold-timeline-order";
const legacyKey = "dayfold-scrapbook-order";
const changeEvent = "dayfold:timeline-order-change";
let unsavedOrder: TimelineOrder | undefined;

function getServerTimelineOrder(): TimelineOrder {
  return "desc";
}

function getTimelineOrder(): TimelineOrder {
  if (unsavedOrder !== undefined) return unsavedOrder;
  try {
    return (window.localStorage.getItem(storageKey) ?? window.localStorage.getItem(legacyKey)) === "asc" ? "asc" : "desc";
  } catch {
    return getServerTimelineOrder();
  }
}

export function setTimelineOrder(order: TimelineOrder) {
  try {
    window.localStorage.setItem(storageKey, order);
    unsavedOrder = undefined;
  } catch {
    // Sorting still works for the current visit when storage is blocked.
    unsavedOrder = order;
  }
  // The browser's storage event only reaches other documents.
  window.dispatchEvent(new Event(changeEvent));
}

function subscribeToTimelineOrder(onChange: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === storageKey || event.key === null) onChange();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(changeEvent, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(changeEvent, onChange);
  };
}

export function useTimelineOrder() {
  return useSyncExternalStore(subscribeToTimelineOrder, getTimelineOrder, getServerTimelineOrder);
}