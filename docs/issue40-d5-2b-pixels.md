# Issue #40 D5-2b-0：v2 の景観の固定の画素の回帰基準

方針の出典：`docs/issue40-d5-design.md` §30.1 Q2・§30.3。作業ブランチ `claude/sleepy-fermat-48txbm`。

- スクリプト：`scripts/audit-issue40-d5-2b-pixels.mjs`
- 基準：`tests/fixtures/issue40-d5-2b-pixels.json`（45,588 バイト）
- 基準の値：`sha256 de4f7cc673465af301b7cb03ff2f685c554a09c04a8cb0d253b72a38196b1af8`。条件と全場面のハッシュの digest。
- 記録したコミット：`3d85c08`。src・scripts に未コミットの変更は無い（`dirty:false`）。
- 構造を確かめる試験：`tests/pixels-reference-d5-2b.test.mjs`
  - 基準の構造。
  - 自動では更新されないこと：照合は書かない、CI は記録しない、参照 A・B・C を書かない。

この基準は現行の v2 の描画を固定するものです。旧い景観との同一性も、作品としての最終の承認も意味しません（§30.3）。参照 A・B・C と D1a-v2 とは独立に管理し、それらは読むだけです（C は世界の一覧として読む）。

## 1. 描く経路（本番と同じ）

1. 世界：参照 C の 7世界（各バイオームの調整用の1番目）。`createCivilizationV2World(seed)` → `advanceCivilizationV2World(world, 3000, 'automatic')` を一度に進める。参照 C の c1 と同じ進め方で、選択は人々が行う。
2. 開き方：Node で v11 のファイル（`prepareWorldSaveV11`）を作り、ページで本番の読み手で開く。読み手は `openWorldSaveText` → `restoreWorldSaveV11` → `architectureProductionSession`。保存・復帰の経路も通る。
3. 描画：場面ごとに3枚。
   - `still`：`drawWorldSession(canvas, session, year, site)`。止めた表示・動きを減らす設定・「調べる」・比べる表示が使う静止画。
   - `motion0`・`motion2.5`：`drawSceneMotion(canvas, prepareSceneMotion(observation, worldStructurePainter(session)), 秒)`。0 秒と 2.5 秒で、`SceneMotionPlayer` が描くものと同じ。
4. 比較の値：キャンバスそのものの画素の SHA-256。`getImageData(0,0,320,180).data`（RGBA、行の順）を使う。
   - PNG の圧縮・メタデータは比較に入らない。
   - キャンバスは 320×180 で、CSS の拡大とデバイススケールの影響を受けない（`deviceScaleFactor:1`）。

## 2. 固定した条件

| 条件 | 値 |
|---|---|
| seed | 参照 C の 7つ（3・11・23・6・1・18・4） |
| 進行・選択 | 3000年を `'automatic'` で一度に（選択は人々） |
| 観測年・地点 | 基本の規則（§3）。地点は river-bank・hill-side・coast-inlet |
| 観測窓 | 320×180 のキャンバスの画素 |
| 季節 | 観測年の位相（floor(年/25) mod 4）。季節の移り変わりの重ね描き（再生中だけ）は使わない |
| アニメーション | `motion` は 0 秒と 2.5 秒で固定。`still` は静止画 |
| 描画の設定 | 世界の painter（植物・季節・動物・誕生の様式）を本番と同じく使う |
| ブラウザ | Chromium 158.0.8127.36（HeadlessChrome、`/opt/pw-browsers/chromium-1243`） |
| Playwright・Node | Playwright 1.62.1、Node v22.23.5 |
| 実行環境 | linux x64、この作業用コンテナ（4コア） |
| フォント | 景観は文字を描かない（文字を含むのは画面の他の部分だけ） |

照合はブラウザと Playwright の版の違いを `environmentDiffers` として示します。WebKit に同じ RGBA は求めません（D5-3c・D5-4）。

## 3. 場面の選び方と一覧

**基本の場面（63）**
- 世界 i（C の順）、時期 m（0 初期、1 形成期、2 長期）の観測年 ＝ [0, 1000, 2900][m] ＋ 25·((i+m) mod 4)。地点は3つとも。
- 25年のずらしで、各世界の3つの時期が別の季節の位相になり、4つの位相が全体に散らばります（位相 0：15、1：15、2：18、3：15 場面）。
- 「初期」の年 0〜75 にも、生成の時点で住宅が1〜6棟あります。建物の無い景観は、どの世界・年にもありませんでした（§3.1）。

