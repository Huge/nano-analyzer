# Nano-analyzer

**A minimal LLM-powered vulnerability scanner, forked from [AISLE](https://aisle.com)'s `nano-analyzer`.**

![aisle-nano-analyzer-diagram](aisle-nano-analyzer.png)

> **About this repository.** This repository is the public Apache-2.0 fork of [AISLE's nano-analyzer](https://github.com/weareaisle/nano-analyzer) maintained by [@Huge](https://github.com/Huge) (Martin Vlach) and [@Matoo125](https://github.com/Matoo125) (Matej Vrzala) alongside our private **[BudgetScan](https://ggsa.tech)** engine — an independent project, not affiliated with AISLE. This fork keeps AISLE's single-file `scan.py` public and minimal, adding small CLI extensions (multiple file paths, `--extensions`, `--ignore-dirs`, and default `.venv`/build-directory ignores).
>
> The full BudgetScan engine (maintained in a separate private repository and not published here) builds on the same scan-and-triage architecture to add budget- and deadline-capped scanning, additional LLM backends, re-triage of earlier runs, and GitLab/GitHub CI integrations. It powers our pro-bono **[Patch All the Software](https://ggsa.tech/stories/patch-all-the-software/)** initiative, which produced the upstream fixes listed below.
>
> **Homepage & case studies:** <https://ggsa.tech> · **Questions or scan requests:** dev@ehlas.cz (CC safeAIwork@gmail.com)

> **Upstream research prototype note (AISLE).** `scan.py` originates from AISLE's single-file research prototype, which is able to detect real zero-day vulnerabilities. It is biased towards C/C++ memory safety bugs and will produce false positives — shared as-is in the spirit of open research, so expect sharp corners.

## Impact

Since September 2026, pro-bono scans run with BudgetScan have produced **50+ verified upstream security and reliability fixes merged or adopted across 25+ open-source projects**, reviewed and accepted by the projects' own maintainers (all contributed free of charge). Highlights:

- **curl** — [commit 705b02e](https://github.com/curl/curl/commit/705b02e4160bead0f274791bc446fae5d2b2b717): writeout JSON streaming fix authored by Martin Vlach, committed by Daniel Stenberg, shipped in curl 8.24.0
- **ProFTPD** — [#2355](https://github.com/proftpd/proftpd/pull/2355): heap-buffer-overflow read in `mod_sftp_pam` PAM authentication (ASan-verified), merged by TJ Saunders
- **Nextcloud Desktop** — [#10997](https://github.com/nextcloud/desktop/pull/10997): request body no longer forwarded on cross-origin redirects
- **oauth2 (Ruby)** — [#775](https://github.com/ruby-oauth/oauth2/pull/775) + [#776](https://github.com/ruby-oauth/oauth2/pull/776): request body/query leaks on cross-origin redirects and credential leaks in error messages
- **mise** — [#14832](https://github.com/jdx/mise/pull/14832): git CLI option injection via unvalidated `?ref=`
- **colly** — [#933](https://github.com/gocolly/colly/pull/933): XSS in the WebDebugger
- **ghostty** — [#14905](https://github.com/ghostty-org/ghostty/pull/14905): measured ReDoS fix (696 ms → 0.3 ms at `n=4000`), plus 3 more merged fixes ([#14595](https://github.com/ghostty-org/ghostty/pull/14595), [#14904](https://github.com/ghostty-org/ghostty/pull/14904), [#14924](https://github.com/ghostty-org/ghostty/pull/14924))
- **tmux** — NULL-deref server crash fix committed upstream crediting "reported by Martin Vlach" ([commit 5932140](https://github.com/tmux/tmux/commit/5932140d304ac7fd222e3404a507c15a44d026c6))
- **[VectorCraft](https://ggsa.tech/stories/vectorcraft-crafted-file-dos/), [dnsmasq](https://ggsa.tech/stories/dnsmasq-slaac-stale-hostname/), [KDE Connect](https://ggsa.tech/stories/kdeconnect-bluetooth-packet-size/), [rustic](https://github.com/rustic-rs/rustic_core/pull/590), [micro](https://github.com/micro-editor/micro/pull/4272), [imap-codec](https://github.com/duesee/imap-codec/pull/734), [Himalaya](https://ggsa.tech/stories/himalaya-terminal-injection-sanitization/), [Keepass2Android](https://github.com/PhilippC/keepass2android/pull/3321), [ForumMagnum](https://github.com/ForumMagnum/ForumMagnum/pull/13372)** and more — full list and case studies at <https://ggsa.tech/stories/#fixes>

Every finding is cross-examined by skeptical reviewer rounds and verified by a human before it is reported, so maintainers only see issues that hold up. Our goal is to give small and mid-sized open-source projects the security review capacity that only large organizations can usually afford.

Open-source maintainers can nominate a repository for a free scan or report a false positive — see [CONTRIBUTING.md](CONTRIBUTING.md) or email `dev@ehlas.cz` (CC `safeAIwork@gmail.com`).

## What it does

Nano-analyzer is a simple single-file Python scanner that sends source code through a three-stage LLM pipeline:

1. **Context generation** — a model writes a security briefing about the file: what it does, where untrusted data flows, which buffers exist and how big they are.
2. **Vulnerability scan** — the same model, primed with the context, hunts for zero-day bugs function by function and outputs structured findings.
3. **Skeptical triage** — each finding is challenged over multiple rounds by a skeptical reviewer that can grep the codebase to verify (or refute) defenses. An arbiter makes the final call.

Results are saved as Markdown and JSON files for human review.

## Current limitations

This is a v0.1 prototype. Please keep the following in mind:

- **C/C++ bias.** The prompts, few-shot examples, and heuristics are heavily tuned for C/C++ memory safety vulnerabilities (buffer overflows, NULL derefs, integer overflows, type confusion). It will scan other languages but is much less effective there.
- **False positives.** Even with multi-round triage, expect findings that don't hold up on closer inspection. Always verify manually.
- **False negatives.** The scanner can miss entire vulnerability classes — logic bugs, race conditions, cryptographic issues, authentication bypasses, etc. A clean scan does not mean the code is safe.
- **Single-file analysis.** Each file is scanned independently. Cross-file vulnerabilities that depend on interactions between compilation units will likely be missed.
- **LLM-dependent.** Results vary with the model used. Different models will find different things and hallucinate different false positives.

## Setup

### Requirements

- Python 3.8+
- An OpenAI API key (for OpenAI models) or an OpenRouter API key (for other providers)
- Optional: [ripgrep](https://github.com/BurntSushi/ripgrep) (`rg`) for triage grep lookups
- Optional: [Google codesearch](https://github.com/google/codesearch) (`csearch`/`cindex`) for faster grep on large repos

### Install

```bash
git clone https://github.com/Huge/nano-analyzer.git
cd nano-analyzer
# No dependency installation needed. Run directly:
python3 scan.py --help
```

### API keys

Set your API key as an environment variable:

```bash
# For OpenAI models (model names without a slash, e.g. "gpt-5.4-nano"):
export OPENAI_API_KEY=sk-...

# For OpenRouter models (model names with a slash, e.g. "qwen/qwen3-32b"):
export OPENROUTER_API_KEY=sk-or-...
```

The scanner determines which key to use based on the model name: if it contains a `/`, it routes through OpenRouter; otherwise it uses the OpenAI API directly.

## Usage

### Basic scan

```bash
# Scan one or more files
python3 scan.py ./path/to/file.c ./path/to/other.c

# Scan a directory recursively
python3 scan.py ./path/to/src/
```

### Common options

```bash
# Use a different model
python3 scan.py ./src --model gpt-5.4

# Control parallelism
python3 scan.py ./src --parallel 30

# Point triage grep at the full repo root (useful when scanning a subdirectory)
python3 scan.py ./lib/crypto/ --repo-dir ./

# Only surface high-confidence findings
python3 scan.py ./src --min-confidence 0.7

# More triage rounds for higher accuracy (default: 5)
python3 scan.py ./src --triage-rounds 7
```

### All flags

| Flag | Default | Description |
|------|---------|-------------|
| `paths` | *(required)* | One or more files or directories to scan |
| `--model` | `gpt-5.4-nano` | Model for all stages (context, scan, triage) |
| `--parallel` | `50` | Max concurrent scan API calls |
| `--triage-threshold` | `medium` | Triage findings at or above this severity |
| `--triage-rounds` | `5` | Triage rounds per finding |
| `--triage-parallel` | `50` | Max concurrent triage API calls |
| `--max-connections` | `parallel + triage-parallel` | Total API call cap |
| `--min-confidence` | `0.0` | Only show findings above this confidence (0.0–1.0) |
| `--project` | directory name | Project name used in triage prompts |
| `--repo-dir` | auto | Repo root for grep lookups (auto: parent dir for files, scan dir for folders) |
| `--output-dir` | `~/nano-analyzer-results/<timestamp>/` | Where to save results |
| `--max-chars` | `200,000` | Skip files larger than this |
| `--extensions` | default set | Comma-separated list of file extensions to scan (e.g. `.scala,.mill`) |
| `--ignore-dirs` | `.venv`, build/cache dirs | Comma-separated list of additional directory names to ignore |
| `--verbose-triage` | off | Show per-round triage progress |

## Output

Results are saved to `~/nano-analyzer-results/<timestamp>/` (or `--output-dir`):

```
<timestamp>/
├── summary.json              # machine-readable scan summary
├── summary.md                # human-readable scan summary
├── <filename>.md             # raw scanner output per file
├── <filename>.context.md     # context briefing per file
├── <filename>.json           # full result data per file
├── triages/                  # detailed triage reasoning
│   └── T0001_<file>_<title>.md
├── findings/                 # findings that survived triage
│   └── VULN-001_<file>.md
├── triage.json               # all triage verdicts
└── triage_survivors.md       # summary of validated findings
```

## How triage works

When a scan finds a medium-or-above severity issue, the triage pipeline kicks in:

1. A skeptical reviewer examines the finding against the actual code and can **grep the codebase** to verify or refute claimed defenses.
2. This repeats for multiple rounds (default: 5), with each reviewer seeing prior arguments and encouraged to find *new* evidence rather than rehash old points.
3. A final **arbiter** reads all rounds and makes a VALID/INVALID call.
4. The confidence score (e.g. 80% \[VVIVV→V\]) reflects the fraction of rounds that said VALID.

Findings that survive triage are written to the `findings/` directory with full reasoning chains.

## Disclaimer

This tool is a research prototype. It is not a replacement for professional security audits, manual code review, or established static analysis tools. Do not rely on it as your sole security assessment. Use at your own risk.

## License

Apache License 2.0
