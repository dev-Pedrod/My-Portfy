// Local double of Cloudflare Turnstile's siteverify, only for the
// disposable E2E stack (docker-compose.e2e.yml). The backend verifier
// (#880) posts here the same form it would post to Cloudflare, so a
// suite signup no longer pays a real synchronous HTTPS round trip
// per registration: the verdict never leaves the compose network.
//
// Semantics mirror the official test secret the stack already uses
// (1x000...AA, "always passes"): with the expected secret, any
// non-empty token passes. A wrong secret or a missing token fails
// with the real API's error codes, so a misconfigured stack still
// fails closed instead of silently approving. Production never
// points here: TURNSTILE_SITEVERIFY_URL only gets this address in
// the E2E layers, and the verifier itself is untouched.

const http = require('node:http');

const PORT = Number(process.env.PORT ?? 8080);
const EXPECTED_SECRET = process.env.TURNSTILE_SECRET_KEY ?? '';
const SITEVERIFY_PATH = '/siteverify';
const HEALTH_PATH = '/health';
const MAX_BODY_BYTES = 16 * 1024;

if (!EXPECTED_SECRET) {
  // Fail loud at boot: an unconfigured double that approved
  // everything would hide a broken stack wiring.
  console.error('TURNSTILE_SECRET_KEY is required: the double checks the secret like the real siteverify.');
  process.exit(1);
}

function sendJson(response, status, payload) {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(payload));
}

function rejection(errorCode) {
  return { success: false, 'error-codes': [errorCode] };
}

function verdictFor(form) {
  const secret = form.get('secret');
  if (!secret) {
    return rejection('missing-input-secret');
  }
  if (secret !== EXPECTED_SECRET) {
    return rejection('invalid-input-secret');
  }
  if (!form.get('response')) {
    return rejection('missing-input-response');
  }
  // Same shape as the real success answer; the verifier only reads
  // "success", the rest keeps the double faithful for debugging.
  return { success: true, challenge_ts: new Date().toISOString(), hostname: 'localhost' };
}

function readForm(request, onForm) {
  const chunks = [];
  let received = 0;
  request.on('data', (chunk) => {
    received += chunk.length;
    if (received > MAX_BODY_BYTES) {
      request.destroy();
      return;
    }
    chunks.push(chunk);
  });
  request.on('end', () => onForm(new URLSearchParams(Buffer.concat(chunks).toString('utf8'))));
  request.on('error', () => {});
}

const server = http.createServer((request, response) => {
  if (request.method === 'GET' && request.url === HEALTH_PATH) {
    sendJson(response, 200, { status: 'ok' });
    return;
  }
  if (request.url !== SITEVERIFY_PATH) {
    sendJson(response, 404, rejection('invalid-request'));
    return;
  }
  if (request.method !== 'POST') {
    sendJson(response, 405, rejection('invalid-request'));
    return;
  }
  readForm(request, (form) => {
    const verdict = verdictFor(form);
    // Verdict and reason only: never the secret or the token.
    console.log(`siteverify -> success=${verdict.success}` + (verdict.success ? '' : ` (${verdict['error-codes'][0]})`));
    sendJson(response, 200, verdict);
  });
});

server.listen(PORT, () => console.log(`turnstile-stub listening on :${PORT}`));