**補い**
- 基本の場面に無い性質を、確定した歴史の走査（0〜3000年を 25年ごと、3地点）から最も早い場面で補う規則です。
- 結果：基本の場面が「建物の無い景観」以外の全ての性質を含んだので、補った場面は 0 です。
- 「建物の無い景観」は走査でも見つかりませんでした（`supplements: noStructures found:false`）。
- 基本以外の場面を作るために、世界に何かを書き込むことはしていません。

### 3.1 性質ごとの場面の数（63 場面中）

| 性質 | 場面 | 性質 | 場面 |
|---|---|---|---|
| 住宅 | 63 | 用水路（稼働中） | 9 |
| 動物 | 63 | 地形の工事（hill-side） | 14 |
| 畑 | 57 | 損傷した建物 | 2 |
| 橋 | 12 | 廃墟 | 11 |
| 公共建築 | 4 | 雪 | 24 |
| 公共空地 | 11 | 建物なし | 0（どこにも無い） |

**場面の性質としては判定していないもの（未確認）**
- **再建**：建て直した建物を見分ける印を使っていない。
- **植生の成長**：各地点の3つの時期で植物の段階が変わることは画素に入っているが、性質として数えていない。
- **自然回帰**：廃墟の上の植物は描画に入るが、性質として数えていない。
- **火**：§5 の試みで、63 場面のうち 2 場面だけにあると分かった。

### 3.2 一覧

`still` の先頭 16 桁を示します。3枚の全桁は基準のファイルにあります。189 枚のハッシュのうち、相異なるものは 188 です（desert-1-y0-s1 の1場面で `still` と `motion0` が同じ画素。動く要素が0秒の時点で静止画と同じ位置にあるためと推測。確かめていない）。

