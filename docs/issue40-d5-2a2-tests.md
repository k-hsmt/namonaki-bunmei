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

### 6.1 a2-2：移した試験（Node）

粒度は試験（`test(...)`）。「移した」は、同じ性質を v2 の世界（`createCivilizationV2World` ほか）と v11 の保存で確かめ直したもの。「廃」は理由を書く。旧い試験の本体（旧い入口と旧い保存）は、新しい試験が通った後にこの工程で書き換えた（旧い試験を並行して残すと、a2-4 で消すコードを試験が読み続けるため）。旧い入口のコードは a2-4 で消す。

| 試験 | 数（前→後） | 移した性質 | 廃した主張と理由 | 統合で確かめる範囲 |
|---|---|---|---|---|
| environment | 6→5 | 環境の記録は文明の横に置かれ、読んでも世界が変わらない／一括と分割（v11 を挟む）・過去の再構成が一致／選択待ちで進めない／`stepPatch` の規則（合成）／v11 の読み手が気候・出典・checkpoint・現在値の改竄を拒否 | 植生の有無・旧い植生・配置の方針の組合せ（方針は固定、旧い世界は開かない）。「植生の有無で文明が同じ」は比較の主張なので廃し、「読んでも変わらない」と参照 C で代える | 参照 C・`world-save-v11` |
| vegetation | 8→6 | 成長段階と上限（`vegetationStage` の単体）／v2 の世界で記録された開墾が覆う区画だけを、その年から戻す（それ以前の観測は不変）／一括と分割（v11 を挟む）／選択待ち／v11 の読み手の拒否／根と上限（24・36、landscape-v3） | v1（patch-succession-v1）の解析的再構成（`vegetationAt`）の試験2つ（v2 は記録した植生を読む）。「植生が文明の乱数を使わない」は比較の主張なので参照 C に代える | 参照 C |
| scene-motion | 6→6 | 実在の家と施設を結ぶ・壊れた橋を渡らない・未建設の施設を目的地にしない・時刻の標本（seed 1・21・42） | 旧い配置の方針 | — |
| irrigation-context | 3→3 | as-of の文脈と経路案が後の進行・v11 の往復で一致 | — | — |
| landscape-detail | 2→1 | 根と成長段階の表示の規則 | landscape の opt-in（§26.1） | — |
| climate-seasons | 4→3 | 500年の区切りの気候（`climateDeviation` の系列）／v11 の読み手が気候の方針の境の改竄を拒否／季節の表現 | 既存の世界の opt-in と旧い継続（§26.1）。世界の側の気候は `climate-productivity-s2` が v2 の世界で確かめる | `climate-productivity-s2` |
| cross-river-growth | 4→2 | seed 42：橋（66年）の後に対岸に家が建つ（120年〜）／対岸の探索が全探索と一致（100年の世界） | v5 の完全な状態の固定値・旧い世界の更新 | — |
| irrigation-production | 5→1 | 選択待ちで用水が進まない | A3 の寿命・D2 の文明の保持（試行との一致）・v6 の保存・opt-in・v6 の読み手 | 参照 C |
| irrigation-economic-production | 3→1 | 手動と自動の選択の効果が1回だけ入る（v2 では選択は乱数を引かない：抽選 0） | C2 との一致（試行）・導入の拒否（中間の段階） | `economy-tap` |
| coupled-baseline | 5→3 | 記録した抽選の照合（`boundedRngDraws`、合成）／確定年ごとに1回、RNG が途切れずにつながる／選択待ちは記録しない、選択は抽選なしで1件 | 中立の世界が B と一致・導入と分割（試行） | 参照 A・B・C |
| annual-baseline | 6→2 | 年ごとの読み取りのカーソル（v2 の5つの世界）／不正な入力の拒否 | B との一致・導入の起点・opt-in（試行と中間の段階） | 参照 A・B・C |
| observations | 4→2 | 確定した年と checkpoint が後の進行と v11 で変わらない／選択待ちの保存 | v0.5 の移行の2件（旧い保存） | `browser/observations` |
| terrain-session | 4→3 | 本番のセッションの v11 の往復・非同期の進行・v11 の枠だけに書く | v7 の明示のセッション | `world-save-v11` |
| world-session | 3→2 | 人々の選択は選択待ちの年だけを終え、入力を変えない／UI の進行は次の記録で止まり、選択待ちを越えない | 固定地形の世界の継続・v5 の往復 | `civilization-rule-v2` |
| terrain-production | 5→3 | 地形の本番の規則（terrain-cut-v1 だけ）／承認した地形は Y+1 に1回だけ切り替わる、選択待ちで止まる | v7 からの導入・起点の違い・気候の更新（中間の段階、§28 Q1） | 参照 C |
| civilization-metrics | 8→7 | S1 の7主張（状態の読み手は `validateCivilizationV2State`） | 固定地形の読み手（T2：a2-5） | — |
| generated-scene-review | 5→5 | v2 seed 6・2000年。過去の投影に未来の橋を含めない（建設年で） | 「後の修繕を含めない」（seed 6 は損傷しない。修繕の通行は `generated-bridge-review` が seed 11 で確かめる）・「木が固定」（v2 の植生は記録で変わる。根の規則に替える） | — |
| generated-facility-review | 5→2 | 2000年の合法な配置と出典／HOLD の規則（合成） | 固定地形の engine との比較・試行の分割・選択待ち（それぞれ参照 C、`civilization-rule-v2` の一括と分割、`terrain-production` の選択待ちで確かめる） | 参照 C・D1a-v2 |
| generated-housing-review | 5→3 | replay の単体／3地区の住宅（年ごとの地面の物理で）／v11 が「追跡していない住宅」を含む保存を拒否 | 固定地形の engine との比較・試行の選択待ち | 参照 C |
| generated-civic-review | 3→3 | 各地区の検証（足場を動かすと拒否）／seed 11・400年の自然な civic（出典・旧い敷地） | `legacy-fixed` の既定値の主張（T2：a2-5） | — |
| generated-public-space-review | 5→5 | 各地区の広場／seed 11・3000年の自然な広場（出典、建つ前は無い） | `legacy-fixed` の既定値の主張 | — |
| generated-bridge-review | 6→6 | seed 11・1700年：橋1つ・建設・損傷（1653）・修繕（1661）の過去の通行／v11 と分割／改竄（`validateGeneratedBridgeLedger` を写しに）／記録の境の一括／HOLD の再利用 | なし。放棄（ruined）は seed 1〜42 の 3000年に起きないので、台帳の写しに合成の放棄（1690）を入れて確かめる（統合では未確認） | 参照 C |

