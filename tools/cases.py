"""Behavioural checks. A repeated case reuses the same working directory."""
from dataclasses import dataclass, field
import shlex


@dataclass
class Case:
    label: str
    args: tuple = ()
    out: str = ""
    code: int = 0
    err: str | None = ""
    stdin: str = ""
    env: dict = field(default_factory=dict)
    files: dict = field(default_factory=dict)
    changes: dict = field(default_factory=dict)
    modes: dict = field(default_factory=dict)
    repeat: int = 1

    def inputs(self):
        return {k: getattr(self, k) for k in ("args", "stdin", "env", "files", "repeat")}

    def command(self):
        return shlex.join([*(k + "=" + v for k, v in self.env.items()), "bash", "task.sh", *self.args])

    def differences(self, result):
        for key, name in (("code", "Код выхода"), ("out", "stdout"), ("err", "stderr")):
            value = getattr(self, key)
            if value is not None and result[key] != value:
                yield f"{name} · ожидалось {value!r}, получено {result[key]!r}"
        actual = result["files"]
        expected = {**self.files, **self.changes}
        for path, value in expected.items():
            item = actual.get(path, {})
            if value is None:
                if item:
                    yield f"{path} должен отсутствовать"
            elif not item:
                yield f"Не найден {path}"
            elif value is True:
                if not item.get("dir"):
                    yield f"{path} должен быть каталогом"
            elif isinstance(value, dict):
                if item.get("archive") != value:
                    yield f"Проверь имена и содержимое файлов в {path}. Ожидается {value!r}"
            elif item.get("text") != value:
                yield f"{path} · ожидалось {value!r}, получено {item.get('text')!r}"
        for path, mode in self.modes.items():
            if actual.get(path, {}).get("mode") != mode:
                yield f"Для {path} нужны права {mode}"
        for path, item in actual.items():
            if path not in expected and not (item.get("dir") and any(k.startswith(path + "/") for k in expected)):
                yield f"Лишний файл или каталог {path}"


