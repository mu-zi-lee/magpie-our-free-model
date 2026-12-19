# Upstream Maintenance

Target repository: `mu-zi-lee/magpie-our-free-model`, branch `main`.
Source: `Ebony-Vinyl/dsh-our-free-model`.
The source snapshot, not this document, is authoritative: `vendor/ofm/UPSTREAM.json`.

## 0.9.1 - 2026-10-14

Reviewed changes from `e9c4b70d913116284692d7b206a63f39ad6fe8cc`
to upstream 2.2.0 at `9e6121802ab5b87e379a07141e94e36482809147`.

Adopted:

- The matched EAC migration files from the new fixed source revision, downloaded
  into the private runtime cache. Updated both hashes together and added exact
  file sizes to EAC download/cache validation. Real authorization still requires
  the original GitHub/Star workflow; existing users may need to log in again.
- RTK whole-output validation prevents timestamps, source citations or mixed
  webpage prose from being discarded as grep output, including content beyond
  the sampling window. Windows drive paths, filenames containing spaces and
  extensionless search hits are retained. Focused tests cover all three wires.
- Published standalone theme refinements and the upstream service version 2.2.0.
  The original Magpie service, console, cleanup and Anthropic adaptations remain.

Deferred:

- Upstream Tauri desktop packaging/window/tray features do not apply to Magpie's
  managed service. No desktop binary or separate desktop runtime is included.
- Upstream's source-only gateway message identity fixes are not in its published
  standalone business bundle, whose bytes are unchanged. That bundle remains
  pinned and loaded unchanged; this release does not claim to include the fix.
- Aggregate provider, fallback-chain and token-saving configuration controls
  retain the standalone integration limits recorded for 0.9.0.

The original checkout path no longer existed when this run started. Maintenance
used a fresh isolated clone of the target repository in a temporary directory;
no deleted user checkout or application data was recreated.

## 0.9.0 - 2026-10-11

Reviewed the changes from `f8974369c5904858c696b520d8b9b82ad4425f78`
to `e9c4b70d913116284692d7b206a63f39ad6fe8cc`.

Adopted:

- Standalone UI bundles: themes, model batch controls and clearer channel credit
  querying/retry feedback.
- Channel business: Gemini/Cline environment and Windows system proxy handling,
  explicit Gemini quota refresh and image pricing.
- Updated model core and dependencies, including the native Anthropic Messages
  listener. Added a reproducible Magpie Worker adaptation for its harness messages
  and tools; provider/model enablement, effort normalization and token budgets
  still use the original channel logic.
- Updated channel and EAC download commit pins, verified the original downloads,
  and recorded the original and adapted hashes for every retained source file.
- Snapshot generation recognizes hashed channel UI bundles and stages all patches
  before replacing the old snapshot. A patch mismatch leaves the old snapshot
  intact; separately collected UI dependency licenses are retained.

Deferred:

- The new aggregate provider, fallback chain and token-saving modules are copied
  with the core because it imports them. Upstream standalone management lacks
  complete configuration controls and does not enable all DSH-specific wiring.
  They are not advertised as fully available Magpie features.
- DSH host updater/hot reload, announcements, Agent continuation and LAN relay
  remain outside this plugin's supported integration.

## Temporary adaptations

- **WorkBuddy INTL conversation gates** (issue #6, upstream
  `Ebony-Vinyl/dsh-our-free-model#377`). `src/workbuddy-conversation-patch.mjs`
  adds the three `X-Conversation-*` headers and a leading system message that
  `www.workbuddy.ai` requires together, without which every `workbuddy/*`
  request fails with HTTP 400 before the model is reached.
  - Normal startup: applied to the verified download as a sibling
    `business.workbuddy-gated.mjs` in `channelBusinessUrl`, so the pristine
    `CHANNEL_FILES` SHA-256 pin still attests the upstream bytes. Rewriting that
    pin instead would fail integrity on every fresh install.
  - Offline mode (`autoInstallChannels: false`): applied to the vendored bundle
    by the `scripts/vendor-ofm.mjs` patch table, so `--replace` regenerates it.
  - **Removal condition:** once the reviewed pin passes the merge of upstream
    PR #377, the bundle already carries both gates, the transform becomes a
    no-op and the sibling is never written. Delete the table entry, the module
    and its tests at that point.

