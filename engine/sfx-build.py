#!/usr/bin/env python3
# sfx-build.py — synthesize sfx.wav from sfx-cues.json (run from the project root)
#   python engine/sfx-build.py [--cues=sfx-cues.json] [--out=sfx.wav]
# Requires engine/sfx-cues.mjs output (or hand-written [[t, name, gain], ...] JSON).
import argparse
import json
import os
import sys

from lib.sfx import build

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

# project root — engine scripts always run from the project root (npm scripts guarantee it)
HERE = os.getcwd()


def main():
    p = argparse.ArgumentParser(description='synthesize sfx.wav from sfx-cues.json')
    p.add_argument('--cues', default='sfx-cues.json', help='cue JSON path (default: sfx-cues.json)')
    p.add_argument('--out', default='sfx.wav', help='output WAV path (default: sfx.wav)')
    args = p.parse_args()

    cues_path = os.path.join(HERE, args.cues)
    out_path = os.path.join(HERE, args.out)
    if not os.path.isfile(cues_path):
        sys.exit(f'cues file not found: {args.cues} — run `npm run sfx` first (it extracts cues, then builds)')
    with open(cues_path, encoding='utf-8') as f:
        cues = json.load(f)
    if not isinstance(cues, list):
        sys.exit(f'{args.cues}: expected a JSON array of [time, name, gain] triples')
    for c in cues:
        if not (isinstance(c, list) and len(c) == 3 and isinstance(c[0], (int, float))
                and isinstance(c[1], str) and isinstance(c[2], (int, float))):
            sys.exit(f'{args.cues}: malformed cue {c!r} — expected [timeSeconds, name, gain]')

    kept = build(cues, out_path)
    print(f'sfx: {kept}/{len(cues)} cues -> {args.out}')


if __name__ == '__main__':
    main()
