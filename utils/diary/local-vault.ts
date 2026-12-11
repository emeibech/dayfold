import Dexie, { type EntityTable } from "dexie";

import { isWritableEntryDate } from "./entry-date";
import { validateSentence } from "./sentence";
import { openDiary, type DeviceEnvelope, type VaultBackup, type VaultKey } from "./vault-crypto";
import type { VaultCredential } from "./vault-passkey";

export type VaultEntry = { date: string; sentence: string };
export type LocalVault = { slot: "diary"; revision: string; backup: VaultBackup; device: DeviceEnvelope; credential: VaultCredential };

class VaultDatabase extends Dexie {
  declare vaults: EntityTable<LocalVault, "slot">;

  constructor() {
    super("dayfold-local-vault");
    this.version(1).stores({ vaults: "slot" });
  }
}

let database: VaultDatabase | undefined;
function getDatabase() {
  if (typeof window === "undefined") throw new Error("The local vault is only available in the browser.");
  return (database ??= new VaultDatabase());
}

export function readLocalVault() {
  return getDatabase().vaults.get("diary");
}

export async function writeLocalVault(next: LocalVault, expectedRevision: string | undefined) {
  const db = getDatabase();
  await db.transaction("rw", db.vaults, async () => {
    if ((await db.vaults.get("diary"))?.revision !== expectedRevision) {
      throw new Error("The vault changed in another tab. Lock and reopen it before trying again.");
    }
    await db.vaults.put(next);
  });
}

export async function readVaultEntries(backup: VaultBackup, key: VaultKey): Promise<VaultEntry[]> {
  const value = await openDiary(backup, key);
  if (!Array.isArray(value)) throw new Error("The encrypted diary has an invalid format.");
  const dates = new Set<string>();
  return value.map((item: unknown) => {
    if (typeof item !== "object" || item === null || !("date" in item) || !("sentence" in item)
      || typeof item.date !== "string" || !isWritableEntryDate(item.date, "9999-12-31")
      || dates.has(item.date) || typeof item.sentence !== "string" || validateSentence(item.sentence).error !== undefined) {
      throw new Error("The encrypted diary has an invalid entry.");
    }
    dates.add(item.date);
    return { date: item.date, sentence: item.sentence };
  }).sort((a, b) => b.date.localeCompare(a.date));
}