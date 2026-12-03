#!/usr/bin/env python3
r"""install.py — one-command rat-prime-minister demo installer.

Creates a fresh aiyu-studio project, copies one language overlay, installs dependencies,
builds deterministic helper media, creates stub timing, and optionally synthesizes voices.

Examples from the aiyu-studio repo root:
  py examples\active\rat-prime-minister\tools\install.py th ..\ratpm-th --open
  py examples\active\rat-prime-minister\tools\install.py en ..\ratpm-en --voice --open
"""
import argparse
import importlib
import os
import shutil
import subprocess
import sys
import webbrowser
from pathlib import Path

REPO = Path(__file__).resolve().parents[4]
EXAMPLE = REPO / 'examples' / 'active' / 'rat-prime-minister'


def npm_exe():
    return 'npm.cmd' if os.name == 'nt' else 'npm'


def run(cmd, cwd, label):
    print(f'install: {label}...')
    subprocess.run(cmd, cwd=str(cwd), check=True)


def copy_overlay(lang, target):
    src = EXAMPLE / lang
    if not src.is_dir():
        raise SystemExit(f'install: unknown language {lang!r}; use th or en')
    shutil.copytree(src, target, dirs_exist_ok=True)


def require_edge_tts():
    try:
        importlib.import_module('edge_tts')
    except ImportError as exc:
        requirements = REPO / 'tools' / 'tts-gen' / 'requirements.txt'
        raise SystemExit(
            'install: --voice requires edge-tts in this Python environment; install it with:\n'
            f'  "{sys.executable}" -m pip install -r "{requirements}"'
        ) from exc


def main(argv=None):
    ap = argparse.ArgumentParser(description='install a runnable rat-prime-minister demo project')
    ap.add_argument('lang', choices=['th', 'en'], help='language overlay to install')
    ap.add_argument('target', help='new project directory; it must not already exist')
    ap.add_argument('--open', action='store_true', help='open preview.html in the default browser when setup finishes')
    ap.add_argument('--voice', action='store_true', help='also synthesize edge-tts voices and run the real mix')
    args = ap.parse_args(argv)

    target = Path(args.target).expanduser().resolve()
    if target.exists():
        raise SystemExit(f'install: target already exists: {target}\nchoose a new empty directory; refusing to overwrite a project')
    if args.voice:
        require_edge_tts()

    run([sys.executable, str(REPO / 'new-project.py'), str(target)], REPO, 'scaffold')
    copy_overlay(args.lang, target)
    print(f'install: copied {args.lang}/ overlay')

    run([npm_exe(), 'ci', '--no-fund', '--no-audit', '--silent'], target, 'npm ci')
    run([sys.executable, str(EXAMPLE / 'tools' / 'make_bed.py'), '--out', str(target / 'bed.wav'), '--seed', '54851' if args.lang == 'th' else '54850'], REPO, 'music bed')
    run([npm_exe(), 'run', 'stub'], target, 'stub timing')
    run([npm_exe(), 'run', 'sfx'], target, 'procedural sfx')

    if args.voice:
        run([sys.executable, str(REPO / 'tools' / 'tts-gen' / 'tts_gen.py'), str(target), '--write', '--force'], REPO, 'edge-tts voices')
        wt_auto = target / 'story' / 'wordtimes.auto.json'
        if wt_auto.exists():
            shutil.copyfile(wt_auto, target / 'story' / 'wordtimes.json')
        run([npm_exe(), 'run', 'mix'], target, 'real narration mix')

    preview = target / 'preview.html'
    print('\ninstall: complete')
    print(f'  project: {target}')
    print(f'  preview: {preview}')
    if args.voice:
        print('  next: npm run publish -- --chunks=6 --out=v1')
        print('        npm run mux -- --concat=out/v1concat.txt --out=final.mp4 --force --tp-headroom=0.8 --bed-gain-db=-24')
    else:
        print('  next: add --voice to a fresh install for generated narration, or supply vo/*.wav manually')
    if args.open:
        webbrowser.open(preview.as_uri())
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
