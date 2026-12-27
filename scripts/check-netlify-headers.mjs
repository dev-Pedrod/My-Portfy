#!/usr/bin/env node
/**
 * Fail if the global Netlify security headers are missing or weakened.
 * Runs before the frontend tests (`npm test`), so CI guards it too.
 *
 * The expected CSP mirrors the origins the frontend actually uses (API
 * via the same-origin /api proxy, Cloudinary/user images plus
 * data:/blob: previews, styled-components inline styles, Google
 * Fonts, and the Cloudflare Turnstile widget, whose script, frame and
 * calls live on challenges.cloudflare.com). Adding a new external
 * origin is a deliberate change: update netlify.toml and this guard
 * together.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const EXPECTED_HEADERS = {
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

const EXPECTED_CSP = {
  "default-src": ["'self'"],
  "frame-ancestors": ["'none'"],
  "base-uri": ["'self'"],
  "object-src": ["'none'"],
  "form-action": ["'self'"],
  "img-src": ["'self'", "data:", "blob:", "https:"],
  "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
  "font-src": ["'self'", "https://fonts.gstatic.com"],
  "script-src": ["'self'", "https://challenges.cloudflare.com"],
  "frame-src": ["https://challenges.cloudflare.com"],
  "connect-src": ["'self'", "https://challenges.cloudflare.com"],
};

function globalHeaderValues(toml) {
  const blocks = toml.split(/^\[\[headers\]\]$/m).slice(1);
  for (const block of blocks) {
    if (!/^\s*for\s*=\s*"\/\*"\s*$/m.test(block)) continue;
    const values = {};
    for (const match of block.matchAll(/^\s*([A-Za-z-]+)\s*=\s*"([^"]*)"$/gm)) {
      values[match[1]] = match[2];
    }
    return values;
  }
  return null;
}

const path =
  process.argv[2] ??
  join(dirname(fileURLToPath(import.meta.url)), "..", "netlify.toml");
const headers = globalHeaderValues(readFileSync(path, "utf8"));
if (headers === null) {
  console.error('Missing global [[headers]] block (for = "/*") in netlify.toml.');
  process.exit(1);
}

const problems = [];
for (const [name, expected] of Object.entries(EXPECTED_HEADERS)) {
  if (headers[name] !== expected) {
    problems.push(`${name}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(headers[name])}`);
  }
}

const csp = headers["Content-Security-Policy"];
if (!csp) {
  problems.push("Content-Security-Policy: missing");
} else {
  const directives = Object.fromEntries(
    csp
      .split(";")
      .map((part) => part.trim().split(/\s+/))
      .filter((tokens) => tokens[0])
      .map(([name, ...sources]) => [name, sources]),
  );
  if (JSON.stringify(directives) !== JSON.stringify(EXPECTED_CSP)) {
    problems.push(
      `Content-Security-Policy directives differ from the expected policy: got ${JSON.stringify(csp)}`,
    );
  }
}

if (problems.length > 0) {
  console.error("Netlify security headers check failed:");
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("Netlify security headers present and intact.");
