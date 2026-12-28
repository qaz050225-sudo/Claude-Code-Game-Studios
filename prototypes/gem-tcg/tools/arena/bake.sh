#!/usr/bin/env bash
# PROTOTYPE - NOT FOR PRODUCTION
# 전장 6곳과 풍경 6장을 미리 그린다. 먼저 이 폴더에서 npm i three@0.186.1 esbuild@0.28.2, 그리고 playwright와 python numpy, scipy, pillow가 필요하다.
# 재료(모형과 재질)는 저장소에 없다. assets/provenance.yaml에 적힌 CC0 파일을 받아 MATERIALS 폴더에 둔다. 없는 파일은 실행할 때 '없음'으로 나온다.
# 사용: MATERIALS=폴더 bash bake.sh   (그래픽 카드 없이 4코어에서 약 40분) → python3 pack.py
cd "$(dirname "$0")"; mkdir -p out
job(){ n=$1; s=$2; v=$3; node run.mjs "$n" "$s" 20 6 $v | tail -1; python3 post.py "$n${v:+_pano}"; rm -f "out/$n${v:+_pano}.f32"; }; export -f job
{ for n in hanok paris azure fleet sakura apadana; do echo "$n 1.5"; echo "$n 1.0667 pano"; done; } | xargs -P2 -L1 bash -c 'job "$@"' _