### 6.2 a2-2：K′ の箇所

| 試験 | 直したこと |
|---|---|
| architecture-production | 使っていない v8 の書き手の import を削除（比較は既に内容の digest） |
| architecture-release | 「同じ seed の v8 と同じ」と opt-in の3主張を廃（中間の段階の単独の作成を廃するため）。v9 の世界が v9 のまま進み、建築の記録が確定年に追いつき、読み手の再計算と一致することを確かめる。v10 以前を開かないことは宣言した版だけの値で維持（変更なし） |
| civilization-rule-v2 | v10 以下の書き手が拒否する主張を廃。v11 で保存・復元できることは維持 |
| event-policy-d2a | v9 の書き手が拒否する主張を廃。観測の tap が世界を変えないことは維持 |
| helpers/world-save-v11.mjs | 使われていない `saveText`（`encodeWorldSave`）を削除 |
| browser/world-save-v11 | v11 の枠の値を `encodeWorldSaveV11` で作る |
| 地形の試作の試験（Q5） | コードの廃止と一緒に a2-5 で直す |

### 6.3 a2-2：移した試験（ブラウザ）

| 試験 | 数（前→後） | 移したこと | 廃と理由 |
|---|---|---|---|
| browser/environment | 3→3 | 1件目を v11（seed 42・300年）の場面に | — |
| browser/climate-seasons | 1→1 | v11（seed 42・237年）。雪と冬枯れの経路に届くよう、場面は従来どおり landscape-v3・-40度に置き換える | — |
| browser/vegetation | 2→1 | v11（seed 42・0年と300年）で、年・再読み込み・タブをまたいで決定的、生成側のコードを要求しない | 「植生なしの世界と画素が違う」（植生なしの方針は無い）。10,000年の保存は `browser/environment` の 10,000年の試験と同じ確認なので重ねない |
| browser/landscape-detail | 3→1 | 見た目の鍵と画素の量子化・水を塗り替えない・若木の根（v11、seed 42・300年） | 旧い描画（generated-scene-v3/v4）の RGBA 基準値2件と fixture（`environment-v3/v4-static-reference.json`）。旧い世界の描画のためだけにある（§26.1：旧い描画の分岐は残さない） |
| browser/scene-motion | 7→6 | v11（seed 42・1000年と1020年、seed 1・1000年） | 旧い世界（配置の方針 v3、植生の有無）の静止画の RGBA 基準値と fixture（`scene-motion-static-reference-v1.json`）。理由は同上 |
| browser/irrigation-production | 3→3 | v11（seed 42・300年）で用水の状態の列 none→active→active→damaged→abandoned→retired→retired（年 137・138・150・178・218・238・300）／鏡像の地区は seed 1・100年（記録の mirrorX が true） | 壊れた枠の場合の旧い枠の値は、版5を宣言するだけの値に替えた |
| browser/generated-scene-review | 1→1 | v11（seed 6・2000年、seed 1・0年、seed 11・1700年）。壊れた橋の水は seed 11（年 74・75・1653・1660・1661）で、各年の記録の橋の状態と画素が一致することも確かめる | — |

