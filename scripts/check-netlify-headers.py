#!/usr/bin/env python3
"""Fail if the global Netlify security headers are missing or weakened.

The expected CSP mirrors the origins the frontend actually uses (API via
the same-origin /api proxy, Cloudinary/user images plus data:/blob:
previews, styled-components inline styles, Google Fonts). Adding a new
external origin is a deliberate change: update netlify.toml and this
guard together.
"""
import sys
import tomllib

EXPECTED_HEADERS = {
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
}

EXPECTED_CSP = {
    "default-src": ["'self'"],
    "frame-ancestors": ["'none'"],
    "base-uri": ["'self'"],
    "object-src": ["'none'"],
    "form-action": ["'self'"],
    "img-src": ["'self'", "data:", "blob:", "https:"],
    "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
    "font-src": ["'self'", "https://fonts.gstatic.com"],
    "connect-src": ["'self'"],
}


def parse_csp(value):
    directives = {}
    for part in value.split(";"):
        tokens = part.split()
        if tokens:
            directives[tokens[0]] = tokens[1:]
    return directives


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else "netlify.toml"
    with open(path, "rb") as handle:
        config = tomllib.load(handle)

    global_headers = None
    for entry in config.get("headers", []):
        if entry.get("for") == "/*":
            global_headers = entry.get("values", {})
            break
    if global_headers is None:
        print('Missing global [[headers]] block (for = "/*") in netlify.toml.')
        return 1

    problems = []
    for name, expected in EXPECTED_HEADERS.items():
        actual = global_headers.get(name)
        if actual != expected:
            problems.append(f"{name}: expected {expected!r}, got {actual!r}")

    csp = global_headers.get("Content-Security-Policy")
    if csp is None:
        problems.append("Content-Security-Policy: missing")
    elif parse_csp(csp) != EXPECTED_CSP:
        problems.append(
            "Content-Security-Policy directives differ from the expected "
            f"policy: got {csp!r}"
        )

    if problems:
        print("Netlify security headers check failed:")
        print("\n".join(problems))
        return 1
    print("Netlify security headers present and intact.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
