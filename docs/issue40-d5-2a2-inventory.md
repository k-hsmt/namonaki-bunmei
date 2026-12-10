# Issue #40 D5-2a-2 旧い実装・検証の経路の対応表（調査、実装の前）

設計は [issue40-d5-design.md §27](issue40-d5-design.md)。この表は §27.2 の調査の結果で、**まだ何も消していない**。

- 事実の出所：`scripts/survey-issue40-d5-2a2-legacy.mjs`（宣言の単位の到達。方法はスクリプトの冒頭）、Node の V8 の被覆（参照 C の check を1シャードで実行：7世界・3000年・失敗 0。現行の試験 5 本：E1・D3e・読み手の隔離・v11 の保存・civilization-rule-v2、33 件合格。本番の保存の基準の監査は被覆つきでは1時間の上限で止まり、使っていない）、ブラウザの被覆（`scripts/survey-issue40-d5-2a-coverage.mjs`、seed 42・1200年）、`.github/workflows/ci.yml`、各ファイルの冒頭の説明と import。
- 「届く」は静的な参照（TypeScript の checker で解決した宣言の単位）。「動いた」は上の被覆の実行で1回以上呼ばれたこと。**被覆は実行したことの証拠で、実行しない経路が無いことの証拠ではない**（1世界・1200年のブラウザ、7世界の参照 C だけ）。
- 対応の記号：**廃**＝廃止（現行のツリーから消す）、**維**＝維持、**移**＝現行の入口へ移行、**履**＝過去の Git の履歴へ退避（現行のツリーから消し、§27.6 の記録を残す）、**分**＝ファイルは残し、旧い部分だけを消す。
- 「要読」＝ファイル単位では対応を決めたが、実装のときに試験の主張（assert）ごとに対応を作る（§27.4）。

## 1. 起点（何を現行とみなしたか）

| 起点 | 根拠 |
|---|---|
| `src/main.ts`・`src/music-entry.ts` の全文 | 本番の画面 |
| `story/association-e1.ts`・`story/episode-phases-d3e-review.ts` の公開の名前 | E1（D5-2b で使うと決まっている） |
| `scripts/audit-issue40-d5-reference.mjs`・`audit-issue40-d1a-v2.mjs`・`audit-issue40-d5-3a-save.mjs` とその補助が使う名前 | 固定した参照 A・B・C、D1a-v2、本番の保存の基準 |

試験は起点にしていない（試験が現行かどうかが分類の対象のため）。結果：宣言 2,402 のうち、実行時に届く 1,856、型だけで届く 206、どこからも届かない 340。

## 2. モジュール

### 2.1 どの起点からも届かないモジュール（36）

