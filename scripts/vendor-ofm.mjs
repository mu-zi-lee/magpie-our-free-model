// Copy a pinned upstream runtime without changing its authentication or business logic.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { removeEmbeddedOAuthDefaults, externalizeEacCredentials } from './ofm-google-config-patch.mjs';
import { patchChannelSource } from './ofm-channel-source-patch.mjs';
import { patchEacDiagnostics, patchEacSetupUi } from './ofm-eac-setup-patch.mjs';
import { applyTraeUsagePatch } from '../src/trae-usage-patch.mjs';
import { applyWorkbuddyConversationPatch } from '../src/workbuddy-conversation-patch.mjs';
import { patchFreeLaneCatalog, patchFreeLaneRuntime } from './ofm-free-price-patch.mjs';
import { patchCompletedToolBlocks } from './ofm-tool-block-patch.mjs';
import { patchRecoveryEstimate } from './ofm-recovery-estimate-patch.mjs';
import { patchEmbeddedErrors } from './ofm-embedded-error-patch.mjs';
import { patchBodyDeadlineConsumer, patchHttpBodyDeadline, patchKiloErrorDetails } from './ofm-body-deadline-patch.mjs';

const pin = '9e6121802ab5b87e379a07141e94e36482809147';
const root = path.resolve(process.argv[2] || '');
if (!process.argv[2]) throw new Error('Usage: node scripts/vendor-ofm.mjs /path/to/upstream');
if (execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim() !== pin) throw new Error(`Expected upstream ${pin}`);
const snapshot = fileURLToPath(new URL('../vendor/ofm/', import.meta.url));
if (fs.existsSync(snapshot) && process.argv[3] !== '--replace') throw new Error('Snapshot already exists; review changes before using --replace');
const dest = fs.mkdtempSync(path.join(path.dirname(snapshot), '.ofm-stage-'));
process.on('exit', () => fs.rmSync(dest, { recursive: true, force: true }));
const files = new Set(['LICENSE', 'package.json', 'packages/standalone/package.json', 'packages/standalone/README.md',
  'scripts/standalone-third-party.txt', 'vendor/channel-pack/LICENSE', 'vendor/channel-pack/NOTICE.md',
  'vendor/channel-pack/qoder-auth-wasm.wasm']);
