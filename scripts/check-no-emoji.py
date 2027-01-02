#!/usr/bin/env python3
"""Fail if platform strings contain emoji. User content is data, not source,
and test files may simulate it, so tests are allowlisted."""
import os, re, sys
EMOJI = re.compile(r'[\U0001F000-\U0001FAFF\u2600-\u27BF]\uFE0F?')
ROOTS = ['myportfy-frontend/src', 'myportfy-backend/src/main']
bad = []
for root in ROOTS:
    for dirpath, dirs, files in os.walk(root):
        dirs[:] = [d for d in dirs if d != 'node_modules']
        for name in files:
            if '.test.' in name or name.endswith(('.png', '.jpg', '.svg', '.ico')):
                continue
            # Exceção aprovada (#372): emojis só no componente de reação.
            if os.path.join(dirpath, name).replace(os.sep, '/').endswith(
                'features/engagement/components/ReactionIcon/index.tsx'
            ):
                continue
            path = os.path.join(dirpath, name)
            try:
                lines = open(path, encoding='utf-8').readlines()
            except (UnicodeDecodeError, OSError):
                continue
            for i, line in enumerate(lines, 1):
                if EMOJI.search(line):
                    bad.append(f'{path}:{i}: {line.strip()[:120]}')
if bad:
    print('Emoji found in platform strings (use react-icons / plain text):')
    print('\n'.join(bad))
    sys.exit(1)
print('No emoji in platform strings.')