| 対象 | 宣言の数 | 使う試験 | 使うスクリプト | 現在の責務 | 現行との関係 | 対応 | 根拠・影響 |
|---|---|---|---|---|---|---|---|
| `engine/model.ts`・`engine/simulation.ts`・`engine/world.ts` | 15・11・4 | `engine.test` | 0 | 物語の前の、4文明の格子の模擬（最初の版） | 不要 | 廃 | 本番・現行の試験・監査から届かない。`engine.test` も一緒に消す |
| `irrigation/coupled-*`（history・owned-internal・progression・storage・wire）、`scene/coupled-scene-v1.ts` | 10・4・7・3・3・1 | `irrigation-coupled*`・`irrigation-economic-production` | 6 | 用水と経済の結合の比較の試行（C1/C2、v6 の前） | 不要 | 廃 | 試行は採用の判断が済み、本番の経済は `economic-production-*` |
| `irrigation/economy-*`（history・model・progression・storage） | 17・2・9・3 | `irrigation-economy`・`browser/irrigation-economy` | 2 | 経済の観測の試行（B） | 不要 | 廃 | 同上 |
| `irrigation/history-v1`・`progression-v1`・`storage-v1`・`replay-v1`・`preview-v1`・`sources-save-v1` | 9・7・3・4・3・1 | `irrigation-history`・`irrigation-production`・`irrigation-reference`・browser 3 本 | 5 | 用水の試行（A2）とその保存・プレビュー | 不要 | 廃 | 本番の用水は `production-*-v1`。`sources-save-v1` は D5-2a で v5/v6 の保存の復元から分けたもので、`history-v1`・`replay-v1` だけが使う |
| `scene/legacy-terrain-view.ts` | 3 | `legacy-terrain-save` | 2 | 固定地形の旧い世界の表示 | 不要 | 廃 | 旧い世界の形式 |
| `scene/terrain-revision-scene-v1.ts`・`scene/terrain-trial-scene-v1.ts`、`terrain/terrain-trial-*`（history・owned-internal・progression・storage・wire） | 1・2・2・8・5・3・3 | `terrain-trial*`・`terrain-production`・browser 2 本 | 6 | 地形の工事の試行（D4）と比較の表示 | 不要 | 廃 | 本番は `terrain-production-*`。`terrain-trial-origin-internal`・`terrain-trial-types-v1` は型だけで届く（§2.2） |
| `story/compressed-save-draft-review.ts`・`story/save-draft-dispatch-review.ts` | 7・6 | `compressed-save-draft-review`・`generated-save-draft-review`・browser 1 本、`civilization-metrics`（1か所） | 1 | v5 の保存の下書きの圧縮・枠の振り分け | 不要 | 廃 | v5 の保存の形式 |
| `story/world-storage.ts` | 3 | 17 | 41 | v5〜v10 の保存の符号化・復号（`encodeWorldSave`・`decodeWorldSave`） | 不要 | 廃 | v11 は `world-save-envelope` を使う。試験・スクリプトの利用は §3・§4 で移行・廃止 |
| `terrain/draw-coast-prototype.ts`・`draw-river-prototype.ts`・`draw-world-prototype.ts` | 2・2・1 | 0 | 2 | 地形の試作の比較画像（#31） | 不要 | 廃（スクリプトと一緒に履） | 地形の生成（`world-prototype` の `generateWorldPrototype`）とは別 |
| `terrain/terrain-production-history-v1.ts`・`terrain-production-storage-v1.ts` | 2・2 | 3 | 6 | v8 の保存の検証・復元・書き出し | 不要 | 廃 | v8 は D5-3a で読み書きを止めた（`TERRAIN_PRODUCTION_SAVE_UNAVAILABLE` を含む） |
| `terrain/terrain-cut-policy-v1.ts` | 1 | 0 | 0 | 地形の切土の方針の定数 | 不要（要確認） | 廃 | 利用者が無い。実装で `tsc` が通ることで確かめる |

### 2.2 型だけで届くもの

| 対象 | 対応 |
|---|---|
| `irrigation/coupled-origin-v1.ts`、`terrain/terrain-trial-origin-internal.ts`、`terrain/terrain-trial-types-v1.ts` の `TerrainTrialWorld` | 型の参照元（旧い世界の種類の合併型など）を消した後に不要になる。分（参照元とともに消す） |

### 2.3 現行のファイルに混ざっている旧い部分（分）

静的に届かない宣言と、届くが現行の実行で動かない宣言。どちらも「旧い世界の種類・旧い保存・旧い操作」に属するものを挙げる。

