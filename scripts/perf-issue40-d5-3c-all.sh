#!/usr/bin/env bash
# Issue #40 D5-3c-0/1: every measurement of docs/issue40-d5-3c-performance-inventory.md, one after another (concurrency 1;
# nothing else should run on the machine). Saves come from scripts/perf-issue40-d5-3c-saves.mjs (artifacts/issue40-d5-3c/saves).
#   (3-9900: a late world that can still advance; at year 10000 the step button does nothing, so step/autoplay are measured there.)
# Prototype variants (P1/P2/P5 and combinations) are built into $VARIANTS (a scratch directory) by prototypes/d5-3c/make-variant.mjs.
#   VARIANTS=<dir> bash scripts/perf-issue40-d5-3c-all.sh [step ...]     steps: node text render browser slow proto callers transfer
set -u
A=artifacts/issue40-d5-3c;SV=$A/saves;V=${VARIANTS:?set VARIANTS to a scratch directory}
steps=${*:-node text render browser slow proto callers transfer}
log(){ echo "== $(date -u +%H:%M:%S) $*" >&2; }
for s in $steps; do case $s in
 node) log node3; PROFILE=10000 REPS=5 node --expose-gc scripts/perf-issue40-d5-3c-node.mjs 3
       log node4; REPS=3 node --expose-gc scripts/perf-issue40-d5-3c-node.mjs 4;;
 text) log text; PROFILE=3-10000 REPS=10 node --expose-gc scripts/perf-issue40-d5-3c-text.mjs 3-1000=$SV/3-1000.txt 3-3000=$SV/3-3000.txt 3-5000=$SV/3-5000.txt 3-10000=$SV/3-10000.txt 4-3000=$SV/4-3000.txt 4-10000=$SV/4-10000.txt;;
 render) log render; LAST=12 REPS=5 node scripts/perf-issue40-d5-3c-render.mjs 3-1000=$SV/3-1000.txt 3-10000=$SV/3-10000.txt 4-10000=$SV/4-10000.txt;;
 browser) log browser; MODE=normal REPS=10 PROFILE=1 MEMORY=1 node scripts/perf-issue40-d5-3c-browser.mjs 3-1000=$SV/3-1000.txt 3-3000=$SV/3-3000.txt 3-5000=$SV/3-5000.txt 3-10000=$SV/3-10000.txt@320-89 3-9900=$SV/3-9900.txt 4-10000=$SV/4-10000.txt pending=tests/fixtures/issue40-d5-2c-v11/seed3-pending.txt;;
 slow) log slow; for m in throttle4 mobile; do MODE=$m REPS=3 node scripts/perf-issue40-d5-3c-browser.mjs 3-3000=$SV/3-3000.txt 3-10000=$SV/3-10000.txt@320-89 3-9900=$SV/3-9900.txt; done;;
 proto) log proto; for v in P1 P2 P5 P1P2 P1P2P5; do node prototypes/d5-3c/make-variant.mjs $V/dist-$v $v; done
        node prototypes/d5-3c/compare-raster.mjs $SV/3-1000.txt $SV/4-1000.txt
        node prototypes/d5-3c/compare-e1.mjs $SV/3-3000.txt $SV/3-10000.txt $SV/4-10000.txt
        REPS=2 node prototypes/d5-3c/compare-save.mjs 3 base=dist P1=$V/dist-P1 P2=$V/dist-P2 P1P2=$V/dist-P1P2 P5=$V/dist-P5 P1P2P5=$V/dist-P1P2P5 -- $SV/3-1000.txt $SV/3-10000.txt;;
 callers) log callers; node scripts/perf-issue40-d5-3c-callers.mjs $SV/3-1000.txt open; node scripts/perf-issue40-d5-3c-callers.mjs $SV/3-10000.txt open; node scripts/perf-issue40-d5-3c-callers.mjs $SV/3-1000.txt checked
        node scripts/perf-issue40-d5-3c-calls.mjs 3 1000;;
 transfer) log transfer; REPS=10 node scripts/perf-issue40-d5-3c-transfer.mjs 3-1000=$SV/3-1000.txt 3-10000=$SV/3-10000.txt;;
 *) echo "unknown step $s" >&2; exit 2;;
esac; done
log done
