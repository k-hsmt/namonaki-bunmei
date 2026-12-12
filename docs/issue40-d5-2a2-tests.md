# Issue #40 D5-2a-2：試験の分類と性質の対応表（a2-1）

設計書 §27.4・§28.2（Human の決定 Q1・Q4、条件 3.2）による。調査の起点は `docs/issue40-d5-2a2-inventory.md`（0c47797）。

## 1. 方法と粒度

- 分類の材料：
  - 調査スクリプト `scripts/survey-issue40-d5-2a2-legacy.mjs` の `tests[].legacy`（現行の起点から静的に届かない宣言を使う箇所）。
  - 被覆（参照 C・試験・ブラウザの調査）で動かなかった関数（`reachedNotRun`）。
  - 試験ごとの入口（`createNewWorld`・`advanceGeneratedBridgeReview`・`createNewIrrigatedWorld` などの単独の世界、land を渡さない `engine.step`、v4〜v10 の保存）の grep。
  - 各試験の `test(...)` の名前と本文を読んだ結果。
- 静的に届かないことも被覆で動かないことも、**削除の唯一の根拠にしない**（条件 3.1）。分類は「その試験が守る性質が現行の仕様にあるか」で決める。
- 対応表の粒度：
  - 移す試験（M）は `test(...)` ごと（＝1つの主張）に、元の主張・守る性質・現行での要否・新しい確かめ方・対応する試験と assert・統合経路で確かめる範囲を書く。
  - 1つの `test(...)` の中で assert ごとに扱いが分かれるもの（一部を残し、一部を廃する）は、assert の単位で書く。
- 分類の記号：
  - **D**：旧い仕様だけを確かめる。性質ごと廃。
  - **M**：性質は現行にも有効だが、旧い世界の種類・旧い保存・単独の進行で確かめている。現行の入口へ移す。
  - **K′**：維持する。旧い補助（v4〜v10 の保存の書き手、旧い符号化など）を使う箇所だけ直す。
  - **K**：現行の入口だけを使う。維持。
  - **T2**：固定地形の旧い世界（land を渡さない `engine.step`、`legacy-fixed` の検証・場面の型）で、現行の規則（住宅・公共建築・公共空地・街並み）を確かめる試験。性質は現行に必要なので、Q4 に従い合成の入力（規則の単体）と v2 の世界（統合）へ移す。量が多いので、旧い保存と単独の進行の廃止（a2-4）の後に扱う（§5）。

## 2. 現行の世界の入口（移し先）

- 世界の作成・進行・選択：`createCivilizationV2World`・`advanceCivilizationV2World`・`chooseCivilizationV2World`（`tests/helpers/rule-world.mjs`）。中間の種類（baseline・irrigated・economic・terrain）は Q1 で内部の状態に限るので、試験は直接作らない。
- 世界の中の層：
  - `world.terrain` は地形・経済・用水・植生・環境を持つ。
  - `world.terrain.review.state` が文明の状態、`world.architecture` が建築の台帳。
  - 層の値を読む試験は、この内側を読む（読み取りだけ。書き換えない）。
- 場面：`architectureProductionSession(world)` を `observeGeneratedWorldSession` に渡す（本番の観測と同じ経路）。描画は `drawWorldSession`。
- 保存：
  - `prepareCheckedWorldSave`・`openWorldSaveText`・`restoreWorldSaveV11`（`tests/helpers/world-save-v11.mjs` の `roundTrip`・`readText`）。
  - 旧い枠の値は、宣言した版だけを持つ値で作る（D5-2a の B2a と同じ方法）。

## 3. 試験ファイルの分類（Node 134、ブラウザ 39、補助 9）

### 3.1 D（廃）

