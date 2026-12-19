#!/bin/sh
# frames (PNG with alpha) -> transparent WebM (VP9 + alpha; plays in Android WebView / Chrome)
# usage: blender/make_video.sh <frames prefix, e.g. /tmp/rose/a_> <out.webm>
set -e
ffmpeg -y -loglevel error -framerate 30 -i "$1%04d.png" -c:v libvpx-vp9 -pix_fmt yuva420p -b:v 0 -crf 28 -row-mt 1 -auto-alt-ref 0 -deadline good "$2"
ls -la "$2"
