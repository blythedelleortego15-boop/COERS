# Source requirements and implementation decisions

Sources inspected: `CAIS-OERS.html` and the supplied revised capstone Chapters 1–3 Word document, titled *Development of an Online Enrollment and Registration System for Capul Agro Industrial School*. The source document is not edited by this project.

| Source | Requirement | Implementation |
| --- | --- | --- |
| Chapter 1 objectives; UI enrollment wizard | Sequential registration and data entry | Original four-step form, server validation, drafts, final review and declaration |
| Chapter 3 input model; UI BEEF fields | Learner, LRN, address, parent/guardian, enrollment and SHS information | Relational learner profile and enrollment-specific records; grade/strand checks |
| Chapter 3 process model | Reuse verified one-time documents; request annual requirements again | Document requirements evaluate prior verified PSA/photo/SF10 and current-year annual submissions |
| Chapter 3 controls | PDF/JPG/PNG file validation, size limit and encryption at rest | Signature/extension/MIME checks, 5 MB limit, private AES-256-GCM files and authenticated access |
| Chapter 1 scope; Chapter 3 process | Staff review, verification and enrollment decisions | Pending → review / revision / approval / rejection; final approval requires verified requirements |
| Chapter 1 scope | Manual sectioning; no automatic scheduling | Personnel explicitly assign sections; school-year, grade, strand and capacity checks |
| Original UI section options | Registrar can override a full section | Explicit confirmation parameter and an audit entry record the override |
| Chapter 1 QR scope; Chapter 3 QR UI | QR releases the final section after approval | Token generated only on assignment; live section-only lookup and QR download/print |
| Chapter 3 requirements model | In-system status notifications | Persisted notices and history; server-sent update events with seven-second polling fallback |
| Account recovery | Student can regain access after proving control of the registered email | Rate-limited, account-enumeration-resistant reset requests; single-use hashed token expires after 30 minutes, SMTP delivery is configurable, and reset revokes active sessions |
| Chapter 3 interface figures | Personnel dashboard, records, application queue and reports | Original screens connected to authorized database views |
| Chapter 3 interface figures and original UI | Events, announcements, personnel, school years, audit and settings | Working server actions, published content, image uploads and audit records |
| Original UI reports | CSV, Excel, PDF and LIS preparation | Safe CSV, OOXML XLSX, paginated PDF, configurable report columns and filters |
| Original UI role model | Learner accounts and authorized school personnel | Separate student/personnel entry paths; server-side role and ownership checks |

## Interpretation and boundaries

Chapter 1 explicitly excludes grading, attendance, learning management and automatic scheduling/sectioning. Isolated mentions of scheduling or payment records in general technology/data-model discussion are not treated as additional modules. Chapter 3's actual requirements model specifies in-system notifications; references to SMS/email in the literature review or generic data dictionary do not create a messaging module. This also follows the supplied UI, which explicitly states that no SMS is sent.

The chapter's interface descriptions and supplied HTML include campus events, announcements, personnel, school years and appearance settings, so these are retained even though the Chapter 1 objectives summarize fewer core modules. The UI remains the visual reference; no generic dashboard template is substituted.

Approval now rejects missing/unverified required documents at the server. The original prototype offered a warning and permitted approval anyway; that permissive demonstration behavior would bypass its own verification stage. Section-capacity overrides remain available because they are explicitly part of the provided interface and administrative discretion.

The document uses inconsistent names/figure numbers. The interface consistently uses **CAIS-OERS**, with the school name preserved as supplied. This package does not rewrite the thesis text or verify its literature references.

## Normalization changes and justification

| Prototype/data dictionary field or structure | Final database treatment | Reason |
| --- | --- | --- |
| Learner age | Derived from birthdate | Age becomes stale and depends on date of birth plus current date |
| LRN repeated in users and learners | Stored only in learners; joined for login/UI | One source of truth and a unique LRN constraint |
| Enrollment `with_lrn` | Derived from the learner's LRN | Avoids contradictory duplicated flags |
| Track repeated beside strand in SHS preferences | Only strand ID stored; track joined through strands | Removes a transitive dependency |
| Separate duplicated admin/staff identity records | Users hold authentication; one personnel profile table holds work details | Shared personnel role and no repeated email/password/profile data |
| Permanent and current address copied when equal | One current address plus a same-address flag; UI projects the second | Avoids duplicated address data while retaining BEEF fields |
| Document learner ID repeated beside enrollment ID | Enrollment is stored; learner is joined | Each document belongs to an enrollment which determines the learner |
| Emails and names repeated in status/audit records | Acting user ID stored; email joined for display | Avoids duplicating account identifiers |
| Embedded images/base64 and local browser files | Media/document metadata in tables; encrypted bytes outside the web root | Preserves relationships without embedding file data in UI state |
| Stored report files as duplicate snapshots | Authorized exports generated from live relational records; export audited | Avoids stale duplicate master lists |

The business tables separate independent entities and use primary keys, foreign keys and unique constraints. The transaction lock and ID-counter tables are operational coordination structures. Human-readable audit descriptions intentionally preserve historical action context and are not used as authoritative profile data.

## File structure

- `public/app.html`: preserved UI markup, styles and server-connected client behavior.
- `public/assets/`: source logo, fonts, React, QR generator and component runtime.
- `src/server.js`: routes, sessions, CSRF, protected files, media, events and reporting.
- `src/service.js`: server-enforced enrollment and personnel operations.
- `src/model.js`: pure form/requirement mapping adapted from the original UI.
- `src/repository.js`: normalized SQL persistence and scoped client projections.
- `src/security.js`: password hashing, encryption and file checks.
- `src/reports.js`: server-generated CSV, XLSX and PDF.
- `database/001_initial.sql`, `src/schema.js`: initial schema.
- `scripts/`: migration, administrator setup and separate demonstration content.
- `tests/`: UI, security and opt-in database integration checks.