| 試験 | 本来の目的 | 廃の根拠 | 同じ性質を持つ現行の試験 |
|---|---|---|---|
| `engine.test` | 最初の版（4文明の格子）の模擬 | 対象の `engine/model`・`simulation`・`world` を廃 | なし（性質ごと廃） |
| `irrigation-coupled.test`・`irrigation-coupled-storage.test`・`coupled-comparison-timeline.test` | 用水と経済の結合の試行（C1/C2）とその保存・比較 | 試行の採否は済み（§26.1 Q1） | 本番の経済：`economy-tap`・`economy-receipt-capture`、参照 A・B・C |
| `irrigation-economy.test`・`browser/irrigation-economy.test` | 経済の観測の試行（B） | 同上 | 同上 |
| `irrigation-history.test`・`irrigation-reference.test`・`browser/irrigation-history.test`・`browser/irrigation-preview.test` | 用水の試行（A2/A3）とその参照値・保存・プレビュー | 同上 | 本番の用水の規則：`irrigation-lifecycle`・`irrigation-geometry`（K） |
| `terrain-trial.test`・`terrain-trial-origin.test`・`browser/terrain-trial.test`・`browser/terrain-revision.test` | 地形の工事の試行（D4）と比較の画素 | 同上 | 本番の地形の工事：`terrain-earthwork`・`terrain-revision`（K）、参照 A・B・C |
| `compressed-save-draft-review.test`・`generated-save-draft-review.test`・`browser/generated-save-draft-review.test` | v5 の保存の下書き | 形式を廃（§26.1） | `world-save-v11`・`browser/world-save-v11`・`reader-isolation-d5-2a` |
| `legacy-terrain-save.test` | 固定地形の旧い世界の移行・継続 | 同上 | なし（旧い世界の性質） |
| `housing-persistence.test`・`housing-save.test` | v4 の住宅の保存 | 同上 | 住宅の履歴の不変：`housing-history`（T2）・`h3-housing-lifecycle`（T2） |
| `irrigation-economic-production-storage.test` | v7 の封筒 | 同上 | `world-save-v11` |
| `irrigation-economic-session.test` | 経済の opt-in と v7 の保存 | opt-in を廃（§26.1） | なし |
| `history40-engine-variant.test` | D1b の抽選率の実験用の engine の写し（`scripts/lib/history40-engine-variant`） | 使うスクリプトは履歴（§4 の分類 2） | なし |

### 3.2 M（移す）

性質ごとの対応は §4。

| 試験 | 旧い入口 | 移し先 |
|---|---|---|
| `annual-baseline.test` | baseline の世界の単独の進行（`advanceAnnualBaseline`）・B の参照（`coupled-baseline-b-reference.json`）・v5 の保存 | 年ごとの読み取りの規則は単体（`annual-land-sources-internal`）、統合は v2 の世界 |
| `coupled-baseline.test` | 結合の試行の監査（`auditBaselineAdvance`）・baseline の進行 | 抽選の照合（`rng-phase-diagnostics`、v11 の検証が使う）を v2 の世界の記録で確かめる |
| `environment.test` | baseline の世界・v5 の保存・方針の組合せ | 規則の単体（`stepPatch`・`climateTarget`）は残し、統合は v2 の世界と v11 |
| `vegetation.test` | 同上 | 同上 |
| `organic-growth.test` | 配置の方針 v1/v2 の比較・v5 の保存・`generated-progression-reference-v1` | 方針の比較は廃（Q1：方針は固定）。現行の性質（建物が散らばって育つ・保存で変わらない）は v2 の世界 |
| `scene-motion.test` | baseline の世界の場面 | v2 の世界の場面 |
| `irrigation-context.test` | baseline の世界 | v2 の世界 |
| `irrigation-production.test` | irrigated の世界・opt-in・v6 の保存 | v2 の世界（opt-in と v6 の保存は廃） |
| `irrigation-economic-production.test` | 結合の試行との一致 | v2 の世界の経済の記録（試行との比較は廃） |
| `observations.test` | 固定地形の旧い世界・移行 | v2 の世界（移行の主張は廃） |
| `world-session.test` | v5 の保存・固定地形・単独の選択 | v2 の世界の選択（固定地形・v5 は廃） |
| `terrain-production.test` | v7 の世界からの導入・v8 の保存・試行との比較 | v2 の世界（導入の内部の主張は §4） |
| `terrain-session.test` | v7/v8 の世界・opt-in | v2 のセッション |
| `landscape-detail.test`・`climate-seasons.test`・`cross-river-growth.test` | 旧い世界への opt-in（D）と表示の性質（M） | opt-in の主張は廃、表示の性質は v2 の世界 |
| `generated-bridge-review`・`generated-civic-review`・`generated-facility-review`・`generated-housing-review`・`generated-public-space-review` の各試験 | 各層の単独の進行（`advanceGenerated*Review`） | 規則の単体（合成の入力）と v2 の世界の記録 |
| `generated-scene-review.test` | baseline の世界の場面 | v2 の世界の場面（規則の単体はそのまま） |
| `civilization-metrics.test` | 下書きの復号・固定地形の移行・baseline の進行 | 履歴の規則は v2 の世界、移行の主張は廃 |
| `browser/climate-seasons`・`browser/vegetation`・`browser/landscape-detail`・`browser/scene-motion`・`browser/environment`・`browser/irrigation-production`・`browser/generated-scene-review` | baseline・irrigated の世界・v5/v6 の保存 | v2 の世界と v11 |

