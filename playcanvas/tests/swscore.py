from PIL import Image
names=[l.split()[0] for l in open('sw/p.log') if ' [' in l and not l.startswith('errors')]
res=[]
for n in names:
  a=Image.open(f'sw/p_{n}.png').convert('L').resize((32,18)); b=Image.open(f'sw/o_{n}.png').convert('L').resize((32,18))
  pa=list(a.get_flattened_data()); pb=list(b.get_flattened_data())
  d=sum(x-y for x,y in zip(pa,pb))/len(pa); ad=sum(abs(x-y) for x,y in zip(pa,pb))/len(pa); res.append((ad,n,d))
for ad,n,d in sorted(res,reverse=True): print(f'{n:12s} mean {d:+5.1f}  abs {ad:5.1f}')
order=[n for ad,n,d in sorted(res,reverse=True)]
for k in range(0,len(order),6):
  sheet=Image.new('RGB',(1440,720))
  for i,n in enumerate(order[k:k+6]):
    x=(i%3)*480; y=(i//3)*360
    sheet.paste(Image.open(f'sw/p_{n}.png').convert('RGB').resize((480,180)),(x,y)); sheet.paste(Image.open(f'sw/o_{n}.png').convert('RGB').resize((480,180)),(x,y+180))
  sheet.save(f'sw/sheet{k//6}.png')
print(order)
