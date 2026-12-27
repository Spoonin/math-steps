# /// script
# requires-python = ">=3.11,<3.14"
# dependencies = ["supertonic==1.3.1", "num2words", "imageio-ffmpeg"]
# ///
"""Озвучивает недостающие фразы: node voice-list.mjs > list.json && uv run make-voice.py list.json [часть всего_частей]
Чтобы переозвучить фразу, удалите её файл из voice/."""
import json, re, subprocess, sys
from pathlib import Path
import imageio_ffmpeg, numpy as np
from num2words import num2words
from supertonic import TTS

VOICE, SPEED, STEPS = 'F1', .9, 12
out = Path(__file__).parent / 'voice'
out.mkdir(exist_ok=True)
items = sorted(json.load(open(sys.argv[1])).items())
part, parts = map(int, sys.argv[2:4]) if len(sys.argv) > 3 else (0, 1)
tts = TTS(intra_op_num_threads=1 if parts > 2 else 2)
style, sr = tts.get_voice_style(voice_name=VOICE), tts.sample_rate

def clean(w):
    """Обрезает тишину по краям и выравнивает громкость."""
    w = np.asarray(w, np.float32).ravel(); n = sr // 100
    e = np.sqrt((w[:len(w) // n * n].reshape(-1, n) ** 2).mean(1)); loud = np.flatnonzero(e > e.max() * .01)
    w = w[max(0, loud[0] - 3) * n:(loud[-1] + 5) * n].copy()
    w *= min(.1 / np.sqrt((e[e > e.max() * .1] ** 2).mean()), .9 / np.abs(w).max())
    w[:n] *= np.linspace(0, 1, n); w[-n:] *= np.linspace(1, 0, n)
    return w

for key, text in items[part::parts]:
    f = out / f'{key}.mp3'
    if f.exists(): continue
    say = re.sub(r'\d+', lambda m: num2words(int(m[0]), lang='pl'), text)
    w = clean(tts.synthesize(say, voice_style=style, lang='pl', total_steps=STEPS, speed=SPEED)[0])
    tmp = f.with_suffix('.tmp')
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-ar', '24000', '-b:a', '48k', '-f', 'mp3', str(tmp)], input=w.tobytes(), check=True)
    tmp.rename(f)