### 3.3 K′（維持。旧い補助の箇所だけ直す）

| 試験 | 直す箇所 | 直し方 |
|---|---|---|
| `architecture-production.test` | v8 の書き手（`prepareTerrainProductionSave`）で「v8 と保存内容が完全一致」を確かめる | 世界の内側（`world.terrain`）の比較に替える（保存の書き手を使わない） |
| `architecture-release.test` | opt-in が何もしないこと（3つ）、v10 以前を開かない | opt-in の主張は廃。v10 以前を開かないことは維持（旧い枠の値を宣言した版だけで作る） |
| `civilization-rule-v2.test` | v10 の書き手が v2 の世界を拒否すること | 書き手を廃するので主張も廃。v11 で保存されることは維持 |
| `event-policy-d2a.test` | v9 の書き手（`prepareArchitectureSave`）で台帳を比べる | 世界の内側の比較に替える |
| `river-terrain-prototype`・`hill-terrain-prototype`・`coast-mountain-world-prototype` | 試作の比較用の関数・ラベル（Q5） | 比較の部分は廃。地形の生成の性質（決定性・不変・境界）は残す（§4.6） |
| `civilization-status-view`・`scene`・`story`・`memory-d4c4`・`population-d4b`・`indicator-support-d4a` | `engine.clone` | 試験だけが読む補助として維持（深い写し。旧い仕様ではない） |
| `ci-workflow-guard.test` | ジョブの数の固定 | 必要な検証の経路があることを確かめる形へ（a2-3） |
| `tests/helpers/world-save-v11.mjs`・`browser/world-save-v11.test`・`browser/environment.test` | `encodeWorldSave`（v5〜v10 の符号化）で旧い枠の値を作る | 宣言した版だけを持つ値と gzip で作る |

### 3.4 T2（固定地形の旧い世界で現行の規則を確かめる）

`bridge-history`・`h3-housing-lifecycle`・`h3-land-use`・`h4d2-streetscape`・`h4d4-public-building-site-audit`・`h4d4a-civic-ledger`・`h4d4bc-natural-civic`・`h4d5-civic-site-selection`・`h4d6-civic-approach`・`h4d7a-public-space-ledger`・`h4d7b-public-space-progression`・`housing-ground`・`housing-history`・`regional-economy`・`scene-composition`・`settlement-history`・`visual-profile`・`indicator-support-d4a`・`population-d4b`・`civilization-status-view`・`terrain-record`（1件）、ブラウザ `h1-housing-visual`・`h2b-save-load`・`h2c-housing-canvas`・`h4a-four-stages`・`h4b-facility-visibility`・`h4c-natural-history`・`h4d1-building-silhouettes`・`h4d3-symbolic-architecture`・`h4d4c-natural-civic`・`h4d6-civic-footfall`・`h4d7a-public-space`・`h4d7b-natural-public-space`・`history-composition`・`visual-profile`・`season-transition`（1件）。

扱いは §5。

### 3.5 K（維持）

上に無いもの（Node 約 80、ブラウザ約 15）。主なもの：