| ファイル | 旧い部分（宣言） | 現行に残る部分 | 根拠 |
|---|---|---|---|
| `story/world-session.ts` | `restoreWorldSession`・`saveWorldSession`・`prepareWorldSessionSave`、opt-in の6つ（`improveWorldGrowth`・`improveWorldEnvironment`・`slowWorldClimate`・`enableWorldIrrigation`・`enableWorldEconomicCoupling`・`enableWorldTerrainDevelopment`）、同期の `advanceWorldSession`・`chooseWorldSession`、`advanceWorldSessionAsync`・`chooseWorldSessionAsync` の建築以外の分岐 | 建築の世界の進行・選択 | 本番は建築のセッションだけを持つ。静的に届かない、または被覆で動かない |
| `story/world-view.ts` | `WorldSession` の合併型のうち `legacy-fixed` と、年を進める対象としての baseline・economic・terrain のセッション。`observeGeneratedWorldSession` の建築以外 | 建築のセッション、観測・描画・年代記 | 下の注 1 |
| `story/world-save.ts` | `worldSaveMode`・`generatedWorld`・`parseWorldSaveAsync`・`migrateOldWorld`・`parseWorldSave`・`serializeWorldSave`、`validateWorldSave` の v5〜v10 の分岐、`promoteLegacy`、旧い枠の鍵の再輸出 | `validateWorldSave` のうち v11 と、経済の起点を v6 として作り直す部分（`production-origin-v6.ts`） | §23.4・Q5。v6 の作り直しは維持（§26.1） |
| `climate/climate-world-v1.ts` | `prepareClimateWorldSave`・`validateClimateWorldSave`・`restoreClimateWorldSave`・`OutdatedWorldSaveError`・`knownClimateWorldPacket`（v10 の保存） | 世界の気候（v11 が使う） | v10 は開かない |
| `architecture/production-v1.ts` | `prepareArchitectureSave`・`validateArchitectureSave`・`restoreArchitectureSave`・`knownArchitecturePacket`・`sameLedger`（v9 の保存） | 建築の世界の作成・進行・選択・所有 | v9 は開かない |
| `story/legacy-terrain-save.ts` | 移行・下書き・保存（`migrateLegacySave` ほか 9） | `validateLegacySaveDraft` のうち v11 の検証が使う部分（被覆で動かない。要確認） | §23.4 |
| `story/housing-save.ts`・`story/housing-persistence.ts` | v4 の住宅の保存（`prepareHousingSave`・`validateHousingSave`・`parseHousingSave`・`serializeHousingSave`・`findSavedHousing`）、`engine.ts` の `migrateCivilization` の旧い版の分岐 | 住宅の履歴の検証（`housing-history-review.ts`） | `housing-save` の関数は現行の実行で動かない |
| `story/generated-save-draft-review.ts` | `serializeGeneratedSaveDraft`・`parseGeneratedSaveDraft` | 部品の読み手（v11 の検証が使う） | §23.4 |
| `story/new-world.ts` | `createNewWorld` の `policy`（v1・v2）・`vegetation`・`environment` の引数 | `createNewWorld`→…→`createNewArchitectureWorld` の連鎖（現行の世界の作成） | 下の注 2 |
| 各層の進行（`irrigation/production-progression-v1`・`economic-production-progression-v1`・`terrain/terrain-production-progression-v1`・`environment/progression-v1`・`annual-baseline-internal`・`generated-*-batch-internal`・`generated-*-review`） | その層を単独の世界として進める・選ぶ関数（`advanceEconomicProductionWorld`・`chooseEconomicProductionWorld`・`advanceGeneratedBridgeReview`・`advanceGeneratedFacilityReview`・`advanceGeneratedHousingReview`・`advanceGeneratedCivicReview`・`advanceGeneratedPublicSpaceReview`・`advanceAnnualBaseline` など）、opt-in（`slowProductionClimate`・`improve*`/`slow*`）、`relaxEnvironment`・`advanceEnvironment` | 各層の導入（`introduce*`）と、建築の世界の進行が内側で呼ぶ年ごとの処理 | 注 2。参照 C の 3000年でも動かない |
| `scene/economic-production-scene-v1.ts`・`scene/draw.ts` の `drawScene` ほか | 単独の経済の世界の場面、固定地形の旧い場面の描画 | 生成された世界の描画（`draw-generated-review`） | 被覆で動かない。描画は画素の参照で確かめる |
| `terrain/*-prototype.ts` | 試作の比較用（`riverPrototypeExamples`・`legacyRiverReference`・`reviewPrototypePlot`・`reviewCoastPlot`・`displayedPlot` ほか） | `generateWorldPrototype` と地形の型（世界の作成が使う） | 静的に届かない |
| 各モジュールの `*_ID` の定数・`*SettingName` の型・`*Metrics` の関数・`clone` など | 試験だけが読む名前 | — | 現行の性質を確かめる試験が読むものは維持。読む試験を消すものは廃 |

注 1（事実）：本番の画面が持つのは建築のセッションだけ。新しい世界の作成（`createNewWorld`→`createNewIrrigatedWorld`→`createNewEconomicWorld`→`createNewTerrainWorld`→`createNewArchitectureWorld`）は、0年の時点で baseline・economic・terrain のセッションを**中間の値として**作る（`createNewWorld` は 0年の観測も行う）。このため、それらの型と 0年の観測は現行に必要で、「その種類の世界を年を進めて使う」処理だけが旧い。

