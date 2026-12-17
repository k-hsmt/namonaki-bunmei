# Issue #40 D5-2a-2：退役したスクリプトの記録（a2-3）

Human レビュー（§28 Q3=A）に従い、役割を終えたスクリプトを一括で再実行せずに退役させ、ここに記録する。

## 1. 取り出し方と前提

- **退役の直前の木**：`b5215f08d7ed98f9b19413c38b0f42be5844a7cf`。どのスクリプトも、この木では `scripts/` にある。
  - 取り出す：`git show b5215f08d7ed:scripts/<名前>.mjs`、または `git worktree add <dir> b5215f08d7ed`。
  - 動かすには、その木で `npm ci && npm run build` を先に行う（スクリプトは `dist/` を読む）。
- **最後に成功を確かめたコミット**：GitHub Actions の実行の記録（この作業で API から取得したジョブ 509 実行分の記録）で、そのスクリプトを実行したステップが `success` で終わった最後の実行の head commit。
  - コマンドと環境変数は、そのコミットのワークフローの定義（`.github/workflows/*.yml`）から取った。
  - 実行環境はそのジョブの `runs-on` と、その時点の `.node-version`（`actions/setup-node` の `node-version-file`）。
- **実行記録の状態**（現行のコードで動くかとは別に書く）：
  - 実行成功確認済み：上の GitHub の記録で成功を確かめた。その後にスクリプトが変わったものは、変わった後の版は未実行と書く。
  - 実行記録あり：GitHub の記録には無いが、設計書・記録にそのスクリプトの記述がある（記述の場所を挙げる。実行したかどうかは記述の内容による。この作業では確かめていない）。
  - 未確認：どちらにも無い。
- **現行のコードとの互換**：退役の時点（上の木）と、D5-2a-2 の完了の時点（a2-6）で、スクリプトが import する `dist/` のモジュールが現行に在るか。a2-6 で更新する。
- 退役させても、スクリプトが過去に作った結果（`artifacts/`、`tests/fixtures/`、設計書の記録）は消していない。ただし、退役したスクリプトだけが読む fixture は a2-4 で消す（§4）。

## 2. 分類ごとの理由と現行の検証との対応

| 分類 | 退役の理由 | 現行の検証との対応 |
|---|---|---|
| 2 履（Issue の受け入れの監査） | 各 Issue の受け入れは済み。結果は設計書と artifacts に記録済み。 | 現行の性質は Node・ブラウザの試験と、参照 A・B・C、D1a-v2、本番の保存の基準が確かめる。 |
| 2 履（ギャラリー・プレビュー） | Human の見た目の判断のための資料で、判断は済み。 | 見た目の現行の性質はブラウザの試験が確かめる。D5-4 のギャラリーは現行の入口で作り直す（§9）。 |
| 2 履（旧い世界・試行の監査・比較・計測） | v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。 | 現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。 |
| 3 廃（分類 2 の部品） | 分類 2 のスクリプト・ページの部品で、単独の役割は無い。 | 分類 2 と同じ。 |
| 3 廃（分類 2 だけが使う補助） | 使うのが分類 2 のスクリプトと、廃した試験だけ。 | 分類 2 と同じ。 |

## 3. 一覧

対象：126 本（スクリプト 123、補助 3）。実行記録の状態：実行成功確認済み 96、実行記録あり 19、未確認 11。

現行のコードとの互換（a2-6、`依存` に挙げた `dist/` のモジュールに対応する `src/*.ts` が在るかを機械的に確かめた。読む名前が在るか、実際に動くかは確かめていない）：`dist/` を読まない 34、全て在る 41、一部が無い 47、全て無い 4。一部・全てが無いものは、現行の木では動かない（動かすには退役の直前の木で行う）。

### `scripts/audit-annual-baseline.mjs`

- 目的：Issue #29 S1: compared without the new confirmed metric history (scripts/lib/confirmed-metrics.mjs).
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `coupled-baseline`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-annual-baseline.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/irrigation/annual-baseline-internal.js`、`../dist/irrigation/wire-v1.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`、`./lib/confirmed-metrics.mjs`
- fixture・結果：`artifacts/environment34-irrigation-coupled`、`artifacts/environment34-irrigation-coupled/annual-baseline-audit.json`
- 設計・記録：docs/issue34-d3-irrigation-coupled-design.md:175
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：4 件とも在る（読む名前が在るかは確かめていない）

### `scripts/audit-architecture-d2a.mjs`

- 目的：Issue #35 D2-a audit: initial-value distributions over real generated worlds. Measures year-0 site inputs from the recorded terrain and initial vegetation, then builds the world grammar and three regional traditions. It does not advance history, save, or draw the live scene. npm run build && node scripts/audit-architecture-d2a.mjs [seeds=200] → artifacts/architecture35-d2a/audit.json The numbers a
- 分類と退役の理由：2 履（Issue の受け入れの監査）。各 Issue の受け入れは済み。結果は設計書と artifacts に記録済み。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：実行記録あり：docs/issue35-d2a-implementation.md:15、docs/issue35-d2a-implementation.md:33
- コマンド：`node scripts/audit-architecture-d2a.mjs [seeds=200]  →  artifacts/architecture35-d2a/audit.json`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 依存：`../dist/architecture/adaptation-v1.js`、`../dist/architecture/grammar-v1.js`、`../dist/architecture/vocab-v1.js`、`../dist/story/generated-bridge-review.js`、`../dist/terrain/capture-terrain-record.js`、`../dist/terrain/owned-record-physics.js`、`../dist/terrain/river-reaches-review.js`、`../dist/terrain/world-prototype.js`、`../dist/vegetation/initial-v1.js`、`./lib/architecture-samples.mjs`
- fixture・結果：`artifacts/architecture35-d2a`、`artifacts/architecture35-d2a/audit.json`
- 現行の検証との対応：現行の性質は Node・ブラウザの試験と、参照 A・B・C、D1a-v2、本番の保存の基準が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：9 件とも在る（読む名前が在るかは確かめていない）

### `scripts/audit-architecture-d2b.mjs`

- 目的：Issue #35 D2-b1 audit: 10,000-year capacity and verification cost of the v9 architecture layer. npm run build && node scripts/audit-architecture-d2b.mjs [seed ...] → artifacts/architecture35-d2b/audit.json Mechanical evidence only, not a visual acceptance. D2-b2 adds envelope fallback stages and HOLDs (a HOLD makes the advance throw, which this script reports as a failed seed).
- 分類と退役の理由：2 履（Issue の受け入れの監査）。各 Issue の受け入れは済み。結果は設計書と artifacts に記録済み。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：実行記録あり：docs/issue35-d2b1-implementation.md:43
- コマンド：`node scripts/audit-architecture-d2b.mjs [seed ...]  →  artifacts/architecture35-d2b/audit.json`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 依存：`../dist/architecture/production-v1.js`、`../dist/story/new-world.js`、`../dist/terrain/terrain-production-progression-v1.js`、`../dist/terrain/terrain-production-storage-v1.js`
- fixture・結果：`artifacts/architecture35-d2b`、`artifacts/architecture35-d2b/audit.json`
- 現行の検証との対応：現行の性質は Node・ブラウザの試験と、参照 A・B・C、D1a-v2、本番の保存の基準が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：4 件のうち 1 件が無い（`terrain/terrain-production-storage-v1`、動かない）

### `scripts/audit-architecture-d3.mjs`

- 目的：Issue #35 D3-d calibration audit (design §3.4): many worlds, 10000 years each, automatic choices. Counts tradition changes (D3-b) and capability events (D3-c) on the RECORD and, separately, what buildings actually built show (Human decision A on D3-c). Rates are not changed here. npm run build node scripts/audit-architecture-d3.mjs run 1 25 > part1.jsonl (one line per world) node scripts/audit-arc
- 分類と退役の理由：2 履（Issue の受け入れの監査）。各 Issue の受け入れは済み。結果は設計書と artifacts に記録済み。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：実行記録あり：docs/issue35-d3d-audit.md:8、docs/issue35-d4a-implementation.md:14
- コマンド：`node scripts/audit-architecture-d3.mjs run 1 25 > part1.jsonl      (one line per world)`
- スクリプトが読む環境変数：`AUDIT_YEARS`
- 依存：`../dist/architecture/change-v1.js`、`../dist/architecture/production-v1.js`、`../dist/story/new-world.js`、`../dist/story/world-session.js`
- 現行の検証との対応：現行の性質は Node・ブラウザの試験と、参照 A・B・C、D1a-v2、本番の保存の基準が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：4 件とも在る（読む名前が在るかは確かめていない）

### `scripts/audit-climate-distribution.mjs`

- 目的：Issue #47 B1c: distribution audit of the initial climate and dominant biome. PROTOTYPE ONLY — NOT HISTORY. node scripts/audit-climate-distribution.mjs → artifacts/biome47-b1c/report.json (+ points.json for charts) Seed sets never overlap the calibration set used to fit the thresholds (scripts/calibrate-climate-b1c.mjs). Fails (exit code 1) if desert or tundra leaves the 8–14% warning band on any a
- 分類と退役の理由：2 履（Issue の受け入れの監査）。各 Issue の受け入れは済み。結果は設計書と artifacts に記録済み。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `test`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-climate-distribution.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`./lib/climate-prototype.mjs`
- fixture・結果：`artifacts/biome47-b1c`
- 設計・記録：docs/issue47-b1c-climate-distribution.md:11、docs/issue47-b1c-climate-distribution.md:65
- 現行の検証との対応：現行の性質は Node・ブラウザの試験と、参照 A・B・C、D1a-v2、本番の保存の基準が確かめる。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/audit-coupled-baseline.mjs`

- 目的：Issue #29 S1: compared without the new confirmed metric history (scripts/lib/confirmed-metrics.mjs).
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `coupled-baseline`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-coupled-baseline.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/irrigation/coupled-baseline-audit-v1.js`、`../dist/irrigation/wire-v1.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`、`./lib/confirmed-metrics.mjs`
- fixture・結果：`artifacts/environment34-irrigation-coupled`、`artifacts/environment34-irrigation-coupled/baseline-audit.json`
- 設計・記録：docs/issue34-d3-irrigation-coupled-design.md:157
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：4 件とも在る（読む名前が在るかは確かめていない）

### `scripts/audit-coupled-effects.mjs`

- 目的：Comparison only: never register or save a C2 adapter through a production factory.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `coupled-effects`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-coupled-effects.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/irrigation/coupled-progression-v1.js`、`../dist/irrigation/wire-v1.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/story/population.js`、`../dist/story/regional-economy.js`、`../dist/story/world-save.js`、`./lib/confirmed-metrics.mjs`
- fixture・結果：`artifacts/environment34-irrigation-coupled`、`artifacts/environment34-irrigation-coupled/effects-audit.json`、`tests/fixtures/coupled-baseline-b-reference.json`
- 設計・記録：docs/issue34-d3-irrigation-coupled-design.md:197
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：7 件のうち 1 件が無い（`irrigation/coupled-progression-v1`、動かない）

### `scripts/audit-coupled-storage.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `coupled-storage`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-coupled-storage.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/irrigation/coupled-progression-v1.js`、`../dist/irrigation/coupled-storage-v1.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`
- fixture・結果：`artifacts/environment34-irrigation-coupled-storage`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：4 件のうち 2 件が無い（`irrigation/coupled-progression-v1`・`irrigation/coupled-storage-v1`、動かない）

### `scripts/audit-cross-river-growth.mjs`

- 目的：v3 long histories remain lossless through production gzip and continuation.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `organic-growth`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-cross-river-growth.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/scene/generated-scene-review.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`、`../dist/story/world-storage.js`
- fixture・結果：`artifacts/terrain31-cross-river`
- 設計・記録：docs/issue31-cross-river-growth.md:21
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：5 件のうち 1 件が無い（`story/world-storage`、動かない）

### `scripts/audit-economic-production.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `economic-production`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-economic-production.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/irrigation/economic-production-history-v1.js`、`../dist/irrigation/economic-production-progression-v1.js`、`../dist/irrigation/economic-production-storage-v1.js`、`../dist/irrigation/economic-production-view-internal.js`、`../dist/irrigation/wire-v1.js`、`../dist/story/new-world.js`、`../dist/story/world-storage.js`、`./lib/confirmed-metrics.mjs`
- fixture・結果：`artifacts/environment34-irrigation-economic-production`、`tests/fixtures/economic-production-c2-reference.json`
- 設計・記録：docs/issue34-d3-irrigation-economic-production.md:178、docs/issue34-d3-irrigation-economic-production.md:202
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：7 件のうち 1 件が無い（`story/world-storage`、動かない）

### `scripts/audit-environment.mjs`

- 目的：Production histories, frozen old policies, real gzip and source validation.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `environment`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-environment.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/scene/generated-scene-review.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`、`../dist/story/world-storage.js`
- fixture・結果：`artifacts/environment34`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：5 件のうち 1 件が無い（`story/world-storage`、動かない）

### `scripts/audit-generated-core-longrun.mjs`

- 目的：D5 direct-model regression against the preserved fixed-terrain engine. Run after audit-generated-longrun; indirect land/building histories may differ.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `generated-world-acceptance`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-generated-core-longrun.mjs`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/story/engine.js`、`../dist/story/housing-persistence.js`、`../dist/story/world-storage.js`
- fixture・結果：`artifacts/terrain31-d5`
- 設計・記録：docs/issue31-d5-audit.md:87
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：3 件のうち 1 件が無い（`story/world-storage`、動かない）

### `scripts/audit-generated-facilities.mjs`

