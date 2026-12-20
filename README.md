This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Guest diary

Open **My Diary** (`/diary`) to write without an account. Guest entries are stored unencrypted in IndexedDB in the browser you used, not in the Dayfold database. They do not expire, but clearing site data or browser eviction can remove them. Other browsers and devices cannot access them. Account-based encrypted sync and explicit guest import are not available yet.

### Verify Timeline and guest photos

1. Use a disposable journal spanning several years and more than 150 entries. Scroll rapidly in both directions, change sort, jump to sparse months and edit a distant date. Check focus after saving and cancelling. Confirm only a small window of rows mounts and Index loads one year without image blobs.
2. Attach one to five photos. Change the primary, cancel and reload; repeat with Save. Verify both variants in IndexedDB and no blobs on the entry itself. Check keyboard navigation, Escape and focus return. Display copies are limited to 2048px and previews to 640px; originals are not backed up.
3. Try an invalid image, a sixth photo and a quota failure. Verify the draft remains usable and a failed transaction leaves the saved sentence and both photo stores unchanged. Check that removed photos disappear from both stores only after Save.

### Verify the retention upgrade

1. In a disposable browser profile, use the previous build to save an entry in My Diary and another in a custom journal. Close the old app tabs. In browser developer tools, set each row’s `expiresAt` to a timestamp in the past without reopening the previous build. Note the record IDs.
2. Open the new build on the same origin. Reload and confirm both entries are still visible in their original journals. Edit one and reload again. Confirm the edit retains its record ID and that neither the expiry field nor its index remains in `dayfold-guest`.
3. Save a new entry and confirm no network request carries diary content. Open the same URL in a fresh browser profile and verify none of the guest journals’ entries are present there.

## Legacy local vault prototype

The prototype is no longer linked from My Diary. Existing prototype users can still open `/diary/vault` to access or back up their encrypted entries. This is local storage, not account sync. It requires a secure context and a passkey provider that supports WebAuthn PRF with user verification. Your device controls its PIN, biometrics, and failed-attempt policy; Dayfold has no six-digit PIN fallback. This does not protect an unlocked diary or protect against a compromised Dayfold page.

Save the displayed recovery code separately from the encrypted backup, and download a fresh backup after edits. To recover on another device, open the vault in a browser profile without an existing vault, choose **Restore an encrypted backup instead**, and enroll a compatible passkey. Restore does not sync the copies. If you lose browser data without both a backup and its code, Dayfold cannot recover it for you.

### Verification

The crypto tests use the built-in Node test runner and real Web Crypto (Node 22+). Compile them to a temporary directory before running:

```bash
build_dir=$(mktemp -d)
pnpm exec tsc --strict --skipLibCheck --target ES2022 --module commonjs --outDir "$build_dir" tests/vault-crypto.test.ts && node --test "$build_dir/tests/vault-crypto.test.js"
```

On each supported browser and passkey provider, verify setup and unlock, including denial and absent PRF support. Save a unique test sentence; check that no plaintext appears in the vault's IndexedDB record or in network requests. Lock and reload, then unlock and edit the same date. Export and restore on a second device (also try an incorrect code and confirm no vault is installed). Verify that browsing back doesn't revive an unlocked diary, and that a stale tab can't overwrite a newer save. Test unlocking with the vault page already loaded and the network disconnected; offline cold launch is not implemented.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
