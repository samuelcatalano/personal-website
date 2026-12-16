"""Bake the PT-BR cues with Piper Cadu. Pass the .onnx path, with .onnx.json beside it."""

import argparse
import json
import re
import subprocess
import tempfile
import wave
from pathlib import Path

from piper_tts import PiperVoice


ROOT = Path(__file__).resolve().parents[2]
MONTHS = dict(zip(
    "jan fev mar abr mai jun jul ago set out nov dez".split(),
    "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split(),
))


def pronunciation(text):
    text = re.sub(r"\b(N?)83\b", lambda match: "ene oitenta e três" if match[1] else "oitenta e três", text)
    return re.sub(r"\b([a-z]{3}) (\d{4})\b", lambda match: (
        f"{MONTHS[match[1]]} de {match[2]}" if match[1] in MONTHS else match[0]
    ), text)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model", type=Path)
    args = parser.parse_args()
    lines = json.loads(subprocess.check_output([
        "node", "--input-type=module", "-e",
        "import { announcementLines } from './js/announcement-lines.js'; console.log(JSON.stringify(announcementLines.pt));",
    ], cwd=ROOT))
    voice = PiperVoice.load(args.model)
    destination = ROOT / "assets/audio/cadu"
    destination.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as work:
        for cue, text in lines.items():
            wav = Path(work) / f"{cue}.wav"
            with wave.open(str(wav), "wb") as output:
                voice.synthesize_wav(pronunciation(text), output)
            subprocess.run([
                "ffmpeg", "-v", "error", "-y", "-i", str(wav), "-af", "loudnorm=I=-19:TP=-2:LRA=7",
                "-ar", "24000", "-ac", "1", "-b:a", "64k", str(destination / f"{cue}.mp3"),
            ], check=True)
    print(f"Baked {len(lines)} Cadu announcements.")


if __name__ == "__main__":
    main()
