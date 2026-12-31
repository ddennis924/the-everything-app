#!/usr/bin/env bash
# Makes big films in a folder small enough for GitHub, with every frame still in them.
#   bash .github/films.sh <folder>
set -euo pipefail
find "$1" -name '*.mp4' -size +40M | while IFS= read -r film; do
  command -v ffmpeg >/dev/null || { sudo apt-get update -qq; sudo apt-get install -y -qq ffmpeg >/dev/null; }
  ffmpeg -nostdin -v error -i "$film" -vf scale=600:-2 -fps_mode passthrough -c:v libx264 -preset veryfast -crf 27 -an -y "${film%.mp4}-small.mp4"
  mv "${film%.mp4}-small.mp4" "$film"
done