注 2（事実と推測）：建築の世界の進行は、内側の層（地形・経済・用水・生成された世界）の年ごとの処理を呼ぶ。各層の「単独の世界として進める」入口は、参照 C（3000年×7世界）で動かなかった（事実）。単独の入口と内側の処理が同じ関数を共有している部分があるかは、実装で関数ごとに読む（未確認）。

### 2.4 維持するもの（主なもの）

| 対象 | 根拠 |
|---|---|
| `story/production-origin-v6.ts` | 経済の起点を v6 の保存として作り直す（v11 の検証の下位。§26.1 で維持と決定） |
| `story/save-slot-keys.ts`・`production-storage.ts` の `OLD_WORLD_SAVE_KEYS`・`rawSlotFile`・`deleteOldSlots`・`declaredWorldSaveVersion` | 旧い保存の生の書き出しと明示の削除（§26.1 で対象外） |
| `story/civilization-rule-v2.ts` | 試験と監査の入口（現行の生成） |
| `story/association-e1.ts`・`episode-phases-d3e-review.ts` | E1（D5-2b） |
| `engine/rng.ts` の `smooth`・`valueNoise` | 静的に届かない（要確認：消すか、地形の試作の試験とともに消すか） |

## 3. 試験

分類：**K**＝現行の性質を現行の入口で確かめる（維持）、**K′**＝維持するが、旧い補助（`world-storage` など）を使う箇所だけ移す、**M**＝目的は現行にも有効だが、旧い世界の種類・旧い fixture・旧い保存で確かめている（現行の入口へ移す）、**D**＝旧い仕様だけを確かめる（廃）。

### 3.1 廃（D）

| 試験 | 本来の目的 | 根拠 | 同じ性質を持つ現行の試験 |
|---|---|---|---|
| `engine.test` | 最初の版の格子の模擬 | 対象のモジュールを廃 | なし（性質ごと廃止） |
| `irrigation-coupled.test`・`irrigation-coupled-storage.test`・`coupled-comparison-timeline.test` | 結合の試行・保存・比較 | 試行は採否が済んだ | 本番の経済：`irrigation-economic-production`（M）・`economy-tap`・`economy-receipt-capture` |
| `irrigation-economy.test`・`browser/irrigation-economy.test` | 経済の観測の試行（B）・その冷えた読み込み | 同上 | 読み手の非干渉は `reader-isolation-d5-2a`・`browser/environment` |
| `irrigation-history.test`・`irrigation-reference.test`・`browser/irrigation-history.test`・`browser/irrigation-preview.test` | 用水の試行（A2/A3）の履歴・参照値・保存・プレビュー | 同上 | 本番の用水の寿命・幾何：`irrigation-lifecycle`・`irrigation-geometry`・`irrigation-context`（M）・`irrigation-production`（M） |
| `terrain-trial.test`・`terrain-trial-origin.test`・`browser/terrain-trial.test`・`browser/terrain-revision.test` | 地形の工事の試行（D4）と比較の画素 | 同上 | 本番の地形の工事：`terrain-earthwork`・`terrain-revision`・`terrain-production`（M）・参照 A・B・C |
| `compressed-save-draft-review.test`・`generated-save-draft-review.test`・`browser/generated-save-draft-review.test` | v5 の保存の下書き | 形式を廃 | 保存・不正な保存の拒否・生成側なしの読み込み：`world-save-v11`・`browser/world-save-v11`・`reader-isolation-d5-2a`・`browser/environment` |
| `legacy-terrain-save.test` | 固定地形の旧い世界の移行・継続 | 同上 | なし（旧い世界の性質） |
| `housing-persistence.test`・`housing-save.test` | v4 の住宅の保存 | 同上 | 住宅の履歴の不変：`housing-history`・`h3-housing-lifecycle`・`generated-housing-review` |
| `irrigation-economic-production-storage.test` | v7 の封筒 | 同上 | v11：`world-save-v11` |
| `irrigation-economic-session.test` | 経済の opt-in と v7 の保存 | opt-in を廃（§26.1） | なし |
| `landscape-detail.test`（opt-in の部分）・`cross-river-growth.test`（opt-in の部分）・`climate-seasons.test`（opt-in の部分）・`architecture-release.test`（opt-in が何もしないことの部分） | 旧い世界への機能の導入 | 同上 | 機能の採否の比較は履歴に退避。表示の性質は §3.3 |
| `river-terrain-prototype`・`coast-mountain-world-prototype`・`hill-terrain-prototype` の試作の比較用の部分 | 地形の試作の候補・ラベル | 試作の比較 | 地形の生成の決定性の部分は K（同じファイルに残す。要読） |
| `history40-engine-variant.test` | D1b の抽選率の実験用の engine の写し | 使うのは `audit-issue40-d1b`・`d1b-population`・`d4a0`（いずれも §4 の分類 2） | なし |

