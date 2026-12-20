"""One isolated Linux container per action, no host workspace mounted."""
import json
from pathlib import Path
import shutil
import subprocess as sp

IMAGE = "python:3.13-slim-bookworm"


def execute(script, inputs):
    if not shutil.which("docker"):
        raise ValueError("Нужен Docker. Проверь docker version в этом терминале.")
    command = [
        "docker", "run", "--rm", "-i", "--network=none", "--read-only",
        "--cap-drop=ALL", "--security-opt=no-new-privileges", "--user=65534:65534",
        "--pids-limit=48", "--memory=192m", "--cpus=1", "--ulimit=fsize=1048576:1048576",
        "--tmpfs=/tmp:rw,nosuid,nodev,size=16m,mode=1777", IMAGE,
        "python", "-IB", "-c", Path("tools/worker.py").read_text(),
    ]
    proc = sp.run(command, input=json.dumps(dict(script=script, inputs=inputs)),
                  capture_output=True, text=True, errors="replace", timeout=145)
    if proc.returncode:
        hint = "\nЗапусти Docker и выполни ./lab pull." if proc.returncode == 125 or "docker" in proc.stderr.lower() else ""
        raise ValueError(proc.stderr.strip()[-1800:] + hint)
    return json.loads(proc.stdout)
