"""Integration suite. Uses Docker and a separate copy without student data."""
import contextlib
import io
import os
from pathlib import Path
import shutil
import tempfile
import unittest

import lab
import webapp
from cases import cases
from progress import IDS, passed

ROOT = Path(__file__).resolve().parents[1]


class CourseTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        old = Path.cwd()
        self.addCleanup(os.chdir, old)
        os.chdir(Path(tmp.name).resolve())
        for name in ("lessons", "solutions", "starters", "tools", "examples"):
            shutil.copytree(ROOT / name, name)
        shutil.copytree("starters", "work")
        shutil.copy2(ROOT / "GUIDE.md", "GUIDE.md")
        shutil.copy2(ROOT / "lab", "lab")
        buffer = io.StringIO()
        redirect = contextlib.redirect_stdout(buffer)
        redirect.__enter__()
        self.addCleanup(redirect.__exit__, None, None, None)

    def test_editor_inputs_and_examples(self):
        preview = webapp.api("inputs", dict(lesson="06", params=dict(args='api "a b" ""', stdin="  hi ")))
        self.assertEqual(preview["args"], ("api", "a b", ""))
        self.assertEqual(preview["stdin"], "  hi \n")
        self.assertNotIn("changes", preview)
        with self.assertRaises(webapp.Invalid):
            webapp.api("inputs", dict(lesson="01", params=dict(args='"unclosed')))
        original = webapp.api("lesson", {"lesson":"01"})
        lab.run("example", "01", [])
        self.assertEqual(webapp.api("lesson", {"lesson":"01"}), original)
        self.assertEqual(passed(), [])

    def test_student_path(self):
        self.assertEqual(passed(), [])
        for n in IDS:
            with self.subTest(lesson=n):
                data = webapp.api("lesson", {"lesson": n})
                self.assertEqual(data["original"], data["files"])
                self.assertTrue(data["hasSolution"])
                with self.assertRaises(ValueError) as fail:
                    lab.run("check", n, [])
                self.assertIn("·", str(fail.exception))
                self.assertNotIn(n, passed())
                answer = webapp.api("solution", {"lesson": n})
                change = dict(lesson=n, files=answer, revision=data["revision"])
                webapp.api("save", change)
                with self.assertRaises(webapp.Invalid):
                    webapp.api("save", {**change, "files": data["files"]})
                lab.run("check", n, [])
                self.assertIn(n, passed())
                logs = webapp.api("outputs", {"lesson": n})
                self.assertTrue(logs)
                if cases(n)[0].repeat > 1:
                    self.assertIn("от предыдущего запуска", next(iter(logs.values())))
        self.assertEqual(passed(), list(IDS))
        self.assertTrue(webapp.api("state", {})["completed"])
        Path("work/01/task.sh").write_text("exit 0\n")
        self.assertEqual(passed(), list(IDS[1:]))
        self.assertIsNone(webapp.api("state", {})["completed"])

    def test_lesson_examples_match_runner(self):
        for n in IDS:
            with self.subTest(lesson=n):
                sample = cases(n)[0]
                text = Path("lessons", f"{n}.md").read_text()
                inputs, rest = text.split("## Что нужно сделать")
                outputs = rest.split("## Ожидаемый результат")[1].split("### Что ещё")[0]
                self.assertIn(sample.command(), inputs)
                for i, value in enumerate(sample.args, 1):
                    self.assertIn(f"`${i}` = `{value}`", inputs)
                if sample.stdin:
                    self.assertIn(sample.stdin, inputs)
                for path, data in sample.files.items():
                    self.assertIn(path, inputs)
                    self.assertIn(data.rstrip("\n"), inputs)
                if sample.out:
                    self.assertIn(sample.out, outputs)
                self.assertIn(f"Код выхода `{sample.code}`", outputs)
                for path in (*sample.changes, *sample.modes):
                    self.assertIn(path, outputs)

    def test_examples(self):
        lab.run("demo", "01", ['args="IT team"'])
        self.assertIn("service=IT team", Path("sandbox/01/last.txt").read_text())
        lab.run("demo", "03", ["APP_ENV=test", "PORT=8081"])
        self.assertIn("PORT=8081", Path("sandbox/03/last.txt").read_text())
        lab.run("demo", "05", ["stdin=  abc  "])
        self.assertIn("owner=  abc  ", Path("sandbox/05/last.txt").read_text())
        self.assertEqual(passed(), [])
        self.assertEqual(Path("work/01/task.sh").read_bytes(), Path("starters/01/task.sh").read_bytes())
        lab.run("plan", "01", [])
        Path("work/01/task.sh").write_text("if then\n")
        with self.assertRaisesRegex(ValueError, "task.sh"):
            lab.run("plan", "01", [])

    def test_parameters(self):
        case = cases("01")[0]
        lab.customize(case, ['args="one two" "*" ""'])
        self.assertEqual(case.args, ("one two", "*", ""))
        with self.assertRaises(ValueError):
            lab.customize(case, ["BASH_ENV=script"])
        with self.assertRaises(ValueError):
            lab.run("check", "01", ["args=override"])
        with self.assertRaises(webapp.Invalid):
            webapp.file_path("work", "01", "../02/task.sh")


if __name__ == "__main__":
    unittest.main(verbosity=2)
