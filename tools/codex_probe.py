import sys, numpy as np
from PIL import Image
d = sys.argv[1]
for n in ['move','attack','react']:
    a=np.asarray(Image.open(f'{d}/{n}.png').convert('RGB')).astype(int)
    op=(np.minimum(a[...,0],a[...,2])-a[...,1])<60
    r_,g_,b_=a[...,0],a[...,1],a[...,2]
    boot=op&(r_>g_+25)&(g_>b_)&(r_<150)&(r_>60)   # brown boots
    print(n)
    for r in range(4):
        row=[]
        for c in range(6):
            cell=op[r*256:(r+1)*256,c*256:(c+1)*256]
            ys,xs=np.where(cell)
            if not len(ys): row.append('empty'); continue
            by,bx=np.where(boot[r*256:(r+1)*256,c*256:(c+1)*256])
            row.append(f'x{xs.min()}-{xs.max()} y{ys.min()}-{ys.max()} boot{by.max() if len(by) else -1}')
        print(' ',r,' | '.join(row))