### 3.2 移す（M）

| 試験 | 保証している性質 | いまの入口（旧い） | 移し先の入口 | 要読 |
|---|---|---|---|---|
| `annual-baseline.test` | 年ごとの読み取りが先読みしない・用水の水源の順序 | baseline の世界・v5 の保存 | v2 の世界（`createCivilizationV2World`）・v11 | 要 |
| `environment.test` | 長い気候と土地利用が文明・乱数・基盤を変えない | baseline の世界・`encodeWorldSave` | v2 の世界・v11 | 要 |
| `vegetation.test` | 植生の成長・生息の上限 | baseline の世界・v5 の保存 | v2 の世界・v11 | 要 |
| `scene-motion.test`・`water-motion.test`（入口が旧い部分） | 動く表示が実在する家と施設を結ぶ | baseline の世界 | v2 の世界 | 要 |
| `irrigation-context.test`・`irrigation-production.test` | 用水の文脈・寿命・生態が文明を変えない | baseline・irrigated の世界 | v2 の世界 | 要 |
| `coupled-baseline.test` | 記録された抽選の照合（`rng-phase-diagnostics`。v11 の検証が使う）が実際の抽選と一致する | baseline・irrigated の世界、結合の試行の監査の入口（`auditBaselineAdvance`） | v2 の世界の記録された抽選（試行の部分は廃） | 要 |
| `irrigation-economic-production.test` | 本番の経済の年ごとの値 | 結合の試行との一致 | v2 の世界の経済の記録（試行との比較は廃） | 要 |
| `observations.test` | 確定した年と記録の点が後の進行と保存の復帰で変わらない | v0.5 の fixture・baseline | v2 の世界・v11（選択待ちの保存・復帰を含む） | 要 |
| `organic-growth.test` | 新しい世界の有機的な成長と、保存・再開で方針が変わらない | baseline・v5 の保存 | v2 の世界・v11 | 要 |
| `world-session.test` | 新しい世界の方針の固定と保存の往復 | baseline・v5 の保存 | v2 の世界・v11 | 要 |
| `terrain-production.test` | 地形の世界が v2 の規則で進む・旧い規則の世界を拒否する | v8 の保存・試行との比較 | v2 の世界（v8 の保存と試行の部分は廃） | 要 |
| `terrain-session.test`（v7/v8 の行） | 古い版の保存を書かない | v7/v8 の書き手 | 書き手ごと廃。性質は `world-save-v11` | 要 |
| `civilization-metrics.test`（下書きの復号・移行の部分）・`civilization-status-view`・`scene`・`story`・`memory-d4c4`・`population-d4b`・`indicator-support-d4a`（`clone` を使う） | 指標の履歴・純粋な表示・場面の不変 | `engine.clone`・旧い保存の補助 | `clone` は試験だけが読む補助として維持するか、`structuredClone` に置き換える | 要 |
| H3・H4 系（`h3-*`・`h4d*`・`housing-*`・`settlement-history`・`scene-composition`・`visual-profile`・`regional-economy`・`bridge-history`）と、それらのブラウザの試験（`h1-housing-visual`・`h4*`・`history-composition`・`visual-profile`） | 住宅の寿命・公共建築・公共空地・街並みの描画の決定性 | 固定地形の旧い世界（v4 の住宅の保存で fixture を作る）・旧い `engine` の世界 | 下の注 3 | 要 |
| `generated-*-review.test`（bridge・civic・facility・housing・public-space）・`facility-plan-review`・`initial-access-review`・`ground-access-review`・`river-reaches-review`・`terrain-record`・`terrain-earthwork` | 生成された世界の各層の不変・決定性 | `parseTerrainRecord` の fixture（現行の純粋関数）と、各層を単独で進める入口 | 単独の進行の入口（§2.3）を消すなら、建築の世界の進行で同じ性質を確かめる。fixture の読み込みは維持 | 要 |
| `browser/climate-seasons`・`browser/vegetation`・`browser/landscape-detail`・`browser/scene-motion` の旧い保存の部分、`browser/generated-scene-review` | 描画の決定性・生成側なしの読み込み | `encodeWorldSave`・v5 | v11 | 要 |
| `tests/helpers/world-save-v11.mjs`・`browser/world-save-v11.test`・`browser/environment.test` の `encodeWorldSave` | 旧い枠の値を作る（拒否の試験） | `world-storage` | 旧い枠の値は宣言した版だけを持つ値で作る（D5-2a の B2a と同じ方法） | — |