- 規則：`civilization-rule-v2`・`world-save-v11`・`reader-isolation-d5-2a`・`association-e1-review`・`decision-policy-d2b`・`episode-*`・`experience-*`・`institutions-d4c3`・`recovery-d4c2`・`land-productivity-d4b2`・`climate-productivity-*`・`population-d4b-control`。
- 建築：`architecture-*`。
- 自然：`flora-*`・`fauna-*`・`season-presentation`・`ruin-*`・`local-flora`・`world-climate`・`ground-materials`・`historical-records`。
- 用水・地形の規則：`irrigation-lifecycle`・`irrigation-geometry`・`irrigation-economy-geometry-cache`・`terrain-earthwork`・`terrain-revision`・`terrain-hash-v1`・`terrain-production-storage`。
- 地形の記録と生成：`facility-plan-review`・`initial-access-review`・`ground-access-review`・`river-reaches-review`・`placement-search-review`・`reclamation-access`・`bridge-geometry-review`。地形の記録の fixture を読む。
- 試作・その他：`biome47-b1b`・`climate-prototype`・`plant-prototype`・`history40-measures`・`ci-scope`・`water-motion`。
- ブラウザ：`architecture-release`・`civilization-status`・`flora-scene`・`historical-inspector`・`irrigation-economic-ui`・`music`・`observations`・`season-transition`・`structure-order`・`terrain-ui`・`world-activation`・`world-save-v11`。

試験だけが読む名前の扱い：

- 静的に届かない名前のうち、次は試験だけが読む正当な補助なので維持する（条件 3.1）。
  - 例：`parseTerrainRecord`（fixture の読み込み）、`renderFloraLayer`・`drawRuin`・`drawFauna`（描画の単体）、`smoothedSuitability`・`faunaMotionNet`・`institutionLives`・`REOCCUPY`・`housingTargetOfRoofPart`・`proposeTerrainCut`・`irrigationContextAt`・`createGroundAccessReviewer`・`*Metrics`。
- それぞれ現行の規則の内側の値を確かめるのに使う。

## 4. 性質の対応表（M・K′）

各行の列：元の主張 → 守る性質 → 現行での要否 → 新しい確かめ方（試験と assert）→ 統合経路で確かめる範囲。

「新しい確かめ方」は a2-2 で書いて通した後に、試験名で確定する。確定前の行は「予定」と書く。a2-2 の結果は §6 に追記する。

### 4.1 baseline の層の試験（environment・vegetation・organic-growth・scene-motion・irrigation-context・landscape-detail・climate-seasons・cross-river-growth）

| 元の主張 | 守る性質 | 要否 | 新しい確かめ方（予定） | 統合 |
|---|---|---|---|---|
| environment: 気候と土地利用は文明・乱数・基盤を変えない（植生の有無で文明が同じ） | 環境の層は文明の状態を書かない | 要。ただし「植生の有無の比較」は方針の比較（廃）。v2 は植生を常に持つ | v2 の世界で、環境・植生の値が `rngState` と文明の値に入らないことを、記録の照合で直接は示せない。代わりに次の2つで確かめる。(1) 環境の読み手（`environmentStateAt`）を呼んでも世界が変わらない。(2) 参照 A・B・C（文明の値の一致）。比較の主張は廃 | 参照 C |
| environment: 一括と分割・保存と再開・過去の再構成が一致 | 進行の分け方と v11 の往復で環境が一致 | 要 | v2 の世界で 300年一括と 117+183年（v11 の往復を挟む）が一致。年 0・1・99・100・101・117 の場面が一致 | `civilization-rule-v2`（一括と分割）・`world-save-v11` |
| environment: 選択待ちの年は環境を進めない | 確定していない年に環境の値を作らない | 要 | v2 の世界で選択待ちにしたとき、`environment.confirmedThrough` が確定年で止まり、選んだ後に1年進む | 同上 |
| environment: 土壌と干ばつの規則（`stepPatch`） | 規則の単体 | 要 | そのまま（合成の入力。旧い入口を使っていない） | — |
| environment: 記録の改竄を拒否する | v11 の読み手が環境の改竄を拒否する | 要 | `world-save-v11` の改竄の試験に環境の項目が無い場合は加える（a2-2 で確かめる） | — |
| environment: 旧い植生・植生なし・配置の方針の組合せ | 旧い方針の世界の継続 | 不要（Q1：方針は固定、旧い世界は開かない） | 廃。`climateTarget` の決定性と `landUseEvents` の出典の主張は v2 の世界へ移す | — |
| vegetation: 成長・上限・撤去・放棄・火 | 植生の規則 | 要 | v2 の世界の植生の記録で確かめる（8項目のうち、旧い保存・旧い描画の継続の2項目は廃） | — |
| organic-growth: 方針 v1 と v2 の比較、v1 の参照値 | 方針の差 | 不要（方針は固定） | 廃。v2 の世界で建物が保存・再開で変わらないことは `world-save-v11` が確かめる | — |
| scene-motion: 実在の家と施設を結ぶ・壊れた橋を渡らない・未建設の施設を目的地にしない・時刻の標本で保存が変わらない | 動く表示の規則 | 要 | v2 の世界の場面で確かめる（旧い配置の方針の項目は廃） | — |
| irrigation-context: 用水の文脈は後の進行・保存の復帰で変わらない、未確定の原因を拒否する | 用水の文脈の規則 | 要 | v2 の世界（`world.terrain`）で確かめる | — |
| landscape-detail・climate-seasons・cross-river-growth の opt-in | 旧い世界への導入 | 不要（§26.1） | 廃 | — |
| landscape-detail: 草・低木・木が空いた地面に根を持ち、成長段階に属する | 表示の規則 | 要 | v2 の世界の場面で確かめる | — |
| climate-seasons: 500年の気候の区切り・季節の表現 | 気候の規則 | 要 | 規則の単体（`climateTarget` など）は残し、世界は v2 | — |
| cross-river-growth: 歩ける橋の後に対岸へ育つ、対岸の探索が全探索と一致する | 配置の規則 | 要。ただし seed 42 の v2 の完全な状態の固定値は v5 の世界の値（廃） | 探索の単体（`placement-search-review`）は残す。対岸へ育つことは v2 の世界で該当する場面を探して確かめる（無ければ未確認として記録） | — |

