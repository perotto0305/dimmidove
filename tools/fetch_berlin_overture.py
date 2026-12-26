"""Berlino: scarica da Overture Maps (S3 pubblico) locali, copertura verde e strade principali per tools/build_berlin.py.
Uso: python3 tools/fetch_berlin_overture.py <cartella>  -> places.json, lc.json, lu.json, sg.json"""
import os, sys, json, collections
import pyarrow as pa, pyarrow.compute as pc, pyarrow.fs as fs, pyarrow.parquet as pq
from shapely import wkb

os.chdir(sys.argv[1])
s3 = fs.S3FileSystem(anonymous=True, region="us-west-2", proxy_options=os.environ.get("HTTPS_PROXY"))
B = [13.05, 52.33, 13.78, 52.68]
R = "overturemaps-us-west-2/release/2026-12-16.0/"
def scan(sub, cols, keep):
    base=R+sub
    files=[i.path for i in s3.get_file_info(fs.FileSelector(base)) if i.path.endswith("parquet")]
    out=[]
    for p in files:
        pf=pq.ParquetFile(s3.open_input_file(p)); m=pf.metadata
        col={m.row_group(0).column(j).path_in_schema:j for j in range(m.num_columns)}
        for g in range(m.num_row_groups):
            st={k:m.row_group(g).column(col["bbox."+k]).statistics for k in("xmin","xmax","ymin","ymax")}
            if st["xmin"].min<=B[2] and st["xmax"].max>=B[0] and st["ymin"].min<=B[3] and st["ymax"].max>=B[1]:
                x=pf.read_row_group(g,columns=["bbox","geometry"]+cols)
                f=lambda k:pc.struct_field(x["bbox"],k)
                mk=pc.and_(pc.and_(pc.less_equal(f("xmin"),B[2]),pc.greater_equal(f("xmax"),B[0])),pc.and_(pc.less_equal(f("ymin"),B[3]),pc.greater_equal(f("ymax"),B[1])))
                x=x.filter(mk)
                for r in x.to_pylist():
                    k=keep(r)
                    if k is not None: out.append((k, wkb.loads(r["geometry"]).wkt))
    return out
lc=scan("theme=base/type=land_cover",["subtype"],lambda r: r["subtype"] if r["subtype"] in("forest","grass","shrub","wetland") else None)
print("lc",collections.Counter(a for a,_ in lc)); json.dump(lc,open("lc.json","w"))
lu=scan("theme=base/type=land_use",["class"],lambda r: r["class"] if r["class"] in("park","garden","forest","nature_reserve","recreation_ground","cemetery","playground","golf_course","pitch","village_green") else None)
print("lu",collections.Counter(a for a,_ in lu)); json.dump(lu,open("lu.json","w"))
sg=scan("theme=transportation/type=segment",["class"],lambda r: r["class"] if r["class"] in("motorway","trunk","primary","secondary","tertiary") else None)
print("sg",collections.Counter(a for a,_ in sg)); json.dump(sg,open("sg.json","w"))

# --- locali (nome e categoria)
base = R + "theme=places/type=place/"
files=[i.path for i in s3.get_file_info(fs.FileSelector(base)) if i.path.endswith("parquet")]
print(len(files))
out=[]
for p in files:
    pf=pq.ParquetFile(s3.open_input_file(p)); m=pf.metadata
    col={m.row_group(0).column(j).path_in_schema:j for j in range(m.num_columns)}
    for g in range(m.num_row_groups):
        st={k:m.row_group(g).column(col["bbox."+k]).statistics for k in("xmin","xmax","ymin","ymax")}
        if st["xmin"].min<=B[2] and st["xmax"].max>=B[0] and st["ymin"].min<=B[3] and st["ymax"].max>=B[1]:
            x=pf.read_row_group(g,columns=["bbox","basic_category","geometry","confidence","names"])
            f=lambda k:pc.struct_field(x["bbox"],k)
            mk=pc.and_(pc.and_(pc.less_equal(f("xmin"),B[2]),pc.greater_equal(f("xmax"),B[0])),pc.and_(pc.less_equal(f("ymin"),B[3]),pc.greater_equal(f("ymax"),B[1])))
            x=x.filter(mk)
            for i in range(x.num_rows):
                c=x["basic_category"][i].as_py(); b=x["bbox"][i].as_py()
                out.append((b["xmin"],b["ymin"],c,x["confidence"][i].as_py(),((x["names"][i].as_py() or {}).get("primary"))))
print(len(out)); json.dump(out,open("places.json","w"))
print(collections.Counter(o[2] for o in out).most_common(15))