### 6.4 再分類（理由つき）

| 対象 | 変更 | 理由 |
|---|---|---|
| `organic-growth.test`・fixture `generated-progression-reference-v1.json` | M→D | 方針 v1 と v2 の比較だけ。fixture は旧いスクリプト（`audit-generated-longrun`・`benchmark-generated-progression`・`audit-organic-growth`）も読むので、a2-3・a2-4 で一緒に消す |
| `browser/landscape-detail` の RGBA 基準値2件・`browser/scene-motion` の静止画の RGBA 基準値 | M→D | 6.3 のとおり |
| `browser/vegetation` の 10,000年の保存 | M→D（重複） | `browser/environment` と同じ確認 |

### 6.5 試験を移して分かったこと（未解決として残す）

- **場面の層の再利用（scene-motion）**：現行の世界では、`motion-player.ts` の層は年が変わるたびに作り直される。
  - 確かめたこと（事実）：seed 42 の 1000〜1199年の 3地区で、`observation.ground.terrain` は観測ごとに別のオブジェクトだった。player は `this.terrain!==observation.ground.terrain` で層を捨てるので、見た目の鍵が同じ年でも再利用しない。再利用は地形の記録が1つに固定された v5 の世界でだけ起きていた。
  - 影響（推測）：表示は正しいが、年を進めるたびに層を作り直すぶん重くなる。
  - この工程では本番のコードを変えていない（描画の性能の変更は D5-2a-2 の範囲外）。試験は、成り立つ部分（鍵が同じ年は同じ画素、要求した年を表示、建物と植物の変化で鍵が変わる）を確かめ、再利用の主張は外した。扱いは Human の判断に回す。
- **川と海の流れの線（scene-motion）**：現行の世界には用水路があり、その流れ（`canalPath`）は用水路のセルを動かす。用水路は川・海の面ではない。
  - 試験は「川と海の線は見える水だけを変える」主張を保つため、他の動く層と同じく用水路の流れを外して確かめる。
  - 用水路の流れが稼働中の水路の中に収まることは `browser/irrigation-production` が確かめる。
- **静止画の固定の画素**：v2 の世界の静止画には、固定した RGBA の基準値が無い。旧い基準値は旧い世界のものだったので、この工程では作っていない。決定性（同じ入力で同じ画素）は各試験で確かめている。