- 目的：D3-A only: ordinary facility trials, deliberately excluding D3-B housing and D3-C bridges.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `h3-longrun`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-generated-facilities.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/story/engine.js`、`../dist/story/generated-facility-review.js`、`../dist/story/housing-persistence.js`、`../dist/story/settlement-history.js`、`../dist/terrain/capture-terrain-record.js`、`../dist/terrain/facility-plan-review.js`、`../dist/terrain/ground-access-review.js`、`../dist/terrain/terrain-record-raster-v1.js`、`../dist/terrain/world-prototype.js`
- fixture・結果：`artifacts/terrain31-facilities`
- 設計・記録：docs/issue31-facility-plan-review.md:90
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：9 件とも在る（読む名前が在るかは確かめていない）

### `scripts/audit-generated-housing.mjs`

- 目的：D3-B housing-only census. All requested seeds/modes, including HOLD and non-city outcomes.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `generated-housing (1, field-only)`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-generated-housing.mjs`
- 環境変数（CI の定義）：`AUDIT_BRIDGE=1`、`AUDIT_HOUSING_SEED=${{ matrix.seed }}`、`AUDIT_HOUSING_MODE=${{ matrix.reservation }}`、`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`AUDIT_BRIDGE`、`AUDIT_CIVIC`、`AUDIT_HOUSING_MODE`、`AUDIT_HOUSING_SEED`、`AUDIT_PUBLIC_SPACE`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/story/civic-architecture.js`、`../dist/story/engine.js`、`../dist/story/generated-bridge-history-review.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/generated-civic-review.js`、`../dist/story/generated-housing-review.js`、`../dist/story/generated-public-space-review.js`、`../dist/story/housing-history.js`、`../dist/story/housing-persistence.js`、`../dist/story/public-space-history.js`、`../dist/story/settlement-history.js`、`../dist/terrain/bridge-geometry-review.js` ほか 5
- fixture・結果：`artifacts/terrain31-bridge`、`artifacts/terrain31-civic`、`artifacts/terrain31-housing`、`artifacts/terrain31-public-space`
- 設計・記録：docs/issue31-generated-civic-review.md:51、docs/issue31-generated-bridge-review.md:41、docs/issue31-generated-housing-review.md:66、docs/issue31-generated-public-space-review.md:61
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：12 件とも在る（読む名前が在るかは確かめていない）

### `scripts/audit-generated-longrun.mjs`

- 目的：D5 natural worlds, lossless production saves and historical scenery. Run after build, separately from the performance benchmark (includes IO).
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5 の自然な世界と v5 の保存の長期の監査。現行の長期の検証は D1a-v2・参照 A/B（5000年）と D5-4 の 140世界×10000年が担う。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `generated-world-acceptance`、実行 45946874692）
- 実行記録の状態：実行成功確認済み（`59ef608c2eaf` の版）。その後の変更：`b4b0d05`。**変更後の版は実行していない**。D5-2a で書き換えた版（`b4b0d05`）は一度も実行していない
- コマンド：`node scripts/audit-generated-longrun.mjs`
- スクリプトが読む環境変数：`CHROMIUM_PATH`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/scene/generated-scene-review.js`、`../dist/story/engine.js`、`../dist/story/generated-bridge-history-review.js`、`../dist/story/generated-facility-review.js`、`../dist/story/generated-housing-review.js`、`../dist/story/generated-public-space-review.js`、`../dist/story/housing-persistence.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`、`../dist/story/world-storage.js`、`../dist/terrain/ground-access-review.js`、`../dist/terrain/placement-search-review.js` ほか 1
- fixture・結果：`artifacts/terrain31-d5`、`tests/fixtures/generated-progression-reference-v1.json`
- 設計・記録：docs/issue40-d5-design.md:1638、docs/issue40-d5-design.md:1726、docs/issue40-d5-design.md:1765、docs/issue40-d5-design.md:1840、docs/issue40-d5-design.md:1897、docs/issue31-d5-audit.md:85
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：12 件のうち 1 件が無い（`story/world-storage`、動かない）

### `scripts/audit-irrigation-acceptance.mjs`

- 目的：A3: all five natural worlds to 10,000, full values, sources, capacity and continuation.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`8b05850b2d87`（2026-11-26、ワークフロー `.github/workflows/ci.yml` のジョブ `irrigation-acceptance`、実行 45868786571）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-irrigation-acceptance.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/environment/history-v1.js`、`../dist/irrigation/history-v1.js`、`../dist/irrigation/progression-v1.js`、`../dist/irrigation/replay-v1.js`、`../dist/irrigation/storage-v1.js`、`../dist/irrigation/wire-v1.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`、`./lib/confirmed-metrics.mjs`
- fixture・結果：`artifacts/environment34-irrigation-acceptance`、`tests/fixtures/irrigation-a2-reference.json`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：9 件のうち 4 件が無い（`irrigation/history-v1`・`irrigation/progression-v1`・`irrigation/replay-v1`・`irrigation/storage-v1`、動かない）

### `scripts/audit-irrigation-economy.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `irrigation-economy`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-irrigation-economy.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/irrigation/economy-history-v1.js`、`../dist/irrigation/economy-progression-v1.js`、`../dist/irrigation/economy-storage-v1.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`
- fixture・結果：`artifacts/environment34-irrigation-economy`
- 設計・記録：docs/issue34-d3-irrigation-economy.md:143
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：6 件のうち 3 件が無い（`irrigation/economy-history-v1`・`irrigation/economy-progression-v1`・`irrigation/economy-storage-v1`、動かない）

### `scripts/audit-irrigation-production.mjs`

