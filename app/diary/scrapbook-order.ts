import { useSyncExternalStore } from "react";

type ScrapbookOrder = "asc" | "desc";

const storageKey = "dayfold-scrapbook-order";
const changeEvent = "dayfold:scrapbook-order-change";
let unsavedOrder: ScrapbookOrder | undefined;

function getServerScrapbookOrder(): ScrapbookOrder {
  return "desc";
}

function getScrapbookOrder(): ScrapbookOrder {
  if (unsavedOrder !== undefined) return unsavedOrder;
  try {
    return window.localStorage.getItem(storageKey) === "asc" ? "asc" : "desc";
  } catch {
    return getServerScrapbookOrder();
  }
}

export function setScrapbookOrder(order: ScrapbookOrder) {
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

function subscribeToScrapbookOrder(onChange: () => void) {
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

export function useScrapbookOrder() {
  return useSyncExternalStore(subscribeToScrapbookOrder, getScrapbookOrder, getServerScrapbookOrder);
}