## 7. a2-4：旧い保存の経路・単独の進行の廃止に伴う試験の変更

### 7.1 消した試験（§3.1 の D）

新しい試験が先にあり（§3.1 の「同じ性質を持つ現行の試験」）、対象のコードをこの工程で消したため、旧い試験を消した。

| 試験 | 消したコード |
|---|---|
| `engine`（9件） | `engine/model`・`simulation`・`world` |
| `irrigation-coupled`（7）・`irrigation-coupled-storage`（8） | `irrigation/coupled-*`（history・owned-internal・progression・storage・wire）、`scene/coupled-scene-v1` |
| `irrigation-economy`（6）・`browser/irrigation-economy`（1） | `irrigation/economy-*`（history・model・progression・storage） |
| `irrigation-history`（8）・`irrigation-reference`（6）・`browser/irrigation-history`（1）・`browser/irrigation-preview`（1） | `irrigation/history-v1`・`progression-v1`・`storage-v1`・`replay-v1`・`preview-v1`・`sources-save-v1` |
| `terrain-trial`（6）・`terrain-trial-origin`（1） | `terrain/terrain-trial-*`（history・owned-internal・progression・storage・wire）、`scene/terrain-trial-scene-v1`・`terrain-revision-scene-v1` |
| `compressed-save-draft-review`（4）・`generated-save-draft-review`（5）・`browser/generated-save-draft-review`（1） | `story/compressed-save-draft-review`・`save-draft-dispatch-review`、`generated-save-draft-review` の `serialize*`・`parse*` |
| `legacy-terrain-save`（5） | `story/legacy-terrain-save`、`scene/legacy-terrain-view` |
| `housing-persistence`（4）・`housing-save`（6） | なし（下の 7.3） |
| `irrigation-economic-production-storage`（6） | `irrigation/economic-production-storage-v1` の `parseEconomicProductionSave`（v7 の封筒） |
| `irrigation-economic-session`（3） | 経済の opt-in と v7 の保存（`world-session` の旧い関数） |
| `organic-growth`（§6.4 で D）・fixture `generated-progression-reference-v1.json` | `createNewWorld` の方針の引数 |

### 7.2 移した・直した試験

| 試験 | 変更 | 性質の保ち方 |
|---|---|---|
| `irrigation-economy-geometry-cache` | 単独の用水の世界を700年進める → v2 の世界（seed 42・700年）の地形の層 | 主張は変えていない（年575の畑が見つかる・`wetCells>0`・各条件での一致）。合格 |
| `economy-receipt-capture`（1件） | 公開の進行に内部の受け取り口を渡せない：単独の用水の世界の進行 → v2 の世界の進行（`advanceCivilizationV2World`） | 拒否されること（`Invalid terrain production advance`）と、受け取り口が呼ばれないことを確かめる（後者を追加） |
| `architecture-change`・`architecture-interaction`・`architecture-production`・`architecture-streetscape`・`architecture-technology` | `introduceArchitectureProduction((await createNewTerrainWorld(s)).review)` → `createCivilizationV2World(s)`。地形の世界は `(await createCivilizationV2World(s)).terrain` | 同じ世界（新しい世界の作成と同じ手順）。地形の層の進行（`advanceTerrainProductionWorld`）は建築の世界の進行が内側で使う現行の処理なので、比較の試験はそのまま使う |
| `architecture-streetscape` | 「v8 の世界には説明が出ない」を外し、題名を「観測地点の説明が出る」に | 中間の種類のセッションを公開しないため（Q1） |
| `architecture-release` | 同期の進行が非同期を求めること、外部の v11 を旧い同期の読み手に渡すと拒否されること、の2つを外した | 同期の進行と旧い総合の読み手（`validateWorldSave` の v5〜v11 の振り分け）を消したため。v11 の読み込みは同じ試験の `openWorldSaveText`・`validateWorldSaveV11` が確かめる |
| `terrain-production-storage` | 旧い総合の読み手で v11 を読む主張を外した。枠の鍵は `save-slot-keys` から読む | 同上（`openWorldSaveText`・`readWorldSaveV11` が確かめる） |
| `world-save-v11` | `decodeWorldSaveText` を `world-save-envelope` から読む（`world-storage` を消したため） | 同じ関数 |
| `world-climate` | `CLIMATE_WORLD_SAVE_KEY` を `save-slot-keys` から読む（v10 の保存を消したため） | 同じ値 |

