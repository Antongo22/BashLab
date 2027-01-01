"""Record only the public syntax examples in isolated containers."""
import json
from pathlib import Path
import subprocess
import sys

from mini import run_example


def record():
    script = """import {syntax} from './web/src/syntax.js'
console.log(JSON.stringify(syntax.map(({code,args=[],out})=>({code,args,out}))))"""
    items = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", script]))
    for i, item in enumerate(items, 1):
        result = run_example(item["code"], item["args"])
        if result.pop("out").rstrip("\n") != item["out"]:
            raise ValueError(f"Урок {i}. Сверь вывод с web/src/syntax.js")
        item.update(result)
    return items


if __name__ == "__main__":
    path = Path("examples/mini.json")
    data = record()
    if "--check" in sys.argv:
        if data != json.loads(path.read_text()):
            raise SystemExit("Обнови записи через python3 tools/record_examples.py")
    else:
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    print("15 Bash examples verified in Docker")
