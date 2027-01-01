"""CLI shared with the web editor."""
import argparse
import contextlib
import io
import json
from mini import example
from pathlib import Path
import shlex
import subprocess as sp
import sys
from cases import cases
from engine import execute, IMAGE
from progress import IDS, passed, snapshot, record, expect


def customize(case, params):
    for pair in params:
        key, sep, value = pair.partition("=")
        expect(sep and key in ("args", "stdin", "APP_ENV", "PORT"), "Параметры · args, stdin, APP_ENV, PORT.")
        if key == "args":
            case.args = tuple(shlex.split(value))
        elif key == "stdin":
            case.stdin = value + "\n"
        else:
            case.env[key] = value
    case.repeat = 1


def run(action, n, params):
    if action == "example":
        expect(not params, "У примера свои входные данные.")
        return example(n)
    expect(not params or action in ("run", "demo"), "Параметры применяются только к run и demo.")
    files = snapshot(n)
    script = Path("solutions", n, "task.sh").read_text() if action == "demo" else next(iter(files.values())).decode()
    suite = cases(n)
    if action == "plan":
        suite = []
    elif action != "check":
        suite = suite[:1]
        customize(suite[0], params)
    output = Path("sandbox") / n / "last.txt"
    output.parent.mkdir(parents=True, exist_ok=True)
    output.unlink(missing_ok=True)
    results = execute(script, [c.inputs() for c in suite])
    print("✓ Синтаксис верный")
    if not suite:
        return
    expanded = [(c, i+1) for c in suite for i in range(c.repeat)]
    expect(len(results) == len(expanded), "Стенд вернул не все результаты.")
    problems = []
    with output.open("w") as log:
        for (case, iteration), result in zip(expanded, results):
            title = f"▶ {case.label} · {case.command()}"
            if case.repeat > 1:
                title += f" · запуск {iteration}"
            print(title)
            print(title, file=log)
            print(f"stdin = {case.stdin!r}", file=log)
            if iteration > 1:
                print("Входные файлы остались от предыдущего запуска в этой папке.", file=log)
            elif case.files:
                print("Файлы до запуска", file=log)
                for path, data in case.files.items():
                    print(f"   {path}  {data!r}", file=log)
            else:
                print("В папке только task.sh.", file=log)
            for key, name in (("out", "stdout"), ("err", "stderr"), ("code", "exit")):
                print(f"{name} = {result[key]!r}", file=log)
                if result[key] != "":
                    print(f"{name} · {result[key]}".rstrip())
            if result["files"]:
                print("Файлы и каталоги после запуска", file=log)
            for path, item in sorted(result["files"].items()):
                value = item.get("text", item.get("archive", item.get("error", "")))
                line = f"   {item.get('mode', 'dir' if item.get('dir') else '?')} {path}  {value!r}"
                print(line, file=log)
                if action != "check":
                    print(line)
            if action == "check":
                for diff in case.differences(result):
                    message = f"{title[2:]} · {diff[:400]}"
                    print("✗", message, file=log)
                    problems.append(message)
            print(file=log)
    if action == "check":
        expect(not problems, "\n✗ ".join(problems[:4]))
        expect(files == snapshot(n), "Файл изменился. Повтори проверку.")
        record(n, files)
        print(f"✓ Урок {n} зачтён · {len(passed())}/15")
    else:
        if results[0]["code"]:
            print("Скрипт вернул ненулевой код. В сценариях отказа это ожидаемо.")
        print(f"Подробности в {output}. Для зачёта нажми «Проверить».")
        return results[0]


def main():
    parser = argparse.ArgumentParser(description="BashLab · интерфейс запускается через ./lab web")
    parser.add_argument("action", choices=["run", "example", "plan", "demo", "check", "status", "pull"])
    parser.add_argument("lesson", nargs="?", type=int, choices=range(1,16))
    parser.add_argument("-e", action="append", default=[], metavar="имя=значение")
    parser.add_argument("--web-result", action="store_true", help=argparse.SUPPRESS)
    args = parser.parse_args()
    if args.action == "pull":
        try:
            sys.exit(sp.call(["docker", "pull", IMAGE]))
        except OSError as exc:
            sys.exit(f"Проверь Docker · {exc}")
    if args.action == "status":
        done = passed()
        for n in IDS:
            print("✓" if n in done else "·", Path(f"lessons/{n}.md").read_text().splitlines()[0][2:])
        print(f"Пройдено {len(done)}/15")
        return
    if not args.lesson:
        parser.error("Укажи номер урока от 1 до 15.")
    try:
        if args.web_result and args.action == "run":
            # Keep structured results in the current job only, never on disk.
            with contextlib.redirect_stdout(io.StringIO()) as output:
                result = run("run", f"{args.lesson:02}", args.e)
            print(json.dumps({"output": output.getvalue(), "result": result}, ensure_ascii=False))
        else:
            run(args.action, f"{args.lesson:02}", args.e)
    except (OSError, ValueError, sp.SubprocessError) as exc:
        sys.exit(f"✗ {exc}")


if __name__ == "__main__":
    main()
