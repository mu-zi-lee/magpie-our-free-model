// Selective port of upstream 3a621b1; explicit HTTP and authorization rules win.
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
${before}`;
  if (source.includes('const statusCarriesNoVerdict') || source.split(before).length !== 2) {
    throw new Error('Embedded-error classification upstream anchor changed');
  }
  return source.replace(before, () => after);
}