| 場面 | seed | 年 | 地点 | 時期 | 季節 | 建物 | 見える性質 | still（先頭16桁） |
|---|---|---|---|---|---|---|---|---|
| desert-1-y0-s0 | 3 | 0 | river-bank | 初期 | 0 | 1 | 住宅・動物 | `731dd35b6a507263` |
| desert-1-y1025-s0 | 3 | 1025 | river-bank | 形成期 | 1 | 11 | 住宅・橋・畑・廃墟・動物 | `b40d1af9ce3247db` |
| desert-1-y2950-s0 | 3 | 2950 | river-bank | 長期 | 2 | 11 | 住宅・橋・畑・廃墟・動物 | `30d539ae90cd74c8` |
| desert-1-y0-s1 | 3 | 0 | hill-side | 初期 | 0 | 1 | 住宅・動物 | `756e5f76a0b2ec8b` |
| desert-1-y1025-s1 | 3 | 1025 | hill-side | 形成期 | 1 | 9 | 住宅・畑・地形の工事・廃墟・動物 | `960068d4348c3d33` |
| desert-1-y2950-s1 | 3 | 2950 | hill-side | 長期 | 2 | 9 | 住宅・畑・地形の工事・廃墟・動物 | `dfeb1fdeed5dab95` |
| desert-1-y0-s2 | 3 | 0 | coast-inlet | 初期 | 0 | 1 | 住宅・動物 | `7e5d1ac5a91b9ddd` |
| desert-1-y1025-s2 | 3 | 1025 | coast-inlet | 形成期 | 1 | 10 | 住宅・畑・廃墟・動物 | `4845afad77459d8a` |
| desert-1-y2950-s2 | 3 | 2950 | coast-inlet | 長期 | 2 | 10 | 住宅・畑・動物 | `ffc997d84defef5b` |
| steppe-1-y25-s0 | 11 | 25 | river-bank | 初期 | 1 | 4 | 住宅・畑・動物 | `e7a59927a2dbcec5` |
| steppe-1-y1050-s0 | 11 | 1050 | river-bank | 形成期 | 2 | 12 | 住宅・公共建築・公共空地・橋・畑・動物・雪 | `53ae22db87def501` |
| steppe-1-y2975-s0 | 11 | 2975 | river-bank | 長期 | 3 | 12 | 住宅・公共建築・公共空地・橋・畑・動物・雪 | `d2005d507d6c33d4` |
| steppe-1-y25-s1 | 11 | 25 | hill-side | 初期 | 1 | 3 | 住宅・畑・動物 | `0c7cb45b6ab72040` |
| steppe-1-y1050-s1 | 11 | 1050 | hill-side | 形成期 | 2 | 10 | 住宅・畑・地形の工事・動物・雪 | `a30a547dca919e8e` |
| steppe-1-y2975-s1 | 11 | 2975 | hill-side | 長期 | 3 | 10 | 住宅・畑・地形の工事・動物・雪 | `3595ffe37976065a` |
| steppe-1-y25-s2 | 11 | 25 | coast-inlet | 初期 | 1 | 3 | 住宅・畑・動物 | `0bc9d7ccd6cb989e` |
| steppe-1-y1050-s2 | 11 | 1050 | coast-inlet | 形成期 | 2 | 10 | 住宅・畑・動物・雪 | `0837ca8817e05dcb` |
| steppe-1-y2975-s2 | 11 | 2975 | coast-inlet | 長期 | 3 | 10 | 住宅・畑・廃墟・動物・雪 | `016c527d320970c4` |
| grassland-1-y50-s0 | 23 | 50 | river-bank | 初期 | 2 | 5 | 住宅・畑・動物 | `70e4b2cef6dfe750` |
| grassland-1-y1075-s0 | 23 | 1075 | river-bank | 形成期 | 3 | 7 | 住宅・公共空地・畑・用水路・動物 | `6dbe34e141c9e0a6` |
| grassland-1-y2900-s0 | 23 | 2900 | river-bank | 長期 | 0 | 7 | 住宅・公共空地・畑・用水路・動物 | `4f8663a9b0d60fcc` |
| grassland-1-y50-s1 | 23 | 50 | hill-side | 初期 | 2 | 3 | 住宅・畑・動物 | `8baa88d558b5cc22` |
| grassland-1-y1075-s1 | 23 | 1075 | hill-side | 形成期 | 3 | 10 | 住宅・畑・地形の工事・動物 | `adfd90496d2276ec` |
| grassland-1-y2900-s1 | 23 | 2900 | hill-side | 長期 | 0 | 10 | 住宅・畑・地形の工事・動物 | `953d1040e29ab01b` |
| grassland-1-y50-s2 | 23 | 50 | coast-inlet | 初期 | 2 | 2 | 住宅・畑・動物 | `57a7c9248bba63bc` |
| grassland-1-y1075-s2 | 23 | 1075 | coast-inlet | 形成期 | 3 | 10 | 住宅・畑・動物 | `ec303297b3230461` |
| grassland-1-y2900-s2 | 23 | 2900 | coast-inlet | 長期 | 0 | 10 | 住宅・畑・廃墟・動物 | `847fdf2c38ca0dbd` |
| temperate_forest-1-y75-s0 | 6 | 75 | river-bank | 初期 | 3 | 6 | 住宅・畑・用水路・動物・雪 | `012ed8c6154f890f` |
| temperate_forest-1-y1000-s0 | 6 | 1000 | river-bank | 形成期 | 0 | 11 | 住宅・公共空地・橋・畑・用水路・損傷・動物 | `35052853367e1da9` |
| temperate_forest-1-y2925-s0 | 6 | 2925 | river-bank | 長期 | 1 | 11 | 住宅・公共空地・橋・畑・用水路・損傷・動物 | `a6dee5566e2f4e69` |
| temperate_forest-1-y75-s1 | 6 | 75 | hill-side | 初期 | 3 | 3 | 住宅・畑・動物・雪 | `8b905dce1631d984` |
| temperate_forest-1-y1000-s1 | 6 | 1000 | hill-side | 形成期 | 0 | 8 | 住宅・畑・地形の工事・動物 | `3779f7dff089bdca` |
| temperate_forest-1-y2925-s1 | 6 | 2925 | hill-side | 長期 | 1 | 8 | 住宅・畑・地形の工事・動物 | `195147663a772df7` |
| temperate_forest-1-y75-s2 | 6 | 75 | coast-inlet | 初期 | 3 | 3 | 住宅・畑・動物・雪 | `129be3fa7c666c0d` |
| temperate_forest-1-y1000-s2 | 6 | 1000 | coast-inlet | 形成期 | 0 | 10 | 住宅・畑・動物 | `e8f06509d982928e` |
| temperate_forest-1-y2925-s2 | 6 | 2925 | coast-inlet | 長期 | 1 | 10 | 住宅・畑・廃墟・動物 | `1ae3bf62107e2c75` |
| tropical_rainforest-1-y0-s0 | 1 | 0 | river-bank | 初期 | 0 | 1 | 住宅・動物 | `5363c6493dda2609` |
| tropical_rainforest-1-y1025-s0 | 1 | 1025 | river-bank | 形成期 | 1 | 12 | 住宅・公共建築・橋・畑・用水路・廃墟・動物 | `0c29bac36cae7944` |
| tropical_rainforest-1-y2950-s0 | 1 | 2950 | river-bank | 長期 | 2 | 12 | 住宅・公共建築・公共空地・橋・畑・用水路・廃墟・動物 | `cd822b356c9f144c` |
| tropical_rainforest-1-y0-s1 | 1 | 0 | hill-side | 初期 | 0 | 1 | 住宅・動物 | `26bbebb591c1dc8f` |
| tropical_rainforest-1-y1025-s1 | 1 | 1025 | hill-side | 形成期 | 1 | 10 | 住宅・畑・地形の工事・動物 | `a10414203d05ddf1` |
| tropical_rainforest-1-y2950-s1 | 1 | 2950 | hill-side | 長期 | 2 | 10 | 住宅・畑・地形の工事・動物 | `d692f82e868db4e6` |
| tropical_rainforest-1-y0-s2 | 1 | 0 | coast-inlet | 初期 | 0 | 1 | 住宅・動物 | `e88c8acb9881201d` |
| tropical_rainforest-1-y1025-s2 | 1 | 1025 | coast-inlet | 形成期 | 1 | 10 | 住宅・畑・動物 | `184563a008e5837d` |
| tropical_rainforest-1-y2950-s2 | 1 | 2950 | coast-inlet | 長期 | 2 | 10 | 住宅・畑・動物 | `88a3bd3768f89efd` |
| boreal_forest-1-y25-s0 | 18 | 25 | river-bank | 初期 | 1 | 4 | 住宅・畑・動物 | `9170810441a29f55` |
| boreal_forest-1-y1050-s0 | 18 | 1050 | river-bank | 形成期 | 2 | 11 | 住宅・公共空地・橋・畑・用水路・動物・雪 | `daa65e8b167b116f` |
| boreal_forest-1-y2975-s0 | 18 | 2975 | river-bank | 長期 | 3 | 11 | 住宅・公共空地・橋・畑・用水路・動物・雪 | `c23bf715837aa7a0` |
| boreal_forest-1-y25-s1 | 18 | 25 | hill-side | 初期 | 1 | 3 | 住宅・畑・動物 | `68e01790f61fe8d7` |
| boreal_forest-1-y1050-s1 | 18 | 1050 | hill-side | 形成期 | 2 | 10 | 住宅・畑・地形の工事・動物・雪 | `c4424213d055bb3a` |
| boreal_forest-1-y2975-s1 | 18 | 2975 | hill-side | 長期 | 3 | 10 | 住宅・畑・地形の工事・動物・雪 | `a804b3fcb7701c88` |
| boreal_forest-1-y25-s2 | 18 | 25 | coast-inlet | 初期 | 1 | 2 | 住宅・畑・動物 | `649802083a586715` |
| boreal_forest-1-y1050-s2 | 18 | 1050 | coast-inlet | 形成期 | 2 | 10 | 住宅・畑・動物・雪 | `7744a568eaa605d5` |
| boreal_forest-1-y2975-s2 | 18 | 2975 | coast-inlet | 長期 | 3 | 10 | 住宅・畑・動物・雪 | `55b22eb2830313f9` |
| tundra-1-y50-s0 | 4 | 50 | river-bank | 初期 | 2 | 4 | 住宅・畑・動物・雪 | `26f881a055a038b9` |
| tundra-1-y1075-s0 | 4 | 1075 | river-bank | 形成期 | 3 | 11 | 住宅・公共空地・橋・畑・動物・雪 | `e119ca807b425738` |
| tundra-1-y2900-s0 | 4 | 2900 | river-bank | 長期 | 0 | 11 | 住宅・公共空地・橋・畑・動物・雪 | `d8fcb039643ca06c` |
| tundra-1-y50-s1 | 4 | 50 | hill-side | 初期 | 2 | 3 | 住宅・畑・動物・雪 | `0b4da13ea86eb46d` |
| tundra-1-y1075-s1 | 4 | 1075 | hill-side | 形成期 | 3 | 8 | 住宅・畑・地形の工事・廃墟・動物・雪 | `57ab7098445e82e8` |
| tundra-1-y2900-s1 | 4 | 2900 | hill-side | 長期 | 0 | 9 | 住宅・畑・地形の工事・動物・雪 | `5d668940f45d30be` |
| tundra-1-y50-s2 | 4 | 50 | coast-inlet | 初期 | 2 | 2 | 住宅・畑・動物・雪 | `72b6758828c77150` |
| tundra-1-y1075-s2 | 4 | 1075 | coast-inlet | 形成期 | 3 | 10 | 住宅・畑・動物・雪 | `d885822e24900b56` |
| tundra-1-y2900-s2 | 4 | 2900 | coast-inlet | 長期 | 0 | 10 | 住宅・畑・動物・雪 | `920cf22daee76e3a` |

