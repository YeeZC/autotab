# Changelog

## 0.4.1 — 2026-12-09

- Open the popup faster by loading independent browser data in parallel.
- Speed up domain matching when grouping tabs.

## 0.4.0 — 2026-12-08

- Refresh the popup, settings interface and tab-stack icon.
- Add new tabs to an existing same-domain group, then let AI rename or split the updated group by topic.
- Request disabled model thinking where supported, with a fallback for APIs rejecting optional parameters.
- Update privacy disclosures for regrouping existing tabs.
- Keep existing API settings, English/Chinese localization and scheduled organization.

## 0.3.1 — 2026-11-20

First public GitHub release.

- Group tabs locally by registrable root domain using a bundled Public Suffix List.
- Name groups and merge related topics using OpenAI-compatible or Anthropic-compatible APIs.
- Limit model payloads and run at most three requests concurrently.
- Support manual grouping and scheduled organization with second-based intervals, starting at 30 seconds.
- Migrate older minute-based settings without changing their configured frequency.
- Add an ungroup-all action that keeps tabs open.
- Follow Chrome's UI language for English and Chinese, defaulting to English; use English built-in prompts.
- Add toolbar icons, a streamlined popup and settings interface, and a public bilingual privacy policy.

Chrome Web Store status at release: submitted for review, with automatic publication after approval. This GitHub release does not mean the store review has completed.
