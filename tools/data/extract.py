import openpyxl, hashlib, sys, sqlite3, json, collections
from pathlib import Path
from pydantic import BaseModel

URL='https://www.avilist.org/wp-content/uploads/2026/10/AviList-v2026-20Oct2026-short-version.xlsx'
SHA='4c4dd5636c4f61f574c078102eef585a5b88da72334f95f20a5192a3642faf46'
class Species(BaseModel):
    id:int
    family:str
    la:str
    en:str

def extract(file):
    if hashlib.sha256(Path(file).read_bytes()).hexdigest()!=SHA: raise ValueError('Unexpected workbook')
    db=sqlite3.connect(':memory:')
    db.execute('create table birds(id integer primary key, family, la, en)')
    ranks=collections.Counter()
    for r in openpyxl.load_workbook(file,read_only=True,data_only=True).worksheets[0].iter_rows(min_row=2,values_only=True):
        if not r[1]: continue
        ranks[r[1]]+=1
        if r[1]=='species':
            row=Species(id=r[0],family=r[3],la=r[4],en=r[7])
            db.execute('insert into birds values(?,?,?,?)',tuple(row.model_dump().values()))
    focus='Phoenicurus fuliginosus Passer montanus Parus minor Corvus macrorhynchos Corvus corone Anas zonorhyncha Anas platyrhynchos Ardea cinerea Egretta garzetta Alcedo atthis Hypsipetes amaurotis Zosterops japonicus Motacilla alba Hirundo rustica Columba livia Streptopelia orientalis Phoenicurus auroreus Troglodytes aedon'.split()
    names=[' '.join(x) for x in zip(focus[::2],focus[1::2])]
    rows=db.execute('select * from birds order by la in ('+','.join('?'*len(names))+') desc, (id*7919)%65537,id limit 200',names)
    sample=[dict(zip(Species.model_fields,r)) for r in rows]
    print(ranks,sample[:18])
    Path('tools/data/sample.json').write_text(json.dumps(dict(source=URL,sha256=SHA,ranks=ranks,species=sample),ensure_ascii=False,indent=2))
if __name__=='__main__': extract(sys.argv[1])