## 4. 作成・照合の方法

ビルドの後（`npm run build`）、Chromium を `CHROMIUM_PATH` で与えて実行する。

```
# 1. 場面を選ぶ（何も描かない）
MODE=select PIXELS_SHARD=i/7 node scripts/audit-issue40-d5-2b-pixels.mjs   # i=0..6
MODE=select PIXELS_MERGE=7 node scripts/audit-issue40-d5-2b-pixels.mjs
# 2. 描いて記録する（手で実行するだけ。試験・CI は実行しない）
MODE=record PIXELS_SHARD=i/7 node scripts/audit-issue40-d5-2b-pixels.mjs
MODE=record PIXELS_MERGE=7 node scripts/audit-issue40-d5-2b-pixels.mjs
cp artifacts/issue40-d5-2b-pixels/record/merged.json tests/fixtures/issue40-d5-2b-pixels.json   # 人が確かめてから
# 3. 照合する（通常の使い方。基準は書かない）
MODE=check PIXELS_SHARD=i/7 node scripts/audit-issue40-d5-2b-pixels.mjs     # または PIXELS_SHARD=0/1 で一度に
MODE=check PIXELS_MERGE=7 node scripts/audit-issue40-d5-2b-pixels.mjs
# 目視用：PNG を書き（record は常に、check は PIXELS_PNG=1 で）、ギャラリーを作る
MODE=gallery node scripts/audit-issue40-d5-2b-pixels.mjs                     # artifacts/issue40-d5-2b-pixels/gallery.html
```

