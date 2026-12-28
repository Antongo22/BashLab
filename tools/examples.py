"""Export only the default run for each Markdown lesson."""
from dataclasses import asdict
import json

from cases import cases
from progress import IDS


def examples():
    for lesson in IDS:
        sample = cases(lesson)[0]
        yield lesson, {**asdict(sample), "command": sample.command()}


if __name__ == "__main__":
    print(json.dumps(dict(examples()), ensure_ascii=False))
