# Issue #40 D5-2a-2 a2-3：CI の再構成（通常CI・全回帰）

方針の出典：`docs/issue40-d5-design.md` §28 Q2（Human 判断 B）。作業ブランチ `claude/sleepy-fermat-48txbm`。

## 1. 構成

| 区分 | 起動条件 | 内容 |
|---|---|---|
| 通常CI | `main` への PR（`scope` が `full` と判定したもの）、`main` への push、手動実行（`regression=normal` / `full` のどちらでも） | 型検査とビルド、Node テスト全件、ブラウザテスト（Chromium・WebKit）、参照C（7世界×3000年）、保存基準（21世界） |
| 全回帰 | 手動実行で `regression=full` | 通常CI ＋ 参照A・B（各70世界×5000年）＋ D1a-v2（21世界×1000年） |

- 世界数・比較項目は時間短縮のために削っていない。
- 参照・基準は `MODE=check` のみで照合する。CI は記録（`MODE=record`）も更新もしない（`tests/ci-workflow-guard.test.mjs` で検査）。
- `scripts/ci-scope.mjs` の区分は `docs`（文書だけの変更）と `full` の2つだけ。旧 `prototype` 区分（試作スクリプトの変更だけなら検査を省く）は廃止した。現行の回帰を除外する区分は残していない。
- 退役したジョブ：旧 CI のプロトタイプ専用ジョブと、退役スクリプトを呼ぶ手順のすべて（退役スクリプトの記録は `docs/issue40-d5-2a2-retired-scripts.md`）。

### 1.1 ブラウザの失敗の区別

| 工程 | 失敗した場合の意味 |
|---|---|
| `Fetch browsers (Chromium, WebKit)`（`npx playwright install --with-deps chromium webkit`） | ブラウザの取得失敗（パッケージミラー・ダウンロード）。アプリの失敗ではない |
| `Check that the browsers start`（`scripts/check-browsers-launch.mjs`） | ブラウザの起動失敗。`browser launch failure: …` を出して終了コード1。アプリの失敗ではない |
| `Browser tests (Chromium, WebKit)` | アプリの失敗。ただし起動できないブラウザのテストは `browser launch failure (not an application failure): …` で失敗する |

- `REQUIRED_BROWSERS=chromium,webkit` を CI で設定する。必須ブラウザが起動できないとき、テストはスキップではなく失敗になる。WebKit を実行しなかった CI を成功とは数えない。
- `REQUIRED_BROWSERS` を設定しないローカル実行では従来どおりスキップ（「not run」と表示）。

## 2. 所要時間・タイムアウト・シャード

### 2.1 計測した通常時間（被覆なし）

計測環境：この作業用コンテナ（4コア）。CI ランナー上の時間ではない。

| 検査 | 計測条件 | 結果 | 所要時間 |
|---|---|---|---|
| 参照C 4分割 | 4シャード同時 | 7世界すべて ok、失敗0 | 最長シャード 約9分（2世界：desert-1 340秒 ＋ tropical_rainforest-1 206秒） |
| 保存基準 21世界 | 下の3本と4本同時 | PASSED、失敗0 | 356秒 |
| D1a-v2 21世界 | 同上 | PASSED、失敗0 | 312秒 |
| 参照A 1/8シャード（9世界） | 同上 | 失敗0 | 91秒 |
| 参照B 1/8シャード（9世界） | 同上 | 失敗0 | 95秒 |
| ブラウザテスト全件（Chromium のみ） | 単独 | 88件：合格82・失敗0・スキップ6（WebKit） | 436秒 |
| Node テスト全件 | 単独 | §4 を参照 | §4 を参照 |

- 参照A/Bは1世界あたり約10秒で、参照C（1世界3〜6分）よりずっと軽い。8分割は過剰なので2分割にした（1シャード35世界、約6分の見込み）。
- WebKit のテスト時間はここでは測れていない（WebKit がこの環境にない）。WebKit を要するのは `music` の6件。

### 2.2 設定