- 目的：Five complete production worlds; no scenery/time selection excludes failures.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `irrigation-production`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-irrigation-production.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/irrigation/history-v1.js`、`../dist/irrigation/production-history-v1.js`、`../dist/irrigation/progression-v1.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`、`../dist/story/world-storage.js`
- fixture・結果：`artifacts/environment34-irrigation-production`
- 設計・記録：docs/issue34-d3-irrigation-production.md:187
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：7 件のうち 3 件が無い（`irrigation/history-v1`・`irrigation/progression-v1`・`story/world-storage`、動かない）

### `scripts/audit-issue29-s1.mjs`

- 目的：Issue #29 S1: capacity and invariance audit of the confirmed civilization metric history (D0 §3.4, §10 S1). npm run build && node scripts/audit-issue29-s1.mjs → artifacts/issue29-s1/report.json Env: ISSUE29_S1_QUICK=1 (2 seeds, up to year 2000). For each seed, a current (v10) world is advanced in one go to the last audited year and, separately, in steps through every audited year with a save → res
- 分類と退役の理由：2 履（Issue の受け入れの監査）。各 Issue の受け入れは済み。結果は設計書と artifacts に記録済み。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：実行記録あり：docs/issue40-history-generation-d0.md:199、docs/issue29-s1-implementation.md:62
- コマンド：`node scripts/audit-issue29-s1.mjs   →  artifacts/issue29-s1/report.json`
- スクリプトが読む環境変数：`ISSUE29_S1_QUICK`
- 依存：`../dist/architecture/production-v1.js`、`../dist/story/civilization-metrics.js`、`../dist/story/engine.js`、`../dist/story/new-world.js`、`../dist/story/observations.js`、`../dist/story/world-save.js`、`../dist/story/world-session.js`、`../dist/story/world-storage.js`
- fixture・結果：`artifacts/issue29-s1`
- 現行の検証との対応：現行の性質は Node・ブラウザの試験と、参照 A・B・C、D1a-v2、本番の保存の基準が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：8 件のうち 1 件が無い（`story/world-storage`、動かない）

### `scripts/audit-issue36-d4.mjs`

- 目的：Issue #36 D4: acceptance audit of the live seasons (D0 §9, items 5–6, and the Human landscape review). npm run build && node scripts/audit-issue36-d4.mjs → artifacts/season36-d4/{report.json,*.png} Node: worlds advanced in one go and in steps to each audited year, saved and restored: the season, flora and observed history agree; observing every audited year and site leaves the save unchanged and s
- 分類と退役の理由：2 履（Issue の受け入れの監査）。各 Issue の受け入れは済み。結果は設計書と artifacts に記録済み。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `visual-browser`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-issue36-d4.mjs`
- 環境変数（CI の定義）：`D4_QUICK=1`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`D4_PORT`、`D4_QUICK`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/architecture/production-v1.js`、`../dist/climate/initial-climate-v1.js`、`../dist/season/season-presentation-v1.js`、`../dist/story/new-world.js`、`../dist/story/world-session.js`、`../dist/story/world-storage.js`
- fixture・結果：`artifacts/season36-d4`
- 設計・記録：docs/issue36-season-design.md:182
- 現行の検証との対応：現行の性質は Node・ブラウザの試験と、参照 A・B・C、D1a-v2、本番の保存の基準が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：6 件のうち 1 件が無い（`story/world-storage`、動かない）

### `scripts/audit-issue37-d4.mjs`

- 目的：Issue #37 D4: acceptance audit of ruin weathering (D2) and reclamation (D3) in the live game (D0 §10–11). npm run build && node scripts/audit-issue37-d4.mjs → artifacts/ruin37-d4/{report.json,gallery.html,*.png} Node: each world advanced in one go and in steps to every audited year, saved and restored. At every audited year and site the weathering clocks of every building and the reclaimed plants 
- 分類と退役の理由：2 履（Issue の受け入れの監査）。各 Issue の受け入れは済み。結果は設計書と artifacts に記録済み。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `visual-browser`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-issue37-d4.mjs`
- 環境変数（CI の定義）：`D4_QUICK=1`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`D4_PORT`、`D4_QUICK`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/architecture/production-v1.js`、`../dist/climate/initial-climate-v1.js`、`../dist/flora/flora-scene-v1.js`、`../dist/ruin/reclamation-access-v1.js`、`../dist/ruin/reclamation-scene-v1.js`、`../dist/ruin/ruin-history-v1.js`、`../dist/scene/flora-draw.js`、`../dist/story/new-world.js`、`../dist/story/world-session.js`、`../dist/story/world-storage.js`、`../dist/terrain/owned-record-physics.js`
- fixture・結果：`artifacts/ruin37-d4`
- 設計・記録：docs/issue37-d4-acceptance.md:5、docs/issue37-d4-acceptance.md:9
- 現行の検証との対応：現行の性質は Node・ブラウザの試験と、参照 A・B・C、D1a-v2、本番の保存の基準が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：11 件のうち 1 件が無い（`story/world-storage`、動かない）

### `scripts/audit-issue38-d3.mjs`

- 目的：Issue #38 D3: acceptance audit of the animals in the live game (D0 §11, §12 必須の自動検証, §13 D3). npm run build && node scripts/audit-issue38-d3.mjs → artifacts/fauna38-d3/{report.json,gallery.html,*.png} Env: CHROMIUM_PATH, D3_PORT, FAUNA_D3_QUICK=1 (3 worlds, up to year 1500: CI). Node — each world advanced in one go to the last audited year, and in steps through every audited year (planning the ani
- 分類と退役の理由：2 履（Issue の受け入れの監査）。各 Issue の受け入れは済み。結果は設計書と artifacts に記録済み。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `visual-browser`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-issue38-d3.mjs`
- 環境変数（CI の定義）：`FAUNA_D3_QUICK=1`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`D3_PORT`、`FAUNA_D3_QUICK`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/architecture/production-v1.js`、`../dist/climate/initial-climate-v1.js`、`../dist/fauna/fauna-habitat-v1.js`、`../dist/fauna/fauna-overlay-v1.js`、`../dist/fauna/fauna-scene-v1.js`、`../dist/fauna/fauna-sprites-v1.js`、`../dist/story/new-world.js`、`../dist/story/world-session.js`、`../dist/story/world-storage.js`
- fixture・結果：`artifacts/fauna38-d3`
- 設計・記録：docs/issue38-d3-audit.md:5
- 現行の検証との対応：現行の性質は Node・ブラウザの試験と、参照 A・B・C、D1a-v2、本番の保存の基準が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：9 件のうち 1 件が無い（`story/world-storage`、動かない）

### `scripts/audit-issue39-d5.mjs`

- 目的：Issue #39 D5: acceptance audit of investigating the landscape (D0 §9, §10 D5). npm run build && node scripts/audit-issue39-d5.mjs → artifacts/history39-d5/{report.json,gallery.html,*.png} Env: CHROMIUM_PATH, D5_PORT, HISTORY_D5_QUICK=1 (3 worlds, up to year 1500: CI). Node — each world advanced in one go to the last audited year, and in steps through every audited year (reading the history of all 
- 分類と退役の理由：2 履（Issue の受け入れの監査）。各 Issue の受け入れは済み。結果は設計書と artifacts に記録済み。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `visual-browser`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-issue39-d5.mjs`
- 環境変数（CI の定義）：`HISTORY_D5_QUICK=1`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`D5_PORT`、`HISTORY_D5_QUICK`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/architecture/production-v1.js`、`../dist/climate/initial-climate-v1.js`、`../dist/irrigation/production-history-v1.js`、`../dist/story/historical-records.js`、`../dist/story/housing-history.js`、`../dist/story/new-world.js`、`../dist/story/settlement-history.js`、`../dist/story/world-session.js`、`../dist/story/world-storage.js`
- fixture・結果：`artifacts/history39-d5`
- 設計・記録：docs/issue39-d5-audit.md:5、docs/issue40-history-generation-d0.md:199、docs/issue40-d4d-design.md:17
- 現行の検証との対応：現行の性質は Node・ブラウザの試験と、参照 A・B・C、D1a-v2、本番の保存の基準が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：9 件のうち 1 件が無い（`story/world-storage`、動かない）

### `scripts/audit-issue40-d1a.mjs`

- 目的：Issue #40 D1a: audit base and preliminary baseline trial of the CURRENT production history (D0 §10.1, §11, §12 D1a). npm run build && node scripts/audit-issue40-d1a.mjs → artifacts/history40-d1a/report.json Env: HISTORY40_D1A_QUICK=1 (3 worlds to year 300: CI), REVIEW_SOURCE_SHA (commit recorded in the report). Read-only: nothing under src/ is changed or extended; every value is read through the e
- 分類と退役の理由：2 履（Issue の受け入れの監査）。各 Issue の受け入れは済み。結果は設計書と artifacts に記録済み。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：実行記録あり：docs/issue40-d5-design.md:602、docs/issue40-d5-design.md:747、docs/issue40-d1a-baseline.md:5、docs/issue40-d1a-baseline.md:7
- コマンド：`node scripts/audit-issue40-d1a.mjs   →  artifacts/history40-d1a/report.json`
- スクリプトが読む環境変数：`HISTORY40_D1A_QUICK`、`REVIEW_SOURCE_SHA`
- 依存：`../dist/architecture/production-v1.js`、`../dist/climate/initial-climate-v1.js`、`../dist/story/engine.js`、`../dist/story/new-world.js`、`../dist/story/world-session.js`、`../dist/story/world-storage.js`、`./lib/history40-civilization.mjs`、`./lib/history40-measures.mjs`
- fixture・結果：`artifacts/history40-d1a`
- 現行の検証との対応：現行の性質は Node・ブラウザの試験と、参照 A・B・C、D1a-v2、本番の保存の基準が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：6 件のうち 1 件が無い（`story/world-storage`、動かない）

### `scripts/audit-issue40-d1b-load.mjs`

- 目的：Issue #40 D1b load probe (Human decision 1a on D1a: measure the load of 5000 years on a few worlds before fixing the D1b scale). Read-only, like D1a: the production world is advanced as is, with the read-only economy tap. npm run build && node scripts/audit-issue40-d1b-load.mjs → artifacts/history40-d1b-load/report.json Env: HISTORY40_D1B_LOAD_QUICK=1 (1 world to year 2000), REVIEW_SOURCE_SHA. Wor
- 分類と退役の理由：2 履（Issue の受け入れの監査）。各 Issue の受け入れは済み。結果は設計書と artifacts に記録済み。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：実行記録あり：docs/issue40-d1b-load.md:5
- コマンド：`node scripts/audit-issue40-d1b-load.mjs   →  artifacts/history40-d1b-load/report.json`
- スクリプトが読む環境変数：`HISTORY40_D1B_LOAD_QUICK`、`REVIEW_SOURCE_SHA`
- 依存：`../dist/architecture/production-v1.js`、`../dist/climate/initial-climate-v1.js`、`../dist/story/engine.js`、`../dist/story/new-world.js`、`../dist/story/world-session.js`、`../dist/story/world-storage.js`、`./lib/history40-civilization.mjs`、`./lib/history40-measures.mjs`
- fixture・結果：`artifacts/history40-d1b-load`
- 現行の検証との対応：現行の性質は Node・ブラウザの試験と、参照 A・B・C、D1a-v2、本番の保存の基準が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：6 件のうち 1 件が無い（`story/world-storage`、動かない）

### `scripts/audit-issue40-d1b-population.mjs`

- 目的：Issue #40 D1b: what makes the population of different worlds converge (Human decision 1 on the D1b baseline). npm run build && node scripts/audit-issue40-d1b-population.mjs → artifacts/history40-d1b-population/report.json Env: HISTORY40_D1B_POP_QUICK=1 (2 worlds to year 1000). Hypothesis (read from story/engine step(), not yet verified): population settles where the pressure over the carrying capa
- 分類と退役の理由：2 履（Issue の受け入れの監査）。各 Issue の受け入れは済み。結果は設計書と artifacts に記録済み。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：実行記録あり：docs/issue40-d1b-population.md:5
- コマンド：`node scripts/audit-issue40-d1b-population.mjs   →  artifacts/history40-d1b-population/report.json`
- スクリプトが読む環境変数：`HISTORY40_D1B_POP_QUICK`
- 依存：`../dist/climate/initial-climate-v1.js`、`../dist/story/engine.js`、`./lib/history40-civilization.mjs`、`./lib/history40-engine-variant.mjs`、`./lib/history40-measures.mjs`
- fixture・結果：`artifacts/history40-d1b-population`
- 現行の検証との対応：現行の性質は Node・ブラウザの試験と、参照 A・B・C、D1a-v2、本番の保存の基準が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：2 件とも在る（読む名前が在るかは確かめていない）

### `scripts/audit-issue40-d1b.mjs`

- 目的：Issue #40 D1b: long baseline trial of the current production history and the draw-rate experiment (D0 §11, §12 D1b; Human decisions on D1a and on the D1b load probe). npm run build && node scripts/audit-issue40-d1b.mjs → artifacts/history40-d1b/report.json Env: HISTORY40_D1B_QUICK=1 (2 worlds to year 1000: a local smoke run), REVIEW_SOURCE_SHA. Worlds: the 10 tuning seeds of each biome (70), to ye
- 分類と退役の理由：2 履（Issue の受け入れの監査）。各 Issue の受け入れは済み。結果は設計書と artifacts に記録済み。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：実行記録あり：docs/issue40-d1b-population.md:5、docs/issue40-d1b-baseline.md:5、docs/issue40-d1b-load.md:5
- コマンド：`node scripts/audit-issue40-d1b.mjs   →  artifacts/history40-d1b/report.json`
- スクリプトが読む環境変数：`HISTORY40_D1B_QUICK`、`REVIEW_SOURCE_SHA`
- 依存：`../dist/architecture/production-v1.js`、`../dist/climate/initial-climate-v1.js`、`../dist/story/engine.js`、`../dist/story/new-world.js`、`../dist/story/world-session.js`、`../dist/story/world-storage.js`、`./lib/history40-civilization.mjs`、`./lib/history40-engine-variant.mjs`、`./lib/history40-measures.mjs`
- fixture・結果：`artifacts/history40-d1b`
- 現行の検証との対応：現行の性質は Node・ブラウザの試験と、参照 A・B・C、D1a-v2、本番の保存の基準が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：6 件のうち 1 件が無い（`story/world-storage`、動かない）

### `scripts/audit-issue40-d2a-eligibility.mjs`

- 目的：Issue #40 D2a preparation: does each current civilization event happen without the confirmed facts its own text states? (D0 §5: eligibility is separate from weight; no candidate for something that does not exist. A04: no unfounded event.) npm run build && node scripts/audit-issue40-d2a-eligibility.mjs → artifacts/history40-d2a-eligibility/report.json Env: HISTORY40_D2A_QUICK=1 (2 worlds to year 10
- 分類と退役の理由：2 履（Issue の受け入れの監査）。各 Issue の受け入れは済み。結果は設計書と artifacts に記録済み。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：実行記録あり：docs/issue40-d2a-design.md:9
- コマンド：`node scripts/audit-issue40-d2a-eligibility.mjs   →  artifacts/history40-d2a-eligibility/report.json`
- スクリプトが読む環境変数：`HISTORY40_D2A_QUICK`
- 依存：`../dist/architecture/production-v1.js`、`../dist/climate/initial-climate-v1.js`、`../dist/story/engine.js`、`../dist/story/new-world.js`、`../dist/story/settlement-history.js`、`../dist/story/world-session.js`、`./lib/history40-measures.mjs`
- fixture・結果：`artifacts/history40-d2a-eligibility`
- 現行の検証との対応：現行の性質は Node・ブラウザの試験と、参照 A・B・C、D1a-v2、本番の保存の基準が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：6 件とも在る（読む名前が在るかは確かめていない）

### `scripts/audit-issue40-d2a.mjs`

- 目的：Issue #40 D2a: trial of event eligibility and the adopted yearly draw probability (Human decisions Q1–Q3 on D2a and the D2a Human review: hardship-linked adopted, requirements revised, facts of every draw captured and re-checked). npm run build && node scripts/audit-issue40-d2a.mjs → artifacts/history40-d2a/report.json Env: HISTORY40_D2A_QUICK=1 (2 worlds to year 1000). The 70 D1b worlds (10 tunin
- 分類と退役の理由：2 履（Issue の受け入れの監査）。各 Issue の受け入れは済み。結果は設計書と artifacts に記録済み。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：実行記録あり：docs/issue40-d2a-design.md:9、docs/issue40-d2a-design.md:146、docs/issue40-d2a-design.md:289
- コマンド：`node scripts/audit-issue40-d2a.mjs   →  artifacts/history40-d2a/report.json`
- スクリプトが読む環境変数：`HISTORY40_D2A_QUICK`
- 依存：`../dist/architecture/production-v1.js`、`../dist/climate/initial-climate-v1.js`、`../dist/story/civilization-events.js`、`../dist/story/civilization-metrics.js`、`../dist/story/engine.js`、`../dist/story/new-world.js`、`../dist/story/world-session.js`、`./lib/history40-civilization.mjs`、`./lib/history40-measures.mjs`
- fixture・結果：`artifacts/history40-d2a`
- 現行の検証との対応：現行の性質は Node・ブラウザの試験と、参照 A・B・C、D1a-v2、本番の保存の基準が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：7 件とも在る（読む名前が在るかは確かめていない）

### `scripts/audit-issue40-d4a0.mjs`

- 目的：Issue #40 D4a (design, before any change): where the six civilization indicators gain and lose, in production. npm run build && node scripts/audit-issue40-d4a0.mjs → artifacts/history40-d4a0/report.json Env: HISTORY40_D4A0_QUICK=1 (2 worlds to year 1000). Measurement only: no rule is changed. A copy of story/engine (generated from dist/story/engine.js, never in src/, never loaded by the game; scri
- 分類と退役の理由：2 履（Issue の受け入れの監査）。各 Issue の受け入れは済み。結果は設計書と artifacts に記録済み。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：実行記録あり：docs/issue40-d4a-design.md:56
- コマンド：`node scripts/audit-issue40-d4a0.mjs   →  artifacts/history40-d4a0/report.json`
- スクリプトが読む環境変数：`HISTORY40_D4A0_QUICK`
- 依存：`../dist/climate/initial-climate-v1.js`、`../dist/story/engine.js`、`./lib/history40-engine-variant.mjs`、`./lib/history40-measures.mjs`
- fixture・結果：`artifacts/history40-d4a0`
- 現行の検証との対応：現行の性質は Node・ブラウザの試験と、参照 A・B・C、D1a-v2、本番の保存の基準が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：2 件とも在る（読む名前が在るかは確かめていない）

### `scripts/audit-issue47-b2e.mjs`

- 目的：Issue #47 B2e: acceptance audit of the climate, flora and their drawing in the live game (design §10). npm run build && node scripts/audit-issue47-b2e.mjs → artifacts/biome47-b2e/{report.json,gallery.html,*.png} Node: climate distribution, multi-seed worlds at years 0/100/1000/10000 advanced in one go and in steps, past observation, save → restore, save size, plant placement invariants, settlement
- 分類と退役の理由：2 履（Issue の受け入れの監査）。各 Issue の受け入れは済み。結果は設計書と artifacts に記録済み。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `visual-browser`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-issue47-b2e.mjs`
- 環境変数（CI の定義）：`B2E_QUICK=1`、`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`B2E_PORT`、`B2E_QUICK`、`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/architecture/production-v1.js`、`../dist/climate/initial-climate-v1.js`、`../dist/flora/flora-scene-v1.js`、`../dist/flora/local-flora-v1.js`、`../dist/scene/flora-draw.js`、`../dist/story/new-world.js`、`../dist/story/world-session.js`、`../dist/story/world-storage.js`、`../dist/terrain/owned-record-physics.js`
- fixture・結果：`artifacts/biome47-b2e`
- 設計・記録：docs/issue47-b3-acceptance.md:35、docs/issue47-b2-plan.md:169
- 現行の検証との対応：現行の性質は Node・ブラウザの試験と、参照 A・B・C、D1a-v2、本番の保存の基準が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：9 件のうち 1 件が無い（`story/world-storage`、動かない）

### `scripts/audit-legacy-terrain-save.mjs`

- 目的：D2-B: continue a fixed legacy world to 10,000 without adopting generated terrain.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `h3-longrun`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-legacy-terrain-save.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/scene/legacy-terrain-view.js`、`../dist/story/legacy-terrain-save.js`
- fixture・結果：`artifacts/terrain31-legacy`、`tests/fixtures/legacy-terrain/`
- 設計・記録：docs/issue31-ground-access-review.md:89、docs/issue31-legacy-save-compatibility.md:103
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：2 件とも無い（動かない）

### `scripts/audit-organic-growth.mjs`

- 目的：Organic v2 natural progression and saved continuation; compact v1 fixtures remain frozen.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `organic-growth`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-organic-growth.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/scene/generated-scene-review.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`、`../dist/story/world-storage.js`、`./lib/confirmed-metrics.mjs`
- fixture・結果：`artifacts/terrain31-organic`、`tests/fixtures/generated-progression-reference-v1.json`
- 設計・記録：docs/issue31-organic-growth.md:28
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：5 件のうち 1 件が無い（`story/world-storage`、動かない）

### `scripts/audit-terrain-production.mjs`

- 目的：Production terrain versus immutable preproduction model, not two rewritten trial branches.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `terrain-production`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-terrain-production.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/irrigation/economic-production-progression-v1.js`、`../dist/irrigation/economic-production-storage-v1.js`、`../dist/irrigation/economic-production-view-internal.js`、`../dist/irrigation/economic-tuples-internal.js`、`../dist/irrigation/wire-v1.js`、`../dist/story/new-world.js`、`../dist/story/world-storage.js`、`../dist/terrain/terrain-production-history-v1.js`、`../dist/terrain/terrain-production-owned-internal.js`、`../dist/terrain/terrain-production-progression-v1.js`、`../dist/terrain/terrain-production-storage-v1.js`、`./lib/confirmed-metrics.mjs`
- fixture・結果：`artifacts/environment34-terrain-production`、`tests/fixtures/economic-production-c2-reference.json`、`tests/fixtures/terrain-trial-preproduction-reference.json`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：11 件のうち 3 件が無い（`story/world-storage`・`terrain/terrain-production-history-v1`・`terrain/terrain-production-storage-v1`、動かない）

