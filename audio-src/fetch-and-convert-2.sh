#!/usr/bin/env bash
# Batch 2: downloads the takes in download-urls-2.tsv (<key>_<take> TAB url) into batch2/,
# keeps the LOUDEST take of each key (ElevenLabs sometimes returns near-silent takes),
# and writes web-ready mono mp3s to ../src/audio/<key>.mp3. Prints key, chosen take, peak, duration, size.
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; raw="$here/batch2"; out="$here/../src/audio"; mkdir -p "$raw" "$out"
while IFS=$'\t' read -r name url; do
  [ -n "$name" ] || continue
  f="$raw/$name.mp3"; [ -s "$f" ] || curl -sS -f -o "$f" "$url" || echo "FAIL download $name"
done < "$here/download-urls-2.tsv"
peak() { ffmpeg -v info -i "$1" -af volumedetect -f null - 2>&1 | sed -n 's/.*max_volume: \([-0-9.]*\) dB.*/\1/p'; }
cap() { case "$1" in swing*|hit*) echo 0.6;; clang*) echo 0.8;; die_goblin*|grab|dash|throw) echo 1.0;; magic*|roar) echo 2.0;; die_boss) echo 2.5;; over) echo 3.0;; *) echo 1.5;; esac; }
for key in $(cut -f1 "$here/download-urls-2.tsv" | sed 's/_[a-z]$//' | sort -u); do
  best=""; bp=-999
  for f in "$raw/${key}"_?.mp3; do [ -s "$f" ] || continue; p=$(peak "$f"); p=${p:--999}
    if awk "BEGIN{exit !($p > $bp)}"; then bp=$p; best=$f; fi; done
  [ -n "$best" ] || { echo "MISSING $key"; continue; }
  max=$(cap "$key"); st=$(awk "BEGIN{printf \"%.2f\", $max-0.05}")
  ffmpeg -v error -y -i "$best" -ac 1 -af "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-14:TP=-1:LRA=11,atrim=0:${max},afade=t=out:st=${st}:d=0.05" \
    -ar 44100 -c:a libmp3lame -b:a 64k "$out/$key.mp3" || { echo "FAIL convert $key"; continue; }
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$out/$key.mp3")
  printf '%-14s take %s  source peak %6s dB  %5.2fs %6d B\n' "$key" "$(basename "$best" .mp3 | sed 's/.*_//')" "$bp" "$d" "$(stat -c %s "$out/$key.mp3")"
done
du -ch "$out"/*.mp3 | tail -1
