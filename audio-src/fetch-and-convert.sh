#!/usr/bin/env bash
# Downloads the ElevenLabs takes listed in download-urls.tsv into this folder,
# then writes web-ready copies to ../src/audio/ (take "a" of each sfx by default;
# set PICK_<key>=b to use take b, e.g. PICK_swing=b ./fetch-and-convert.sh).
# Needs network access to elevenlabsusercontent.com. URLs expire 2026-11-24 14:00 UTC;
# after that, re-download from the ElevenLabs flow canvas (generations are kept there).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
out="$here/../src/audio"; mkdir -p "$out"
while IFS=$'\t' read -r name url; do
  f="$here/${name}.mp3"; [[ $name == music_* ]] || f="$here/sfx_${name}.mp3"
  [ -s "$f" ] || curl -sS -f -o "$f" "$url" || echo "FAIL download $name"
done < "$here/download-urls.tsv"

# sfx: mono, trim leading/trailing silence, loudness-normalize, cap length, 64 kbps mono mp3
declare -A MAX=( [swing]=0.45 [jump]=0.45 [land]=0.45 [hit]=0.5 [charge]=2.0 )
for k in swing hit heavy clang boom charge jump land magic pickup die oink go ready; do
  pick_var="PICK_$k"; t="${!pick_var:-a}"; src="$here/sfx_${k}_${t}.mp3"
  [ -s "$src" ] || { echo "MISSING $src"; continue; }
  max="${MAX[$k]:-1.5}"
  ffmpeg -v error -y -i "$src" -ac 1 -af "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,loudnorm=I=-14:TP=-1:LRA=11,atrim=0:${max},afade=t=out:st=$(awk "BEGIN{printf \"%.3f\", $max-0.04}"):d=0.04" \
    -ar 44100 -c:a libmp3lame -b:a 64k "$out/$k.mp3"
done

# music: 80 kbps stereo, light loudness normalize (no trimming; check loop points by ear)
for k in stage boss clear title; do
  src="$here/music_${k}.mp3"; [ -s "$src" ] || continue
  ffmpeg -v error -y -i "$src" -af "loudnorm=I=-16:TP=-1.5:LRA=11" -ar 44100 -c:a libmp3lame -b:a 80k "$out/$k.mp3"
done

for f in "$out"/*.mp3; do
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")
  printf '%-10s %6.2fs %7d bytes\n' "$(basename "$f" .mp3)" "$d" "$(stat -c %s "$f")"
done
du -ch "$out"/{stage,boss,clear,title}.mp3 2>/dev/null | tail -1 | sed 's/^/music total: /'