### `scripts/audit-terrain-record.mjs`

- 目的：Full D2 capture/shape/RLE validation and capacity census, no live save writes.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。地形の記録の容量の監査（1,000件）。地形の記録の読み込みは `terrain-record`・`terrain-hash-v1` の試験が確かめる。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `test`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-terrain-record.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/story/engine.js`、`../dist/story/housing-persistence.js`、`../dist/terrain/capture-terrain-record.js`、`../dist/terrain/world-prototype.js`
- fixture・結果：`artifacts/terrain31-record`
- 設計・記録：docs/issue31-terrain-record-foundation.md:97、docs/issue31-terrain-record-foundation.md:108
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：4 件とも在る（読む名前が在るかは確かめていない）

### `scripts/audit-terrain-revision.mjs`

- 目的：A1 replay audit uses fixed pre-C3 references before checking explicit D4 projections.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `economic-production`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-terrain-revision.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/irrigation/economic-production-history-v1.js`、`../dist/scene/economic-production-scene-v1.js`、`../dist/scene/terrain-revision-scene-v1.js`、`../dist/story/world-storage.js`、`../dist/terrain/terrain-revision-v1.js`
- fixture・結果：`artifacts/environment34-irrigation-economic-production`、`artifacts/environment34-terrain-revision`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：5 件のうち 2 件が無い（`scene/terrain-revision-scene-v1`・`story/world-storage`、動かない）

### `scripts/audit-terrain-trial.mjs`

- 目的：Complete independent D4 branches, fixed pre-C3 neutrality and native continuation.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`8b05850b2d87`（2026-11-26、ワークフロー `.github/workflows/ci.yml` のジョブ `terrain-change-trial`、実行 45868786571）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-terrain-trial.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/irrigation/economic-production-progression-v1.js`、`../dist/irrigation/economic-production-storage-v1.js`、`../dist/irrigation/economic-production-view-internal.js`、`../dist/irrigation/economic-tuples-internal.js`、`../dist/irrigation/wire-v1.js`、`../dist/scene/terrain-trial-scene-v1.js`、`../dist/story/new-world.js`、`../dist/story/world-storage.js`、`../dist/terrain/ground-access-review.js`、`../dist/terrain/terrain-record-raster-v1.js`、`../dist/terrain/terrain-revision-v1.js`、`../dist/terrain/terrain-revision-wire-v1.js` ほか 4
- fixture・結果：`artifacts/environment34-terrain-trial`、`tests/fixtures/economic-production-c2-reference.json`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：12 件のうち 2 件が無い（`scene/terrain-trial-scene-v1`・`story/world-storage`、動かない）

### `scripts/audit-vegetation.mjs`

- 目的：Production vegetation: long saves, past observations and unchanged civilization.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `vegetation`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/audit-vegetation.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/scene/generated-scene-review.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`、`../dist/story/world-storage.js`、`../dist/vegetation/history-v1.js`
- fixture・結果：`artifacts/vegetation32`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：6 件のうち 1 件が無い（`story/world-storage`、動かない）

### `scripts/benchmark-annual-baseline.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `coupled-baseline`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/benchmark-annual-baseline.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/irrigation/annual-baseline-internal.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`
- fixture・結果：`artifacts/environment34-irrigation-coupled`、`artifacts/environment34-irrigation-coupled/annual-baseline-performance.json`
- 設計・記録：docs/issue34-d3-irrigation-coupled-design.md:175
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：4 件とも在る（読む名前が在るかは確かめていない）

### `scripts/benchmark-coupled.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `coupled-comparison`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/benchmark-coupled.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/irrigation/coupled-progression-v1.js`、`../dist/irrigation/coupled-storage-v1.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`、`../dist/story/world-storage.js`
- fixture・結果：`artifacts/environment34-irrigation-coupled-comparison`、`artifacts/environment34-irrigation-coupled-comparison/performance.json`
- 設計・記録：docs/issue34-d3-irrigation-coupled-design.md:225
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：6 件のうち 3 件が無い（`irrigation/coupled-progression-v1`・`irrigation/coupled-storage-v1`・`story/world-storage`、動かない）

### `scripts/benchmark-economic-observation.mjs`

- 目的：Production v7 cold read, observation, preparation and native motion. CPU4x is emulation.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `economic-production`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/benchmark-economic-observation.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- fixture・結果：`artifacts/environment34-irrigation-economic-production`
- 設計・記録：docs/issue34-d3-irrigation-economic-production.md:200
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/benchmark-economic-production.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `economic-production`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/benchmark-economic-production.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/irrigation/coupled-progression-v1.js`、`../dist/irrigation/coupled-storage-v1.js`、`../dist/irrigation/economic-production-history-v1.js`、`../dist/irrigation/economic-production-progression-v1.js`、`../dist/irrigation/economic-production-storage-v1.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`、`../dist/story/world-storage.js`
- fixture・結果：`artifacts/environment34-irrigation-economic-production`、`artifacts/environment34-irrigation-economic-production/performance.json`
- 設計・記録：docs/issue34-d3-irrigation-economic-production.md:178
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：9 件のうち 3 件が無い（`irrigation/coupled-progression-v1`・`irrigation/coupled-storage-v1`・`story/world-storage`、動かない）

### `scripts/benchmark-environment-scenes.mjs`

- 目的：Observation/preparation versus native frame cost. CPU emulation is not hardware.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `environment`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/benchmark-environment-scenes.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`、`../dist/story/world-storage.js`
- fixture・結果：`artifacts/environment34`
- 設計・記録：docs/issue34-environment-design.md:142
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：4 件のうち 1 件が無い（`story/world-storage`、動かない）

### `scripts/benchmark-environment.mjs`

- 目的：Warm-up + five runs. Annual progression only, no initialization/save/render.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `environment`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/benchmark-environment.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`
- fixture・結果：`artifacts/environment34`、`artifacts/environment34/performance.json`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：2 件とも在る（読む名前が在るかは確かめていない）

### `scripts/benchmark-generated-progression.mjs`

- 目的：D5 annual progression only: one warmup and five measured runs per case. Build both checkouts first. BASELINE_ROOT must identify an unmodified main. Initialization, hashing, rendering and serialization are outside the timer.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：実行記録あり：docs/issue31-d5-audit.md:64
- コマンド：`node scripts/benchmark-generated-progression.mjs`
- スクリプトが読む環境変数：`BASELINE_ROOT`、`BENCHMARK_BASELINE_REPORT`、`BENCHMARK_OUT`、`BENCHMARK_SEEDS`、`BENCHMARK_YEARS`
- 依存：`./lib/confirmed-metrics.mjs`
- fixture・結果：`artifacts/terrain31-performance`、`tests/fixtures/generated-progression-reference-v1.json`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/benchmark-irrigation-economy.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `irrigation-economy`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/benchmark-irrigation-economy.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/irrigation/economy-progression-v1.js`、`../dist/irrigation/wire-v1.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`
- fixture・結果：`artifacts/environment34-irrigation-economy`、`artifacts/environment34-irrigation-economy/performance.json`
- 設計・記録：docs/issue34-d3-irrigation-economy.md:143
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：5 件のうち 1 件が無い（`irrigation/economy-progression-v1`、動かない）

### `scripts/benchmark-irrigation-observation.mjs`

- 目的：A3 observation/static preparation, desktop versus CPU4x. This is not animated FPS.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`8b05850b2d87`（2026-11-26、ワークフロー `.github/workflows/ci.yml` のジョブ `irrigation-acceptance`、実行 45868786571）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/benchmark-irrigation-observation.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- fixture・結果：`artifacts/environment34-irrigation-acceptance`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/benchmark-irrigation-production.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `irrigation-production`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/benchmark-irrigation-production.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`
- fixture・結果：`artifacts/environment34-irrigation-production`、`artifacts/environment34-irrigation-production/performance.json`
- 設計・記録：docs/issue34-d3-irrigation-production.md:187
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：3 件とも在る（読む名前が在るかは確かめていない）

### `scripts/benchmark-irrigation.mjs`

- 目的：A3: annual calculation and equivalent snapshot/export overhead are distinct, both visible.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`8b05850b2d87`（2026-11-26、ワークフロー `.github/workflows/ci.yml` のジョブ `irrigation-acceptance`、実行 45868786571）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/benchmark-irrigation.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/irrigation/progression-v1.js`、`../dist/irrigation/wire-v1.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`
- fixture・結果：`artifacts/environment34-irrigation-acceptance`、`artifacts/environment34-irrigation-acceptance/performance.json`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：5 件のうち 1 件が無い（`irrigation/progression-v1`、動かない）

### `scripts/benchmark-organic-growth.mjs`

- 目的：Annual progression only; compare immutable policy versions on the same runner.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `organic-growth`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/benchmark-organic-growth.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`
- fixture・結果：`artifacts/terrain31-organic`
- 設計・記録：docs/issue31-organic-growth.md:29
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：2 件とも在る（読む名前が在るかは確かめていない）

### `scripts/benchmark-ruin-d2.mjs`

- 目的：Issue #37 D2: time of the live scene drawing (drawWorldSession) on real worlds' ruined districts. Run it on two builds to compare (for example the main branch in another worktree and this one): npm run build && node scripts/benchmark-ruin-d2.mjs [repository root, default this one] For each world, the years with the most ruined buildings in a district, drawn twice (the second draw shows the steady 
- 分類と退役の理由：2 履（Issue の受け入れの監査）。各 Issue の受け入れは済み。結果は設計書と artifacts に記録済み。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：実行記録あり：docs/issue37-d2-live-weathering.md:35、docs/issue37-d2-live-weathering.md:56、docs/issue37-d3-live-reclamation.md:45
- コマンド：`node scripts/benchmark-ruin-d2.mjs [repository root, default this one]`
- スクリプトが読む環境変数：`RUIN_D2_END`、`RUIN_D2_WORLDS`
- 現行の検証との対応：現行の性質は Node・ブラウザの試験と、参照 A・B・C、D1a-v2、本番の保存の基準が確かめる。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/benchmark-scene-motion.mjs`

- 目的：Native 320x180 frame/readback time; mobile is Chrome CPU emulation, not hardware.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `scene-motion`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/benchmark-scene-motion.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`
- fixture・結果：`artifacts/motion33`
- 設計・記録：docs/issue33-scene-motion.md:29
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：2 件とも在る（読む名前が在るかは確かめていない）

### `scripts/benchmark-terrain-observation.mjs`

- 目的：D4 native cold read and 46 separate observation/motion conditions; CPU4x is emulation.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`8b05850b2d87`（2026-11-26、ワークフロー `.github/workflows/ci.yml` のジョブ `terrain-change-trial`、実行 45868786571）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/benchmark-terrain-observation.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- fixture・結果：`artifacts/environment34-terrain-trial`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/benchmark-terrain-production-observation.mjs`

- 目的：D4 native cold read and 46 separate observation/motion conditions; CPU4x is emulation.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `terrain-production`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/benchmark-terrain-production-observation.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- fixture・結果：`artifacts/environment34-terrain-production`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/benchmark-terrain-production.mjs`

- 目的：Complete normal v7/v8 branches, actual carried economics and full native-save preparation.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `terrain-production`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/benchmark-terrain-production.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/irrigation/economic-production-progression-v1.js`、`../dist/irrigation/economic-production-storage-v1.js`、`../dist/story/new-world.js`、`../dist/story/world-storage.js`、`../dist/terrain/terrain-production-history-v1.js`、`../dist/terrain/terrain-production-progression-v1.js`、`../dist/terrain/terrain-production-storage-v1.js`
- fixture・結果：`artifacts/environment34-terrain-production`、`artifacts/environment34-terrain-production/performance.json`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：7 件のうち 3 件が無い（`story/world-storage`・`terrain/terrain-production-history-v1`・`terrain/terrain-production-storage-v1`、動かない）

### `scripts/benchmark-terrain-trial.mjs`

- 目的：One complete independent branch at a time; hash/gzip remain inside total wall time.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`8b05850b2d87`（2026-11-26、ワークフロー `.github/workflows/ci.yml` のジョブ `terrain-change-trial`、実行 45868786571）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/benchmark-terrain-trial.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/irrigation/economic-production-progression-v1.js`、`../dist/irrigation/economic-production-storage-v1.js`、`../dist/story/new-world.js`、`../dist/story/world-storage.js`、`../dist/terrain/terrain-revision-wire-v1.js`、`../dist/terrain/terrain-trial-progression-v1.js`、`../dist/terrain/terrain-trial-storage-v1.js`
- fixture・結果：`artifacts/environment34-terrain-trial`、`artifacts/environment34-terrain-trial/performance.json`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：7 件のうち 3 件が無い（`story/world-storage`・`terrain/terrain-trial-progression-v1`・`terrain/terrain-trial-storage-v1`、動かない）

### `scripts/benchmark-vegetation.mjs`

- 目的：Same placement policy and Node process; only vegetation is enabled/disabled.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `vegetation`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/benchmark-vegetation.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`
- fixture・結果：`artifacts/vegetation32`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：2 件とも在る（読む名前が在るかは確かめていない）

