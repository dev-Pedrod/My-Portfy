#!/usr/bin/env python3
"""Fail if user-visible platform strings contain the em dash (U+2014).
Product rule (#1059): the em dash reads as AI-written text, so visible
copy (screens, errors, e-mails, notifications, default content) uses a
period, a comma, a colon or "a" (in date ranges) instead. Code comments
and internal docs are not visible to the user, so comment text is
stripped before scanning; test files may simulate user content and are
allowlisted, like in check-no-emoji.py.
"""
import os, sys

DASH = '—'
ROOTS = ['myportfy-frontend/src', 'myportfy-backend/src/main',
         'myportfy-frontend/public']
EXTRA_FILES = ['myportfy-frontend/index.html']
SKIP_EXTS = ('.png', '.jpg', '.jpeg', '.gif', '.svg', '.ico', '.webp',
             '.woff', '.woff2', '.ttf', '.eot', '.mp4', '.webm', '.pdf')


def strip_comments(lines, ext):
    """Yield (lineno, code) with comment text removed. Handles /* */
    blocks (Java/TS/CSS/SQL), <!-- --> blocks (HTML), // line comments
    (only at line start or after whitespace, so URLs inside strings
    survive), # comments (.properties) and -- comments (.sql)."""
    in_block = False
    in_html = False
    for lineno, raw in enumerate(lines, 1):
        line = raw
        out = []
        i = 0
        while i < len(line):
            if in_block:
                end = line.find('*/', i)
                if end == -1:
                    i = len(line)
                else:
                    in_block = False
                    i = end + 2
                continue
            if in_html:
                end = line.find('-->', i)
                if end == -1:
                    i = len(line)
                else:
                    in_html = False
                    i = end + 3
                continue
            if line.startswith('/*', i):
                in_block = True
                i += 2
                continue
            if line.startswith('<!--', i):
                in_html = True
                i += 4
                continue
            out.append(line[i])
            i += 1
        code = ''.join(out)
        stripped = code.strip()
        if ext == '.properties' and stripped.startswith(('#', '!')):
            code = ''
        elif ext == '.sql' and stripped.startswith('--'):
            code = ''
        else:
            # Line comments: only when they start the line or follow
            # whitespace, so "https://..." inside a string is kept.
            for marker in ('//', '--') if ext == '.sql' else ('//',):
                idx = code.find(' ' + marker)
                if idx != -1:
                    code = code[:idx]
                if code.strip().startswith(marker):
                    code = ''
        yield lineno, code


bad = []
paths = list(EXTRA_FILES)
for root in ROOTS:
    for dirpath, dirs, files in os.walk(root):
        dirs[:] = [d for d in dirs if d != 'node_modules']
        for name in files:
            paths.append(os.path.join(dirpath, name))
for path in paths:
    name = os.path.basename(path)
    if '.test.' in name or '.test-utils.' in name:
        continue
    if name.endswith(SKIP_EXTS):
        continue
    try:
        lines = open(path, encoding='utf-8').readlines()
    except (UnicodeDecodeError, OSError):
        continue
    ext = os.path.splitext(name)[1]
    for lineno, code in strip_comments(lines, ext):
        if DASH in code:
            bad.append(f'{path}:{lineno}: {code.strip()[:120]}')
if bad:
    print('Em dash found in user-visible platform strings '
          '(use a period, comma, colon or "a" in date ranges):')
    print('\n'.join(bad))
    sys.exit(1)
print('No em dash in user-visible platform strings.')
