#!/usr/bin/env bash
# Batch 2: downloads the takes in ${1:-download-urls-3.tsv} (<key>_<take> TAB url) into batch2/,
# keeps the LOUDEST take of each key (ElevenLabs sometimes returns near-silent takes),
# and writes web-ready mono mp3s to ../src/audio/<key>.mp3. Prints key, chosen take, peak, duration, size.
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; raw="$here/batch3"; out="$here/../src/audio"; mkdir -p "$raw" "$out"
while IFS=$'\t' read -r name url; do
  [ -n "$name" ] || continue
  f="$raw/$name.mp3"; [ -s "$f" ] || curl -sS -f -o "$f" "$url" || echo "FAIL download $name"
done < "$here/${1:-download-urls-3.tsv}"
peak() { ffmpeg -v info -i "$1" -af volumedetect -f null - 2>&1 | sed -n 's/.*max_volume: \([-0-9.]*\) dB.*/\1/p'; }
cap() { case "$1" in swing*|hit*|step*|ui_move|ui_select|ui_back|coin) echo 0.6;; amb_*) echo 10;; title) echo 40;; door|stage_intro|boss_intro|die_boss) echo 3.0;; clang*) echo 0.8;; die_goblin*|grab|dash|throw) echo 1.0;; magic*|roar) echo 2.0;; die_boss) echo 2.5;; over) echo 3.0;; *) echo 1.5;; esac; }
for key in $(cut -f1 "$here/${1:-download-urls-3.tsv}" | sed 's/_[a-z]$//' | sort -u); do
  best=""; bp=-999
  for f in "$raw/${key}"_?.mp3; do [ -s "$f" ] || continue; p=$(peak "$f"); p=${p:--999}
    if awk "BEGIN{exit !($p > $bp)}"; then bp=$p; best=$f; fi; done
  [ -n "$best" ] || { echo "MISSING $key"; continue; }
  if [ "$key" = title ]; then
    ffmpeg -v error -y -i "$best" -af "loudnorm=I=-16:TP=-1.5:LRA=11" -ar 44100 -c:a libmp3lame -b:a 80k "$out/$key.mp3" || echo "FAIL convert $key"
    printf '%-14s music %5.2fs %7d B\n' "$key" "$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$out/$key.mp3")" "$(stat -c %s "$out/$key.mp3")"; continue
  fi
  case "$key" in amb_*)   # loops: keep the whole clip, no trimming or fade, so the ends still meet
    ffmpeg -v error -y -i "$best" -ac 1 -af "loudnorm=I=-20:TP=-2:LRA=11" -ar 44100 -c:a libmp3lame -b:a 64k "$out/$key.mp3" || echo "FAIL convert $key"
    printf '%-14s loop  %5.2fs %7d B\n' "$key" "$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$out/$key.mp3")" "$(stat -c %s "$out/$key.mp3")"; continue;;
  esac
  max=$(cap "$key"); st=$(awk "BEGIN{printf \"%.2f\", $max-0.05}")
  ffmpeg -v error -y -i "$best" -ac 1 -af "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-14:TP=-1:LRA=11,atrim=0:${max},afade=t=out:st=${st}:d=0.05" \
    -ar 44100 -c:a libmp3lame -b:a 64k "$out/$key.mp3" || { echo "FAIL convert $key"; continue; }
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$out/$key.mp3")
  printf '%-14s take %s  source peak %6s dB  %5.2fs %6d B\n' "$key" "$(basename "$best" .mp3 | sed 's/.*_//')" "$bp" "$d" "$(stat -c %s "$out/$key.mp3")"
done
du -ch "$out"/*.mp3 | tail -1