### 7.3 この工程では消さなかったもの（理由）

- `story/housing-save`・`housing-persistence`（v4 の住宅の保存）：固定地形の旧い世界で現行の規則を確かめる試験（T2、§3.4・§5）が `createHousingCivilization`・`parseHousingSave`・`serializeHousingSave` を使う。§3.2（新しい試験が通ってから旧いものを消す）に従い、T2 を移す a2-5 で扱う。
- `world-save-v11` の `validateWorldSaveV11`：本番の読み込みは `readWorldSaveV11` だが、v11 の公開の検証として試験が使う現行の関数なので維持。

### 7.4 a2-4 の検証（dist を作り直した後）

- 注意（事実）：`tsc` は消したソースの出力を `dist/` から消さない。古い出力が残ると、消したモジュールを読む試験が通ってしまう。a2-4 では `dist/` を消して作り直してから試験した（CI は毎回新しく作る）。
- Node 全件：661件、合格661・失敗0（403秒）。
- ブラウザ（Chromium）：84件、合格78・失敗0・スキップ6（WebKit なし）。消したブラウザ試験4本の分だけ減った。
- 参照C：7世界 ok・失敗0、マージの照合も一致（作業ツリーがきれいな状態）。保存の基準：21/21 PASSED。

## 8. a2-5：固定地形の世界（T2）・試作の比較・残りの宣言

### 8.1 調べて分かったこと（§5 の前提の訂正）

事実：

- §3.4・§5 は、T2 の試験が「現行の規則」（住宅・公共建築・公共空地）を固定地形の世界で確かめている、と書いた。調べ直すと、その一部は誤りだった。
  - `civic-progression`（`proposeCivicConstruction`）・`public-space-progression`（`proposePublicSpaceProgression`）・`housing-progression`（`proposeHousingConstruction`）は、`engine.ts` の land を渡さない v4 の分岐だけが呼んでいた。本番（生成世界）は `generated-civic-review`・`generated-public-space-review`・`generated-housing-review` が建て、これらを呼ばない。
  - 固定地形の描画（`scene/draw.ts` の `drawScene` とその部品、`streetscape`、`civic-approach`、`composeScene`、固定の川の多角形による敷地検査）も本番から届かない（a2-4 後の調査で未到達）。本番の描画は `draw-generated-review` が共有の描画部品（`drawBuildingSprite`・`drawCivicArchitecture`・`drawConfirmedPublicSpaces`・`drawHousingPlotSurface`・`drawResidentialRoofs`）を使う。
- したがって、これらを確かめていた T2 の試験は本番の振る舞いを確かめていなかった。v2 の世界はこの経路を走らないので「v2 の世界へ移す」こともできない。規則ごと消し、試験も消した（§3.2 の条件に従い、本番の対応する性質は下の表の試験が確かめていることを確認した）。
- 共有している部分（`housing-lifecycle`、台帳の読み手 `publicSpacesAt`・`validatePublicSpace`・`validateCivicLedger`・`validateCivicBuilding`、`existingGround`、`settlement-history` の台帳、共有の描画部品）は残し、単体の試験も残した。

### 8.2 消したもの（src）

