#!/usr/bin/env bash
# Pratnalap Font Subsetting Script — Splits Bornomala TTF/WOFF2 into Bengali + Basic Latin WOFF2
# Requires: pip install fonttools brotli
set -euo pipefail

mkdir -p dist-fonts

for WEIGHT in Regular Bold; do
  SRC="Bornomala-${WEIGHT}.woff2"
  echo "Subsetting ${SRC}..."

  # Bengali Unicode block + Punctuation + ZWNJ/ZWJ
  pyftsubset "${SRC}" \
    --unicodes="U+0980-09FF,U+0964-0965,U+200C-200D,U+25CC,U+2013-2014,U+2018-2019,U+201C-201D,U+0020-003F,U+00B7" \
    --flavor=woff2 \
    --layout-features="abvs,akhn,blwf,blwm,blws,cjct,half,haln,init,kern,nukt,pstf,psts,rphf,vatu" \
    --output-file="dist-fonts/Bornomala-${WEIGHT}-bengali.woff2"

  # Basic Latin subset (loaded only when Latin text is present)
  pyftsubset "${SRC}" \
    --unicodes="U+0020-007E,U+00A0-00FF" \
    --flavor=woff2 \
    --output-file="dist-fonts/Bornomala-${WEIGHT}-latin.woff2"
done

echo "Done! Upload dist-fonts/*.woff2 to pratnalap-fonts repo and update @font-face with unicode-range."
