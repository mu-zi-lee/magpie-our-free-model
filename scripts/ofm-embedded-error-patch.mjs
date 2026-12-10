// Selective port of upstream error classification; explicit HTTP and local verdicts win.
export function patchEmbeddedErrors(source) {
  const before = "  // 4xx is the request's own fault: replaying the identical body reproduces the";
  const after = `  if (statusCarriesNoVerdict) {
    const embedded = /\\b(?:http(?:\\s+error)?|(?:error|status)\\s*(?:code)?)\\s*[:=]?\\s*(4\\d\\d)\\b/i.exec(raw)
    const embeddedStatus = /\\bEntryTooBig\\b|request entity too large|payload too large/i.test(raw) ? 413 : Number(embedded?.[1])
    if (embeddedStatus >= 400 && embeddedStatus < 500 && embeddedStatus !== 408 && embeddedStatus !== 425) {
      return classifyFailure(embeddedStatus, { error: { ...error, message: raw } }, retryAfterMs)
    }
  }
${before}`;
  if (source.includes('const embedded = /\\b(?:http') || source.split(before).length !== 2
      || !source.includes("  if (statusCarriesNoVerdict && type === 'invalid_request_error') {")) {
    throw new Error('Embedded-error classification upstream anchor changed');
  }
  const tail = source.slice(source.indexOf("  if (statusCarriesNoVerdict && type === 'invalid_request_error') {"));
  const section = tail.slice(0, tail.indexOf(before));
  if (!section.includes("return new UpstreamError(message, CODE.client, { status, type })")) {
    throw new Error('Embedded-error classification tail changed');
  }
  return source.replace(before, after);
}