| 消したもの | 理由 |
|---|---|
| `engine.ts` の land を渡さない v4 の分岐（住宅・公共建築・公共空地の提案、住宅の寿命の追記）と `canBuild` の門 | 本番は land を必ず渡す。land があるときは通らない分岐なので、本番の結果は変わらない |
| `story/civic-progression`・`public-space-progression`・`housing-progression` | 上の分岐だけが使っていた |
| `story/housing-save`（v4 の保存の検証）、`housing-persistence` の `parseHousingSave`・`serializeHousingSave`・`findSavedHousing` と枠の鍵の再輸出 | 本番から未到達（v11 が唯一の保存）。`createHousingCivilization` と型 `HousingSaveState` は生成世界の初期状態が使うので残した |
| `civic-architecture` の `reviewCivicConstruction`・`appendConfirmedCivicConstruction`、`public-space-history` の `reviewPublicSpaceFoundation`・`appendConfirmedPublicSpace(Use)`・`overlapsPublicSpace`・`validatePublicSpaceLedger` | 固定地形の門・追記・v4 の台帳の検証。上の分岐と v4 の保存だけが使っていた |
| `scene/housing-ground` の `findHousingGroundConflicts`・`facilityHousingConflicts`・`facilityCivicConflicts`・`isUnoccupiedGround`（固定の川の多角形） | 固定地形の敷地検査。`existingGround` だけ残した |
| `scene/draw.ts` の `drawScene` と専用の部品、`scene/streetscape`、`scene/civic-approach`、`composition.composeScene` | 固定地形の描画。本番は未到達 |
| `composition.projectSceneComposition` の固定地形の検査の分岐、`projectHousingBlock` の `generated` 引数 | 呼び手は生成世界の地表（`generatedGround`）を必ず渡す。生成世界の分岐の式だけを残した（結果は同じ） |
| `snapshotAt`・`publicSpacesAt`・`validatePublicSpace`・`validateCivicLedger` の `legacy-fixed` 方式と既定値 | 本番の呼び手は全て `'generated-review-only'` を明示していた。方式の引数は必須にし、未知の方式は従来どおり拒否する |
| 地形の試作の比較・ラベル・下見（Q5）：`river-prototype` の `legacyRiverReference`・`riverPrototypeExamples`・`reviewPrototypePlot`・ラベル、`coast` の `coastLabels`・`reviewCoastPlot`、`hill`・`mountain` のラベル、`drawMountainProjection`、`world-prototype` の `compatiblePrototypeVariants`・`displayedPlot`・`displayedPoint`、`draw-world/river/coast-prototype`、`draw-hill-prototype` の描画（`projectHillMiddle` は地形の記録の取り込みが使うので残した）、`engine/rng` の `smooth`・`valueNoise` | Q5。`generateWorldPrototype` と生成が使うものは残した |
| 試験も本番も読まない宣言：`grammar` の `deriveBirthFeatures`・`envelopeVocabulary`、`isOwnedEconomicProductionWorldInternal`、`economicRowsInternal`、`IrrigationEconomyReview`（と専用の型2つ）、`productionEnvironmentStateAt`、`IrrigationReview`（と `IrrigationCheckpoint`）、各規則の `*SettingName` 型5つ、`drawTerrainRevision`、`generatedPlacementSearchMetrics`、`TerrainProductionSave`、`terrainInitialRecord`、`TerrainTrialWorld`、再輸出4つ（`airspace` の `ArchitectureSpec`、`geometry` の型の一括再輸出、`civilization-status-view` の型2つ、`world-save-v11` の `WORLD_SAVE_V11_KEY`・`knownWorldSaveV11`） | 未到達で、試験・スクリプトも読まない |

保存形式・検証の約束（v11）は変えていない（`world-save-v11` は再輸出2つを外しただけ。封筒の `legacy-fixed` の受け入れも変えていない）。

### 8.3 試験の扱い

