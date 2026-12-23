#!/usr/bin/env python3
"""Effects, onlookers and the train on one page. python3 tools/bake_fx.py"""
import sys; sys.path.insert(0,'/home/claude/esr')
import numpy as np, cv2, json, os
from fast import up
os.chdir(os.path.dirname(__file__)+'/..'); O='public/art/'
# name: (sheet, frames, output scale, centre anchor?)
WHO=sys.argv[1] if len(sys.argv)>1 else 'fx'
GUARD=[28,30,32,34,36,37,39,41]
C={'fx':{'wave':('raw/fx/wave_sheet',range(0,30,3),1.25,True),'burst':('raw/fx/hit_sheet',[0,4,8,12,15,16,17,18,20,22,24,27],1.0,True),
   'cat':('raw/b/cat',range(0,24,2),.42,False),'bouncer':('raw/b/bouncer',range(0,24,2),1.35,False),'girl':('raw/b/girl',range(0,24,2),1.3,False)},
 # Kries: void burst, sphere of cuts, cross cut, rift
 'kfx':{'surge':('raw/k/burst_sheet',[0,2,4,6,8,10,12,14,16],1.25,True),'sphere':('raw/k/sphere_sheet',[8,10,11,13,14,16,18,20,22,24,26],1.0,True),
   'cross':('raw/k/cross_sheet',range(0,18,2),1.1,True),'rift':('raw/k/rift_sheet',range(0,29,2),1.3,True)},
 # Mathilde, Cod1eh, J4Jc3, Godschalk
 'mfx':{'tornado':('raw/e/tornado_sheet',[24,26,28,30,0,2,4],1.45,False),'bolt':('raw/e/bolt_sheet',[0,3,6,10,20,22,25,28],1.35,False),
   'fire':('raw/e/fire_sheet',[0,3,7,10,14,18,22,26],1.5,True),'guard':('raw/e/bouncer_sheet',GUARD,1.55,False)},
 'gfx':{'smoke':('raw/e/smoke_sheet',[0,4,8,28],1.6,False),'laser':('raw/e/laser_sheet',[6,8,11,13,15,19,21,23],1.3,True),'skull':('raw/e/skull_sheet',[0,3,6,11,14,18,22,26],1.1,True),
   'angel':('raw/e/angel_sheet',range(0,14,2),.95,True)}}[WHO]