- 照合の失敗は、場面・世界・seed・年・地点・枠（still／motion0／motion2.5）と期待値・実際の値の先頭を出し、終了コード 1。
- 照合はブラウザ・Playwright の版が基準と違えば `environmentDiffers` に出す（失敗とは数えない。差があれば、不一致が環境のせいか実装のせいかを分けて調べる手がかり）。
- 書き出し先は `PIXELS_OUT`（既定 `artifacts/issue40-d5-2b-pixels`、Git の外）だけ。基準ファイルと参照 A・B・C を書く処理はスクリプトに無い（`tests/pixels-reference-d5-2b.test.mjs` で確かめる）。
- PNG とギャラリーはリポジトリに入れない（約 3.0MB、126 枚。同じコマンドでいつでも作り直せる。比較はハッシュで行う）。

## 5. 検証（事実）

| # | 確かめたこと | 結果 |
|---|---|---|
| 1 | 同じ条件で独立に2回描いて一致 | 各枠を同じ実行の中で新しいキャンバス・新しい観測から2回描いて全 189 枚一致。さらに別々の実行（record 2回・check 3回、ブラウザも別に起動）で全て同じ基準の値 `de4f7cc6…` |
| 2 | 基準に対して照合で全場面一致 | check：63 場面・189 枚、失敗 0（7 シャード、`dist` を作り直した後も一致） |
| 3a | 1 画素の変化を検出 | `PIXELS_PERTURB=temperate_forest-1-y1000-s2:motion2.5`（その枠の左上の1画素の赤を1だけ変える）→ その1枚だけ不一致、場面・年・地点・枠を表示、終了コード 1 |
| 3b | 描画のコードの変化を検出 | `dist/scene/draw-generated-review.js` の火の色を `#e6bc72`→`#e6bc73`（青を1だけ）に変えて照合 → 火のある 2 場面（temperate_forest-1 の 1000年・2925年の川辺）の 3 枚ずつ、計 6 枚だけ不一致。`dist` を作り直して元に戻し、再び全て一致 |
| 4 | 観測の前後で状態・乱数・記録が変わらない | 各世界で、描く前と全場面を描いた後の世界の JSON の SHA-256 が一致（7/7、`unchanged:true`）。世界の JSON は状態・乱数・年代記・台帳を含む |
| 5 | 既存の参照を更新しない | スクリプトは `tests/fixtures/issue40-d5-reference/C.json` を読むだけ。書き出しは `PIXELS_OUT` の下だけ（試験で確かめる）。参照 A・B・C・D1a-v2 のファイルは変わっていない（`git status` で確かめた） |
| 6 | 時間と容量 | 下の表 |