## Recurring Review

## 0.9.11 - 2026-12-19

Reviewed upstream through `96220a905d7a3fd5889b6c4530549dc006a430f5`.
Selectively ported the non-SSE remainder idle deadline from upstream `5f624e2`
and its robustness follow-up `1c65bff`. The shared reader now protects the
anonymous, aggregate, Kilo and EAC JSON fallback paths after the initial body
sniff, renews only on non-empty bytes, and releases the reader without awaiting
a potentially stalled cancellation. Existing per-turn timeout settings,
UTF-8 decoding, SSE handling and error classifications are preserved.

The broader upstream rewrite was not imported. DSH-specific NVIDIA/Star-gate,
local hub, account/channel management, desktop and installer changes remain
deferred. The pinned vendor snapshot and pristine source inventory are unchanged;
the four local source adaptations and Kilo diagnostics generator are recorded.

## Vendor Reproduction Fix - 2026-12-13

Reviewed upstream through `6f186d8db0539f7deb2cc53808619790c9d0f49f`.
Fixed the local embedded-error generator: 0.9.10 had inadvertently replaced
the base 0.9.9 adaptation with an incremental-only patch, although the vendor
pipeline supplies pristine pinned source. The generator now applies both
reviewed adaptations in one pass. A regression verifies the pristine source
SHA-256, exact runtime reproduction and rejection of changed/repeated anchors.
Runtime bytes, version, base pin, download sizes and hashes are unchanged.

Deferred upstream NVIDIA/Star-gate and local-hub additions, Responses pairing,
egress changes and the broader non-SSE deadline rewrite pending focused
compatibility validation. No new upstream runtime code was imported this run.

## 0.9.10 - 2026-12-10

Reviewed upstream through `5dbc301dfbb0fbee3606f14e5aa5532dceafa6c7`.
Selectively ported upstream `f69e784`: classify in-band 4xx values and TRAE
`EntryTooBig`/body-size messages as non-retryable client errors when HTTP
status is absent or successful. Explicit HTTP failures and Magpie-specific
authorization, region, quota and unavailable-model meanings retain priority;
408/425 remain retryable. The focused regression test covers error statuses,
body-size phrases and those precedence rules. No network destinations,
credentials or channel bundles changed.

Recorded the adapted `src/http.js` hash and registered a fail-closed vendor
patch. The pinned base snapshot and pristine source inventory are unchanged.
Deferred the upstream's broad channel, desktop, UI and plugin-platform changes.

## 0.9.9 - 2026-12-06

Reviewed upstream through `280d2a499be52790aa6d73997e29ccb03fb5cf25`.
Selectively ported `3a621b1eaf3daab533616778ee620e22f0292ba8`: classify
embedded authentication, rate-limit and invalid-request errors when the HTTP
status is successful or absent. Existing explicit HTTP, authorization, region
and model-unavailable classifications retain priority. Rate-limit retry delay
is preserved. No network destinations or credential handling were added.

Registered a fail-closed vendor adaptation and updated the adapted HTTP-file
hash. The base snapshot, pristine download sizes/hashes and source inventory
remain unchanged. Deferred upstream platform, installer and UI rewrites and
EAC trust migration; no claim of live EAC connectivity or issue #19 resolution.

## 0.9.8 - 2026-11-27

Reviewed upstream through `e72860ed266851465516e761fa021cfbccb0be87`.
Selectively ported `36734a8fadb44c7094f9ddbb399fd72c9ff4b481`: continuation
size estimation now counts ordinary tool-schema fields named `data` or
`image_url`. Only inline image values are discounted. Context thresholds,
continuation policy and call sites are unchanged.

