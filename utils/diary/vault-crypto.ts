// Portable v1 format. Only encrypted bytes are serialized; the recovery code
// is a separate, random 256-bit key, never a PIN or a user-chosen password.
type Sealed = { nonce: string; ciphertext: string };
export type VaultBackup = { version: 1; id: string; recovery: Sealed; diary: Sealed };
export type VaultKey = CryptoKey;

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });
const maxDiaryBytes = 1024 * 1024;
export const maxVaultBackupBytes = 2 * maxDiaryBytes;

function encode(bytes: Uint8Array) {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
}

function decode(value: string) {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

function asHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function readRecoveryCode(code: string) {
  const hex = code.trim().replaceAll("-", "").toLowerCase();
  if (!/^[\da-f]{64}$/.test(hex)) throw new Error("Enter the complete recovery code.");
  return Uint8Array.from(hex.match(/../g)!, (pair) => parseInt(pair, 16));
}

async function importKey(bytes: Uint8Array<ArrayBuffer>) {
  try {
    return await crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
  } finally {
    bytes.fill(0);
  }
}

function aad(id: string, purpose: "device" | "recovery" | "diary") {
  return encoder.encode(`dayfold:local-vault:1:${id}:${purpose}`);
}

async function seal(key: CryptoKey, plaintext: Uint8Array<ArrayBuffer>, context: Uint8Array<ArrayBuffer>): Promise<Sealed> {
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce, additionalData: context }, key, plaintext);
  return { nonce: encode(nonce), ciphertext: encode(new Uint8Array(ciphertext)) };
}

async function open(key: CryptoKey, envelope: Sealed, context: Uint8Array<ArrayBuffer>) {
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: decode(envelope.nonce), additionalData: context }, key, decode(envelope.ciphertext),
  );
  return new Uint8Array(plaintext);
}

export async function sealDiary(id: string, key: VaultKey, diary: unknown) {
  const bytes = encoder.encode(JSON.stringify(diary));
  try {
    if (bytes.length > maxDiaryBytes) throw new Error("This prototype vault has reached its storage limit.");
    return await seal(key, bytes, aad(id, "diary"));
  } finally {
    bytes.fill(0);
  }
}

export async function openDiary(backup: VaultBackup, key: VaultKey): Promise<unknown> {
  const bytes = await open(key, backup.diary, aad(backup.id, "diary"));
  try {
    return JSON.parse(decoder.decode(bytes));
  } finally {
    bytes.fill(0);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isSealed(value: unknown, maxBytes: number, minBytes = 16): value is Sealed {
  if (!isRecord(value) || typeof value.nonce !== "string" || typeof value.ciphertext !== "string"
    || value.nonce.length !== 16 || value.ciphertext.length > 4 * Math.ceil(maxBytes / 3)) return false;
  try {
    const length = atob(value.ciphertext).length;
    return atob(value.nonce).length === 12 && length >= minBytes && length <= maxBytes;
  } catch {
    return false;
  }
}

export function parseVaultBackup(text: string): VaultBackup {
  if (text.length <= maxVaultBackupBytes) {
    let value: unknown;
    try { value = JSON.parse(text); } catch { /* Report a single format error below. */ }
    if (isRecord(value) && value.version === 1 && typeof value.id === "string" && /^[\da-f]{32}$/.test(value.id)
      && isSealed(value.recovery, 48, 48) && isSealed(value.diary, maxDiaryBytes + 16)) {
      const { id, recovery, diary } = value;
      // Project onto the format so extra values in an imported file never persist.
      return { version: 1, id, recovery: { nonce: recovery.nonce, ciphertext: recovery.ciphertext },
        diary: { nonce: diary.nonce, ciphertext: diary.ciphertext } };
    }
  }
  throw new Error("Choose a valid Dayfold vault backup.");
}

/** Consumes the supplied PRF bytes. The returned key cannot be exported. */
export async function createVault(prf: Uint8Array<ArrayBuffer>) {
  const deviceKey = await importKey(prf);
  const id = asHex(crypto.getRandomValues(new Uint8Array(16)));
  const recoveryBytes = crypto.getRandomValues(new Uint8Array(32));
  const recoveryCode = asHex(recoveryBytes).match(/.{8}/g)!.join("-");
  const recoveryKey = await importKey(recoveryBytes);
  const root = crypto.getRandomValues(new Uint8Array(32));
  try {
    const device = await seal(deviceKey, root, aad(id, "device"));
    const recovery = await seal(recoveryKey, root, aad(id, "recovery"));
    const key = await importKey(root);
    const backup: VaultBackup = { version: 1, id, recovery, diary: await sealDiary(id, key, []) };
    return { backup, key, device, recoveryCode };
  } finally {
    root.fill(0);
  }
}

/** Consumes the supplied PRF bytes. */
export async function unlockVault(id: string, device: Sealed, prf: Uint8Array<ArrayBuffer>) {
  return importKey(await open(await importKey(prf), device, aad(id, "device")));
}

/** Rewraps the existing vault key for a new credential; the code stays the same. */
export async function recoverVault(backup: VaultBackup, code: string, prf: Uint8Array<ArrayBuffer>) {
  const deviceKey = await importKey(prf);
  const recoveryKey = await importKey(readRecoveryCode(code));
  const root = await open(recoveryKey, backup.recovery, aad(backup.id, "recovery"));
  try {
    const device = await seal(deviceKey, root, aad(backup.id, "device"));
    return { device, key: await importKey(root) };
  } finally {
    root.fill(0);
  }
}

export type DeviceEnvelope = Awaited<ReturnType<typeof createVault>>["device"];