CI ランナーはこの環境より遅い可能性があるため、タイムアウトは計測時間のおよそ2〜3倍にした。

| ジョブ | シャード | タイムアウト（分） | 計測時間からの見込み |
|---|---|---|---|
| scope | — | 3 | — |
| node | — | 30 | Node 全件 約10分 ＋ install・build |
| browser | — | 50（取得 15、テスト 30） | Chromium 約7分 ＋ WebKit 未計測 |
| reference-c | 4 | 30 | 最長シャード 約9分 |
| reference-c-merge | — | 10 | 数十秒 |
| save-base | — | 20 | 約6分 |
| reference-ab（全回帰） | A・B 各2 | 20 | 1シャード 約6分 |
| reference-ab-merge（全回帰） | A・B | 10 | 数十秒 |
| d1a-v2（全回帰） | — | 20 | 約5分 |

総時間の見込み（ジョブを並列に実行できる場合の壁時計時間）：通常CI はブラウザか参照Cの長い方で 約10〜15分、全回帰も同程度（並列に余裕がある場合）。ジョブの合計時間（各ジョブに install・build の約2分を足す）：通常CI は node 12＋browser 12＋参照C 4×11＋merge 3＋保存基準 8＋scope 1 で約80分、全回帰はさらに参照A/B 4×8＋merge 2×3＋D1a-v2 7 を足して約125分。どちらも推定で、CI 上では測っていない（WebKit の時間を含まない）。

## 3. 実行状態（「設定済み」と「実行確認済み」を区別）

| 項目 | 状態 |
|---|---|
| workflow の構文（YAML 解析・9ジョブ） | 確認済み（ローカル） |
| `tests/ci-workflow-guard.test.mjs`（経路の検査7件） | 合格（ローカル） |
| `tests/ci-scope.test.mjs`（4件） | 合格（ローカル） |
| 各ジョブのコマンド | ローカルで同じコマンドを実行して合格（§2.1）。WebKit は除く |
| GitHub Actions 上での通常CI | **設定済み・実行未確認**。作業ブランチへの push では起動しない（起動条件は `main` への PR・push と手動実行） |
| GitHub Actions 上での全回帰 | **設定済み・実行未確認** |
| WebKit の取得・起動・テスト | **未実行**。この環境に WebKit がない。D5-3c/D5-4 へ引き継ぐ |

## 4. Node テスト全件

a2-3 の変更後、単独実行（`node --test tests/*.test.mjs`、ビルド後）：775件、合格775・失敗0・スキップ0、494秒。

a2-2 終了時点の 778件から3件減った。内訳：退役スクリプトを import していたテストの削除（`coupled-comparison-timeline`、`history40-engine-variant`、`biome47-b1b` の2件）と、`ci-scope`・`ci-workflow-guard` の書き換えによる増減の合計。削除の理由は `docs/issue40-d5-2a2-retired-scripts.md` §5。

参照C（7世界×3000年）は 4シャードとも全世界 ok・失敗0。ただし、実行中に作業途中のコミット（f4575d0）を作ったため、マージ照合ではシャード間の記録コミットが一致せず、メタデータ上の不一致が2件出た。b5215f0 から f4575d0 の間に `src`・`story`・`package*.json`・`tsconfig.json` の差分はない。作業ツリーがきれいな状態での再照合は a2-6 で行う。

## 5. 手動実行の手順

1. GitHub のリポジトリで **Actions** → 左の **CI** を開く。
2. **Run workflow** を押し、ブランチを選ぶ（workflow のファイルがそのブランチにあること）。
3. `regression` で `normal`（通常CI）か `full`（全回帰）を選び、**Run workflow** を押す。
4. 確認すること：
   - `browser` の `Fetch browsers` / `Check that the browsers start` が失敗したら、取得・起動の失敗としてアプリの失敗と分けて扱う。
   - `reference-c-merge`、（`full` なら）`reference-ab-merge (A)`・`(B)`、`d1a-v2`、`save-base` が成功していること。
   - スキップされたジョブがないこと（`full` では A/B・D1a-v2 を含む全ジョブが走る）。
