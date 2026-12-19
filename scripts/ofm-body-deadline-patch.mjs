const replaceOnce = (source, before, after, label) => {
  if (source.split(before).length !== 2) throw new Error(`${label} upstream anchor changed`);
  return source.replace(before, () => after);
};

export function patchKiloErrorDetails(source) {
  const before = `  const type = payload?.error_type ?? payload?.error?.code ?? payload?.error?.type
  const shaped = {`;
  const after = `  const type = payload?.error_type ?? payload?.error?.code ?? payload?.error?.type
  const rawMeta = payload?.error?.metadata?.raw ?? payload?.metadata?.raw
  let message = payload?.error?.message ?? (typeof payload?.message === 'string' ? payload.message : undefined)
  if (typeof rawMeta === 'string' && rawMeta.trim() !== '') {
    let detail = ''
    try {
      const parsed = JSON.parse(rawMeta)
      detail = typeof parsed?.error === 'string' ? parsed.error
        : typeof parsed?.message === 'string' ? parsed.message
        : typeof parsed?.error?.message === 'string' ? parsed.error.message : ''
    } catch { detail = rawMeta.slice(0, 200).trim() }
    if (detail !== '') message = message ? \`\${message}: \${detail}\` : detail
  }
  const shaped = {`;
  let updated = replaceOnce(source, before, after, 'Kilo provider details');
  updated = replaceOnce(updated, '      ...payload?.error,\n', '      ...payload?.error,\n      ...(message === undefined ? {} : { message }),\n', 'Kilo error message');
  return updated;
}

const oldRemainder = `async function readRemainder(head, signal) {
  let text = head.text
  try {
    if (!head.done) {
      while (true) {
        const row = await head.reader.read()
        if (row.done) break
        if (row.value !== undefined) text += head.decoder.decode(row.value, { stream: true })
      }
    }
  } catch (error) {
    await head.reader.cancel().catch(() => {})
    throw classifyStreamFailure(error, signal)
  }
  return text + head.decoder.decode()
}`;

const newRemainder = `export async function readRemainder(head, signal, timeoutMs = 300000) {
  let text = head.text
  try {
    while (!head.done) {
      const row = await readBodyChunk(head.reader, signal, timeoutMs)
      if (row.done) break
      text += head.decoder.decode(row.value, { stream: true })
    }
    head.reader.releaseLock()
    return text + head.decoder.decode()
  } catch (error) {
    cancelBodyRead(head.reader)
    throw classifyStreamFailure(error, signal)
  }
}`;

const bodyReaders = `function cancelBodyRead(reader) {
  try { void Promise.resolve(reader.cancel()).catch(() => {}) } catch { /* already closed */ }
  try { reader.releaseLock?.() } catch { /* preserve the original failure */ }
}

async function readBodyChunk(reader, signal, timeoutMs) {
  if (signal?.aborted) throw new UpstreamError('request aborted', CODE.aborted)
  const timeout = () => new UpstreamError('our-free-model: upstream sent no bytes before its deadline', CODE.timeout)
  const deadline = Date.now() + timeoutMs
  let timer
  let onAbort
  const halted = new Promise((_, reject) => {
    timer = setTimeout(() => reject(timeout()), timeoutMs)
    timer.unref?.()
    onAbort = () => reject(new UpstreamError('request aborted', CODE.aborted))
    signal?.addEventListener('abort', onAbort, { once: true })
  })
  const next = async () => {
    while (true) {
      const row = await reader.read()
      if (signal?.aborted) throw new UpstreamError('request aborted', CODE.aborted)
      if (row.done || row.value?.byteLength) return row
      if (Date.now() >= deadline) throw timeout()
    }
  }
  try {
    return await Promise.race([next(), halted])
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
}

`;

export function patchHttpBodyDeadline(source) {
  let updated = replaceOnce(source,
    `/**
 * Turn a head that was already read, plus the reader that follows it, back into
 * one byte stream. Shared with the co-paid lane's poster (\`src/eac.js\`).
 */
export function replayStream(head) {`,
    `${bodyReaders}/**
 * Turn a head that was already read, plus the reader that follows it, back into
 * one byte stream. Shared with the co-paid lane's poster (\`src/eac.js\`).
 */
export function replayStream(head) {`, 'HTTP body reader');
  updated = replaceOnce(updated, oldRemainder, newRemainder, 'HTTP remainder');
  updated = replaceOnce(updated,
    'const text = head.done ? head.text : await readRemainder(head, signal)',
    'const text = head.done ? head.text : await readRemainder(head, signal, timeoutMs)',
    'HTTP remainder call');
  return updated;
}

const modules = {
  'aggregate.js': {
    from: `  let rawText = head.text
  if (!head.done) {
    try {
      while (true) {
        const row = await head.reader.read()
        if (row.done) break
        if (row.value !== undefined) rawText += head.decoder.decode(row.value, { stream: true })
      }
    } catch (error) {
      await head.reader.cancel().catch(() => {})
      throw classifyStreamFailure(error, signal)
    }
  }
  rawText += head.decoder.decode()`,
    to: '  const rawText = head.done ? head.text : await readRemainder(head, signal, timeoutMs)',
    variable: 'rawText',
  },
  'eac.js': {
    from: `  let text = head.text
  if (!head.done) {
    try {
      while (true) {
        const row = await head.reader.read()
        if (row.done) break
        if (row.value !== undefined) text += head.decoder.decode(row.value, { stream: true })
      }
    } catch (error) {
      await head.reader.cancel().catch(() => {})
      throw classifyStreamFailure(error, signal)
    }
  }
  text += head.decoder.decode()`,
    to: '  const text = head.done ? head.text : await readRemainder(head, signal, timeoutMs)',
    variable: 'text',
  },
  'kilo.js': {
    from: `  let text = head.text
  if (!head.done) {
    try {
      while (true) {
        const row = await head.reader.read()
        if (row.done) break
        if (row.value !== undefined) text += head.decoder.decode(row.value, { stream: true })
      }
    } catch (error) {
      await head.reader.cancel().catch(() => {})
      throw classifyStreamFailure(error, signal)
    }
  }
  text += head.decoder.decode()`,
    to: '  const text = head.done ? head.text : await readRemainder(head, signal, timeoutMs)',
    variable: 'text',
  },
};

export function patchBodyDeadlineConsumer(file, source) {
  const config = modules[file];
  if (!config) throw new Error(`Unsupported body remainder consumer: ${file}`);
  let updated = replaceOnce(source, 'classifyStreamFailure, readHead, readSse',
    'readHead, readRemainder, readSse', `${file} shared reader import`);
  updated = replaceOnce(updated, config.from, config.to, `${file} body remainder`);
  return updated;
}
