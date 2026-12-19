"""Validate a Millbrook proposal catalogue. No game files or saves are modified.

Usage: python validate_narrative_catalogue.py [catalogue.json] [sources.csv]
This checks authoring structure, not story quality or game compatibility.
"""
import csv, json, sys
from pathlib import Path
from collections import Counter

def validate(data, source_ids=None):
    errors=[]
    qs=data.get('quests',[])
    if len(qs)!=60: errors.append(f'Expected 60 entries; found {len(qs)}')
    ids=[q.get('id','') for q in qs]
    if len(ids)!=len(set(ids)):errors.append('Duplicate quest IDs')
    known=set(ids)
    counts=Counter(q.get('kind') for q in qs)
    expected={'Main':12,'Companion':24,'Regional':12,'Standalone':8,'Repeatable template':4}
    if counts!=expected:errors.append(f'Category counts differ: {dict(counts)}')
    required=['id','title','kind','chain','prerequisites','region','cast','story','objectives','decision','aftermath','reward_intent','recovery','bot_policy','verification','research_lens','canon_status']
    objective_ids=[]
    for q in qs:
        name=q.get('id','MISSING')
        for key in required:
            if not q.get(key):errors.append(f'{name}: missing/empty {key}')
        if not name.startswith('mbx_'):errors.append(f'{name}: wrong namespace')
        prereqs=q.get('prerequisites',[])
        if 'POST' not in prereqs:errors.append(f'{name}: missing postgame gate')
        for p in prereqs:
            if p!='POST' and p not in known:errors.append(f'{name}: unknown prerequisite {p}')
        for o in q.get('objectives',[]):
            objective_ids.append(o.get('id'))
            if not o.get('text'):errors.append(f'{name}: empty objective')
            if not o.get('id','').startswith(name+'_o'):errors.append(f'{name}: objective namespace mismatch')
        if source_ids:
            for s in q.get('research_lens',[]):
                if s not in source_ids:errors.append(f'{name}: unknown research source {s}')
    if len(objective_ids)!=len(set(objective_ids)):errors.append('Duplicate objective IDs')
    byid={q['id']:q for q in qs if q.get('id')}
    visiting=set();visited=set()
    def walk(k):
        if k in visiting:errors.append(f'Dependency cycle at {k}');return
        if k in visited:return
        visiting.add(k)
        for p in byid[k].get('prerequisites',[]):
            if p in byid:walk(p)
        visiting.remove(k);visited.add(k)
    for k in byid:walk(k)
    # A main quest may use optional results as content, but may not hard-require them.
    for q in qs:
        if q.get('kind')=='Main':
            for p in q.get('prerequisites',[]):
                if p in byid and byid[p].get('kind')!='Main':errors.append(f'{q["id"]}: optional quest hard-gates main line')
    chains=Counter(q.get('chain') for q in qs if q.get('kind')=='Companion')
    if len(chains)!=6 or any(n!=4 for n in chains.values()):errors.append('Companion chains must be six groups of four')
    regions=Counter(q.get('chain') for q in qs if q.get('kind')=='Regional')
    if len(regions)!=3 or any(n!=4 for n in regions.values()):errors.append('Regional chains must be three groups of four')
    return dict(status='passed' if not errors else 'failed',quest_count=len(qs),objective_count=len(objective_ids),category_counts=dict(counts),errors=errors,
      limits='Authoring-structure validation only. No current game source, save or playable build is tested.')

if __name__=='__main__':
    path=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).with_name('Millbrook_Quest_Catalogue_v2.json')
    source_ids=None
    if len(sys.argv)>2:
        with open(sys.argv[2],encoding='utf-8-sig',newline='') as f:source_ids={r['id'] for r in csv.DictReader(f)}
    result=validate(json.loads(path.read_text(encoding='utf-8')),source_ids)
    print(json.dumps(result,indent=2,ensure_ascii=False))
    sys.exit(0 if result['status']=='passed' else 1)
