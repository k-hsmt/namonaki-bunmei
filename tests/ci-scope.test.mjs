import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseCiScope} from '../scripts/ci-scope.mjs';

const cases=[
 ['markdown design', ['docs/issue35-architecture-design.md'],'docs'],
 ['readme', ['README.md'],'docs'],
 ['docs with image', ['docs/issue35-d1-visual-prototype.md','docs/review.png'],'docs'],
 // D5-2a-2 (§28 Q2): the former 'prototype' scope is removed; the architecture samples and their test run the full regression.
 ['architecture samples', ['scripts/lib/architecture-samples.mjs','tests/architecture-prototype.test.mjs'],'full'],
 ['production architecture', ['src/architecture/draw-v1.ts'],'full'],
 ['removed D1 prototype path', ['scripts/lib/architecture-prototype.mjs'],'full'],
 ['architecture samples plus docs', ['scripts/lib/architecture-samples.mjs','docs/issue35-d1-visual-prototype.md'],'full'],
 ['shared raster helper', ['scripts/lib/pixel-raster.mjs'],'full'],
 ['story history', ['src/story/engine.ts'],'full'],
 ['saved world', ['src/story/world-save.ts'],'full'],
 ['scene drawing', ['src/scene/draw.ts'],'full'],
 ['terrain', ['src/terrain/model.ts'],'full'],
 ['environment', ['src/environment/progression-v1.ts'],'full'],
 ['irrigation', ['src/irrigation/progression-v1.ts'],'full'],
 ['reference check script', ['scripts/audit-issue40-d5-reference.mjs'],'full'],
 ['reference fixture', ['tests/fixtures/issue40-d5-reference/C.json'],'full'],
 ['unknown script', ['scripts/new-audit.mjs'],'full'],
 ['other unit tests', ['tests/world-save.test.mjs'],'full'],
 ['GitHub CI changes', ['.github/workflows/ci.yml'],'full'],
 ['Pages changes', ['.github/workflows/pages.yml'],'full'],
 ['package manifests', ['package-lock.json'],'full'],
 ['mixed samples and core', ['scripts/lib/architecture-samples.mjs','src/story/engine.ts'],'full'],
 ['mixed docs and workflow', ['docs/issue35-d1-visual-prototype.md','.github/workflows/ci.yml'],'full'],
 ['mixed docs and shared source', ['README.md','scripts/lib/pixel-raster.mjs'],'full'],
 ['unknown extension under docs', ['docs/executable.mjs'],'full'],
 ['unrecognized top-level file', ['newfile'],'full'],
 ['empty list', [],'full'],
 ['invalid path', ['../README.md'],'full'],
 ['newline in filename', ['docs/file\nbad.md'],'full'],
];
test('PR classifier: only explicitly safe paths lower the scope',()=>{
 for(const [name,files,expected]of cases)assert.equal(chooseCiScope(files),expected,name);
});
test('main push, manual dispatch and PR full override always run full',()=>{
 for(const event of ['push','workflow_dispatch','schedule'])
  assert.equal(chooseCiScope(['docs/issue35-architecture-design.md'],{event}),'full',event);
 assert.equal(chooseCiScope(['scripts/lib/architecture-samples.mjs'],{forceFull:true}),'full','label ci:full');
 assert.equal(chooseCiScope(['docs/readme.md'],{forceFull:true}),'full');
});
test('unknown / malformed changed-path list fails closed',()=>{
 for(const paths of [null,undefined,'docs/abc.md',[null],[3],[{}],[''],['/abs/path'],['docs\\readme.md']])
  assert.equal(chooseCiScope(paths),'full');
});
test('a rename must be treated as both removal and addition, never silently ignored',()=>{
 assert.equal(chooseCiScope(['scripts/lib/architecture-samples.mjs','src/story/world-save.ts']),'full');
});