### 4.2 用水・経済の層の試験

| 元の主張 | 守る性質 | 要否 | 新しい確かめ方（予定） | 統合 |
|---|---|---|---|---|
| annual-baseline: 年ごとの読み取りが先読みしない・B と一致 | 年ごとの土地の源の読み取りが全体の再計算と一致する | 要（B との一致は試行の参照で廃） | 年ごとの読み取り（`annual-land-sources-internal`）の単体を v2 の世界の記録の上で確かめる | 参照 A・B・C |
| coupled-baseline: 記録した抽選の照合が実際の抽選と一致（符号なしの折り返しを含む） | `rng-phase-diagnostics` の正しさ | 要（v11 の検証が使う） | 抽選の照合の単体はそのまま（合成の入力）。v2 の世界の年ごとの受け取りで照合 | — |
| coupled-baseline: 中立の世界が B と一致・試行の監査 | 試行 | 不要 | 廃 | — |
| irrigation-production: 5世界で A3 の寿命と D2 の文明を保つ・v6 の保存・opt-in・選択待ちで進まない・v6 の読み手が拒否する | 用水の本番の性質 | 選択待ちの性質は要、他は旧い世界と保存 | 選択待ちで用水が進まないことを v2 の世界で確かめる。他は廃 | 参照 C |
| irrigation-economic-production: 経済の年ごとの値が C2 と一致・選択の効果が1回・導入の拒否 | 本番の経済 | C2 との一致は試行（廃）。選択の効果が1回であることは要 | v2 の世界で手動と自動の選択の効果が1回だけ入ることを確かめる | `economy-tap` |

### 4.3 地形の層・セッションの試験