The fail-closed patch is registered in `scripts/vendor-ofm.mjs`; original and
adapted recovery-file hashes are recorded in `vendor/ofm/UPSTREAM.json`.
The base snapshot pin, source inventory, original download sizes and SHA-256
values are unchanged because no pristine channel/EAC download was replaced.
Existing service management, console, uninstall, authorization and licenses
are preserved. EAC trust-root/IP migration, DSH integration and the newer
refusal-handling pipeline need separate compatibility validation; this update
does not claim to resolve current live EAC connectivity or issue #19.

## 0.9.7 - 2026-11-24

Reviewed upstream through `8f3182b78938344436cc50c34dbfe947136cce9f`.
Selectively ported `0512bed8003a140dc4df8b650a3be79e1736b10b` (#920):
track argument bytes actually sent to each streamed tool, append only the
unseen suffix from the completed block, and finish as `length` when the final
arguments conflict or a parallel tool remains structurally incomplete at the
token ceiling. Existing decoy filtering and authorization remain unchanged.

Extended the reproducible completed-tool patch and updated the adapted
forward-file hash. The runtime snapshot pin and original download byte sizes,
SHA-256 hashes, source inventory and licenses are unchanged: no pristine download
was replaced. Deferred DSH peer-admission, bridge-provider, UI and generated
channel changes rather than importing a new platform runtime wholesale.

## 0.9.6 - 2026-11-21

Reviewed upstream through `e05742d1700d3a8cf0aeae54ce7099ca461ad534`
(v2.8.9 content release `be4aa211a8878a9a2e41619b336bdc2464b2251d`).

- Selectively ported #829: complete tool blocks now produce Chat Completions
  streaming frames even when a channel sends no tool-call deltas. Existing
  streamed calls are not emitted twice, sequential indices and held call IDs
  are retained, and rejected fingerprint-tool slots stay rejected.
- The fail-closed transformation is in `scripts/ofm-tool-block-patch.mjs` and
  registered in the vendor script; the adapted forward-file hash is updated.
- No snapshot or channel/EAC download was replaced. Their original pin, byte
  sizes, SHA-256 values, licenses, and authentication gates remain unchanged.
- Deferred desktop, feedback-page, account rotation and generated channel
  bundle changes. The current snapshot does not contain the new feedback
  verification-URL feature. No claim is made that all upstream fixes were ported.

## 0.9.5 - 2026-11-18

- Merged PR #17: use published Zen prices when deciding which models belong in
  the free catalog. Conflicting or malformed prices do not count as free, and
  previously charged models stay excluded until explicitly listed at zero cost.
- For issue #18, distinguish an empty Zen listing from a failed refresh. Preserve
  the empty catalog across restarts and document the existing manual refresh
  action. The Magpie host still controls when it reloads provider models.
- Reviewed upstream through `ba266c6e268bc5fb9227fb1353149e4a99f77739`.
  Did not replace the pinned runtime or its downloads: newer desktop, channel,
  and plugin platform changes require separate compatibility review. The two
  catalog adaptations and their hashes are recorded in `vendor/ofm/UPSTREAM.json`.

## 0.9.4 - 2026-11-06

Issue-focused maintenance release.

- Fixed Trae prompt-cache accounting: `cache_read_input_tokens` and the
  compatible OpenAI cache field are exposed as `cacheReadTokens`, while
  uncached input is kept disjoint.
- Fixed WorkBuddy INTL conversation gates with a reproducible, idempotent
  runtime/vendor adaptation that preserves pristine download integrity and
  leaves other channels unchanged.
- Fixed the combined live-service/busy-directory fallback path so a second
  Magpie host retains its model list when an existing lock cannot be attached.

Validation: `npm run check`; `npm test` (248 passed, 0 failed, 2 skipped).

## Issue Review - 2026-11-06 (continued)

Addressed issue #6 with the reviewed WorkBuddy conversation-gate patch from
closed PR #8. The verified channel download remains pristine; a sibling module
is generated after integrity verification and adds the three required
`X-Conversation-*` headers plus a leading system message only for WorkBuddy.
CodeBuddy and other channels are unchanged.

Addressed issue #13 using upstream `fe00e9d`: Trae `token_usage` frames now read
`cache_read_input_tokens` (and the compatible OpenAI cache field), subtract the
value from uncached input, and expose it as `cacheReadTokens`. The change is a
shape-checked, idempotent adaptation of the vendored bundle; no credentials or
upstream runtime files were imported.

## Issue Review - 2026-11-06

Addressed issue #15: a transient bind fallback no longer overwrites the
configured standalone port. The runtime may still publish its actual bound
port to the live management interface; a later restart will retry the user's
configured port. Open issue #9 (cross-process service reuse) needs a separate
authenticated IPC/lifecycle design and remains open. #14 lacks diagnostic
details; #13 requires a channel-bundle source update; #4/#6 depend on upstream
WorkBuddy changes; #3 is a reported upstream schema limitation; #12 concerns
external quota/account display behavior and needs a reproducible API response.

## 2026-11-06 Review

Adopted upstream `7857b88`'s Kilo error-envelope improvement: concise provider
details embedded in `metadata.raw` are now surfaced to the caller, capped at
200 characters when the raw field is not JSON. Purpose-based session separation
was deferred because the Magpie host's purpose/session contract is not verified
by the current integration tests.

## 2026-11-03 Review

Adopted upstream `a51d170` and `341f48a`: Responses streaming events now carry
strictly increasing `sequence_number` fields, and Chat Completions tool-call
streams no longer emit schema-invalid bare index frames. DSH-only desktop and
catalog changes remain deferred.

## 2026-10-27 Review

Adopted upstream `97120cd`: availability probes now derive a distinct stable
upstream session from each model id, preventing one model's per-session quota
from making later models appear unavailable. DSH desktop, FleetRelay, probe
shutdown, and release/CI-only changes remain deferred.

## 0.9.2 - 2026-10-24

Reviewed upstream through `38e0a9437e3a37c8c1a030c165de8cf8c7c0b7e8`.

Adopted the reviewed Kilo free-lane usage fix from upstream `d1aae8f` and
`53fe986b`: multimodal usage stamps larger than the advertised context window
no longer poison host context budgeting. The adapter limits this heuristic to
the exact `kilo-auto/free` route and preserves output/reasoning counters.

Deferred DSH-only desktop, sponsor, relay, probe-disabling, FleetRelay and
catalog/UI changes. The pinned vendor snapshot remains the verified Magpie
adaptation; this release records the newer upstream review without copying
unreviewed credentials, vault data or DSH distribution assets.

A Codex app automation attached to the maintenance chat runs every 72 hours.
The user authorized implementing suitable changes, committing and pushing them
directly to the target repository after validation. The task is managed by the
Codex app, not installed as a system service or a GitHub Actions workflow.

For each run:

1. Fetch both repositories and compare the source HEAD with the snapshot pin.
   Review actual code changes and upstream tests; do not copy an unreviewed HEAD.
   If the configured checkout was moved or removed, use a fresh temporary clone
   of the target repository and verify its origin instead of recreating the old
   user-managed checkout. Do not include personal runtime caches in that clone.
2. Integrate relevant standalone/core/channel changes and preserve Magpie service
   management, console security, uninstall ownership, credentials and licenses.
3. Update the reviewed pin in `scripts/vendor-ofm.mjs`, then run
   `node scripts/vendor-ofm.mjs /absolute/path/to/reviewed-upstream --replace`.
   Update channel/EAC pins, sizes and SHA-256 digests from those original files.
   Never distribute original vault data or bundled OAuth/App ID defaults.
4. Update the version, README, NOTICE, this review record and VALIDATION as needed.
   Run `npm run check`, `npm test`, native-channel fixtures with a verified
   original bundle, and relevant service/host/browser checks.
5. Stage only task changes, commit and normally push to `origin/main` after
   checking remote state. Do not force-push or overwrite unrelated user changes.
   Use an isolated checkout when concurrent work affects this checkout.
6. Notify on a completed push, failure or required user action. Stay quiet when
   there is no applicable change; do not create an empty commit.
