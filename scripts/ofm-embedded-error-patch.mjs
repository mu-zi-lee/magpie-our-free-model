// Selective port of upstream error classification; explicit HTTP and local verdicts win.
export function patchEmbeddedErrors(source) {
  const before = "  // 4xx is the request's own fault: replaying the identical body reproduces the";
  const after = `  const statusCarriesNoVerdict = status === undefined || status === null || (status >= 200 && status < 300)
  if (statusCarriesNoVerdict && type === 'rate_limit_error') {
    return new UpstreamError(message, CODE.quota, { status, type, providerRetryAfterMs: retryAfterMs })
  }
  if (statusCarriesNoVerdict && type === 'authentication_error') {
    return new UpstreamError(message, CODE.credential, { status, type })
  }
  if (statusCarriesNoVerdict && type === 'invalid_request_error') {
    return new UpstreamError(message, CODE.client, { status, type })
  }
  if (statusCarriesNoVerdict) {
    const embedded = /\\b(?:http(?:\\s+error)?|(?:error|status)\\s*(?:code)?)\\s*[:=]?\\s*(4\\d\\d)\\b/i.exec(raw)
    const embeddedStatus = /\\bEntryTooBig\\b|request entity too large|payload too large/i.test(raw) ? 413 : Number(embedded?.[1])
    if (embeddedStatus >= 400 && embeddedStatus < 500 && embeddedStatus !== 408 && embeddedStatus !== 425) {
      return classifyFailure(embeddedStatus, { error: { ...error, message: raw } }, retryAfterMs)
    }
  }
${before}`;
  if (source.includes('const statusCarriesNoVerdict') || source.split(before).length !== 2) {
    throw new Error('Embedded-error classification upstream anchor changed');
  }
  return source.replace(before, () => after);
}
