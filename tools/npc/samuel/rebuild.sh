#!/bin/bash
# The closing character's file from the scans on. README.md says how the scans were made and what each script does.
#   SAMUEL_WORK=<working folder> tools/npc/samuel/rebuild.sh face cloth file     (about a minute and a half)
# PYTHON needs numpy, scipy, opencv, pillow and mediapipe. Stages: body, face, cloth, file; each needs what the ones before it left in the folder.
set -euo pipefail
: "${SAMUEL_WORK:?the folder with the photographs and scans, kept out of the repository}"
export SAMUEL_WORK; here="$(cd "$(dirname "$0")" && pwd)"; python="${PYTHON:-python3}"
py() { echo "- $1"; "$python" "$here/$1.py" "${@:2}" 2>/dev/null | tail -1; }
blend() { echo "- $1"; blender -b --factory-startup -P "$here/$1.py" -- "${@:2}" >/dev/null 2>&1; }
for stage in "$@"; do
  case "$stage" in
    body) # skeleton, shirt in both arm positions, trousers, arms
      py hems; py parts; py align_t; py shirt_t; blend donor; py donorfit
      blend retopo "$SAMUEL_WORK/parts.npz" shirt "$SAMUEL_WORK/shirtA-q.npz" quad 10500; blend retopo "$SAMUEL_WORK/parts.npz" legs "$SAMUEL_WORK/legs-q.npz" quad 9000
      py shirt_fit; cp "$SAMUEL_WORK/shirt.npz" "$SAMUEL_WORK/shirt-before-collar.npz"; py head_fit; py head_on; py neck; cp "$SAMUEL_WORK/parts.npz" "$SAMUEL_WORK/parts-neutral.npz"; py arms; py bodycams; py logo ;;
    face) # the smiling portrait on a clean head, neck, loose hairs
      py smilephoto; py matte; py facebuild; py radial; py neckloft; py evenneck; py assemble; py jaw
      py headpaint; cp "$SAMUEL_WORK/head-colour.npz" "$SAMUEL_WORK/head-colour-mix.npz"; py facepaint; py halo ;;
    cloth) # after a change to shirt or trousers unwrap them again first: blender -P unwrap.py -- game.npz game-uv.npz arms.npz
      py clothpaint ;;
    file) py skinpaint; py facefit; py build; py write_glb "$here/../../../assets/npc/samuel/samuel.glb" ;;
    *) echo "unknown stage $stage" >&2; exit 2 ;;
  esac
done
