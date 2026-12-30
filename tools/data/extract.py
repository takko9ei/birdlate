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
    book=openpyxl.load_workbook(file,read_only=True,data_only=True)
    if not any("CC BY 4.0" in str(r[0]) for r in book['Recommended citation'].values):
        raise ValueError('License not verified')
    # The only reviewed cross-list event in the client. Do not accept a proposal.
    decisions=[r for r in book["Decision summaries"].values if r[4]=="2026-051"]
    if len(decisions)!=1 or decisions[0][:4]!=(8,6004,"Apus affinis","lump") or "Apus nipalensis" not in decisions[0][5]:
        raise ValueError("Recheck Apus scope evidence")
    sheet=book['AviList v2026']
    expected=['#','RANK','FAMILY','SCIENTIFIC NAME','ENGLISH NAME: AVILIST']
    header=next(sheet.values)
    if [header[i] for i in (0,1,3,4,7)]!=expected: raise ValueError('Fields changed')
    for r in sheet.iter_rows(min_row=2,values_only=True):
        if not r[1]: continue
        ranks[r[1]]+=1
        if r[1]=='species':
            row=Species(id=r[0],family=r[3],la=r[4],en=r[7])
            db.execute('insert into birds values(?,?,?,?)',tuple(row.model_dump().values()))
    rows=db.execute('select * from birds order by id')
    birds=[dict(zip(Species.model_fields,r)) for r in rows]
    if len(birds)!=11172: raise ValueError('Unexpected coverage')
    print(ranks, birds[0], birds[-1])
    data=dict(source=URL,sha256=SHA,ranks=ranks,species=birds)
    Path('tools/data/avilist.json').write_text(json.dumps(data,ensure_ascii=False,indent=1)+'\n')
if __name__=='__main__': extract(sys.argv[1])