| 試験 | 扱い | 理由・本番での対応 |
|---|---|---|
| `bridge-history` | v2 の世界（seed 11、2000年：75年に建ち、1653年に損傷、1661年に修繕）へ移した | 橋の建設・損傷・修繕の記録。場面は3種類の出来事が揃う世界として選んだ |
| `h3-housing-lifecycle` 試験5 | v2 の世界（seed 42、750年を2回）と v11 の往復へ移した | 住宅の建設の記録・決定性・保存と再開・過去の観測。試験1〜4（合成）はそのまま |
| `h3-land-use` | 試験6（同じ年の共同体の変更を HOLD でも確定する、`settlement-history`）だけ残した。1〜2（`housing-progression`）・3（`facilityHousingConflicts`）・4（固定地形の自然建設）・5（旧 v3 の規則）は消した | 4 の性質（建設の記録・決定性・再開）は `h3-housing-lifecycle` 試験5 が v2 で確かめる |
| `h4d4a-civic-ledger` | `validateCivicBuilding` と `existingGround` の主張を残した。門・追記・v4 の保存の主張は消した | 生成世界の台帳の検証は `generated-civic-review` |
| `h4d7a-public-space-ledger` | 描画の試験を共有の描画部品 `drawConfirmedPublicSpaces` の直接の呼び出しへ、台帳の試験を `publicSpacesAt` の単体（消した追記関数がこの入力で書いた台帳を、消す前に取り出して直書き）へ移した。門・固定地形の自然史・v4 の保存の主張は消した | 主張（敷地の内側だけに描く・確定記録でだけ変わる・不変属性の改竄を拒否する）は弱めていない。「公共空地以外の描画は変えない」は部品を直接呼ぶので自明になった |
| `h4d4-public-building-site-audit`・`h4d4bc-natural-civic`・`h4d5-civic-site-selection`・`h4d7b-public-space-progression` | 消した | 消した規則（固定地形の公共建築・公共空地）と固定地形の自然史だけを確かめていた。本番は `generated-civic-review`（seed 11 の自然な公共建築）・`generated-public-space-review`（seed 11 の自然な広場） |
| `h4d2-streetscape`・`h4d6-civic-approach`・`housing-ground` | 消した | 消した固定地形の描画・敷地検査だけを確かめていた |
| `scene`・`scene-composition` 試験4・`visual-profile` 試験4・`settlement-history` 試験4 | v2 の世界（seed 42 または 82、同じ seed）と v11 の往復へ移した | 過去の場面が不変・観測が状態を変えない・決定性・座標と建設年の固定（v2 の seed 42 で年500の31件が年1100に全て残ることを確かめ、`assert.ok(now)` を弱めずに残した）・観測年の人口 |
| `scene-composition` 試験1〜3・`housing-history` | `composeScene` の代わりに `projectSceneComposition` を仮の地表で呼ぶ | 投影は地表を運ぶだけで、地表の検査は `generated-ground-review`（`generated-scene-review` が確かめる） |
| `generated-scene-review` | 固定地形の検査との対比（固定の川が生成世界の地表を拒否すること）の2行を外した | 対比の相手を消したため |
| `river-terrain-prototype`・`coast-mountain-world-prototype` | 比較・下見の関数の代わりに、試験の中に同じ手順の補助（系統ごとの最初の seed、初期敷地の地表の検査）を置いた。旧い固定の川との比較の試験と表示の変換の主張は消した。互換表の所属は生成が同じ表から選ぶので同語反復として外し、生成が加える制約（H08 の海岸）を直接確かめる | Q5 |
| `hill-terrain-prototype`・`coast-mountain-world-prototype` の乱数の試験 | land を渡さない engine から、v2 の世界（1年ずつ、各年の前に試作を作る）と一括の比較へ移した | §4 の表の hill の行のとおり |
| ブラウザ `h1-housing-visual`・`h4a-four-stages`・`h4b-facility-visibility`・`h4c-natural-history`・`h4d3-symbolic-architecture`・`h4d4c-natural-civic`・`h4d6-civic-footfall`・`h4d7a-public-space`・`h4d7b-natural-public-space`・`history-composition`・`visual-profile` | 消した | 消した固定地形の描画（`drawScene`）の画像の試験。本番の描画は `generated-scene-review`・`structure-order`・`landscape-detail`・`flora-scene`・`climate-seasons`・`irrigation-production` などが生成世界の場面で確かめる |
| ブラウザ `h2c-housing-canvas` | 使っていない import を外しただけ | 既に v11 の世界（D5-2a） |
| ブラウザ `h4d1-building-silhouettes` | そのまま | 共有の描画部品 `drawBuildingSprite` の単体 |

