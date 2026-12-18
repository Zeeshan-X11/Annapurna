"""JSON stdin/stdout adapter for the original ANNAPURNA forecasting engine."""
import json
import math
import sys
from datetime import date
from types import SimpleNamespace

from forecast import predict


def number(value, label, integer=False):
    if (type(value) not in (int, float) or not math.isfinite(value)
            or value < 0 or value > 1_000_000 or (integer and int(value) != value)):
        raise ValueError(f"Invalid {label}")
    return int(value) if integer else float(value)


def day(value):
    if not isinstance(value, str) or date.fromisoformat(value).isoformat() != value:
        raise ValueError("Invalid date")
    return value


def flag(value):
    if type(value) is not bool:
        raise ValueError("Invalid boolean")
    return value


def run(payload):
    inp = payload["input"]
    target = day(inp["day"])
    history = payload["history"]
    if not isinstance(history, list) or len(history) > 730:
        raise ValueError("Expected at most 730 history rows")
    rows = []
    seen = set()
    for row in history:
        d = day(row["day"])
        if d in seen:
            raise ValueError("Duplicate history date")
        seen.add(d)
        prepared = number(row["prepared"], "prepared", True)
        consumed = number(row["consumed"], "consumed", True)
        if consumed > prepared:
            raise ValueError("Consumed meals exceed prepared meals")
        rows.append(SimpleNamespace(
            day=d, prepared=prepared, consumed=consumed,
            footfall=number(row["footfall"], "footfall", True),
            rain_mm=number(row["rain_mm"], "rainfall"),
            event_scale=number(row["event_scale"], "event scale"),
            holiday=flag(row["holiday"]), synthetic=flag(row.get("synthetic", False)),
        ))
    return predict(rows, target, number(inp["planned"], "planned meals", True),
                   number(inp["footfall"], "footfall", True),
                   number(inp["rain_mm"], "rainfall"),
                   number(inp["event_scale"], "event scale"), flag(inp["holiday"]))


if __name__ == "__main__":
    try:
        print(json.dumps(run(json.load(sys.stdin)), allow_nan=False))
    except (ValueError, KeyError, TypeError, OverflowError) as exc:
        print(json.dumps({"error": str(exc)}))
        sys.exit(2)