### `scripts/check-coupled-review.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `coupled-comparison`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/check-coupled-review.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- fixture・結果：`artifacts/environment34-irrigation-coupled-comparison`
- 設計・記録：docs/issue34-d3-irrigation-coupled-design.md:227
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/check-economic-production-review.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `economic-production`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/check-economic-production-review.mjs`
- スクリプトが読む環境変数：`CHROMIUM_PATH`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- fixture・結果：`artifacts/environment34-irrigation-economic-production`
- 設計・記録：docs/issue34-d3-irrigation-economic-production.md:200
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/check-irrigation-economy-page.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `irrigation-economy`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/check-irrigation-economy-page.mjs`
- スクリプトが読む環境変数：`CHROMIUM_PATH`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- fixture・結果：`artifacts/environment34-irrigation-economy`
- 設計・記録：docs/issue34-d3-irrigation-economy.md:143
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/check-terrain-capacity.mjs`

- 目的：Serialization stress only: not a feasible terrain event or a native save fixture.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`8b05850b2d87`（2026-11-26、ワークフロー `.github/workflows/ci.yml` のジョブ `terrain-change-trial`、実行 45868786571）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/check-terrain-capacity.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/terrain/terrain-trial-storage-v1.js`
- fixture・結果：`artifacts/environment34-terrain-trial`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：1 件とも無い（動かない）

### `scripts/check-terrain-production-capacity.mjs`

- 目的：Serialization cap stress, not a feasible native terrain history. No synthetic save is published.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `terrain-production`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/check-terrain-production-capacity.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/story/world-storage.js`
- fixture・結果：`artifacts/environment34-terrain-production`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：1 件とも無い（動かない）

### `scripts/check-terrain-production-review.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `terrain-production`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/check-terrain-production-review.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- fixture・結果：`artifacts/environment34-terrain-production`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/check-terrain-trial-review.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`8b05850b2d87`（2026-11-26、ワークフロー `.github/workflows/ci.yml` のジョブ `terrain-change-trial`、実行 45868786571）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/check-terrain-trial-review.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- fixture・結果：`artifacts/environment34-terrain-trial`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/coupled-comparison-timeline.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：3 廃（分類 2 の部品）。分類 2 のスクリプト・ページの部品で、単独の役割は無い。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：未確認
- コマンド：`node scripts/coupled-comparison-timeline.mjs`
- 依存：`../dist/irrigation/wire-v1.js`
- 使うスクリプト（部品・補助はその実行の中で動く）：`review-coupled`（実行成功確認済み）、`review-economic-production`（実行成功確認済み）、`review-terrain-production`（実行成功確認済み）、`review-terrain-trial`（実行成功確認済み）
- 現行の検証との対応：分類 2 と同じ。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：1 件とも在る（読む名前が在るかは確かめていない）

### `scripts/coupled-review-page.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：3 廃（分類 2 の部品）。分類 2 のスクリプト・ページの部品で、単独の役割は無い。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：未確認
- コマンド：`node scripts/coupled-review-page.mjs`
- 使うスクリプト（部品・補助はその実行の中で動く）：`review-coupled`（実行成功確認済み）
- 現行の検証との対応：分類 2 と同じ。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/coupled-review-server.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：3 廃（分類 2 の部品）。分類 2 のスクリプト・ページの部品で、単独の役割は無い。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：未確認
- コマンド：`node scripts/coupled-review-server.mjs`
- 使うスクリプト（部品・補助はその実行の中で動く）：`benchmark-terrain-observation`（実行成功確認済み）、`benchmark-terrain-production-observation`（実行成功確認済み）、`check-coupled-review`（実行成功確認済み）、`check-economic-production-review`（実行成功確認済み）、`check-terrain-production-review`（実行成功確認済み）、`check-terrain-trial-review`（実行成功確認済み）、`review-coupled`（実行成功確認済み）、`review-economic-production`（実行成功確認済み）、`review-terrain-cut-fixtures`（実行成功確認済み）、`review-terrain-production-layers`（実行成功確認済み）
- 現行の検証との対応：分類 2 と同じ。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/economic-production-review-page.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：3 廃（分類 2 の部品）。分類 2 のスクリプト・ページの部品で、単独の役割は無い。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：未確認
- コマンド：`node scripts/economic-production-review-page.mjs`
- 使うスクリプト（部品・補助はその実行の中で動く）：`review-economic-production`（実行成功確認済み）
- 現行の検証との対応：分類 2 と同じ。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/evaluate-h3-housing.mjs`

- 目的：H3-C 長期再現性・敷地安全性・保存サイズの観測スクリプト。 npm run build 後に実行。結果をJSON行で記録し、破綻した不変条件のみ失敗とする。 各閾値は承認済みバランスではないため、頻度・容量・処理時間は観測値として残す。
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `h3-longrun`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`set -o pipefail` ほか（複数行）
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/scene/composition.js`、`../dist/scene/housing-ground.js`、`../dist/scene/model.js`、`../dist/story/engine.js`、`../dist/story/housing-history.js`、`../dist/story/housing-persistence.js`
- 設計・記録：docs/issue31-world-terrain-design.md:498、docs/v0.6-h3c-longrun-audit.md:7
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：6 件とも在る（読む名前が在るかは確かめていない）

### `scripts/evaluate-history.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：実行記録あり：docs/issue40-history-generation-d0.md:199、docs/v0.6-phase4-results.md:12
- コマンド：`node scripts/evaluate-history.mjs`
- 依存：`../dist/scene/model.js`、`../dist/story/engine.js`、`../dist/story/observations.js`、`../dist/story/settlement-history.js`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：4 件とも在る（読む名前が在るかは確かめていない）

### `scripts/lib/confirmed-metrics.mjs`

- 目的：Issue #29 S1 added one field to every civilization state: observation.metrics (the confirmed metric history). Audits pinned to complete values recorded before #29 compare the value with that field removed, which shows that no earlier value, event or RNG draw changed. Only that field is removed; everything else is compared as before.
- 分類と退役の理由：3 廃（分類 2 だけが使う補助）。使うのが分類 2 のスクリプトと、廃した試験だけ。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：未確認
- コマンド：`node scripts/lib/confirmed-metrics.mjs`
- 依存：`../../dist/irrigation/economic-production-storage-v1.js`、`../../dist/irrigation/wire-v1.js`、`../../dist/story/new-world.js`、`../../dist/story/world-save.js`、`../../dist/terrain/terrain-revision-wire-v1.js`
- 使うスクリプト（部品・補助はその実行の中で動く）：`audit-annual-baseline`（実行成功確認済み）、`audit-coupled-baseline`（実行成功確認済み）、`audit-coupled-effects`（実行成功確認済み）、`audit-economic-production`（実行成功確認済み）、`audit-generated-longrun`（実行成功確認済み）、`audit-irrigation-acceptance`（実行成功確認済み）、`audit-organic-growth`（実行成功確認済み）、`audit-terrain-production`（実行成功確認済み）、`audit-terrain-trial`（実行成功確認済み）、`benchmark-generated-progression`（実行記録あり）
- 現行の検証との対応：分類 2 と同じ。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/lib/history40-engine-variant.mjs`

- 目的：Issue #40 D1b (Human decision 2a): a review-only copy of story/engine for the draw-rate experiment. The copy is generated mechanically from the built production module (dist/story/engine.js) at run time, never kept in src/ and never loaded by the game. Exactly one expression is replaced: the yearly event-draw probability `s.year < 30 ? .12 : .19`. Its RNG use is kept (one rng.next() per year, comp
- 分類と退役の理由：3 廃（分類 2 だけが使う補助）。使うのが分類 2 のスクリプトと、廃した試験だけ。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：実行記録あり：docs/issue40-d1b-baseline.md:22、docs/issue40-d4b-design.md:475
- コマンド：`node scripts/lib/history40-engine-variant.mjs`
- 使うスクリプト（部品・補助はその実行の中で動く）：`audit-issue40-d1b-population`（実行記録あり）、`audit-issue40-d1b`（実行記録あり）、`audit-issue40-d4a0`（実行記録あり）
- 現行の検証との対応：分類 2 と同じ。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/lib/irrigation-controlled.mjs`

- 目的：Explicit synthetic inputs; no invented edits to a production world's chronology.
- 分類と退役の理由：3 廃（分類 2 だけが使う補助）。使うのが分類 2 のスクリプトと、廃した試験だけ。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：未確認
- コマンド：`node scripts/lib/irrigation-controlled.mjs`
- 依存：`../../dist/irrigation/ecology-v1.js`、`../../dist/irrigation/geometry-v1.js`、`../../dist/irrigation/lifecycle-v1.js`
- 使うスクリプト（部品・補助はその実行の中で動く）：`review-irrigation-acceptance`（実行成功確認済み）
- 現行の検証との対応：分類 2 と同じ。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/preview-architecture.mjs`

- 目的：Issue #35：D1建築比較ギャラリー。PROTOTYPE SAMPLES ONLY — NOT HISTORY。 D2-a以降、語彙と描画は本番の src/architecture（dist/ 経由）を使う。比較用の固定サンプルは scripts/lib/architecture-samples.mjs。 ゲーム本編の履歴・保存・RNGを読まず、変更もしない。 npm run build && node scripts/preview-architecture.mjs → artifacts/architecture35-d1/
- 分類と退役の理由：2 履（ギャラリー・プレビュー）。Human の見た目の判断のための資料で、判断は済み。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `test`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/preview-architecture.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`./lib/architecture-samples.mjs`、`./lib/pixel-raster.mjs`
- fixture・結果：`artifacts/architecture35-d1`
- 設計・記録：docs/issue35-d2a-implementation.md:27、docs/issue35-d1-visual-prototype.md:14、docs/issue35-d1-visual-prototype.md:24、docs/ci-tiered-validation.md:23、docs/ci-tiered-validation.md:53
- 現行の検証との対応：見た目の現行の性質はブラウザの試験が確かめる。D5-4 のギャラリーは現行の入口で作り直す（§9）。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/preview-biome-scenes.mjs`

- 目的：Issue #47 B1b: REAL saved game scene geometry with three PROTOTYPE-only plant painters. npm run build && node scripts/preview-biome-scenes.mjs Renders 7 forced VISUAL TEST biomes × 3 REAL sites × A/B/C/D renderers (84 frames), plus 3 unchanged actual-scene baselines. All geometry, architecture and observation come from the current game; climate/vegetation assignments here are NOT generated climate
- 分類と退役の理由：2 履（ギャラリー・プレビュー）。Human の見た目の判断のための資料で、判断は済み。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `visual-browser`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/preview-biome-scenes.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`BIOME47_B1B_PORT`、`BIOME47_B1B_SEED`、`BIOME47_B1B_YEAR`、`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`./lib/biome47-b1b-spec.mjs`、`./lib/expressive-plant-prototype.mjs`、`./lib/plant-prototype.mjs`
- fixture・結果：`artifacts/biome47-b1b`
- 設計・記録：docs/issue47-b1b-scene-comparison.md:38、docs/issue47-b1b-scene-comparison.md:40
- 現行の検証との対応：見た目の現行の性質はブラウザの試験が確かめる。D5-4 のギャラリーは現行の入口で作り直す（§9）。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/preview-fauna-d1a.mjs`

- 目的：Issue #38 D1a: fauna silhouettes, scale and short motions — an independent gallery (PROTOTYPE). Hand-placed stages only: nothing is read from or written to a world, a habitat, a year, a save or a history (D0 §12 D1a, §13). The live game does not load src/fauna. npm run build && node scripts/preview-fauna-d1a.mjs → artifacts/fauna38-d1a/{gallery.html,report.json,*.png} 1. poses_<kind>: every pose ×
- 分類と退役の理由：2 履（ギャラリー・プレビュー）。Human の見た目の判断のための資料で、判断は済み。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `visual-browser`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/preview-fauna-d1a.mjs`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/architecture/draw-v1.js`、`../dist/architecture/miniature-v1.js`、`../dist/fauna/fauna-sprites-v1.js`、`../dist/flora/flora-scene-v1.js`、`../dist/terrain/terrain-hash-v1.js`、`./lib/pixel-raster.mjs`
- fixture・結果：`artifacts/fauna38-d1a`
- 設計・記録：docs/issue38-d1b-habitat.md:14、docs/issue38-d1b-habitat.md:170、docs/issue38-d1a-fauna-gallery.md:5、docs/issue38-d1a-fauna-gallery.md:12
- 現行の検証との対応：見た目の現行の性質はブラウザの試験が確かめる。D5-4 のギャラリーは現行の入口で作り直す（§9）。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：5 件とも在る（読む名前が在るかは確かめていない）

### `scripts/preview-fauna-d1b.mjs`

- 目的：Issue #38 D1b: habitat candidates, suitability and appearance plans on real worlds (PROTOTYPE, fauna-habitat-v1). Appearance only: the plans are derived from each confirmed year and never saved (D0 §3, §11). The live game does not load src/fauna. npm run build && node scripts/preview-fauna-d1b.mjs → artifacts/fauna38-d1b/{gallery.html,report.json,*.png} Worlds: the first stable seed of each of the
- 分類と退役の理由：2 履（ギャラリー・プレビュー）。Human の見た目の判断のための資料で、判断は済み。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `visual-browser`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/preview-fauna-d1b.mjs`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/architecture/production-v1.js`、`../dist/climate/initial-climate-v1.js`、`../dist/fauna/fauna-habitat-v1.js`、`../dist/fauna/fauna-sprites-v1.js`、`../dist/scene/flora-draw.js`、`../dist/story/new-world.js`、`../dist/story/world-session.js`、`../dist/terrain/owned-record-physics.js`、`./lib/pixel-raster.mjs`
- fixture・結果：`artifacts/fauna38-d1b`
- 設計・記録：docs/issue38-d1b-habitat.md:5、docs/issue38-d1b-habitat.md:13
- 現行の検証との対応：見た目の現行の性質はブラウザの試験が確かめる。D5-4 のギャラリーは現行の入口で作り直す（§9）。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：8 件とも在る（読む名前が在るかは確かめていない）

