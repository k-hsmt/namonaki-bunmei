# Issue #164 の検証用試作（D5-3b-1、本番ではない）

段6＝最小形（案 B1／A′）の試作。本番の `src/` には入れていない。CI もこの試験を実行しない。
詳細は `docs/issue40-d5-3b-design.md` を参照。

- `a-prime.patch`：`src/architecture/grammar-v1.ts` への差分。
- `issue164-prototype.test.mjs`：試作の単体試験（9 件）。パッチを当てていない dist と比べる。

手順（別の作業ツリーで行う）：

```
git worktree add --detach <P> HEAD && cd <P> && ln -s <repo>/node_modules
git apply <repo>/prototypes/issue164/a-prime.patch && npm run build
cp <repo>/prototypes/issue164/issue164-prototype.test.mjs tests/
UNPATCHED=<repo（build 済み）> node --test tests/issue164-prototype.test.mjs
```

旧モデル（タグ `issue40-d4-final`）に同じパッチを当てて 4828 年を越える確認：

```
OLD=<タグ＋パッチの build 済み作業ツリー> node scripts/prototype-issue164-continue.mjs
OLD=<同上> node scripts/prototype-issue164-save.mjs
```