for (const dir of ['src', 'packages/standalone/channels', 'packages/standalone/web']) {
  const walk = base => {
    for (const entry of fs.readdirSync(path.join(root, base), { withFileTypes: true })) {
      const name = `${base}/${entry.name}`;
      if (entry.isDirectory()) walk(name);
      else if (entry.isFile() && !name.includes('.test.') && !name.includes('/test/')) files.add(name);
    }
  };
  walk(dir);
}
for (const name of ['cli', 'service', 'management', 'login-terminal', 'eac']) files.add(`packages/standalone/${name}.mjs`);
const manifest = [];
for (const name of [...files].sort()) {
  const source = path.join(root, name);
  if (!fs.lstatSync(source).isFile()) throw new Error(`Not a regular file: ${name}`);
  const bytes = fs.readFileSync(source);
  const target = path.join(dest, name);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, bytes);
  manifest.push({ path: name, bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex') });
}
const adaptation = removeEmbeddedOAuthDefaults(dest);
const eacAdaptations = externalizeEacCredentials(dest);
const adaptations = [adaptation, ...eacAdaptations];
const digest = content => crypto.createHash('sha256').update(content).digest('hex');
const channelPages = manifest.filter(row => /^packages\/standalone\/web\/channels-[^/]+\.js$/.test(row.path));
if (!channelPages.length) throw new Error('Upstream channel UI bundle missing');
for (const [file, patch, reason] of [
  ['packages/standalone/eac.mjs', patchEacDiagnostics, 'Expose safe EAC installation diagnostics.'],
  // Apply both verified bundle adaptations in one pass; download hashes still
  // attest the pristine bytes fetched from the upstream pin.
  ['packages/standalone/channels/business.mjs', source => applyWorkbuddyConversationPatch(applyTraeUsagePatch(source)),
    'Preserve Trae prompt-cache accounting and satisfy WorkBuddy INTL conversation gates after pristine download verification.'],
  ...channelPages.map(row => [row.path, patchEacSetupUi, 'Display safe EAC installation diagnostics.']),
  ...['packages/standalone/service.mjs', 'packages/standalone/channels/runtime.mjs', 'packages/standalone/channels/worker.mjs']
    .map(file => [file, source => patchChannelSource(file, source), 'Select verified unchanged upstream channel business in the Worker.'
      + (file.endsWith('/worker.mjs') ? ' Accept harness messages/tools from the native Anthropic gateway; retain model enablement and effort/budget normalization.' : '')]),
  ['src/catalog.js', patchFreeLaneCatalog, 'Admit free-lane rows on the gateway zero-price record instead of the id suffix; keep charged ids out until a zero-price refresh readmits them.'],
  ['src/recovery.js', patchRecoveryEstimate, 'Port upstream 36734a8: count ordinary data/image_url tool-schema fields in continuation size estimates while discounting inline images.'],
  ['src/http.js', patchHttpBodyDeadline, 'Port upstream 5f624e2 and 1c65bff: bound non-SSE response remainders by an idle deadline and release stalled readers promptly.'],
  ['src/kilo.js', patchKiloErrorDetails, 'Expose concise provider diagnostics from Kilo metadata.raw while retaining the existing error classification.'],
  ...['aggregate.js', 'eac.js', 'kilo.js'].map(name => [`src/${name}`, source => patchBodyDeadlineConsumer(name, source),
    'Share the non-SSE remainder idle deadline across aggregate, EAC and Kilo response readers.']),
  ['src/http.js', patchEmbeddedErrors, 'Port upstream 3a621b1: classify embedded rate-limit, authentication and invalid-request errors without overriding explicit HTTP or authorization verdicts.'],
  ['src/forward.js', patchCompletedToolBlocks, 'Port upstream be4aa21 tool block-end streaming support without duplicating deltas or bypassing decoy filtering. Track actually forwarded tool arguments, append only final-block suffixes, and report conflicting or incomplete parallel calls as truncated (upstream 0512bed).'],
  ['src/core/runtime.js', patchFreeLaneRuntime, 'Carry the listing prices through refresh and persist the priced-at-zero/priced-above-zero id sets so admission survives a restart.'],
]) {
  const target = path.join(dest, file);
  const updated = patch(fs.readFileSync(target, 'utf8'));
  fs.writeFileSync(target, updated);
  const existing = adaptations.find(row => row.path === file);
  if (existing) { existing.sha256 = digest(updated); existing.reason += ` ${reason}`; }
  else adaptations.push({ path: file, originalSha256: manifest.find(row => row.path === file).sha256, sha256: digest(updated), reason });
}
const omitted = ['src/vault-data.js', 'src/vault-anchor.js'];
fs.writeFileSync(path.join(dest, 'UPSTREAM.json'), JSON.stringify({ repository: 'https://github.com/Ebony-Vinyl/dsh-our-free-model', commit: pin,
  files: manifest.filter(file => !omitted.includes(file.path)), omitted, adaptations }, null, 2) + '\n');
// Keep the separately collected complete UI dependency licenses.
const webLicenses = path.join(snapshot, 'WEB_THIRD_PARTY_LICENSES.txt');
if (fs.existsSync(webLicenses)) fs.copyFileSync(webLicenses, path.join(dest, 'WEB_THIRD_PARTY_LICENSES.txt'));
const backup = `${dest}-previous`;
if (fs.existsSync(snapshot)) fs.renameSync(snapshot, backup);
try { fs.renameSync(dest, snapshot); }
catch (error) {
  if (fs.existsSync(backup)) fs.renameSync(backup, snapshot);
  throw error;
}
fs.rmSync(backup, { recursive: true, force: true });
console.log('Copied runtime without embedded OAuth/EAC defaults; recorded all adaptations');
