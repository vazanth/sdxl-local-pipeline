# OpenWiki Init Plan

## Intended Wiki Pages
1. `openwiki/quickstart.md` – entry point, high‑level overview, install, run modes, links.
2. `openwiki/architecture.md` – description of the SDXLManager, pipeline sharing, CPU offload, generation flow.
3. `openwiki/configuration.md` – explain `src/config.py` fields, defaults, how to adjust.
4. `openwiki/usage.md` – detailed CLI interaction, prompts, output handling, sanitizing filenames.

## Source Evidence
- `/README.md` lines 1‑70 for feature list, installation, usage.
- `/main.py` for CLI flow, mode handling, filename sanitization.
- `/src/config.py` for config dataclass.
- `/src/sdxl_wrapper.py` for model loading, pipeline selection, generation steps.

## Open Questions / Areas to Verify
- Any additional runtime arguments or environment variables? (search for `os.getenv`)
- How does the `output/` directory get created? (may be created manually by user).
- Are there any tests? (none detected).

## Next Steps
- Write `quickstart.md`.
- Write section pages.
- Add OpenWiki reference to top‑level `AGENTS.md`.
- Remove the temporary plan file.