注 3（推測）：H 系の試験の多くは、固定地形の旧い世界（`legacy-fixed`）と v4 の住宅の保存で状況を作り、住宅・公共建築の規則（`housing-lifecycle`・`civic-progression`・`public-space-progression` など、現行の世界でも使う純粋な規則）を確かめている。規則そのものは現行なので、性質は失えない。移し方は2つ：(a) 規則の関数へ直接、合成の入力を与える、(b) v2 の世界の記録から該当する場面を選ぶ。どちらにするかはファイルごとに決める（要読）。

### 3.3 維持（K・K′）

上に無い試験は K（現行の入口だけを使う）。例：`civilization-rule-v2`・`world-save-v11`・`reader-isolation-d5-2a`・E1 と D2〜D4 の規則の試験・`architecture-*`・`flora-*`・`fauna-*`・`season-*`・`ruin-*`・`historical-records`・`local-flora`・`world-climate`・`ci-scope`・ブラウザの試験のうち D5-2a で v11 へ移したもの。`ci-workflow-guard.test` は CI の整理（§5）に合わせて直す（K′）。

## 4. スクリプト（135）

分類（§26.2 の 1〜3）：**1**＝現行の検証に要る（維持・移行）、**2**＝過去の仕様の監査だけ（履）、**3**＝重複・役割を終えた（廃）。「CI」は `.github/workflows/ci.yml` が実行しているもの（98 本）。

| 分類 | スクリプト | 根拠 |
|---|---|---|
| 1 維持 | `audit-issue40-d5-reference`・`audit-issue40-d1a-v2`・`audit-issue40-d5-3a-save`（固定した参照と基準）、`survey-issue40-d5-2a-coverage`・`survey-issue40-d5-2a2-legacy`（調査）、`measure-issue40-d5-3a-save`・`measure-issue40-d5-3a-browser`（D5-3c の計測の起点）、`serve`・`copy-assets`・`ci-scope`（基盤）、`scripts/lib` のうち上が使うもの | 現行の入口だけを使う |
| 1 維持（要実行） | `build-architecture-adaptation-reference`・`calibrate-climate-b1c` | 現行の固定値（建築の地域の参照分布、気候の分類の閾値）の出所。再生成した値が src の値と一致するかを実装で確かめる。一致しなければ 2 |
| 2 履（Issue の受け入れの監査） | `audit-issue29-s1`・`audit-issue36-d4`・`audit-issue37-d4`・`audit-issue38-d3`・`audit-issue39-d5`・`audit-issue47-b2e`・`audit-issue40-d1a`・`audit-issue40-d1b`・`audit-issue40-d1b-load`・`audit-issue40-d1b-population`・`audit-issue40-d2a`・`audit-issue40-d2a-eligibility`・`audit-issue40-d4a0`・`audit-architecture-d2a`・`audit-architecture-d2b`・`audit-architecture-d3`・`audit-climate-distribution`・`benchmark-ruin-d2`・`probe-issue40-d5-3a-save-size` | 各 Issue の受け入れは済み、結果は設計書・artifacts に記録済み。現行の性質は試験と参照 A・B・C・D1a-v2 が確かめる |
| 2 履（Issue のギャラリー・プレビュー） | `preview-architecture`・`preview-plants`・`preview-local-flora`・`preview-biome-scenes`・`preview-season-d1a`・`preview-season-d1c`・`preview-ruin-d1a`・`preview-ruin-d1b`・`preview-fauna-d1a`・`preview-fauna-d1b`・`preview-fauna-d1c`・`preview-hill-terrain`・`preview-river-terrain`・`preview-world-terrain`・`review-architecture-d2c`・`review-architecture-d3`・`review-architecture-d4`・`review-architecture-d5` | Human の見た目の判断のための資料（判断は済み）。D5-4 のギャラリーは現行の入口で作り直す（§9 の計画） |
| 2 履（旧い世界・試行の監査・比較・計測） | `audit-annual-baseline`・`audit-coupled-*`（3）・`audit-cross-river-growth`・`audit-economic-production`・`audit-environment`・`audit-generated-*`（4、`audit-generated-longrun` を含む）・`audit-irrigation-*`（3）・`audit-legacy-terrain-save`・`audit-organic-growth`・`audit-terrain-*`（4）・`audit-vegetation`・`benchmark-*`（ruin-d2 を除く 18）・`check-*`（7）・`evaluate-history`・`evaluate-h3-housing`・`probe-h3-browser-storage`・`review-*`（architecture を除く 30） | v5〜v8 の世界・試行・旧い保存に対する監査。採否と結果は記録済み |
| 3 廃 | `coupled-comparison-timeline`・`coupled-review-page`・`coupled-review-server`・`economic-production-review-page`・`terrain-production-review-page`・`terrain-trial-review-page`・`terrain-trial-layer-renderer`、`scripts/lib` の `confirmed-metrics`・`history40-engine-variant`・`irrigation-controlled`（使うのが分類 2 だけ） | 2 のスクリプトの部品 |

