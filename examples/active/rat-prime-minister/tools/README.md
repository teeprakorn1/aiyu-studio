# rat-prime-minister tools

## `install.py` — easiest way to try the example

Run from the aiyu-studio repository root:

```powershell
py examples\active\rat-prime-minister\tools\install.py th ..\ratpm-th --open
py examples\active\rat-prime-minister\tools\install.py en ..\ratpm-en --open
```

It creates a fresh scaffold, copies the selected language overlay, runs `npm ci`, builds the deterministic bed and procedural SFX, creates stub timing, and optionally opens the runnable project preview. Add `--voice` to synthesize edge-tts voices and run the real mix during install. Before using that option, install the optional TTS dependency into the same Python environment:

```powershell
py -m pip install -r tools/tts-gen/requirements.txt
```

```bash
python3 -m pip install -r tools/tts-gen/requirements.txt
```

The installer checks this before creating the target project and prints the matching command if `edge-tts` is missing.

The target directory must not already exist; the installer never overwrites a project.

## `make_bed.py` — deterministic music bed

`make_bed.py` synthesizes the production's original broken-march loop using only the Python standard library. The default wav contains two complete four-bar cycles (about 18.286 seconds at 105 BPM) and is intended to be looped by `mux`. Custom durations must be a positive whole number of four-bar cycles:

```powershell
py examples\active\rat-prime-minister\tools\make_bed.py --out bed.wav --seed 54851
```

```bash
python3 examples/active/rat-prime-minister/tools/make_bed.py --out bed.wav --seed 54851
```

The generator is intentionally mechanical and slightly wrong: a paper-state marching band with missing eighth notes, dry paper percussion, bent little brass stabs, and a bassline that occasionally steps into the wrong hole. It is deterministic for the same seed, duration, sample rate, and BPM.
