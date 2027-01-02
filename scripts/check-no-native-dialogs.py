#!/usr/bin/env python3
"""Fail if the frontend uses native browser dialogs (window.confirm,
window.alert, window.prompt). Product rule (#637/#653): confirmations
and short text input use the product's own dialogs (ConfirmAction,
PromptDialog). Test files are allowlisted like in check-no-emoji.py.
"""
import os, re, sys

PATTERN = re.compile(r'window\.(confirm|alert|prompt)\s*\(')
ROOTS = ['myportfy-frontend/src']
bad = []
for root in ROOTS:
    for dirpath, dirs, files in os.walk(root):
        dirs[:] = [d for d in dirs if d != 'node_modules']
        for name in files:
            if '.test.' in name:
                continue
            path = os.path.join(dirpath, name)
            try:
                lines = open(path, encoding='utf-8').readlines()
            except (UnicodeDecodeError, OSError):
                continue
            for i, line in enumerate(lines, 1):
                if PATTERN.search(line):
                    bad.append(f'{path}:{i}: {line.strip()[:120]}')
if bad:
    print('Native browser dialog found (use ConfirmAction/PromptDialog):')
    print('\n'.join(bad))
    sys.exit(1)
print('No native browser dialogs in the frontend.')