### 8.4 消さずに残したもの（理由）

- **land を渡さない `engine.step`（年の核）**：§5 は消すと書いたが、残した。
  - 理由：本番の年の核（決定・指標・人口・経済・集落の台帳）と同じコードを、land の取っ手（配置・地表・用水の経済）なしで走らせる。`story`・`civilization-metrics`・`civilization-status-view`・`regional-economy`・`indicator-support-d4a`・`population-d4b`・`memory-d4c4`・`terrain-record`・`generated-facility-review`、ブラウザ `h2b-save-load`（旧 v3 の保存を拒否する値を作る）の10本が、規則の単体を合成に近い入力で確かめるのに使っている（Q4 の「単体は合成の入力」）。
  - 固定地形の世界の固有の部分（v4 の自然建設の分岐・`canBuild`）は消したので、land なしで残るのは年の核だけ。
  - land を必須にすると、この10本を v2 の世界へ書き換えることになり、単体の入力（任意の状態から1年を進める、など）を作れなくなる。大きい改修を避ける方針とも合わない。
  - 未確認：land なしの核と land ありの核が、land の取っ手以外で同じ振る舞いをすることは、参照 A/B/C（land あり）と上の単体の試験（land なし）を合わせて間接に確かめているだけ。直接の比較の試験はない。
- **`createHousingCivilization`**：生成世界の初期状態（`generated-facility-batch-internal`）が使う。
- **調査で未到達のまま残る 57 の宣言**：全て次のどちらか。
  - 試験・スクリプトが読む補助：`parseTerrainRecord` などの地形の記録の読み書き、`*Metrics`、`institutionLives`、`REOCCUPY`、`SUSPENDED_EVENTS` など、`advance`・`clone`・`civilizationEventKindsInternal`、`irrigationContextAt`、`roofCatalog`・`formAxes`、`proposeTerrainCut`、`renderFloraLayer`・`structureGroundLines`、`drawRuin`（と内側の `hex`・`mix`・`weather`・`RUBBLE`・`ruinHash`）、`drawFauna` などの描画の単体、`smoothedSuitability`、`validateWorldSaveV11`、`housingTargetOfRoofPart`、`CIVILIZATION_RULE_V2_REVIEW_NAME` と試験が読む再輸出。
  - 規則の識別子・上限・表（`*_ID`、`*_RULE_ID`、`environmentLimits`、`vegetationLimits`、`STAGE_AGES`、`SEASON_PHASES`）：実行時には読まれない。ただし §4 は ID を変えないことを求めるので、規則の正本の宣言として残した（消しても出力は変わらないが、仕様の定数を消す判断はこの工程の範囲を越えると判断した）。

### 8.5 a2-5 の検証（dist を作り直した後）

- `tsc`（`--noEmit`）・build：通過。
- Node 全件：630件、合格630・失敗0（473秒）。a2-4 の 661件から、消した試験の分だけ減り、移した試験の分だけ増えた。
- ブラウザ（Chromium）：72件、合格65・失敗1・スキップ6（WebKit なし）。失敗の1件は `h4d1-building-silhouettes` 試験2で、動的 import で `composeScene` を読んでいた（静的な検索で見落とした）。`projectSceneComposition` へ直した後、そのファイルは2件とも合格。全件の再実行は a2-6 で行う。
- 参照C：4分割で7世界 ok・失敗0、マージの照合も一致（`d8e7b17a…`、作業ツリーがきれいな状態）。
- 読み手の分離（`reader-isolation-d5-2a`）：Node 全件に含まれ合格。
- 調査：src 215ファイル（a2-4 後 224）、未到達の宣言 57（a2-4 後 147）。残りの理由は §8.4。
- 未実行（a2-6 で行う）：参照 A/B の全件、D1a-v2、保存の基準 21/21、ブラウザの全件の再実行。
