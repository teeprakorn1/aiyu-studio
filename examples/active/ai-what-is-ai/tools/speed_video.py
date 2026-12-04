#!/usr/bin/env python3
"""speed_video.py — playback-speed remap for the finished corporate-training video.

Video timestamps and the mixed audio are scaled by the same factor, preserving AV sync.
`atempo` preserves pitch while changing duration. The output is re-encoded once because
frames must be dropped/retimed onto the 30 fps delivery grid.

Usage: py tools/speed_video.py final-v3-base.mp4 final-v3.mp4 --speed 1.15
"""
import argparse
import shutil
import subprocess
import sys


def ffmpeg_exe():
    exe = shutil.which('ffmpeg')
    if not exe:
        raise SystemExit('ffmpeg not found on PATH')
    return exe


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('input')
    ap.add_argument('output')
    ap.add_argument('--speed', type=float, default=1.15)
    ap.add_argument('--fps', type=int, default=30)
    ap.add_argument('--crf', type=int, default=18)
    ap.add_argument('--preset', default='medium')
    args = ap.parse_args(argv)
    if not (0.5 <= args.speed <= 4.0):
        ap.error('--speed must be within the practical atempo range 0.5..4.0')
    if args.fps <= 0:
        ap.error('--fps must be positive')

    filter_complex = (
        f'[0:v]setpts=PTS/{args.speed},fps={args.fps}[v];'
        f'[0:a]atempo={args.speed}[a]'
    )
    cmd = [
        ffmpeg_exe(), '-hide_banner', '-loglevel', 'error', '-y',
        '-i', args.input,
        '-filter_complex', filter_complex,
        '-map', '[v]', '-map', '[a]',
        '-c:v', 'libx264', '-crf', str(args.crf), '-preset', args.preset,
        '-pix_fmt', 'yuv420p',
        '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
        '-c:a', 'aac', '-b:a', '96k', '-ar', '48000', '-ac', '1',
        '-movflags', '+faststart',
        args.output,
    ]
    print('speed remap:', ' '.join(cmd))
    subprocess.run(cmd, check=True)
    print(f'wrote {args.output} at {args.speed}x playback speed')
    return 0


if __name__ == '__main__':
    sys.exit(main())
