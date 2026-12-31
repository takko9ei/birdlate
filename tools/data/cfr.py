"""Independent name-pair oracle. No BirdLate pack, mapping or index inputs."""
import hashlib
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

DIGEST = {
    2018: "58ffdd1e06a0cccf9f9b144bffff65f96b0341b47462669daa147a3b4b35c29a",
    2025: "428f5ab2829168f16d000189ef5a479a4161ca5f690aae4db009086a7313db43",
}


def edition(year):
    data = (Path(sys.argv[1]) / f"cfr{year}.xml").read_bytes()
    if hashlib.sha256(data).hexdigest() != DIGEST[year]:
        raise ValueError(f"unreviewed CFR edition {year}")
    return ET.fromstring(data)


def table(node, reverse=False):
    pairs = {}
    for i, row in enumerate(node.findall("ROW"), 1):
        cells = [" ".join("".join(c.itertext()).split()).removesuffix(".")
                 for c in row.findall("ENT")]
        key = tuple(reversed(cells)) if reverse else tuple(cells[-2:])
        if len(key) != 2:
            continue
        if key in pairs:
            raise ValueError(key)
        pairs[key] = i
    return pairs


def render():
    old_en, old_la = {}, {}
    for i, row in enumerate(edition(2018).findall(".//EXTRACT/P"), 1):
        if (len(row) == 1 and row[0].text and row[0].text.endswith(",")
                and row[0].tail and row[0].tail.strip()):
            en = row[0].tail.strip().removesuffix(".")
            la = row[0].text[:-1]
            if en in old_en or la in old_la:
                raise ValueError(en)
            old_en[en], old_la[la] = (i, la), (i, en)
    a, b = edition(2025).findall(".//GPOTABLE")
    alpha, tax = table(a), table(b, True)
    lines = ["T1\tT2\ten\tla\tP_same_en\told_la\tP_same_la\told_en"]
    for key, i in alpha.items():
        if key not in tax:
            continue
        en, la = key
        x, y = old_en.get(en, ("-", "-")), old_la.get(la, ("-", "-"))
        lines.append("\t".join(map(str, [i, tax[key], en, la,
                                         *(x if x[1] != la else ("-", "-")),
                                         *(y if y[1] != en else ("-", "-"))])))
    if len(lines) != 1106 or len(old_en) != 1015:
        raise ValueError("unexpected sample size")
    return ("\n".join(lines) + "\n").encode()


if __name__ == "__main__":
    path = Path(__file__).resolve().parents[2] / "tests/fixtures/cfr.tsv"
    data = render()
    if "--check" in sys.argv:
        if data != path.read_bytes():
            raise SystemExit("CFR fixture drift")
    else:
        path.write_bytes(data)
    print(hashlib.sha256(data).hexdigest())
