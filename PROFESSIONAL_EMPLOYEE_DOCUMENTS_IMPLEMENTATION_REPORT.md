# Professional Employee Documents Implementation Report

Date: 2026-11-30

## Changes

- Professional employee document APIs and UI expose only the `resume` (CV / Resume) and `aadhaar` document types. The filter is enforced server-side for own-profile, management lists/types, upload, version history, and file download; hiding a category in the UI alone is not relied on.
- Professional employees have a two-document upload cap calculated from those two categories. The existing document type, review, versioning, audit, and encrypted private file-storage workflow is reused.
- Aadhaar remains sensitive to other users: an employee can upload/view their own file, while other viewers still require the existing sensitive-document permission. No Aadhaar identifier is extracted, stored, or rendered as text.
- Existing extension, MIME/signature, configured file-size, authenticated access, and no-store protections remain in the storage path.

## Verification

- API and web TypeScript typechecks: passed.
- Focused document service test suite: passed as part of the 31-test focused API run.
- Web production build and Prisma schema validation could not complete in this environment: Next.js build process received `spawn EPERM`; Prisma could not download its schema engine because the configured proxy refused the connection.
- No database migration was applied. The employee experience migration remains pending until the isolated target is confirmed and schema tooling is available.
- Browser UI was not verified because the computer-use browser host was unavailable. The implementation is not represented as browser-tested.

## Limitations

Document storage still requires the existing server-side `DOCUMENT_STORAGE_ENCRYPTION_KEY` and private storage configuration. Professional plan enforcement depends on the organization's persisted subscription plan record being correct. No OCR or identity verification is provided.