### `scripts/preview-fauna-d1c.mjs`

- 目的：Issue #38 D1c: animals in the live 320×180 scenes — still images, the moving view, depth against plants and structures, seasons, mirrored districts and cost (PROTOTYPE; development drawing only, D0 §12 D1c, §13). npm run build && node scripts/preview-fauna-d1c.mjs → artifacts/fauna38-d1c/{gallery.html,report.json,*.png} FAUNA_D1C_QUICK=1: 2 worlds, 2 years, 2 moving scenes (CI). Node advances the 
- 分類と退役の理由：2 履（ギャラリー・プレビュー）。Human の見た目の判断のための資料で、判断は済み。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `visual-browser`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/preview-fauna-d1c.mjs`
- 環境変数（CI の定義）：`FAUNA_D1C_QUICK=1`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`FAUNA_D1C_PORT`、`FAUNA_D1C_QUICK`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/architecture/production-v1.js`、`../dist/climate/initial-climate-v1.js`、`../dist/story/new-world.js`、`../dist/story/world-session.js`、`../dist/story/world-storage.js`
- fixture・結果：`artifacts/fauna38-d1c`
- 設計・記録：docs/issue38-d2-live-fauna.md:18、docs/issue38-d2-live-fauna.md:31、docs/issue38-d1c-integration.md:5、docs/issue38-d1c-integration.md:14
- 現行の検証との対応：見た目の現行の性質はブラウザの試験が確かめる。D5-4 のギャラリーは現行の入口で作り直す（§9）。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：5 件のうち 1 件が無い（`story/world-storage`、動かない）

### `scripts/preview-hill-terrain.mjs`

- 目的：D1-B prototype images and physical audit, never a natural building history.
- 分類と退役の理由：2 履（ギャラリー・プレビュー）。Human の見た目の判断のための資料で、判断は済み。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `visual-browser`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/preview-hill-terrain.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/terrain/hill-prototype.js`
- fixture・結果：`artifacts/terrain31-hills`
- 設計・記録：docs/issue31-hill-terrain-prototype.md:44
- 現行の検証との対応：見た目の現行の性質はブラウザの試験が確かめる。D5-4 のギャラリーは現行の入口で作り直す（§9）。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：1 件とも在る（読む名前が在るかは確かめていない）

### `scripts/preview-local-flora.mjs`

- 目的：Issue #47 B2b review: local habitat and initial plant community maps on real worlds. Review aid only. npm run build && node scripts/preview-local-flora.mjs → artifacts/biome47-b2b/ Draws the saved terrain of each site (land / freshwater / sea, mirrored like the game screen) with each 8×8 patch coloured by habitat, and by its tree form. Statistics over 30 worlds go to report.json.
- 分類と退役の理由：2 履（ギャラリー・プレビュー）。Human の見た目の判断のための資料で、判断は済み。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `test`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/preview-local-flora.mjs`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/climate/initial-climate-v1.js`、`../dist/flora/local-flora-v1.js`、`../dist/story/new-world.js`、`../dist/terrain/owned-record-physics.js`、`./lib/pixel-raster.mjs`
- fixture・結果：`artifacts/biome47-b2b`
- 設計・記録：docs/issue47-b2-plan.md:59
- 現行の検証との対応：見た目の現行の性質はブラウザの試験が確かめる。D5-4 のギャラリーは現行の入口で作り直す（§9）。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：4 件とも在る（読む名前が在るかは確かめていない）

### `scripts/preview-plants.mjs`

- 目的：Issue #47 B1a：植物13系統の原寸比較ギャラリー。PROTOTYPE ONLY — NOT HISTORY。 本編の履歴・保存・RNG・描画を読まず、変更もしない。ビルド不要。 node scripts/preview-plants.mjs → artifacts/biome47-b1a/
- 分類と退役の理由：2 履（ギャラリー・プレビュー）。Human の見た目の判断のための資料で、判断は済み。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `test`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/preview-plants.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`./lib/pixel-raster.mjs`、`./lib/plant-prototype.mjs`
- fixture・結果：`artifacts/biome47-b1a`
- 設計・記録：docs/issue47-b1a-plant-prototype.md:12、docs/issue47-b1a-plant-prototype.md:22
- 現行の検証との対応：見た目の現行の性質はブラウザの試験が確かめる。D5-4 のギャラリーは現行の入口で作り直す（§9）。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/preview-river-terrain.mjs`

- 目的：Issue #31: 地形のみの比較。自然進行の画面や史実の建設ではない。
- 分類と退役の理由：2 履（ギャラリー・プレビュー）。Human の見た目の判断のための資料で、判断は済み。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `visual-browser`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/preview-river-terrain.mjs`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/scene/housing-ground.js`、`../dist/story/settlement-history.js`、`../dist/terrain/river-prototype.js`
- fixture・結果：`artifacts/terrain31-prototype`
- 設計・記録：docs/issue31-river-terrain-prototype.md:25、docs/issue31-river-terrain-prototype.md:71
- 現行の検証との対応：見た目の現行の性質はブラウザの試験が確かめる。D5-4 のギャラリーは現行の入口で作り直す（§9）。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：3 件とも在る（読む名前が在るかは確かめていない）

### `scripts/preview-ruin-d1a.mjs`

- 目的：Issue #37 D1a: weathering, moss, vines and sand on abandoned buildings — an independent drawing (PROTOTYPE). Development clocks only: nothing here is read from or written to a world, a save or a history (D0 §10, §11). npm run build && node scripts/preview-ruin-d1a.mjs → artifacts/ruin37-d1a/{gallery.html,report.json,*.png} 1. ages_<biome>: 7 wall/roof materials × 7 times (in use … 500 years) in on
- 分類と退役の理由：2 履（ギャラリー・プレビュー）。Human の見た目の判断のための資料で、判断は済み。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `visual-browser`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/preview-ruin-d1a.mjs`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/architecture/draw-v1.js`、`../dist/architecture/miniature-v1.js`、`../dist/architecture/scene-v1.js`、`../dist/architecture/vocab-v1.js`、`../dist/climate/initial-climate-v1.js`、`../dist/ruin/ruin-weathering-v1.js`、`./lib/pixel-raster.mjs`
- fixture・結果：`artifacts/ruin37-d1a`
- 設計・記録：docs/issue37-d1a-ruin-weathering.md:5、docs/issue37-d1a-ruin-weathering.md:13
- 現行の検証との対応：見た目の現行の性質はブラウザの試験が確かめる。D5-4 のギャラリーは現行の入口で作り直す（§9）。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：6 件とも在る（読む名前が在るかは確かめていない）

### `scripts/preview-ruin-d1b.mjs`

- 目的：Issue #37 D1b: where plants take root again on abandoned ground — the local access projection (reclamation-access-v1) against the alternative of releasing whole 8×8 vegetation patches, on a synthetic 320×180 stage (PROTOTYPE). Development timelines only: nothing is read from or written to a world, a save or a history (D0 §10, §11). npm run build && node scripts/preview-ruin-d1b.mjs → artifacts/rui
- 分類と退役の理由：2 履（ギャラリー・プレビュー）。Human の見た目の判断のための資料で、判断は済み。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `visual-browser`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/preview-ruin-d1b.mjs`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/architecture/draw-v1.js`、`../dist/architecture/miniature-v1.js`、`../dist/architecture/vocab-v1.js`、`../dist/climate/initial-climate-v1.js`、`../dist/flora/flora-growth-v1.js`、`../dist/flora/flora-scene-v1.js`、`../dist/flora/local-flora-v1.js`、`../dist/ruin/reclamation-access-v1.js`、`../dist/ruin/ruin-weathering-v1.js`、`../dist/scene/composition.js`、`../dist/terrain/terrain-hash-v1.js`、`./lib/pixel-raster.mjs`
- fixture・結果：`artifacts/ruin37-d1b`
- 設計・記録：docs/issue37-d1b-reclamation.md:5、docs/issue37-d1b-reclamation.md:17
- 現行の検証との対応：見た目の現行の性質はブラウザの試験が確かめる。D5-4 のギャラリーは現行の入口で作り直す（§9）。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：11 件とも在る（読む名前が在るかは確かめていない）

### `scripts/preview-season-d1a.mjs`

- 目的：Issue #36 D1a: the same real scene in the 4 season phases (development input only, never saved or history). npm run build && node scripts/preview-season-d1a.mjs → artifacts/season36-d1a/{report.json,gallery.html,*.png} 7 biomes (representative seeds) × 3 sites × 4 phases = 84 frames at native 320×180, plus the live frame of each scene (no season) to prove the game's own drawing is unchanged by the
- 分類と退役の理由：2 履（ギャラリー・プレビュー）。Human の見た目の判断のための資料で、判断は済み。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `visual-browser`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/preview-season-d1a.mjs`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`SEASON_D1A_PORT`、`SEASON_D1A_YEAR`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/architecture/production-v1.js`、`../dist/climate/initial-climate-v1.js`、`../dist/flora/local-flora-v1.js`、`../dist/season/season-presentation-v1.js`、`../dist/story/new-world.js`、`../dist/story/world-session.js`、`../dist/story/world-storage.js`
- fixture・結果：`artifacts/season36-d1a`
- 設計・記録：docs/issue36-d1a-season-gallery.md:5、docs/issue36-d1a-season-gallery.md:15
- 現行の検証との対応：見た目の現行の性質はブラウザの試験が確かめる。D5-4 のギャラリーは現行の入口で作り直す（§9）。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：7 件のうち 1 件が無い（`story/world-storage`、動かない）

### `scripts/preview-season-d1c.mjs`

- 目的：Issue #36 D1c PROTOTYPE: how the scene changes when years are confirmed, at each auto-advance speed. npm run build && node scripts/preview-season-d1c.mjs → artifacts/season36-d1c/{report.json,*.webm,gallery.html} Years: a real world advanced with the game's own step (advanceWorldSessionAsync: up to 36 years, stopping at a new record), so the season phase (year mod 4) jumps the way it would in play
- 分類と退役の理由：2 履（ギャラリー・プレビュー）。Human の見た目の判断のための資料で、判断は済み。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：実行記録あり：docs/issue36-d1c-season-transition.md:5
- コマンド：`node scripts/preview-season-d1c.mjs  →  artifacts/season36-d1c/{report.json,`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`SEASON_D1C_PORT`、`SEASON_D1C_SECONDS`、`SEASON_D1C_YEARS`
- 依存：`../dist/climate/initial-climate-v1.js`、`../dist/story/engine.js`、`../dist/story/new-world.js`、`../dist/story/world-session.js`、`../dist/story/world-storage.js`
- fixture・結果：`artifacts/season36-d1c`
- 現行の検証との対応：見た目の現行の性質はブラウザの試験が確かめる。D5-4 のギャラリーは現行の入口で作り直す（§9）。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：5 件のうち 1 件が無い（`story/world-storage`、動かない）

### `scripts/preview-world-terrain.mjs`

- 目的：D1-C catalog + naturally selected three-view worlds; never construction history.
- 分類と退役の理由：2 履（ギャラリー・プレビュー）。Human の見た目の判断のための資料で、判断は済み。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `visual-browser`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/preview-world-terrain.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/terrain/coast-prototype.js`、`../dist/terrain/hill-prototype.js`、`../dist/terrain/mountain-prototype.js`、`../dist/terrain/river-prototype.js`、`../dist/terrain/world-prototype.js`
- fixture・結果：`artifacts/terrain31-world`
- 設計・記録：docs/issue31-coast-mountain-world-prototype.md:65
- 現行の検証との対応：見た目の現行の性質はブラウザの試験が確かめる。D5-4 のギャラリーは現行の入口で作り直す（§9）。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：5 件とも在る（読む名前が在るかは確かめていない）

### `scripts/probe-h3-browser-storage.mjs`

- 目的：H3-C: Chromiumで10,000年分のv4セーブを実際に保存・読込する容量監査。
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `visual-browser`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`set -o pipefail` ほか（複数行）
- スクリプトが読む環境変数：`CHROMIUM_PATH`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/story/engine.js`、`../dist/story/housing-persistence.js`
- 設計・記録：docs/issue31-world-terrain-design.md:498、docs/v0.6-h3c-longrun-audit.md:11
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：2 件とも在る（読む名前が在るかは確かめていない）

### `scripts/probe-issue40-d5-3a-save-size.mjs`

