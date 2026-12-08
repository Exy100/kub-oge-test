#!/bin/sh
# Render both flight lengths solely from the glider recording used on the meadow.
# Requires FFmpeg with the rubberband filter.
set -eu
cd "$(dirname "$0")/../assets/audio"
ffmpeg -nostdin -v error -y -i marya-gravity-pulse.mp3 -filter_complex '
  [0:a]asplit=3[a][b][c];
  [a]atrim=end=5.15[boarding];
  [b]atrim=start=4.82,asetpts=PTS-STARTPTS,
     rubberband=tempo=0.48:channels=together,atrim=end=4.71[climb];
  [c]atrim=start=0.35,asetpts=PTS-STARTPTS[landing];
  [boarding][climb]acrossfade=d=0.33:c1=qsin:c2=qsin[aloft];
  [aloft][landing]acrossfade=d=0.58:c1=qsin:c2=qsin,asplit[full][short];
  [short]apad=pad_dur=0.3,rubberband=tempo=2:channels=together,atrim=end=8.3[reduced]
' -map '[full]' -c:a libmp3lame -q:a 2 marya-gravity-pulse-transit.mp3 \
  -map '[reduced]' -c:a libmp3lame -q:a 2 marya-gravity-pulse-transit-short.mp3
