"""Build the risk oracle directly from federal texts. No app data imports."""
from hashlib import sha256
from pathlib import Path
import re
import sys
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
HASHES = {
    2025: 'ca437b70b8005baea2eee1e6d9bb5a8027a3bc1968206f8d00fc6e2c8c8dc6a6',
    1998: 'f3dd442bef7539d0c7a7b86c984e74457dc57decb584a486694f9d5608a8fcad',
}
# Same common label, distinct specific epithets, not orthography or genus changes.
# 2025 T1 -> 2018 EXTRACT/P. Other conflicts remain outside this review.
EVENTS = {358: 946, 365: 958, 425: 1399, 527: 1241,
          662: 984, 735: 795, 765: 1372, 1098: 1458}


def birds(folder, year):
    data = (folder / f"esa{year}.xml").read_bytes()
    if sha256(data).hexdigest() != HASHES[year]:
        raise ValueError("Unreviewed edition")
    started = False
    for i, row in enumerate(ET.fromstring(data).iter("ROW"), 1):
        cells = [" ".join("".join(e.itertext()).split()) for e in row.findall("ENT")]
        if cells == ["Birds"]:
            started = True
        elif started:
            if cells == ["Reptiles"]:
                return
            yield i, cells[1]
    raise ValueError("Bird section not delimited")


def render(folder):
    lines = ["kind\tyear\trow\traw\toldRow\toldName\tlabel"]
    seen, recent = set(), set()
    for year in HASHES:
        for i, name in birds(folder, year):
            if name in seen:
                continue
            if re.fullmatch("[A-Z][a-z]+ [a-z]+ [a-z]+", name):
                kind = "trinomial"
                epithet = name.split()[-1]
                if year == 2025:
                    recent.add(epithet)
                elif epithet in recent:
                    continue
            elif name == "Ara macao macao X Ara macao cyanoptera":
                kind = "hybrid"
            else:
                continue
            seen.add(name)
            lines.append(f"{kind}\t{year}\t{i}\t{name}\t-\t-\t-")
    path = ROOT / "tests/fixtures/cfr.tsv"
    if sha256(path.read_bytes()).hexdigest() != "46de57a09f3e68dad5d8227e44239b00cea35061ea1047c1739f0e39ea608ed0":
        raise ValueError("CFR oracle changed")
    for line in path.read_text().splitlines()[1:]:
        t, _, en, la, p, old, *_ = line.split("\t")
        if int(t) in EVENTS:
            if EVENTS[int(t)] != int(p) or old == la:
                raise ValueError(t)
            lines.append(f"collision\t2025\t{t}\t{la}\t{p}\t{old}\t{en}")
    if len(lines) != 101:
        raise ValueError(len(lines))
    return ("\n".join(lines) + "\n").encode()


if __name__ == "__main__":
    out = ROOT / "tests/fixtures/risk.tsv"
    payload = render(Path(sys.argv[1]))
    if "--check" in sys.argv:
        if out.read_bytes() != payload:
            raise SystemExit("Risk evidence changed")
    else:
        out.write_bytes(payload)
    print(sha256(payload).hexdigest())
