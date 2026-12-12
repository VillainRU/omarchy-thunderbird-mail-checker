# Changelog

All notable changes to Thunderbird Mail Checker are documented here.

## [0.2.0] - 2026-12-12

### Redesigned mail panel

- Combine the envelope and unread count into a single bar button. Dim the button when Thunderbird disconnects.
- Show sender initials, message times or dates, and attachment and star indicators in a compact account list.
- Keep the header and notification privacy controls visible while scrolling. Hover over a message to reply, delete or mark it as spam.
- Refresh the marketplace preview using fictional English messages. The companion extension remains at 0.1.6.

## [0.1.25] - 2026-12-12

### Faster mail actions and less background work

- Switch to Thunderbird as soon as it confirms opening a message, without waiting for the unread list to refresh. Opening a reply no longer forces a rescan.
- Merge actions and related mail events into one refresh when they arrive within 400 ms. Skip moves, copies and deletions known not to affect an Inbox.
- Reuse unchanged Inbox previews, check unread counts and reconcile all Inboxes every ten minutes. Process up to two folders at a time and keep only the five newest headers per folder across result pages.
- Skip disk writes and panel updates when only timestamps or diagnostics change. New notifications are still delivered and are not saved to disk.
- Back off offline retries from 2 to 30 seconds. Open the panel or middle-click the widget to reconnect immediately.
- Use qualified Omarchy theme colors for Qt 6.12 compatibility.

### Upgrade required for Thunderbird features

Update the Omarchy widget and install **MailExtension 0.1.6** separately. In Thunderbird, open **Add-ons and Themes → Extensions → gear menu → Install Add-on From File** and select `thunderbird/thunderbird-mail-checker.xpi` from the updated plugin. Restart Thunderbird once. No new permissions are required.

## [0.1.24] - 2026-09-04

### Fixed

- Recreate the QuickShell Unix-socket client after connection errors and disconnects, allowing the widget to recover automatically when Thunderbird starts after Omarchy Shell.

## [0.1.23] - 2026-09-02

### Fixed

- Focus Thunderbird and switch to its workspace after a message is opened from the event-driven QuickShell socket path.
- Centralize focus handling in the native host so socket and CLI actions focus exactly once.

## [0.1.22] - 2026-09-02

### Security

- Reject symlinked, multiply linked, non-owner, non-private, non-regular, and oversized cached status files.
- Write cached JSON through unpredictable owner-only temporary files opened with `O_NOFOLLOW`, then atomically replace the destination relative to a pinned directory descriptor.

## [0.1.21] - 2026-09-02

### Fixed

- Fall back to a compatible unread-only query when a Thunderbird Manifest V2 build rejects server-side sorting fields.

### Companion MailExtension

- Version 0.1.5 is included with runtime query-capability fallback coverage.

## [0.1.20] - 2026-09-02

### Fixed

- Complete the native-messaging ready handshake so a fresh Thunderbird connection produces its first snapshot immediately instead of waiting for the periodic reconciliation.

## [0.1.19] - 2026-09-01

### Performance

- Read Inbox counters directly and query only unread messages instead of scanning every stored message each minute.
- Coalesce mailbox events into serialized refreshes, retain a ten-minute reconciliation pass, and cache attachment flags with bounded memory.
- Push state and actions over one persistent Unix socket, eliminating periodic Python processes and idle native-host polling.
- Instantiate mail-row delegates only while the panel is open and reuse the translation catalog.

### Companion MailExtension

- Version 0.1.4 is included with optimized queries, event-driven refresh scheduling, safe performance counters, and regression tests.

## [0.1.18] - 2026-08-28

### Fixed

- Use a dedicated tap handler for mail previews so clicking a message reliably opens it without interfering with scrolling or the action buttons.
- Identify new-mail alerts as Thunderbird Mail Checker notifications so Omarchy's global Silence Notifications mode suppresses them.

## [0.1.17] - 2026-08-26

### Changed

- Redesigned the panel header with a green/red Thunderbird bridge status, bridge restart on the Thunderbird icon, and a compact Full/Private mode switch.
- Removed the language selector; the panel now always follows Thunderbird's UI language.
- Let the panel height follow its visible content instead of reserving empty selector space.
- Replaced the marketplace preview with a neutral-data screenshot of the current interface.

## [0.1.16] - 2026-08-24

### Fixed

- Keep every opened selector option inside the Flickable hit area so the Thunderbird-language option is clickable.

## [0.1.15] - Unreleased

### Fixed

- Keep the header aligned to the top while selector menus use the panel's reserved space below it.

## [0.1.14] - Unreleased

### Changed

- Keep a fixed minimum panel height for short or empty mail lists, so opening a selector no longer resizes the window.

## [0.1.13] - Unreleased

### Fixed

- Keep an opened language or notification-mode menu inside the panel when no unread messages are listed.

## [0.1.12] - Unreleased

### Changed

- Widened the panel so the title and header controls do not overlap.

## [0.1.11] - Unreleased

### Fixed

- Kept the notification-mode selector within the panel by matching the header control container width to its contents.

## [0.1.10] - Unreleased

### Fixed

- Replaced split title translation fragments with one title so translation keys can never appear in the panel.

### Changed

- Moved the bridge restart control before the language selector and simplified its icon.

## [0.1.9] - Unreleased

### Fixed

- The restart control can replace an already running bridge from a version that predates the restart command.

## [0.1.8] - Unreleased

### Added

- A green/red bridge-status indicator on the `Thunderbird` title and a restart button for the local Thunderbird bridge.

## [0.1.7] - 2026-08-22

### Fixed

- Replaced preview-mail action controls with native QuickShell buttons so Reply, Delete, and Spam remain clickable in the panel.

### Changed

- The inbox list keeps Thunderbird's account order when unread counts change, so expanded accounts no longer exchange places after deleting or reading a message.

### Companion MailExtension

- Version 0.1.3 is included. It is packaged as `thunderbird/thunderbird-mail-checker.xpi`.

## [0.1.5] - 2026-08-21

### Security

- Rendered Thunderbird-controlled account labels, senders, and subjects as plain text.
- Removed delayed action delivery: Reply, Delete, and Spam now fail safely while Thunderbird is unavailable instead of being queued for a later restart.

### Changed

- The companion MailExtension source manifest is kept outside the repository's root `manifest.json` path and is staged only while building the XPI, matching Okomart's supported repository layout.

## [0.1.2] - 2026-08-20

### Added

- Unread Inbox count in the QuickShell bar and per-account previews of the five newest unread messages.
- Reply, Delete, and Spam actions through Thunderbird's MailExtension APIs.
- Full and Private notification modes, plus System-language and Thunderbird-language display choices.

### Changed

- Clicking a preview opens its message in Thunderbird and focuses Thunderbird's workspace.