| 元の主張 | 守る性質 | 要否 | 新しい確かめ方（予定） | 統合 |
|---|---|---|---|---|
| terrain-production: v7 からの導入・v8 の保存・試行との比較・Y+1 で切り替わる・起点の違い・気候の更新 | 地形の本番の導入 | 導入は v2 の世界の作成の内部（Q1：中間の段階）。「承認した地形が翌年から効く」ことは要 | v2 の世界で、地形の改変の記録が翌年の場面から効くことを確かめる。他は廃 | 参照 C |
| terrain-session: v7/v8 のセッション・v11 の往復・選択で止まる・v11 の枠だけに書く | セッションの性質 | v11 の往復と選択で止まることは要 | v2 のセッション（`architectureProductionSession`）で確かめる。`browser/world-save-v11` と重なる分は重ねない | `world-save-v11` |
| world-session: v5 の往復・固定地形・自動の選択が同じ乱数を使う | 自動の選択が選択待ちの年だけを終える | 要 | v2 の世界の自動の選択で確かめる（固定地形との比較は廃） | `civilization-rule-v2` |
| observations: 確定した年と記録の点が後の進行・保存の復帰で変わらない・選択待ちの保存 | 観測の不変 | 要（移行の2件は廃） | v2 の世界と v11 | `browser/observations` |
| civilization-metrics: S1 の履歴の8主張 | 指標の履歴 | 7つは要、固定地形の読み手は廃 | v2 の世界と v11（下書きの復号は廃） | — |

### 4.4 生成された世界の層の試験（generated-*-review）

| 元の主張 | 守る性質 | 要否 | 新しい確かめ方（予定） | 統合 |
|---|---|---|---|---|
| bridge: 自然な建設で橋が1つ・過去の通行が建設・損傷・修繕・放棄で開閉・保存と分割・改竄の拒否・記録の境の一括・HOLD の再利用 | 橋の規則 | 要 | 規則の単体（`generated-bridge-history-review` の検証・通行の判定）は合成の入力で残す。v2 の世界で、橋の記録と過去の通行の観測を確かめる | 参照 C |
| civic・facility・housing・public-space: 生成された各層の配置・HOLD・寿命 | 各層の規則 | 要 | 同上（単体は合成の入力、統合は v2 の世界の記録） | 参照 C |
| facility: 2000年の合法な配置 | 長い進行での不変 | 要 | v2 の世界の 2000年で、配置が保存された区画にあり、出典の記録があることを確かめる | D1a-v2 |

### 4.5 K′ の個別の箇所

§3.3 の表のとおり。直した後の試験名・assert は §6 に書く。

### 4.6 地形の試作（Q5）

| 元の主張 | 守る性質 | 要否 | 扱い |
|---|---|---|---|
| river: 10系統の再現・旧河川の参照マスク・中州・合流の区別・試作が保存を変えない | 河川の生成 | 生成が使う部分（系統の決定性・中州の陸地・水面）は要。旧河川の参照（`legacyRiverReference`）と比較の例（`riverPrototypeExamples`）は廃 | 生成の主張は `generateWorldPrototype` の上で残す |
| coast-mountain: 8つの海岸・6つの山の系統・分水・文明の乱数を変えない | 同上 | 比較用の `reviewCoastPlot`・`displayedPlot`・`compatiblePrototypeVariants` は廃 | 同上 |
| hill: 決定性・8系統・2x2 の通行・文明の乱数を変えない | 同上 | 要（`hill-prototype` は生成が使う） | 維持。`engine.step` を使う箇所は文明を変えないことの確認で、v2 の世界へ替える |

## 5. T2 の扱い

事実：

- `legacy-fixed` は、`scene/model.ts` の `snapshotAt`、`public-space-history.ts` の `validatePublicSpace`・`publicSpacesAt`、`civic-architecture.ts` の `validateCivicLedger` に、既定値の引数として残っている。
- `engine.ts` の land を渡さない `step` は固定地形の世界を進める。本番は land（`terrain-production-v1`）を必ず渡す。
- T2 の試験はこの経路で状況を作り、現行の規則を確かめている。規則の例：`housing-lifecycle`・`civic-progression`・`public-space-progression`・`settlement-history` の台帳。

方針（Q4）：

- 規則の単体は合成の入力で確かめる。本番の規則と検証の約束は入力のために変えない。
- 統合は v2 の世界で確かめる。
- 描画は v2 の記録から場面を選ぶ。

順序：

1. 旧い保存と単独の進行の廃止（a2-4）を先に済ませる。
2. その後、T2 を試験ファイルごとに移し、`legacy-fixed` の分岐と land を渡さない `step` を消す（a2-5）。

a2-5 で消せないものが残った場合（規則が固定地形の入力でしか確かめられない、など）は、残す理由と未確認の範囲を §6 と §29 に書く。

## 6. a2-2 以降の結果

（a2-2 から a2-5 で追記する）
