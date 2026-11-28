# Verification report

Verified in this workspace on 4 November 2026 (Asia/Manila). This report describes executed checks, not a certification or a claim of public deployment.

## Executed automated checks

Environment: Node.js 24.22.1, MariaDB 10.11.14, an isolated test schema and disposable encrypted files. The test suite exercises HTTP endpoints against the actual relational database, not an in-memory replacement.

| Check | Result |
| --- | --- |
| Learner registration, email/LRN uniqueness and password hashing | Passed |
| Initial migration rerun and interactive administrator creation with hidden password input | Passed |
| Public bootstrap excludes private accounts, documents and audit records | Passed |
| Learners cannot use personnel actions, read another learner's documents or export reports | Passed |
| Session cookies, logout, CSRF rejection and portal role checks | Passed |
| Four-step form mapping, original screen contracts and disabled browser database writes | Passed |
| Draft save, shared/permanent address changes and field validation | Passed |
| Missing requirements block submission; duplicate submissions and edits to locked applications are rejected | Passed |
| Invalid file contents, mismatched MIME/extension and uploads over 5 MB are rejected | Passed |
| Document bytes are encrypted on disk; correct authorized bytes are returned | Passed |
| Missing verification blocks approval; revision remarks, resubmission and rejection persist | Passed |
| Manual assignment requires approval and matching year/grade/strand | Passed |
| Full section requires explicit capacity override, which is audited | Passed |
| QR token issuance and live section-only lookup omit learner name and LRN | Passed |
| Status changes emit server-sent events and create notifications/history | Passed |
| Read-notification action only updates the signed-in learner's records | Passed |
| CSV/LIS exports, genuine XLSX archive contents and PDF signatures | Passed |
| JPEG conversion, media publication permissions, event editing/visibility/deletion and announcement visibility | Passed |
| Temporary staff password restrictions, password change and disabled-account session invalidation | Passed |
| School-year activation and closed enrollment periods | Passed |
| Verified one-time documents carry into the next year; annual documents do not | Passed |
| Relational foreign keys, unique enrollment constraints and atomic workflow changes | Passed |
| Session and submitted enrollment survive HTTP server restart and database reload | Passed |
| Spreadsheet formula neutralization and authenticated encryption tamper rejection | Passed |
| Production dependency audit | No known vulnerabilities reported at the final audit |

The detailed test names and exact pass/fail totals are included in `test-results.txt` next to this report. Database integration tests are opt-in and require a disposable schema whose name contains `test`. Default `npm test` skips that integration scenario.

## Executed browser checks

The supplied bundled HTML was unpacked into locally served assets. In Chrome, the landing page, account-creation screen, learner dashboard and the enrollment wizard rendered using the supplied logo, Archivo fonts, red accent, neutral background, borders and navigation. Synthetic learner data was entered through the first three wizard stages; server saves advanced the form to Documents & Declaration.

The learner dashboard, personnel dashboard and enrollment form were also rendered inside a 390-pixel browser frame, providing a 375-pixel content viewport with a scrollbar. Measured document scroll width equaled viewport width (375 px) on those views. Mobile navigation scrolls within its own row. Temporary test fixtures and the frame harness were removed from the delivered project. Production framing protection is restored to `frame-ancestors 'none'`.

The original export had missing `--space-5` and `--space-10` tokens and bundled assets without usable file extensions. These were repaired. Demonstration credentials, browser storage writes and destructive prototype reset/sample controls are not production functionality. No screen was replaced by a generic template.

## Not verified here

- Public hosting, DNS, domain ownership, real TLS certificates, HTTPS reverse proxy behavior and production backups/restores.
- Docker image build/Compose execution; Docker was unavailable. The included deployment files are configuration deliverables.
- MySQL 8-specific runtime behavior. Database tests ran against MariaDB 10.11; MySQL 8 remains a deployment acceptance check.
- Physical Android/iOS devices, cameras/scanner applications, Safari, Edge, screen-reader usability and a complete accessibility audit.
- Browser-driven upload/download/approval/sectioning for every screen. Those operations were exercised through the real HTTP/database integration suite; desktop form interaction and selected responsive views received browser inspection.
- Exact pixel-by-pixel visual equivalence or every possible mobile viewport.
- Production concurrency, penetration testing, disaster recovery, long-duration uptime and school acceptance testing.
- Direct DepEd LIS API integration or official LIS importer acceptance. The school has not supplied an official import template.
- Email verification, email/SMS delivery, automated password-recovery messaging or authenticity checks of uploaded credentials. These are outside the supplied UI workflow.

## Deployment requirements

Configure a MySQL database, persistent upload storage, a unique encryption key, the exact HTTPS `APP_ORIGIN` and the initial administrator. Confirm school-year dates, strands, section/adviser information, contact text, consent wording and document requirements with the school before opening enrollment. The UI's original privacy-compliance tagline is source copy, not an independently verified legal certification.

The application provides the requested implementation and packaging, but production readiness depends on the unverified environment-specific checks above. Do not represent this package as an already deployed or independently security-certified system.
