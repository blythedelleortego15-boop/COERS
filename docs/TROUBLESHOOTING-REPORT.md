# CAIS-OERS authentication and persistence troubleshooting

## Confirmed findings and changes

### MySQL credentials prevented fresh connections

The configured MySQL account and database were present, but a new connection using the project's then-current `.env` credentials failed with `ER_ACCESS_DENIED_ERROR`. This explains why a process with an already-open connection could continue working while a new or restarted process could not. The four existing active accounts (three students and one administrator) were present in persistent InnoDB tables.

Before changing credentials, a private database backup was made outside the project. The password for the existing least-privilege application account was rotated, its existing grants and database records were retained, and the local `.env` was updated without changing the document-encryption key or upload directory. A fresh application-account connection succeeded, the account counts remained unchanged, and the restarted application passed its database health check. No real account password was tested or changed.

The checked-in `.env.example` also contained a non-placeholder database password. It now contains a clear placeholder. The real `.env`, backup, uploaded documents, and local storage are excluded from the downloadable ZIP.

### Configuration depended on the launch directory

Configuration previously loaded `.env` relative to the shell's current directory. Launching the application from another directory could therefore use missing or unintended database settings. Configuration now loads `.env` from the project root (while still allowing explicit host environment variables to override it), and the default upload directory is also project-root-relative. A focused test launches configuration from a different working directory and passes.

### Origin validation

The code now canonicalizes valid HTTP(S) origins and permits `localhost`/`127.0.0.1` aliases only in development when scheme and port match. Production continues to require the exact configured origin. Hostile origins, path-bearing origins, mismatched ports and production aliases are rejected; CSRF checks remain enabled. Unit and integration checks passed for these cases.

No application log showing the original “Request origin is not allowed” event was available, so the exact historical request origin could not be established. A local hostname/alias mismatch is covered by the correction, but is not claimed as the proven cause of a particular past request.

### Authentication, portal access and persistence

Login accepts email or LRN and verifies stored password hashes. Student and personnel portals remain separate; server-side authorization rejects the wrong portal. Portal/status guidance is returned only after a valid password. Accounts, enrollment records and sessions use MySQL rather than process memory.

The application now checks the database and migrated core schema before listening and reports a clear startup diagnostic when either is unavailable. The live database already had the required schema; no live schema migration or account reset was performed.

## Tests performed

- `npm test`: 20 passed, 1 database integration test skipped by default, 0 failed.
- Full suite with `RUN_DB_TESTS=1` against a newly created disposable MariaDB database: 21 passed, 0 skipped, 0 failed. The workflow exercised synthetic registration, email and LRN login, logout, password rejection, portal authorization, origin and CSRF rejection, password-reset token behavior, session restoration and expiry, enrollment, encrypted uploads and access controls, review, approval, section assignment, QR verification and CSV/XLSX/PDF/LIS reports.
- Separate disposable-database restart check: registered a synthetic learner, logged out and signed in, shut down and restarted the disposable MariaDB process, then used a fresh Node application process. The prior session cookie was restored; email and LRN login worked; wrong passwords, wrong portal and hostile origins were rejected; the synthetic account remained in the database. The harness returned a non-zero status during its final database-shutdown command after those assertions and the persistence query succeeded; the MariaDB process shut down normally.
- Live application check after correcting its database credentials: `/health` returned `{"status":"ok"}` and the existing four account records remained present.
- MySQL's available error log contained startup/shutdown diagnostics but no historical application login or origin error trace.

## Limitations and follow-up

- The installed school database is MariaDB 10.4.32, below the MariaDB 10.11 minimum stated in the setup guide. The disposable tests passed on this installation, but this does not establish support or production readiness; plan a separately backed-up and tested database upgrade.
- Password-reset token logic was tested with a mocked mail transport. SMTP is not configured in the current local environment, and observed app output confirms password recovery email is unavailable until an approved SMTP service is configured and delivery is tested.
- Real users' passwords were not tested. Users should enter their existing credentials only through the appropriate portal; do not send passwords or encryption keys for diagnosis.
- Tests ran locally on disposable data, not through a production deployment, external email provider, public HTTPS endpoint, or school-device acceptance test. Capacity, concurrency and production restore were not benchmarked.
- The database backup contains personal data and password hashes. It is intentionally kept outside the project and must not be shared or included in the ZIP.
