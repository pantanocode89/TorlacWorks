# Torlac Works — Premium Upgrade Progress

## Current status

The application is being upgraded in-place without deleting existing browser data.
Production deployment is intentionally disabled until the complete workflow is tested.

## Completed in this upgrade session

- Inspected the current static PWA architecture and its existing local data model.
- Recorded the compatibility requirement for existing `localStorage.twdb` data.
- Started the safe migration and unified job-workflow foundation.
- Added structured material records: quantity, unit, price, supplier, status and notes.
- Added payment records for advances, partial/final payments and refunds.
- Added categorized job expenses and a categorized photo album.
- New photographs are stored as optimized IndexedDB Blobs; existing photographs remain readable.
- Added customer profiles with contacts, job history and outstanding balance.
- Added a personal price list, reusable job templates, calendar appointments and in-app attention list.
- Added versioned backup export and non-destructive backup merge.
- Added wallet figures based on actual payments and recorded expenses.
- Added local calculators for moleraj, keramika, gipsarski radovi, podovi, fasada/izolacija, cementna košuljica and universal area calculations.
- Calculator results can be saved as job measurements and material estimates.
- Added professional printable offer previews with business/customer/job details, tables and signature area.
- Issued offers are retained as immutable local snapshots and can be reopened from their job history.
- Added an explicit, recoverable migration action for historical Base64 photographs.
- Updated the web manifest and service worker for the complete current application shell.
- Added network-first navigation with offline shell fallback and versioned cache cleanup.

## In progress

- Centralized local data access and non-destructive IndexedDB migration.
- Responsive visual QA and real-device validation.

## Remaining planned phases

1. Multi-page print/PDF validation on a physical device.
2. Physical Android/iPhone regression test, including offline startup and installation.
3. Final accessibility and performance audit in a real browser.

## Migration decision

Existing `localStorage.twdb` remains untouched as a recovery copy. New data is mirrored to
IndexedDB after validation. A later verified migration can make IndexedDB the primary store
without removing the recovery copy.

## Known limitations before completion

- Browser-only storage is local to the device and is not a cloud backup.
- Native Android/iOS packaging is outside this web/PWA phase and requires a separate explicit build step.
- Existing historical Base64 photographs are retained until a dedicated verified photo migration is complete.
