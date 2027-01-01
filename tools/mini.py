"""Independent syntax examples. Never read or overwrite a student's task.sh."""
import json
from pathlib import Path
import shlex

from engine import execute
from progress import expect


def run_example(code, args):
    # Reuse the sandbox and the same resource limits. $0 inside the example
    # must be example.sh, even though the runner starts task.sh.
    inputs = dict(args=args, stdin="", env={}, files={"example.sh": code}, repeat=1)
    result, = execute('exec bash example.sh "$@"\n', [inputs])
    expect(result["code"] == 0 and not result["err"], result["err"] or "Ошибка примера")
    result["files"].pop("example.sh", None)
    lines = ["▶ " + shlex.join(["bash", "example.sh", *args]), result["out"].rstrip("\n"), "exit · 0"]
    for path, info in sorted(result["files"].items()):
        if "text" in info:
            lines.append(f"{info['mode']} {path}  {info['text']!r}")
        elif info.get("dir"):
            lines.append(f"dir {path}/")
    return {"log": "\n".join(lines), "files": result["files"], "out": result["out"]}


def example(n):
    samples = json.loads(Path("examples/mini.json").read_text())
    sample = samples[int(n)-1]
    result = run_example(sample["code"], sample["args"])
    print(result["log"])
    expect(result["out"].rstrip("\n") == sample["out"], "Вывод отличается от разбора урока.")
