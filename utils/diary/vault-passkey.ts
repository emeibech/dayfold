export type VaultCredential = { credentialId: string; salt: Uint8Array<ArrayBuffer> };

// Keep the extension types local for DOM libraries without WebAuthn PRF types.
type PrfInput = AuthenticationExtensionsClientInputs & { prf: { eval?: { first: BufferSource } } };
type PrfOutput = AuthenticationExtensionsClientOutputs & { prf?: { enabled?: boolean; results?: { first?: ArrayBuffer } } };

export function canTryVaultPasskey() {
  return window.isSecureContext && !!window.PublicKeyCredential && !!navigator.credentials && !!crypto.subtle;
}

function extensions(salt: Uint8Array<ArrayBuffer>): PrfInput {
  return { prf: { eval: { first: salt } } };
}

function requirePasskey(credential: Credential | null): PublicKeyCredential {
  if (!(credential instanceof PublicKeyCredential)) throw new Error("No passkey was returned.");
  return credential;
}

function prfOutput(credential: PublicKeyCredential) {
  return (credential.getClientExtensionResults() as PrfOutput).prf;
}

export async function getVaultPrf({ credentialId, salt }: VaultCredential, signal: AbortSignal) {
  const credential = requirePasskey(await navigator.credentials.get({
    signal,
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      allowCredentials: [{ type: "public-key", id: Uint8Array.from(atob(credentialId), (char) => char.charCodeAt(0)) }],
      userVerification: "required",
      extensions: extensions(salt),
    },
  }));
  const result = prfOutput(credential)?.results?.first;
  if (!result || result.byteLength !== 32) throw new Error("This passkey cannot unlock the vault. Try a passkey provider that supports WebAuthn PRF.");
  return new Uint8Array(result);
}

export async function enrollVaultPasskey(signal: AbortSignal) {
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const enablePrf: PrfInput = { prf: {} };
  const credential = requirePasskey(await navigator.credentials.create({
    signal,
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: "Dayfold" },
      user: { id: crypto.getRandomValues(new Uint8Array(32)), name: "Dayfold local vault", displayName: "Dayfold local vault" },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { userVerification: "required", residentKey: "required" },
      extensions: enablePrf,
    },
  }));
  const output = prfOutput(credential);
  if (!output?.enabled) throw new Error("This passkey cannot protect the vault. Try a passkey provider that supports WebAuthn PRF.");
  // Some authenticators can enable PRF at creation but only evaluate it during get().
  const deviceCredential = { salt, credentialId: btoa(String.fromCharCode(...new Uint8Array(credential.rawId))) };
  return { credential: deviceCredential, prf: await getVaultPrf(deviceCredential, signal) };
}