- 目的：Issue #40 D5-3a pre-design probe (NOT the v11 save; docs/issue40-d5-design.md §20.2). Read-only: nothing is stored. For a civilization-rule-v2 world, every STEP years: the size of the content a v11 save would carry (the v8 wire body + the architecture ledger), gzip and base64 estimates, serialization time, and whether the architecture ledger equals its recompute from (terrain, interaction). Usage:
- 分類と退役の理由：2 履（Issue の受け入れの監査）。各 Issue の受け入れは済み。結果は設計書と artifacts に記録済み。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：実行記録あり：docs/issue40-d5-design.md:899
- コマンド：`node scripts/probe-issue40-d5-3a-save-size.mjs SEED [END] [STEP]`
- 現行の検証との対応：現行の性質は Node・ブラウザの試験と、参照 A・B・C、D1a-v2、本番の保存の基準が確かめる。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/review-architecture-d2c.mjs`

- 目的：Issue #35 D2-c review gallery: real generated worlds drawn by the live scene, side by side with the recorded birth styles painted in (facilities at D1 size, civic halls widened, housing as the H1 small parts). REVIEW ONLY — the normal UI is unchanged. Everything is drawn in Chromium with built modules. npm run build && node scripts/review-architecture-d2c.mjs '[{"seed":7,"why":"baseline"}]' → arti
- 分類と退役の理由：2 履（ギャラリー・プレビュー）。Human の見た目の判断のための資料で、判断は済み。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：実行記録あり：docs/issue35-d2c-review.md:14、docs/issue37-d2-live-weathering.md:55
- コマンド：`node scripts/review-architecture-d2c.mjs '[{"seed":7,"why":"baseline"}]'`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`、`REVIEW_YEARS`
- fixture・結果：`artifacts/architecture35-d2c`
- 現行の検証との対応：見た目の現行の性質はブラウザの試験が確かめる。D5-4 のギャラリーは現行の入口で作り直す（§9）。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/review-architecture-d3.mjs`

- 目的：Issue #35 D3-d review gallery: real worlds after 10000 years, drawn by the live scene with the recorded birth styles. For each district: the street just before the first building of a changed tradition, after the last construction, and at the end, with births of a changed tradition outlined (blue) and the tradition changes listed with their causes. REVIEW ONLY — the normal UI is unchanged. npm run
- 分類と退役の理由：2 履（ギャラリー・プレビュー）。Human の見た目の判断のための資料で、判断は済み。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：実行記録あり：docs/issue35-d3d-audit.md:13
- コマンド：`node scripts/review-architecture-d3.mjs '[{"seed":7,"why":"..."}]'`
- スクリプトが読む環境変数：`AUDIT_SUMMARY`、`REVIEW_SOURCE_SHA`、`REVIEW_YEARS_TOTAL`
- fixture・結果：`artifacts/architecture35-d3d`
- 現行の検証との対応：見た目の現行の性質はブラウザの試験が確かめる。D5-4 のギャラリーは現行の入口で作り直す（§9）。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/review-architecture-d4.mjs`

- 目的：Issue #35 D4-b review gallery: rebuilding and culture-specific ruins in real worlds (REVIEW ONLY). - the life of a building: standing, ruined (in its own style), rebuilt (old / current / mixed) - the same ruin drawn as before (v8 live drawing) and in its own style (architecture-ruin-v1) - each district at 1000 / 3000 / 6000 / 10000 years npm run build && node scripts/review-architecture-d4.mjs '[{
- 分類と退役の理由：2 履（ギャラリー・プレビュー）。Human の見た目の判断のための資料で、判断は済み。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：未確認
- コマンド：`node scripts/review-architecture-d4.mjs '[{"seed":88,"why":"..."}]'`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- fixture・結果：`artifacts/architecture35-d4b`
- 現行の検証との対応：見た目の現行の性質はブラウザの試験が確かめる。D5-4 のギャラリーは現行の入口で作り直す（§9）。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/review-architecture-d5.mjs`

- 目的：Issue #35 D5-b review gallery: towns and cities with height by scale and the layout of each district (REVIEW ONLY). Each district at 2000 / 5000 / 10000 years with its layout label; buildings raised to two storeys by the town's scale are outlined in blue. npm run build && node scripts/review-architecture-d5.mjs '[{"seed":11,"why":"..."}]' → artifacts/architecture35-d5b/{gallery.html,report.json}
- 分類と退役の理由：2 履（ギャラリー・プレビュー）。Human の見た目の判断のための資料で、判断は済み。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：未確認
- コマンド：`node scripts/review-architecture-d5.mjs '[{"seed":11,"why":"..."}]'`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- fixture・結果：`artifacts/architecture35-d5b`
- 現行の検証との対応：見た目の現行の性質はブラウザの試験が確かめる。D5-4 のギャラリーは現行の入口で作り直す（§9）。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/review-climate-seasons.mjs`

- 目的：Controlled appearance comparisons plus a natural, recorded 2,000-year climate timeline.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `environment`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-climate-seasons.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/environment/history-v1.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`
- fixture・結果：`artifacts/environment34-climate`
- 設計・記録：docs/issue34-environment-design.md:156
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：4 件とも在る（読む名前が在るかは確かめていない）

### `scripts/review-coupled-fixtures.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `coupled-comparison`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-coupled-fixtures.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/irrigation/coupled-progression-v1.js`、`../dist/irrigation/economy-model-v1.js`、`../dist/irrigation/economy-types-v1.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/story/regional-economy.js`、`../dist/story/world-save.js`
- fixture・結果：`artifacts/environment34-irrigation-coupled-comparison`
- 設計・記録：docs/issue34-d3-irrigation-coupled-design.md:227
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：7 件のうち 2 件が無い（`irrigation/coupled-progression-v1`・`irrigation/economy-model-v1`、動かない）

### `scripts/review-coupled.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `coupled-comparison`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-coupled.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/irrigation/coupled-history-v1.js`、`../dist/irrigation/coupled-progression-v1.js`、`../dist/irrigation/coupled-storage-v1.js`、`../dist/irrigation/economy-types-v1.js`、`../dist/irrigation/wire-v1.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/story/population.js`、`../dist/story/regional-economy.js`、`../dist/story/world-save.js`、`./lib/confirmed-metrics.mjs`
- fixture・結果：`artifacts/environment34-irrigation-coupled-comparison`、`tests/fixtures/coupled-baseline-b-reference.json`
- 設計・記録：docs/issue34-d3-irrigation-coupled-design.md:219
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：10 件のうち 3 件が無い（`irrigation/coupled-history-v1`・`irrigation/coupled-progression-v1`・`irrigation/coupled-storage-v1`、動かない）

### `scripts/review-cross-river-growth.mjs`

- 目的：Reproduce seed 42's empty bank, compare natural v3 and a future-only opt-in.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `organic-growth`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-cross-river-growth.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/story/generated-bridge-review.js`、`../dist/story/housing-history.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`、`../dist/story/world-session.js`
- fixture・結果：`artifacts/terrain31-cross-river`
- 設計・記録：docs/issue31-cross-river-growth.md:24
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：5 件とも在る（読む名前が在るかは確かめていない）

### `scripts/review-economic-production.mjs`

- 目的：Final natural B/v7 comparison: actual B annual captures, no borrowed future inputs.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `economic-production`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-economic-production.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/irrigation/coupled-baseline-audit-v1.js`、`../dist/irrigation/economic-production-history-v1.js`、`../dist/irrigation/economic-production-view-internal.js`、`../dist/irrigation/economic-proof-internal.js`、`../dist/irrigation/wire-v1.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`、`../dist/story/world-storage.js`、`./lib/confirmed-metrics.mjs`
- fixture・結果：`artifacts/environment34-irrigation-economic-production`、`tests/fixtures/coupled-baseline-b-reference.json`
- 設計・記録：docs/issue34-d3-irrigation-economic-production.md:196
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：8 件のうち 1 件が無い（`story/world-storage`、動かない）

### `scripts/review-environment.mjs`

- 目的：Same real history, past years and explicitly separated controlled ecology.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `environment`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-environment.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/environment/history-v1.js`、`../dist/environment/model-v1.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`、`../dist/story/world-storage.js`
- fixture・結果：`artifacts/environment34`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：6 件のうち 1 件が無い（`story/world-storage`、動かない）

### `scripts/review-generated-bridges.mjs`

- 目的：D3-C diagnostic footprints, not the final D4 gameplay scenery.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `visual-browser`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-generated-bridges.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/story/generated-bridge-review.js`、`../dist/terrain/capture-terrain-record.js`、`../dist/terrain/river-reaches-review.js`、`../dist/terrain/world-prototype.js`
- fixture・結果：`artifacts/terrain31-bridge-visual`
- 設計・記録：docs/issue31-generated-bridge-review.md:46
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：4 件とも在る（読む名前が在るかは確かめていない）

### `scripts/review-generated-save.mjs`

- 目的：D4-B real 10,000-year lossless storage/reload probe, with original keys retained.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `generated-save`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-generated-save.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/story/compressed-save-draft-review.js`、`../dist/story/engine.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/generated-save-draft-review.js`、`../dist/story/housing-persistence.js`、`../dist/terrain/capture-terrain-record.js`、`../dist/terrain/river-reaches-review.js`、`../dist/terrain/world-prototype.js`
- fixture・結果：`artifacts/terrain31-save`
- 設計・記録：docs/issue31-generated-save-review.md:103
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：8 件のうち 1 件が無い（`story/compressed-save-draft-review`、動かない）

### `scripts/review-generated-scenes.mjs`

- 目的：D4-A/Q5: fixed twelve-world trial, three policies, same-year actual scenery.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `generated-scenes`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-generated-scenes.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SCENES_RENDER_ONLY`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/scene/generated-scene-review.js`、`../dist/story/engine.js`、`../dist/story/generated-bridge-history-review.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/generated-facility-review.js`、`../dist/story/generated-public-space-review.js`、`../dist/story/housing-persistence.js`、`../dist/terrain/capture-terrain-record.js`、`../dist/terrain/river-reaches-review.js`、`../dist/terrain/world-prototype.js`
- fixture・結果：`artifacts/terrain31-scenes`
- 設計・記録：docs/issue31-generated-scene-review.md:58、docs/issue31-q5-q8-generated-comparison.md:17
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：10 件とも在る（読む名前が在るかは確かめていない）

### `scripts/review-ground-access.mjs`

- 目的：Q6 physical feasibility comparison only; deliberately not a construction/longrun audit.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `visual-browser`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-ground-access.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/terrain/capture-terrain-record.js`、`../dist/terrain/ground-access-review.js`、`../dist/terrain/initial-access-review.js`、`../dist/terrain/placement-search-review.js`、`../dist/terrain/terrain-record-raster-v1.js`、`../dist/terrain/terrain-record-types.js`、`../dist/terrain/world-prototype.js`
- fixture・結果：`artifacts/terrain31-ground`
- 設計・記録：docs/issue31-ground-access-review.md:73、docs/issue31-ground-access-review.md:90
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：7 件とも在る（読む名前が在るかは確かめていない）

### `scripts/review-irrigation-acceptance.mjs`

- 目的：A3 static native/4x comparisons, event windows, explicit controlled inputs and failure cases.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`8b05850b2d87`（2026-11-26、ワークフロー `.github/workflows/ci.yml` のジョブ `irrigation-acceptance`、実行 45868786571）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-irrigation-acceptance.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/irrigation/progression-v1.js`、`../dist/irrigation/storage-v1.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`、`./lib/irrigation-controlled.mjs`
- fixture・結果：`artifacts/environment34-irrigation-acceptance`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：5 件のうち 2 件が無い（`irrigation/progression-v1`・`irrigation/storage-v1`、動かない）

### `scripts/review-irrigation-economy.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `irrigation-economy`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-irrigation-economy.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/irrigation/economy-model-v1.js`、`../dist/irrigation/economy-types-v1.js`、`../dist/story/regional-economy.js`
- fixture・結果：`artifacts/environment34-irrigation-economy`
- 設計・記録：docs/issue34-d3-irrigation-economy.md:143
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：3 件のうち 1 件が無い（`irrigation/economy-model-v1`、動かない）

### `scripts/review-irrigation-history.mjs`

- 目的：A2 history/effect acceptance, not production scenery or the A3 performance benchmark.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `environment`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-irrigation-history.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/environment/history-v1.js`、`../dist/irrigation/history-v1.js`、`../dist/irrigation/progression-v1.js`、`../dist/irrigation/storage-v1.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`
- fixture・結果：`artifacts/environment34-irrigation-history`
- 設計・記録：docs/issue34-d3-irrigation-design.md:225
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：7 件のうち 3 件が無い（`irrigation/history-v1`・`irrigation/progression-v1`・`irrigation/storage-v1`、動かない）

### `scripts/review-irrigation-kernel.mjs`

- 目的：A1 geometry census. Each confirmed cause is an independent proposal, not a waterway lifecycle.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `environment`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-irrigation-kernel.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/irrigation/context-v1.js`、`../dist/irrigation/geometry-v1.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`
- fixture・結果：`artifacts/environment34-irrigation-kernel`
- 設計・記録：docs/issue34-d3-irrigation-design.md:201
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：5 件とも在る（読む名前が在るかは確かめていない）

### `scripts/review-irrigation-production.mjs`

- 目的：Actual production paint, people and motion; natural states only, no imported trial controls.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `irrigation-production`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-irrigation-production.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- fixture・結果：`artifacts/environment34-irrigation-production`
- 設計・記録：docs/issue34-d3-irrigation-production.md:187
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/review-landscape-detail.mjs`

- 目的：Interactive old/new reveal of the very same recorded world and observed years.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `environment`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-landscape-detail.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/story/world-save.js`、`../dist/story/world-storage.js`
- fixture・結果：`artifacts/environment34-detail`、`artifacts/environment34/seed42-save.json`
- 設計・記録：docs/issue34-landscape-detail.md:25
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：4 件のうち 1 件が無い（`story/world-storage`、動かない）

### `scripts/review-legacy-terrain-save.mjs`

