"""Generate original, deterministic PCM samples for the website's local demo.
Run: python3 scripts/generate-preview-samples.py. No third-party recordings.
"""
import math
import random
import struct
import wave
from pathlib import Path

RATE = 22050
ROOT = Path(__file__).resolve().parent.parent / "public/demo-audio"
ROOT.mkdir(exist_ok=True)
rng = random.Random(42)
for name, duration in [("kick", .45), ("snare", .25), ("hat", .12), ("bass", 1.8), ("keys", 2.0)]:
    pcm = []
    phase = 0
    previous = 0
    for i in range(int(duration * RATE)):
        t = i / RATE
        attack = min(1, t / .004)
        if name == "kick":
            phase += 2 * math.pi * (48 + 120 * math.exp(-t * 35)) / RATE
            value = math.sin(phase) * math.exp(-t * 13)
        elif name in ("snare", "hat"):
            noise = rng.uniform(-1, 1)
            high = noise - previous
            previous = noise
            value = (high * .3 + (math.sin(2 * math.pi * 185 * t) * .3 if name == "snare" else 0)) * math.exp(-t * (22 if name == "snare" else 55))
        else:
            f = 65.406 if name == "bass" else 261.626
            value = sum(math.sin(2 * math.pi * f * h * t) * w for h, w in [(1, .65), (2, .18), (3, .08), (4, .03)]) * math.exp(-t * (2.8 if name == "bass" else 2.1))
        tail = min(1, (duration - t) / .025)
        pcm.append(struct.pack("<h", round(max(-1, min(1, value * attack * tail * .8)) * 32767)))
    with wave.open(str(ROOT / f"{name}.wav"), "wb") as out:
        out.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
        out.writeframes(b"".join(pcm))
