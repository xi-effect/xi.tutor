# Unindexed WebM fixture

`lesson-unindexed.webm` contains two seconds of generated video and no user data.
It is intentionally in live mode, without a duration or seek index. Generate it with:

```sh
ffmpeg -f lavfi -i 'testsrc2=size=64x48:rate=5' -t 2 -c:v libvpx -deadline realtime -g 5 -an -map_metadata -1 -f webm -live 1 lesson-unindexed.webm
```

FFmpeg is only needed to regenerate the fixture, not to run the replacement tests.
