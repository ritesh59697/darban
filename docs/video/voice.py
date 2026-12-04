"""Narrate each scene in scenes.json with Kokoro-82M (local) and write <OUT_DIR>/audio/<scene>.wav plus
durations.json, which record.mjs uses to hold each scene for its narration.
Settings: voice.json. "pronunciations" maps words to phonemes for the spoken text only.
Every clip is cached by its exact request, silence-trimmed at both ends and resampled.
Adapted from the Sluice demo pipeline.
"""
import hashlib, json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.environ.get("OUT_DIR") or sys.exit("Set OUT_DIR (render.sh does this)")
scenes = json.load(open(os.path.join(HERE, "scenes.json")))["scenes"]
cfg = json.load(open(os.path.join(HERE, "voice.json")))
AUDIO = os.path.join(OUT, "audio")
CACHE = os.path.join(OUT, "voice-cache", "kokoro")
os.makedirs(CACHE, exist_ok=True)
os.makedirs(AUDIO, exist_ok=True)
SR = str(cfg["sampleRate"])


def run(*a): subprocess.run(a, check=True)
def dur(p): return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p]).decode())
def digest(obj): return hashlib.sha256(json.dumps(obj, sort_keys=True).encode()).hexdigest()[:20]


_pipeline = None
def kokoro(text):
    global _pipeline
    k = cfg["kokoro"]
    spoken = text
    for word in sorted(k.get("pronunciations", {}), key=len, reverse=True):
        spoken = re.sub(rf"(?<![\w\[]){re.escape(word)}(?![\w\]])", f"[{word}](/{k['pronunciations'][word]}/)", spoken)
    raw = os.path.join(CACHE, digest([k["repoId"], k["voice"], k["langCode"], k["speed"], spoken]) + ".wav")
    if not os.path.exists(raw):
        import numpy as np, soundfile as sf
        from kokoro import KPipeline
        _pipeline = _pipeline or KPipeline(lang_code=k["langCode"], repo_id=k["repoId"])
        chunks = [a.numpy() for _, _, a in _pipeline(spoken, voice=k["voice"], speed=k["speed"])]
        sf.write(raw + ".part.wav", np.concatenate(chunks), k["nativeRate"]); os.replace(raw + ".part.wav", raw)
        print(f"  voiced: {text[:60]}")
    return raw


durations = {}
for s in scenes:
    raw = kokoro(s["voice"])
    wav = os.path.join(AUDIO, f"{s['id']}.wav")
    trim = f"silenceremove=start_periods=1:start_threshold={cfg['trimThresholdDb']}dB:start_silence=0.02"
    run("ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-af", f"{trim},areverse,{trim},areverse", "-ar", SR, "-ac", "2", wav)
    durations[s["id"]] = dur(wav)
    print(f"{s['id']:10s} {durations[s['id']]:6.2f}s")
json.dump(durations, open(os.path.join(AUDIO, "durations.json"), "w"), indent=2)
print("total voice", round(sum(durations.values()), 1), "s")
