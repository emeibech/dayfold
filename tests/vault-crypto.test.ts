import { strict as assert } from "node:assert";
import { test } from "node:test";

import { createVault, openDiary, parseVaultBackup, recoverVault, sealDiary, unlockVault } from "../utils/diary/vault-crypto";

test("an encrypted diary survives a lock and a fresh unlock with the same credential", async () => {
  const prf = crypto.getRandomValues(new Uint8Array(32));
  const { backup, key, device, recoveryCode } = await createVault(prf.slice());
  const entries = [{ date: "2026-12-09", sentence: "The first rain in weeks" }];
  const diary = await sealDiary(backup.id, key, entries);
  const serialized = JSON.stringify({ ...backup, diary });

  assert.equal(key.extractable, false);
  assert.ok(!serialized.includes(entries[0].sentence));
  assert.ok(!serialized.includes(entries[0].date));
  assert.ok(!serialized.includes(recoveryCode));
  assert.notEqual((await sealDiary(backup.id, key, entries)).nonce, diary.nonce);
  const reopened = await unlockVault(backup.id, device, prf.slice());
  assert.deepEqual(await openDiary(parseVaultBackup(serialized), reopened), entries);
  await assert.rejects(unlockVault(backup.id, device, crypto.getRandomValues(new Uint8Array(32))));
});

test("a portable backup and its recovery code can enroll a different credential", async () => {
  const originalPrf = crypto.getRandomValues(new Uint8Array(32));
  const newPrf = crypto.getRandomValues(new Uint8Array(32));
  const { backup, key, recoveryCode } = await createVault(originalPrf.slice());
  const entries = [{ date: "2020-05-01", sentence: "I came back." }];
  const diary = await sealDiary(backup.id, key, entries);
  const imported = parseVaultBackup(JSON.stringify({ ...backup, diary }));

  await assert.rejects(recoverVault(imported, "000000", newPrf.slice()), /complete recovery code/);
  const wrongCode = recoveryCode.replace(/^./, (char) => char === "0" ? "1" : "0");
  await assert.rejects(recoverVault(imported, wrongCode, newPrf.slice()));
  const restored = await recoverVault(imported, recoveryCode, newPrf.slice());
  await assert.rejects(unlockVault(imported.id, restored.device, originalPrf.slice()));
  const reopened = await unlockVault(imported.id, restored.device, newPrf.slice());
  assert.deepEqual(await openDiary(imported, reopened), entries);
});

test("the vault rejects malformed, tampered, and transplanted encrypted data", async () => {
  const { backup, key } = await createVault(crypto.getRandomValues(new Uint8Array(32)));
  assert.throws(() => parseVaultBackup(JSON.stringify({ ...backup, version: 2 })), /valid Dayfold vault backup/);
  assert.throws(() => parseVaultBackup(JSON.stringify({ ...backup, diary: { ...backup.diary, nonce: "bad" } })), /valid Dayfold vault backup/);

  const ciphertext = backup.diary.ciphertext.replace(/^./, (char) => char === "A" ? "B" : "A");
  const tampered = parseVaultBackup(JSON.stringify({ ...backup, diary: { ...backup.diary, ciphertext } }));
  await assert.rejects(openDiary(tampered, key));
  const otherId = backup.id.replace(/^./, (char) => char === "0" ? "1" : "0");
  await assert.rejects(openDiary({ ...backup, id: otherId }, key));
});