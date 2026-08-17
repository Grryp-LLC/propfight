# Ambient hero video

Drop a calming, loopable nature video here — waves, a forest canopy,
mountains, a river — and the landing hero will play it automatically
(muted, looping, inline) behind the headline:

- `nature-loop.mp4`  (H.264, required)
- `nature-loop.webm` (optional, served first when present)

Recommendations:
- 10–30 second seamless loop, 1080p, no audio track
- Keep it under ~8 MB (compress with `ffmpeg -crf 28`)
- Muted/soft footage works best under the white text scrim

Free sources with commercial-use licenses: pexels.com/videos,
coverr.co, mixkit.co. Until a file is present, the site shows an
animated layered-wave illustration instead, so nothing breaks.