**補足（事実）**：ページで開いた世界の JSON のハッシュ（`pageWorld`）は、Node で作った世界のハッシュ（`nodeWorld`）と一致しません。
- 同じ差は Node の中で v11 に書いて読み戻しても出ます（seed 1・200年で確かめた）。
- 差は `terrain.review.diagnostics` だけでした。v11 が保存しない診断の値で、§28.3 で保存の比較から外すと決めた唯一の項目です。
- 照合は `pageWorld` を基準と比べます。

### 5.1 時間と容量（この作業用コンテナ、4コア）

| 実行 | 時間 |
|---|---|
| 1世界（単独）：世界の作成と3000年の進行 | 約 7 秒 |
| 1世界（単独）：ページで v11 を開く | 約 5 秒 |
| 1世界（単独）：9 場面×3 枚×2 回を描く | 約 7.5〜8.5 秒 |
| 1世界（単独）の合計（ブラウザの起動を除く） | 約 21〜23 秒 |
| 7世界を 1 プロセスで順に照合（`PIXELS_SHARD=0/1`） | 137 秒（壁時計 138 秒。同時に別の調査を動かしていたので、単独ならもう少し短いと推測） |
| 7世界を 7 シャード同時（4コア） | 壁時計 55〜58 秒 |
| select（走査を含む）7 シャード同時 | 壁時計 58 秒（走査：1世界 363 観測、約 10 秒） |

| 容量 | 値 |
|---|---|
| 基準ファイル（Git に入る） | 45,588 バイト |
| PNG（Git に入れない） | 126 枚・約 3.0MB |
| ギャラリーの HTML（PNG を埋め込み、Git に入れない） | 約 3.8MB |

## 6. 通常 CI への組み込み（提案。この工程では CI を変えていない）

- **提案**：通常 CI に `pixels` ジョブを1つ加える。
  - 中身：Chromium だけ、`MODE=check PIXELS_SHARD=0/1` で全 63 場面。見込みは install・build・Chromium の取得を含めて約 5 分、タイムアウトは 15 分（推測。CI のランナーでは測っていない）。
  - 1 プロセスで約 2.3 分なのでシャードには分けない。
  - 照合だけで、記録・更新はしない（`ci-workflow-guard` の検査に加える）。
- **注意（推測）**：基準は、この環境の Chromium 158.0.8127.36・Playwright 1.62.1 で作りました。
  - CI のランナーで取得する Chromium（`npx playwright install chromium`）の版や、描画の下位の層（Skia のソフトウェア描画など）が違うと、実装の変化が無くても画素が違う可能性があります。
  - 対策の案は2つです。
    - (a) CI の最初の実行で一致するかを確かめ、違えば CI の環境で基準を作り直す。その時は差のある場面の画像を Human に示す。
    - (b) Playwright の版を固定して同じブラウザを使う。
  - どちらにするかは Human の判断です。GitHub Actions では未確認です。
- WebKit は対象にしない（同じ RGBA を求めない。§30.3）。

## 7. 確かめていないこと・限界

- **描画の環境**：GitHub Actions のランナー・別の OS・別の Chromium で同じ画素になるかは確かめていない（§6）。
- **景観以外の部分**：「調べる」の輪郭の重ね描き（別のキャンバス）・比べる表示の枠・季節の移り変わりの重ね描き・画面の他の部分（文字・パネル）は含まない。比べる表示の各面は `drawWorldSession` で、静止画と同じ関数。
- **画面上の見え方**：CSS の拡大・スマートフォンのデバイススケールでの画面上の見え方は比べていない。比べるのはキャンバスそのものの画素。
- **場面の範囲**：限られた場面だけ。§5 の 3b のとおり、まれな要素（火）は 2 場面にしか無い。まれな要素だけを変えると、多くの場面は一致したままになる。
- **建物の無い景観**：基準に無い（生成の時点で建物があるため。§3）。
- **動く表示**：0 秒と 2.5 秒の2時点だけ。他の時刻の動き（波・煙・動物の動き）の全てを固定してはいない。