- 目的：D2-B: compare old views and v5-draft views, including pinned baseline pixels.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `visual-browser`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-legacy-terrain-save.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/story/housing-persistence.js`、`../dist/story/legacy-terrain-save.js`
- fixture・結果：`artifacts/terrain31-legacy`、`tests/fixtures/legacy-terrain/`
- 設計・記録：docs/issue31-facility-plan-review.md:89、docs/issue31-legacy-save-compatibility.md:105
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：2 件のうち 1 件が無い（`story/legacy-terrain-save`、動かない）

### `scripts/review-organic-growth.mjs`

- 目的：Same terrain/seed/choices; compare compact v1 and organic v2 natural growth.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `organic-growth`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-organic-growth.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/scene/generated-scene-review.js`、`../dist/story/generated-bridge-review.js`、`../dist/story/housing-history.js`、`../dist/story/new-world.js`
- fixture・結果：`artifacts/terrain31-organic`
- 設計・記録：docs/issue31-organic-growth.md:30
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：4 件とも在る（読む名前が在るかは確かめていない）

### `scripts/review-public-spaces.mjs`

- 目的：D7-C: 自然史の景観証拠。画素差分は景観のHuman PASSではない。
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `visual-browser`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-public-spaces.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/scene/model.js`、`../dist/story/engine.js`、`../dist/story/housing-history.js`、`../dist/story/housing-persistence.js`
- fixture・結果：`artifacts/h4d7c-review`
- 設計・記録：docs/v0.6-h4d7c-public-space-review.md:15
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：4 件とも在る（読む名前が在るかは確かめていない）

### `scripts/review-scene-motion.mjs`

- 目的：A portable, interactive filmstrip of actual observations plus labelled controls.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `scene-motion`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-scene-motion.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`
- fixture・結果：`artifacts/motion33`
- 設計・記録：docs/issue33-scene-motion.md:27
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：2 件とも在る（読む名前が在るかは確かめていない）

### `scripts/review-terrain-cut-fixtures.mjs`

- 目的：Explicitly controlled A2 geometry cases. No fixtures are imported into live sessions.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `economic-production`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-terrain-cut-fixtures.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- fixture・結果：`artifacts/environment34-terrain-cut-fixtures`
- 設計・記録：docs/issue34-d4-terrain-revision-design.md:162
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/review-terrain-families.mjs`

- 目的：D5 single-family comparison. Prototype geometry, never civilization history.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `generated-world-acceptance`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-terrain-families.mjs`
- スクリプトが読む環境変数：`CHROMIUM_PATH`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/terrain/coast-prototype.js`、`../dist/terrain/hill-prototype.js`、`../dist/terrain/mountain-prototype.js`、`../dist/terrain/river-prototype.js`
- fixture・結果：`artifacts/terrain31-families`
- 設計・記録：docs/issue31-d5-audit.md:86
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：4 件とも在る（読む名前が在るかは確かめていない）

### `scripts/review-terrain-production-layers.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `terrain-production`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-terrain-production-layers.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- fixture・結果：`artifacts/environment34-terrain-production`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/review-terrain-production-pixels.mjs`

- 目的：Normal v7/v8 against RGBA frozen from accepted, committed preproduction CI images.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `terrain-production`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-terrain-production-pixels.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- fixture・結果：`artifacts/environment34-terrain-production`、`tests/fixtures/terrain-trial-preproduction-rgba.json`
- 設計・記録：docs/issue47-b3-acceptance.md:82
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/review-terrain-production-ui.mjs`

- 目的：Record the real, unchanged normal application, not a second scene implementation.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `terrain-production`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-terrain-production-ui.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`TERRAIN_UI_PORT`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/story/world-storage.js`
- fixture・結果：`artifacts/environment34-terrain-production`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：1 件とも無い（動かない）

### `scripts/review-terrain-production.mjs`

- 目的：Independent, recorded v7/D4 branches; this script never advances either history.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `terrain-production`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-terrain-production.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/irrigation/economic-production-history-v1.js`、`../dist/irrigation/economic-production-view-internal.js`、`../dist/irrigation/economic-proof-internal.js`、`../dist/irrigation/economic-tuples-internal.js`、`../dist/irrigation/wire-v1.js`、`../dist/scene/terrain-production-scene-v1.js`、`../dist/story/observations.js`、`../dist/story/world-storage.js`、`../dist/terrain/terrain-production-history-v1.js`、`../dist/terrain/terrain-production-owned-internal.js`、`../dist/terrain/terrain-production-storage-v1.js`、`./lib/confirmed-metrics.mjs`
- fixture・結果：`artifacts/environment34-terrain-production`、`tests/fixtures/terrain-trial-preproduction-reference.json`
- 設計・記録：docs/issue47-b3-acceptance.md:82
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：11 件のうち 3 件が無い（`story/world-storage`・`terrain/terrain-production-history-v1`・`terrain/terrain-production-storage-v1`、動かない）

### `scripts/review-terrain-record.mjs`

- 目的：D2-A: save real generated results, then render with generator imports blocked.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `visual-browser`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-terrain-record.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/terrain/capture-terrain-record.js`、`../dist/terrain/terrain-record-types.js`、`../dist/terrain/terrain-record.js`、`../dist/terrain/world-prototype.js`
- fixture・結果：`artifacts/terrain31-record`、`tests/fixtures/terrain-record-v1-seed42-rgba-sha256.json`、`tests/fixtures/terrain-record-v1-seed42.json`
- 設計・記録：docs/issue31-terrain-record-foundation.md:99、docs/issue31-terrain-record-foundation.md:109
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：4 件とも在る（読む名前が在るかは確かめていない）

### `scripts/review-terrain-trial-layers.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`8b05850b2d87`（2026-11-26、ワークフロー `.github/workflows/ci.yml` のジョブ `terrain-change-trial`、実行 45868786571）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-terrain-trial-layers.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- fixture・結果：`artifacts/environment34-terrain-trial`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/review-terrain-trial.mjs`

- 目的：Independent, recorded v7/D4 branches; this script never advances either history.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`8b05850b2d87`（2026-11-26、ワークフロー `.github/workflows/ci.yml` のジョブ `terrain-change-trial`、実行 45868786571）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-terrain-trial.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-24.04`、Node は `.node-version`
- 依存：`../dist/irrigation/economic-production-history-v1.js`、`../dist/irrigation/economic-production-view-internal.js`、`../dist/irrigation/economic-proof-internal.js`、`../dist/irrigation/economic-tuples-internal.js`、`../dist/irrigation/wire-v1.js`、`../dist/scene/terrain-trial-scene-v1.js`、`../dist/story/observations.js`、`../dist/story/world-storage.js`、`../dist/terrain/terrain-trial-owned-internal.js`、`../dist/terrain/terrain-trial-storage-v1.js`、`./lib/confirmed-metrics.mjs`
- fixture・結果：`artifacts/environment34-terrain-trial`、`tests/fixtures/terrain-trial-preproduction-reference.json`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：10 件のうち 4 件が無い（`scene/terrain-trial-scene-v1`・`story/world-storage`・`terrain/terrain-trial-owned-internal`・`terrain/terrain-trial-storage-v1`、動かない）

### `scripts/review-vegetation.mjs`

- 目的：Natural game progression and explicitly controlled ecology trials on saved terrain.
- 分類と退役の理由：2 履（旧い世界・試行の監査・比較・計測）。v5〜v8 の世界、試行、旧い保存に対する監査・比較・計測で、採否と結果は記録済み。対象の世界は §28 Q1 で単独では作らない。
- 最後に成功を確かめたコミット：`59ef608c2eaf`（2026-11-27、ワークフロー `.github/workflows/ci.yml` のジョブ `vegetation`、実行 45946874692）
- 実行記録の状態：実行成功確認済み
- コマンド：`node scripts/review-vegetation.mjs`
- 環境変数（CI の定義）：`REVIEW_SOURCE_SHA=${{ github.event.pull_request.head.sha || github.sha }}`
- スクリプトが読む環境変数：`CHROMIUM_PATH`、`REVIEW_SOURCE_SHA`
- 実行環境：`ubuntu-latest`、Node は `.node-version`
- 依存：`../dist/story/generated-bridge-review.js`、`../dist/story/new-world.js`、`../dist/vegetation/history-v1.js`
- fixture・結果：`artifacts/vegetation32`
- 現行の検証との対応：現行の世界の生成・進行は参照 A・B・C と D1a-v2、保存は本番の保存の基準（21世界）と v11 の試験が確かめる。
- 現行のコードとの互換：退役の時点：全て在る。a2-6 の時点：3 件とも在る（読む名前が在るかは確かめていない）

### `scripts/terrain-production-review-page.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：3 廃（分類 2 の部品）。分類 2 のスクリプト・ページの部品で、単独の役割は無い。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：未確認
- コマンド：`node scripts/terrain-production-review-page.mjs`
- 使うスクリプト（部品・補助はその実行の中で動く）：`check-terrain-production-review`（実行成功確認済み）、`review-terrain-production-layers`（実行成功確認済み）、`review-terrain-production`（実行成功確認済み）
- 現行の検証との対応：分類 2 と同じ。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/terrain-trial-layer-renderer.mjs`

- 目的：Browser evaluation function: native owned sources, no world progression or candidate search.
- 分類と退役の理由：3 廃（分類 2 の部品）。分類 2 のスクリプト・ページの部品で、単独の役割は無い。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：未確認
- コマンド：`node scripts/terrain-trial-layer-renderer.mjs`
- 使うスクリプト（部品・補助はその実行の中で動く）：`review-terrain-production-layers`（実行成功確認済み）、`review-terrain-trial-layers`（実行成功確認済み）
- 現行の検証との対応：分類 2 と同じ。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

### `scripts/terrain-trial-review-page.mjs`

- 目的：（冒頭の説明なし）
- 分類と退役の理由：3 廃（分類 2 の部品）。分類 2 のスクリプト・ページの部品で、単独の役割は無い。
- 最後に成功を確かめたコミット：GitHub の記録に無い
- 実行記録の状態：未確認
- コマンド：`node scripts/terrain-trial-review-page.mjs`
- 使うスクリプト（部品・補助はその実行の中で動く）：`check-terrain-trial-review`（実行成功確認済み）、`review-terrain-trial-layers`（実行成功確認済み）、`review-terrain-trial`（実行成功確認済み）、`terrain-production-review-page`（未確認）
- 現行の検証との対応：分類 2 と同じ。
- 現行のコードとの互換：退役の時点・現時点とも、`dist/` のモジュールを import しない

## 4. 維持したスクリプト（13）

| スクリプト | 役割 | 確かめたこと |
|---|---|---|
| `audit-issue40-d5-reference` | 参照 A・B・C の照合（CI：C は通常、A・B は全回帰） | 照合だけ（`MODE=check`）。CI は記録しない |
| `audit-issue40-d1a-v2` | D1a-v2 の照合（CI：全回帰） | 同上 |
| `audit-issue40-d5-3a-save` | 本番の保存の基準（21世界）の照合（CI：通常） | 同上 |
| `build-architecture-adaptation-reference` | 建築の地域の参照分布（`src/architecture/adaptation-reference-v1.ts`）の出所 | 条件 3.3：退役の直前の木（`b5215f0`）で再生成した出力が、`src/architecture/adaptation-reference-v1.ts` とバイト単位で一致（`diff` で差なし、所要 3分26秒）。維持。a2-6 で再び確かめる |
| `calibrate-climate-b1c` | 気候の分類の閾値の出所 | 条件 3.3：同じ木で実行し、探索の結果が現在の閾値と同じ（出力の `unchanged: true`、`tTundra -62, tBoreal -25, tTropical 17, mDesert -65, mSteppe -36, mForest -13, mRain 2`）。この値は `scripts/lib/climate-prototype.mjs` の `THRESHOLDS` と `src/climate/initial-climate-v1.ts` の `CLIMATE_THRESHOLDS` の両方と一致。維持 |
| `check-browsers-launch`（新規） | CI で、ブラウザの取得と試験の間に、各ブラウザが起動するかだけを確かめる | 手元：Chromium は起動、WebKit は実行ファイルが無く「browser launch failure」で終了コード 1 |
| `survey-issue40-d5-2a-coverage`・`survey-issue40-d5-2a2-legacy` | 調査（D5-2a・D5-2a-2） | — |
| `measure-issue40-d5-3a-save`・`measure-issue40-d5-3a-browser` | D5-3c の計測の起点 | — |
| `serve`・`copy-assets`・`ci-scope` | 基盤 | `ci-scope` から旧い `prototype` の範囲を外した（§28 Q2） |

`scripts/lib` で維持するもの：`architecture-samples`・`biome47-b1b-spec`・`climate-prototype`・`expressive-plant-prototype`・`plant-prototype`・`pixel-raster`・`history40-*`（7）。いずれも維持する試験または維持するスクリプトが読む。

## 5. スクリプトと一緒に外した試験と箇所

- 試験ファイル（a2-1 で D に分類済み。退役したスクリプトを import するので、この工程で外した）：`coupled-comparison-timeline.test`（`coupled-comparison-timeline`）、`history40-engine-variant.test`（`lib/history40-engine-variant`）、`browser/terrain-revision.test`・`browser/terrain-trial.test`（`coupled-review-server`）。
- 試験の一部（K の試験が退役したスクリプトの本文を読んでいた箇所）：
  - `biome47-b1b.test`：`preview-biome-scenes` の本文の並びと鏡像の確認（2件）と、混成の様式の本文の確認（2つの assert）。本番の植物と建物の並びはブラウザの `flora-scene`・`structure-order` が確かめる。
  - `climate-prototype.test`・`plant-prototype.test`・`architecture-prototype.test`：独立性の確認の対象から、退役したスクリプト（`audit-climate-distribution`・`preview-plants`・`preview-architecture`）を外した。残りの対象は変えていない。
  - `ci-scope.test`・`ci-workflow-guard.test`：CI の再構成に合わせて書き換えた（§28 Q2）。
- 退役したスクリプトだけが読む fixture（`generated-progression-reference-v1.json`・`architecture35-d1-png-sha256.json` など）は、a2-4 で旧い試験・コードと一緒に消す。