def cases(n):
    if n == "01":
        return [Case("Сервис", ("portal",), "service=portal\n"),
                Case("Имя с пробелом", ("student api",), "service=student api\n"),
                Case("Проценты", ("load 70%",), "service=load 70%\n")]
    if n == "02":
        return [Case("Повторная настройка", (p,), changes={p+"/logs": True, p+"/run": True,
                     p+"/run/status": "ready\n"}, repeat=2) for p in ("portal", "group 42")]
    if n == "03":
        return [Case("Профиль", env=env, changes={"app.env": f"APP_ENV={stage}\nPORT={port}\n"})
                for env, stage, port in [({}, "dev", 8080), ({"APP_ENV": "test", "PORT": "9191"}, "test", 9191),
                                         ({"APP_ENV": "", "PORT": "80"}, "dev", 80)]]
    if n == "04":
        return [Case("Граница порта", args, "ok\n" if ok else "", 0 if ok else 2, "" if ok else "bad port\n")
                for args, ok in [(("8080",), True), (("1",), True), (("65535",), True), (("0",), False),
                                 (("65536",), False), (("08",), False), (("abc",), False), ((), False)]]
    if n == "05":
        return [Case("Заявка", stdin=name+"\n", out="owner="+name+"\n") for name in ("Anna", r"IT\team one", " Alex ")] + [
                Case("Пустая строка", stdin="\n", code=1, err="empty\n")]
    if n == "06":
        return [Case("Список служб", args, changes={"services.txt": "".join(a+"\n" for a in args)}, repeat=2)
                for args in [("web", "api v2", "db"), ("*", "web", "web"), ()]]
    if n == "07":
        return [Case("Файл узлов", files={"hosts.txt": data}, out=out) for data, out in [
            ("# lab\nblue\n\ngreen\n", "node=blue\nnode=green\n"),
            ("# ignore\nnode 1\nbackup", "node=node 1\nnode=backup\n"), ("", "")]]
    if n == "08":
        return [Case("Журнал", files={"access.log": data}, out=out) for data, out in [
            ("503 /plan\n200 /home\n500 /api\n503 /plan\n", "1 /api\n2 /plan\n"),
            ("404 /old\n599 /x\n502 /a\n500 /x\n", "1 /a\n2 /x\n"), ("200 /500\n", "")]]
    if n == "09":
        return [Case("Проверка узлов", args, out, code) for args, out, code in [
            (("blue", "green"), "blue ok\ngreen down\n", 1), (("green", "blue", "other"), "green down\nblue ok\nother unknown\n", 1),
            (("blue", "blue"), "blue ok\nblue ok\n", 0), (("red",), "red unknown\n", 1)]]
    if n == "10":
        return [Case("Права", (p,), files={p+"/token": "example\n", p+"/start.sh": "#!/bin/bash\n", p+"/info": "keep\n"},
                     modes={p+"/token":"600", p+"/start.sh":"750", p+"/info":"644"}, repeat=2)
                for p in ("app", "night shift")]
    if n == "11":
        return [Case("Правка конфигурации", (port,), files={"app.conf": before}, changes={"app.conf": after}, repeat=2)
                for port, before, after in [
                    ("9000", "# PORT=80\nPORT=80\nDB_PORT=80\n", "# PORT=80\nPORT=9000\nDB_PORT=80\n"),
                    ("42", "NAME=api\n", "NAME=api\nPORT=42\n"),
                    ("81", "PORT=1\nPORT=2\nX=Y\n", "PORT=81\nX=Y\n")]]
    if n == "12":
        return [Case("Копия настроек", files={**data, "secret": "outside\n"}, changes={"backup.tar.gz":data})
                for data in [{"conf/app.env":"PORT=80\n", "conf/db.ini":"db=main\n"},
                             {"conf/.env":"debug=0\n", "conf/new dir/site.conf":"v2\n"}]]
    if n == "13":
        logs = {"logs/api.log":"a\n", "logs/web old.log":"b\n", "logs/keep.txt":"c\n"}
        return [Case("Предпросмотр", ("--dry-run",), "api.log\nweb old.log\n", files=logs),
                Case("Перемещение", ("--apply",), files=logs, changes={"logs/api.log":None,"logs/web old.log":None,
                     "archive/api.log":"a\n", "archive/web old.log":"b\n"}, repeat=2),
                Case("Нет журналов", ("--apply",), files={"logs/readme":"ok"}, changes={"archive":True}),
                Case("Ошибка режима", ("--force",), code=2, err="usage\n", files=logs)]
    if n == "14":
        return [Case("Сортировка", ("events",), files={"events":"z\na\nz\n","report":"old\n"}, changes={"report":"a\nz\n"}),
                Case("Пустой источник", ("app log",), files={"app log":"", "report":"old\n"}, changes={"report":""}),
                Case("Потерян источник", ("missing",), code=1, err=None, files={"report":"old\n"})]
    state = {"current":"v1\n", "previous":"v0\n", "releases/v2/health":"ok\n", "releases/v3/health":"down\n"}
    return [
        Case("Новый выпуск", ("deploy","v2"), "active=v2\n", files=state, changes={"previous":"v1\n","current":"v2\n"}, repeat=2),
        Case("Нездоровая версия", ("deploy","v3"), code=1, err="unhealthy\n", files=state),
        Case("Нет версии", ("deploy","v9"), code=1, err="unhealthy\n", files=state),
        Case("Другой выпуск", ("deploy","v12"), "active=v12\n", files={**state,"current":"v7\n","releases/v12/health":"ok\n"},
             changes={"current":"v12\n","previous":"v7\n"}),
        Case("Откат", ("rollback",), "active=v0\n", files=state, changes={"previous":"v1\n","current":"v0\n"}),
        Case("Некорректная версия", ("deploy","../v2"), code=2, err="usage\n", files=state),
        Case("Лишний аргумент", ("rollback", "v2"), code=2, err="usage\n", files=state),
        Case("Пропущена версия", ("deploy",), code=2, err="usage\n", files=state),
        Case("Неизвестная команда", ("restart",), code=2, err="usage\n", files=state)]
