"""Generate two synthetic importer fixtures. All names except the tested public names are invented."""
import hashlib
import json
import struct
import sys
import zipfile
from pathlib import Path
from xml.sax.saxutils import escape

BRIDGE = Path(__file__).resolve().parents[2] / "packages/storage/bridge.json"
SHEET = "xl/worksheets/sheet1.xml"
STRINGS = "xl/sharedStrings.xml"
NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"


def make_file(path, suffix, bridge):
    items = ["species", "测试鸟", "テスト鳥", "苍鹭", "試験サギ" + suffix]
    rows = []
    for number, (code, (_, concept)) in enumerate(bridge, 1):
        code_index = len(items)
        items.extend((code, concept))
        heron = code == "graher1"
        refs = dict(B=0, C=code_index, D=code_index + 1, AC=3 if heron else 1)
        if number <= 10556:
            refs["BV"] = 4 if heron else 2
        cells = "".join(f'<c r="{column}{number}" t="s"><v>{value}</v></c>'
                        for column, value in refs.items())
        rows.append(f'<row r="{number}">{cells}</row>')
    members = {
        SHEET: f'<worksheet xmlns="{NS}"><sheetData>{"".join(rows)}</sheetData></worksheet>',
        STRINGS: f'<sst xmlns="{NS}">' + "".join(f"<si><t>{escape(s)}</t></si>" for s in items) + "</sst>",
    }
    with zipfile.ZipFile(path, "w") as file:
        for name, content in members.items():
            file.writestr(zipfile.ZipInfo(name), content, compress_type=zipfile.ZIP_DEFLATED)
    data = path.read_bytes()

    def member(file, name):
        info = file.getinfo(name)
        names, extra = struct.unpack_from("<HH", data, info.header_offset + 26)
        return [info.header_offset + 30 + names + extra, info.compress_size]

    with zipfile.ZipFile(path) as file:
        return dict(sha=hashlib.sha256(data).hexdigest(), size=len(data),
                    sheet=member(file, SHEET), strings=member(file, STRINGS))


def main():
    output = Path(sys.argv[1])
    output.mkdir(parents=True, exist_ok=True)
    pairs = list(json.loads(BRIDGE.read_text()).items())[:11143]
    assert any(code == "graher1" for code, _ in pairs[:10556])
    sources = [
        make_file(output / ("sparse-" + slot + ".xlsx"), suffix, pairs)
        for slot, suffix in [("a", "甲"), ("b", "乙")]
    ]
    (output / "sources.json").write_text(json.dumps(sources) + "\n")


if __name__ == "__main__":
    main()
