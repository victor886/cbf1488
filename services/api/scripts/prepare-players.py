"""Local-only preparation: never uploads the workbook or national ID column."""
from pathlib import Path
import xml.etree.ElementTree as E, zipfile, re, json, hashlib, subprocess, os
ROOT=Path(__file__).resolve().parents[3]
SOURCE=ROOT/'players_info'
DEST=SOURCE/'processed'
PRIVATE=ROOT/'.local/players-import'
PRIVATE.mkdir(parents=True,exist_ok=True);os.chmod(PRIVATE,0o700)
ns={'s':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
with zipfile.ZipFile(SOURCE/'球员信息-球衣号码.xlsx') as z:
 strings=[''.join(x.itertext()) for x in E.fromstring(z.read('xl/sharedStrings.xml'))]
 rows=[]
 for row in E.fromstring(z.read('xl/worksheets/sheet1.xml')).findall('.//s:sheetData/s:row',ns):
  cells={}
  for c in row:
   v=c.find('s:v',ns);value=v.text if v is not None else ''
   if c.get('t')=='s':value=strings[int(value)]
   # Only read business columns; never copy the national ID column.
   col=re.sub(r'\d','',c.get('r'))
   if col in ['C','D','E','H']:cells[col]=value
  if cells.get('D') and cells['D']!='名字' and (str(cells.get('C','')).isdigit() or not cells.get('C')):rows.append(cells)
photos={}
for f in (SOURCE/'社家梦个人照').rglob('*'):
 if f.suffix.lower() in ['.jpg','.jpeg','.png'] and f.is_file():photos.setdefault(f.parent.name,[]).append(f)
overrides=json.loads((PRIVATE/'overrides.json').read_text()) if (PRIVATE/'overrides.json').exists() else {}
players=[];skipped=[]
for r in rows:
 name=r['D'];reasons=[]
 if not r.get('H') and name in overrides:r['H']=overrides[name].get('phone','')
 if not r.get('E'):reasons.append('缺球衣号码')
 if not re.fullmatch(r'1[3-9]\d{9}',r.get('H','')):reasons.append('缺有效手机号')
 if not photos.get(name):reasons.append('缺对应照片')
 if reasons:skipped.append({'name':name,'reasons':reasons});continue
 pid='m_'+hashlib.sha256(('cbf1488:roster:'+name).encode()).hexdigest()[:16]
 players.append({'id':pid,'name':name,'number':r['E'],'phone':r['H'],'sources':[]})
 for f in sorted(photos[name]):
  digest=hashlib.sha256(f.read_bytes()).hexdigest();players[-1]['sources'].append({'path':str(f.relative_to(ROOT)),'sha256':digest})
assert len(players)==16+len(overrides),'Unexpected roster changes: review import scope first'
# Resize only: preserve framing for later visual avatar selection. sips removes EXIF.
def convert(src,dest,edge,quality):
 dest.parent.mkdir(parents=True,exist_ok=True)
 if dest.exists():return
 subprocess.run(['sips','-s','format','jpeg','-s','formatOptions',str(quality),'--resampleHeightWidthMax',str(edge),str(src),'--out',str(dest)],check=True,stdout=subprocess.DEVNULL)
 subprocess.run(['sips','-d','all',str(dest)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
for p in players:
 for s in p['sources']:
  base=DEST/p['name']/s['sha256'][:16]
  s['variants']={}
  for label,edge,q in [('avatar',256,75),('thumb',480,75),('display',1280,78)]:
   path=base.with_name(base.name+'-'+label+'.jpg');convert(ROOT/s['path'],path,edge,q)
   s['variants'][label]={'path':str(path.relative_to(ROOT)),'bytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
team=SOURCE/'社家梦个人照/大合照.jpg'
team_variants={}
for label,edge,q in [('thumb',480,75),('display',1280,78)]:
 path=DEST/'球队合照'/('team-'+label+'.jpg');convert(team,path,edge,q)
 team_variants[label]={'path':str(path.relative_to(ROOT)),'bytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
manifest={'version':1,'players':players,'skipped':skipped,'unmatchedPhotos':sorted(set(photos)-{r['D'] for r in rows}-{'社家梦个人照'}),'team':team_variants}
file=PRIVATE/'manifest.json';file.write_text(json.dumps(manifest,ensure_ascii=False,indent=2));os.chmod(file,0o600)
report={'importable':len(players),'players':[{'name':p['name'],'number':p['number'],'photos':len(p['sources'])} for p in players],'skipped':skipped,'unmatchedPhotos':manifest['unmatchedPhotos'],'sourceBytes':sum((ROOT/s['path']).stat().st_size for p in players for s in p['sources']),'processedBytes':sum(v['bytes'] for p in players for s in p['sources'] for v in s['variants'].values())}
(DEST/'核对清单.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps({k:v for k,v in report.items() if k not in ['players','skipped']},ensure_ascii=False))
