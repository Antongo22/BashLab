"""Runs inside the disposable container. Only the script and inputs enter here."""
import json
import os
from pathlib import Path
import signal
import stat
import subprocess
import sys
import tarfile
import tempfile


def inventory(root):
    files = {}
    for folder, dirs, names in os.walk(root):
        for name in sorted(dirs + names):
            path = Path(folder, name)
            key = path.relative_to(root).as_posix()
            if key == "task.sh":
                continue
            if len(files) >= 64:
                raise ValueError("Слишком много файлов. Лимит стенда — 64.")
            mode = path.lstat().st_mode
            if stat.S_ISDIR(mode):
                files[key] = {"dir": True}
            elif stat.S_ISREG(mode):
                info = files[key] = {"mode": format(stat.S_IMODE(mode), "03o")}
                if key == "backup.tar.gz":
                    try:
                        with tarfile.open(path, "r:gz") as archive:
                            members = {}
                            for i, member in enumerate(archive):
                                if i >= 32 or member.size > 8192:
                                    raise ValueError("Архив превышает размер учебных данных.")
                                if member.isdir():
                                    continue
                                item = member.name.removeprefix("./")
                                if not member.isfile() or item in members:
                                    raise ValueError("В архиве нужны обычные файлы без повторов.")
                                members[item] = archive.extractfile(member).read().decode(errors="replace")
                            info["archive"] = members
                    except (tarfile.TarError, EOFError, OSError):
                        info["error"] = "Не удалось прочитать tar.gz"
                else:
                    with path.open("rb") as f:
                        info["text"] = f.read(8192).decode(errors="replace")
            else:
                files[key] = {"special": True}
    return files


def invoke(root, args, stdin="", env=None):
    with tempfile.TemporaryFile() as out, tempfile.TemporaryFile() as err:
        proc = subprocess.Popen(["/bin/bash", *args], cwd=root,
                                env={"PATH": "/usr/bin:/bin", "COPYFILE_DISABLE": "1", "LC_ALL": "C", "HOME": str(root), **(env or {})},
                                stdin=subprocess.PIPE, stdout=out, stderr=err, start_new_session=True)
        try:
            proc.communicate(stdin.encode(), timeout=3)
        except subprocess.TimeoutExpired:
            raise ValueError("Скрипт работает дольше 3 секунд. Проверь условия выхода из цикла.")
        finally:
            try:
                os.killpg(proc.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
            proc.wait()
        def content(f):
            f.seek(0)
            data = f.read(16385)
            if len(data) > 16384:
                raise ValueError("Вывод больше 16 КБ. Проверь цикл и перенаправление.")
            return data.decode(errors="replace")
        return {"code": proc.returncode, "out": content(out), "err": content(err)}


def run(script, inputs):
    results = []
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "task.sh").write_text(script)
        syntax = invoke(root, ["-n", "task.sh"])
        if syntax["code"]:
            raise ValueError(syntax["err"] or "Ошибка синтаксиса.")
    for case in inputs:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "task.sh").write_text(script)
            for name, value in case["files"].items():
                p = root / name
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_text(value)
                p.chmod(0o644)
            for _ in range(case["repeat"]):
                result = invoke(root, ["task.sh", *case["args"]], case["stdin"], case["env"])
                result["files"] = inventory(root)
                results.append(result)
    return results


if __name__ == "__main__":
    try:
        print(json.dumps(run(**json.load(sys.stdin))))
    except (ValueError, OSError) as exc:
        sys.exit(str(exc))
