# Security Policy

## Supported Versions

aiyu-studio is pre-1.0 and evolves quickly. Only the latest release receives security fixes — there is no long-term support line.

| Version | Supported |
|---|---|
| latest release | ✅ |
| anything older  | ❌ |

## Reporting a Vulnerability

**Please do not report security vulnerabilities through public GitHub issues.**

Report them privately through GitHub's [private vulnerability reporting](https://github.com/teeprakorn1/aiyu-studio/security/advisories/new) on the repository's Security tab. You should receive an acknowledgment within a few days; if the report is confirmed, a fix ships in the next release and you will be credited (unless you prefer otherwise).

## Scope notes specific to this project

aiyu-studio is a local authoring pipeline, not a network service — its trust model differs from a web app's:

- **The engine executes local commands by design.** `engine/` shells out to ffmpeg/ffprobe, python, and drives a browser via playwright. File paths and flags flow into those invocations; the engine assumes it operates on a project the user controls.
- **Scaffolded projects are code you run.** Treat a project scaffolded or modified by someone else like any third-party code: review `story/` scripts (they execute inside the render page) before rendering.
- **Voice files and dialogue are content inputs**, not trusted system input — but they are never executed; they are data for ffmpeg and the timing system.
- **No network service, credentials, or user database.** The core mix/render/publish/mux pipeline runs locally after dependencies are installed. Optional tools may contact a TTS provider or download models, but only when an author explicitly invokes them; there is nothing server-side to attack.

Issues in scope for a security report: command injection through engine arguments or file paths, unsafe browser automation defaults, malicious-input handling in the parsers (`talk.js`, `segments.json`, ffmpeg output), and supply-chain concerns in the core dependency surface (`playwright-core` plus system ffmpeg/python). Optional tools in `tools/` (auto-segment, tts-gen, phoneme-align) have isolated dependencies, may download models or contact TTS providers when invoked, and are never installed or invoked by the core pipeline; reports about them should still follow the same private process.

Issues out of scope: the fact that a local rendering pipeline can execute local commands (that is its purpose), and vulnerabilities in upstream tools themselves (report those to ffmpeg/playwright/python).
