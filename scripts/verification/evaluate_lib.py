from check_lib import *
import re

def evaluate():
    staff=login('TESTSTAFF')
    scores=[]
    for i,(_,_,query) in enumerate(topics,1):
        client=login(f'R{i:02}')
        result=api(client,'ai/search',dict(query=query,genre='',availability=''))
        expected={f'B{j:02}' for j in (i,i+20,i+40)}
        hit=bool(set(result['bookIds']) & expected) and result['method']=='embedding'
        scores.append(hit)
        print('search',i,hit,result['method'],result['bookIds'],flush=True)
    print('Top5',sum(scores),'/20',flush=True)
    print('vector rows',sql('select count(*) from library_embedding'))
    good=0
    sources={x['id']:x['description'] for x in api(staff,'library')['books']}
    for i in range(1,11):
        book=f'B{i:02}'
        start=time.monotonic()
        output=api(staff,f'ai/books/{book}/summary')
        sentences=re.split(r'(?<=[.!?…])\s+',output['summary'])
        match=all(s in sources[book] for s in sentences)
        passed=(match and 3<=len(sentences)<=5 and output['source'].startswith('AI')) if i<=8 else not output['summary']
        good+=passed
        print('summary',i,passed,output['source'],round(time.monotonic()-start,2),flush=True)
    print('summary total',good,'/10',flush=True)
    result=api(staff,'ai/books/B01/summary')
    assert result['summary']
    print('cache rows',sql('select count(*) from library_summary'))
    rec=valid=fallback=0
    for i in range(1,11):
        client=login(f'R{i:02}')
        if i<=6:api(client,'library/preference',dict(enabled=True),'PUT')
        data=api(client,'ai/recommendations')
        ids=data['bookIds']
        if i<=6:
            valid+=data['status']=='ready' and len(ids)<=5 and len(ids)==len(set(ids)) and not {f'B{i:02}',f'B{i+20:02}'}&set(ids) and set(ids)==set(data['reasons'])
            rec+=f'B{i+40:02}' in ids
        else:
            fallback+=data['status']=='disabled' and len(ids)==5 and not data['reasons']
        print('recommend',i,data['status'],ids,flush=True)
    print('valid',valid,'/6 matching',rec,'/6 fallback',fallback,'/4')
    if not (sum(scores)>=16 and good==10 and valid==6 and rec>=5 and fallback==4):
        raise SystemExit('Evaluation targets not met')
if __name__=='__main__':evaluate()