items=[]; meta={}
for n,(sh,fr,s,mid) in C.items():
    if not os.path.exists(sh+'.png'): continue
    im=cv2.imread(sh+'.png',cv2.IMREAD_UNCHANGED); at=json.load(open(sh+'.json'))['frames']; meta[n]=[None]*len(fr)
    F=[im[at[str(k)]['y']:at[str(k)]['y']+at[str(k)]['h'],at[str(k)]['x']:at[str(k)]['x']+at[str(k)]['w']].copy() for k in fr]
    N=F[0].shape[0]; al0=F[0][...,3]>120; ys,xs=np.where(al0); ax,ay=(N/2,N/2) if mid else ((xs.min()+xs.max())/2,np.percentile(ys,99.9))
    for i,f in enumerate(F):
        if n in('burst','sphere','cross','surge'): e=np.minimum(np.arange(N),np.arange(N)[::-1]); f[...,3]=(f[...,3]*np.clip(np.minimum(e[None],e[:,None])/60,0,1)).astype('uint8')
        if n=='surge':                                              # white holes the background removal left behind
            m=((f[...,:3].min(2)>246)&(f[...,3]>200)).astype('uint8'); m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3),'uint8')); k2,l,st,cn=cv2.connectedComponentsWithStats(m)
            for q in range(1,k2):
                if st[q,4]>90 and not (abs(cn[q][0]-N/2)<34 and cn[q][1]>N*.70): f[cv2.dilate((l==q).astype('uint8'),np.ones((7,7),'uint8'))>0,3]=0
        a=f[...,3]; ys,xs=np.where(a>8); x0,x1,y0,y1=max(0,xs.min()-4),min(N,xs.max()+5),max(0,ys.min()-4),min(N,ys.max()+5); c=f[y0:y1,x0:x1]; al=c[...,3]
        solid=(al>200).astype('uint8'); _,lab=cv2.distanceTransformWithLabels(1-solid,cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
        yy,xx=np.where(solid>0); lut=np.zeros(lab.max()+1,int); lut[lab[yy,xx]]=np.arange(len(yy)); src=lut[lab]; rgb=c[...,:3].copy(); lo=al<=120; rgb[lo]=c[...,:3][yy[src],xx[src]][lo]
        w,h=round((x1-x0)*s),round((y1-y0)*s); big=cv2.resize(up(rgb[...,::-1]),(w,h),interpolation=cv2.INTER_AREA)[...,::-1]
        A=np.clip(cv2.resize(al.astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC if s>1 else cv2.INTER_AREA)/255,0,1)
        items.append((np.dstack([big,(A*255).astype('uint8')]),n,i,(ax-x0)*s,(ay-y0)*s))
if WHO=='fx':
    # the train leaves the skyline and gets its own picture, so that it can drive
    sky=cv2.imread(O+'skyline.webp') if not os.path.exists('raw/fx/sky_full.png') else cv2.imread('raw/fx/sky_full.png')
    if not os.path.exists('raw/fx/sky_full.png'): cv2.imwrite('raw/fx/sky_full.png',sky)
    k=3072/1600; r=lambda v:int(round(v*k)); car=sky[r(396):r(463),r(1143):r(1459)].copy()
    for a,b in ((0,300),(366,787),(1000,1600)):
        strip=sky[r(377):r(394),r(a):r(b)]; sky[r(394):r(463),r(a):r(b)]=(cv2.resize(cv2.flip(strip,0),(strip.shape[1],r(463)-r(394)),interpolation=cv2.INTER_CUBIC)*.93).astype('uint8')
    cv2.imwrite(O+'skyline.webp',sky,[cv2.IMWRITE_WEBP_QUALITY,80])
    items.append((np.dstack([car,np.full(car.shape[:2],255,'uint8')]),'train',0,0,0)); meta['train']=[None]
if WHO in('mfx','gfx'):                                                       # things that only turn: one drawing each, cut from its white paper
    for n,w in ((('staff',900),) if WHO=='mfx' else (('kunai',330),('star',230),('coin',200),('safe',560))):
        i=cv2.imread(f'raw/e/{n}.png'); g=(i.min(2)>244).astype('uint8'); k2,l,st,_=cv2.connectedComponentsWithStats(g); out=np.zeros_like(g)
        for q in range(1,k2):
            edge=st[q,0]==0 or st[q,1]==0 or st[q,0]+st[q,2]>=1024 or st[q,1]+st[q,3]>=1024
            if edge or (n in('star','kunai') and st[q,4]>1500): out[l==q]=1
        al=cv2.GaussianBlur(cv2.erode(1-out,np.ones((3,3),'uint8'))*255,(3,3),0); ys,xs=np.where(al>60); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1; h=round(w*(y1-y0)/(x1-x0))
        f=cv2.resize(np.dstack([i,al])[y0:y1,x0:x1],(w,h),interpolation=cv2.INTER_AREA if w<x1-x0 else cv2.INTER_CUBIC); f=cv2.copyMakeBorder(f,3,3,3,3,cv2.BORDER_CONSTANT); f[...,:3][f[...,3]==0]=30; items.append((f,n,0,(w+6)/2,(h+6)/2)); meta[n]=[None]
P=4096; items.sort(key=lambda t:-t[0].shape[0]); pg=np.zeros((P*2,P,4),'uint8'); X=Y=0; SH=items[0][0].shape[0]
for f,n,i,ax,ay in items:
    h,w=f.shape[:2]
    if X+w+4>P: X=0; Y+=SH+4; SH=h
    pg[Y:Y+h,X:X+w]=f; meta[n][i]=[0,X,Y,w,h,round(float(ax),1),round(float(ay),1)]; X+=w+4
H=(Y+SH+3)//4*4; cv2.imwrite(O+WHO+'.webp',pg[:H],[cv2.IMWRITE_WEBP_QUALITY,88]); json.dump({'pages':1,'h':[H],'clips':meta},open(f'src/assets/hd/{WHO}.json','w'),separators=(',',':')); print(H,os.path.getsize(O+WHO+'.webp')//1024,'KB')
bg=np.full((H,P,3),100,'uint8'); a=pg[:H,:,3:]/255; cv2.imwrite(f'/tmp/{WHO}.png',cv2.resize((bg*(1-a)+pg[:H,:,:3]*a).astype('uint8'),None,fx=.4,fy=.4,interpolation=cv2.INTER_AREA)); 
