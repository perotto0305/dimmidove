"""Uffici (corporate_or_business_office) di Overture Maps (S3 pubblico, ODbL) nelle sette città → <cartella>/offices.json.
Uso: python3 tools/fetch_offices.py <cartella>"""
import os, sys, json, collections
import pyarrow.compute as pc, pyarrow.fs as fs, pyarrow.parquet as pq
s3 = fs.S3FileSystem(anonymous=True, region="us-west-2", proxy_options=os.environ.get("HTTPS_PROXY"))
BOX={"berlino":[13.05,52.33,13.78,52.68],"milano":[9.0,45.38,9.35,45.58],"barcellona":[2.05,41.32,2.25,41.47],"parigi":[2.2,48.8,2.5,48.92],"londra":[-0.33,51.38,0.08,51.63],"newyork":[-74.05,40.68,-73.85,40.88],"amsterdam":[4.75,52.28,5.03,52.43]}
base="overturemaps-us-west-2/release/2026-12-16.0/theme=places/type=place/"
files=[i.path for i in s3.get_file_info(fs.FileSelector(base)) if i.path.endswith("parquet")]
out=collections.defaultdict(list)
for p in files:
    pf=pq.ParquetFile(s3.open_input_file(p)); m=pf.metadata
    col={m.row_group(0).column(j).path_in_schema:j for j in range(m.num_columns)}
    for g in range(m.num_row_groups):
        st={k:m.row_group(g).column(col["bbox."+k]).statistics for k in("xmin","xmax","ymin","ymax")}
        for c,B in BOX.items():
            if st["xmin"].min<=B[2] and st["xmax"].max>=B[0] and st["ymin"].min<=B[3] and st["ymax"].max>=B[1]:
                x=pf.read_row_group(g,columns=["bbox","basic_category","confidence","names","brand","addresses","websites","sources","operating_status"])
                f=lambda k:pc.struct_field(x["bbox"],k)
                mk=pc.and_(pc.and_(pc.less_equal(f("xmin"),B[2]),pc.greater_equal(f("xmax"),B[0])),pc.and_(pc.less_equal(f("ymin"),B[3]),pc.greater_equal(f("ymax"),B[1])))
                x=x.filter(mk).filter(pc.equal(x.filter(mk)["basic_category"],"corporate_or_business_office"))
                for r in x.to_pylist():
                    a=(r["addresses"] or [{}])[0]; b=r["bbox"]
                    out[c].append({"n":(r["names"] or {}).get("primary"),"x":b["xmin"],"y":b["ymin"],"cf":r["confidence"],"st":a.get("freeform"),"pc":a.get("postcode"),"ci":a.get("locality"),"w":((r["brand"] or {}).get("names") or {}).get("primary"),"wd":(r["brand"] or {}).get("wikidata"),"ns":len(r["sources"] or []),"op":r["operating_status"],"web":(r["websites"] or [None])[0]})
json.dump(out,open(os.path.join(sys.argv[1],"offices.json"),"w"))
print({c:len(v) for c,v in out.items()})