`scripts/lib` のうち維持する試験・スクリプトが使うもの（`architecture-samples`・`biome47-b1b-spec`・`climate-prototype`・`expressive-plant-prototype`・`plant-prototype`・`pixel-raster`・`history40-civilization`・`history40-measures`・`history40-food`・`history40-observation`・`history40-recovery`・`history40-society`・`history40-trade`）は維持。分類 2 へ移るスクリプトだけが使う部分は、実装で関数ごとに確かめて消す。

- `audit-generated-longrun.mjs`（D5-2a で書き換え、未実行）：**2 履**。v5 の自然な世界と v5 の保存の監査で、現行の長期の検証は D1a-v2・参照 A/B（5000年）と D5-4 の 140世界×10000年が担う。維持・移行しないので、実行はしない（§26.2 の「維持・移行するなら実行」に当たらない）。D5-2a での書き換えは履歴に残るが、**書き換えた版は一度も実行していない**ことを §27.6 の記録に書く。
- 分類 2 の各スクリプトの「実行できたコミット」は §27.6 の方法で調べて記録する（未実施。実装の段の作業）。

## 5. CI（`.github/workflows/ci.yml`）

事実：

- 起動は main への push、main・`feat/issue31-*`・`feat/issue34-*` への PR、`workflow_dispatch`。この作業ブランチへの push では起動しない（設定の事実）。このブランチの変更に対する CI の結果は確かめていない（GitHub の実行の記録は見ていない）。
- ジョブは 22（`ci-workflow-guard.test` が数を固定している）。98 本のスクリプトを実行し、そのほとんどが §4 の分類 2・3。
- **現行の回帰（参照 A・B・C、D1a-v2、本番の保存の基準）は CI に入っていない。**
- `visual-browser` のジョブは `npx playwright install --with-deps chromium webkit` で WebKit を入れて `npm run test:browser` を実行する。**GitHub Actions は WebKit の 6 件を実行できる候補**（§26.1 Q2）。

計画（§27.5）：分類 2・3 のジョブを消し、現行の回帰を入れる。どこまで CI で動かすかは Human の判断（§27.8）。

## 6. 付録：届くが現行の実行で動かなかった関数（被覆との照合）

参照 C（7世界・3000年）、現行の試験 5 本、ブラウザの調査（seed 42・1200年、9段）のどれでも呼ばれなかった、実行時に届く関数は 155（62 ファイル）。多くは、1つの世界・限られた年では出ない場面（動物の種類、雪、動く表示を止めた設定での描画、保存の確認の対話など）による。旧い部分と判断したものは §2.3 に挙げた。残りは現行の機能（例：`main.ts` の `download`・`confirmOverwrite`、`ui/save-dialog.ts`）で、ブラウザの試験が動かす。一覧の全体は調査スクリプトの出力（`reachedNotRun`）で再現できる。
