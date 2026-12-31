"""Extract only the specified CC BY GBIF ColDP snapshot; never infer a region."""
import csv, hashlib, io, json, sys, zipfile
from pathlib import Path

SHA = "f7d75c5319f71c160fc2a90a1a52165a582b81aeef1e5de253c78c8c3bc1389e"
URL = "https://hosted-datasets.gbif.org/datasets/ioc.zip"

def extract(path):
    if hashlib.sha256(Path(path).read_bytes()).hexdigest() != SHA:
        raise ValueError("Unreviewed archive")
    with zipfile.ZipFile(path) as archive:
        meta = archive.read("metadata.yaml").decode()
        if not all(x in meta.splitlines() for x in ("license: CC-BY", "version: 15.2", "issued: 2026-12-27")):
            raise ValueError("Metadata changed")
        def read(name):
            with archive.open(name+".tsv") as file:
                yield from csv.DictReader(io.TextIOWrapper(file,encoding="utf8"),delimiter="\t",quoting=csv.QUOTE_NONE)
        taxa = {r["col:ID"]:r for r in read("NameUsage")}
        birds = {}
        for uid,r in taxa.items():
            if r["col:rank"]!="species" or r["col:status"]!="accepted":
                continue
            genus=taxa[r["col:parentID"]]
            family=taxa[genus["col:parentID"]]
            if genus["col:rank"]!="genus" or family["col:rank"]!="family":
                raise ValueError(uid)
            birds[uid]=dict(id=100000+int(r["col:ordinal"]),ioc=uid,
                            la=r["col:scientificName"],family=family["col:scientificName"])
        for row in read("VernacularName"):
            b=birds.get(row["col:taxonID"])
            lang={"eng":"en","jpn":"ja","zho":"zh"}.get(row["col:language"])
            if not b or not lang: continue
            name=row["col:name"]
            if not name.strip(): raise ValueError("Empty vernacular")
            if lang=="zh":
                b.setdefault("zhNames",[]).append(name)
            elif lang in b: raise ValueError("Multiple "+lang)
            else: b[lang]=name
    rows=list(birds.values())
    if len(rows)!=11250 or len({b['id'] for b in rows})!=11250 or not all(b.get("en") for b in rows):
        raise ValueError("Coverage mismatch")
    out=dict(source=URL,sha256=SHA,version="15.2",issued="2026-12-27",species=rows)
    Path("tools/data/ioc.json").write_bytes((json.dumps(out,ensure_ascii=False,indent=1)+"\n").encode())
    print(len(rows),sum("ja" in b and "zhNames" in b for b in rows))
if __name__=="__main__": extract(sys.argv[1])
