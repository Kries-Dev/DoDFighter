#!/usr/bin/env python3
"""Clips -> upscaled, trimmed, foot-anchored frames on big pages. python3 tools/bake_fighter.py nox|kries"""
import sys; sys.path.insert(0,'/home/claude/esr')
import numpy as np, cv2, json, os
from fast import up
os.chdir(os.path.dirname(__file__)+'/..'); O='public/art/'
PPU=7.4; NAT={768:5.28,1024:4.815}; FOOT={768:674,1024:967}
# clip: (sheet, frames, x anchor, y anchor). x: cell | feet | mid | clip   y: ground | body
NOX={
 'idle':('guard',range(4,50,4),'cell','ground'),
 'walk':('swalk',range(14,41,2),'cell','ground'),
 'run':('srun',range(21,33),'clip','ground'),
 'roll':('roll',range(20,43,2),'mid','ground'),
 'squat':('jump',[12,15],'cell','ground'),
 'rise':('jump',[20,21],'mid','body'),
 'apex':('jump',[24,30,36],'mid','body'),
 'down':('jump',[42],'mid','body'),
 'land':('jump',[45,49],'mid','ground'),
 'block':('block',[18,20,28],'cell','ground'),
 'hurt':('hurt',[18,22,26,32,38],'cell','ground'),
 'fly':('knock',[20,23,26,29],'mid','body'),
 'drop':('knock',[31,33,35],'mid','body'),
 'thud':('knock',[37,39,41,44],'mid','ground'),
 'lie':('knock',[50],'mid','ground'),
 'wall':('wall',[32,36,40,42,44,46,48],'mid','body'),
 'getup':('getup',[7,9,10,12,14,16,18,20,21,23,26],'blend','ground'),
 'slash1':('triple',[7,8,9,10,11,12,13],'feet','ground'),
 'slash2':('triple',[15,17,18,19,20,21,22],'feet','ground'),
 'slash3':('triple',[24,25,26,27,28,29,30,32,33,34,35],'feet','ground'),
 'quick':('quick',[3,4,5,6,7,8,9,10,12,14,16,18],'feet','ground'),
 'air':('airs',[20,26,28,29,30,31],'mid','body'),
 'cyclone':('cyclone',[6,10,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,33,37,40],'cell','ground'),
 'rising':('rising',[4,6,8,10,11,12,13,14,15,16,18,21],'cell','body'),
 'wave':('wave',[18,22,28,34,36,37,38,39,40,42,47],'feet','ground'),
 'lunge':('lunge',[17,21,24,25,26,27,28,30,33,37],'feet','ground'),
}
KRIES={
 'idle':('guardk',range(4,50,4),'cell','ground'),
 'walk':('walk',range(10,50,3),'cell','ground'),
 'run':('run',range(32,46),'clip','ground'),
 'roll':('roll',[12,13,14,16,20,24,28,31,34],'cell','ground'),
 'squat':('jump',[4,8],'cell','ground'),
 'rise':('jump',[12,14],'mid','body'),
 'apex':('jump',[18,22,26],'mid','body'),
 'down':('jump',[29],'mid','body'),
 'land':('jump',[36,41],'mid','ground'),
 'block':('block',[18,20,28],'cell','ground'),
 'hurt':('hurt',[8,10,12,14,18],'cell','ground'),
 'fly':('knock',[20,24,28,32],'mid','body'),
 'drop':('knock',[36,39,41],'mid','body'),
 'thud':('knock',[43,45,46,48],'mid','ground'),
 'lie':('knock',[52],'mid','ground'),
 'wall':('wall',[12,13,14,15,16,17,18],'mid','body'),
 'getup':('getup',[5,8,11,14,18,22,25,28,31,33,36],'blend','ground'),
 'jab':('punch',[8,10,14,16,19,22],'cell','ground'),
 'cross':('punch',[24,26,28,30,34,38,40],'cell','ground'),
 'finish':('finish',[7,9,13,17,19,21,25,29,31,33,35,38],'cell','ground'),
 'cut':('flurry',[3,9,10,11,16,17,22,23,24,28,29,30,32,34,36,37,38,40],'cell','ground'),
 'kick':('kick',[8,10,11,12,16,24,32,36,38,40],'cell','ground'),
 'round':('round',[7,10,13,16,18,19,22,25,28,31],'mid','body'),
 'drawcut':('drawcut',[19,21,22,23,24,26,30,38],'cell','ground'),
 'sheathe':('sword1',[24,34,38,39,40,42,46],'cell','ground'),
 'surge':('surge',[8,11,14,20,21,22,24,25,26,28,34,44,46,48],'cell','ground'),
 'rush':('rush',[6,8,12,18,24,30,48],'cell','ground'),
}
WHO=sys.argv[1] if len(sys.argv)>1 else 'nox'; C,DIR,KNOCK={'nox':(NOX,'raw/b',30),'kries':(KRIES,'raw/k',15)}[WHO]
sheets={}
def sheet(n):
    if n not in sheets: sheets[n]=(cv2.imread(f'{DIR}/{n}.png',cv2.IMREAD_UNCHANGED),json.load(open(f'{DIR}/{n}.json'))['frames'])
    return sheets[n]
def body(f):
    m=((f[...,3]>170)&(f[...,:3].max(2)<165)).astype('uint8'); m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((9,9),'uint8'))
    n,l,s,_=cv2.connectedComponentsWithStats(m); return l==1+np.argmax(s[1:,4])
items=[]; meta={}
for clip,(sh,fr,ax,ay) in C.items():
    im,at=sheet(sh); L=[]
    for k in fr:
        r=at[str(k)]; f=im[r['y']:r['y']+r['h'],r['x']:r['x']+r['w']].copy(); N=r['w']; b=body(f); ys,xs=np.where(b)
        if (sh=='knock' and k>KNOCK) or sh in('punch','wall'):                                    # loose white dust blobs
            n,l,s,_=cv2.connectedComponentsWithStats((f[...,3]>20).astype('uint8')); f[l!=l[ys[len(ys)//2],xs[len(xs)//2]]]=0
        if clip=='air':                                             # landing dust doesn't belong in the air
            low=(f[...,:3].min(2)>120)&(np.arange(N)[:,None]>bot-N*.09); f[low]=0
        e=np.minimum(np.arange(N),np.arange(N)[::-1]); e=np.clip(np.minimum(e[None],e[:,None])/40,0,1); f[...,3]=(f[...,3]*e).astype('uint8')   # nothing ends in a hard cut
        bot=np.percentile(ys,99.8); foot=xs[ys>bot-N*.05]; L.append([f,N,xs.mean(),(foot.min()+foot.max())/2,bot])
    for i,(f,N,mid,feet,bot) in enumerate(L):
        q=N/2; x={'cell':q,'mid':mid,'feet':feet,'clip':np.mean([l[2] for l in L]),'blend':L[0][2]+(q-L[0][2])*min(1,i/6)}[ax]
        y=FOOT[N] if ay=='ground' else bot
        if clip=='rising' and fr[i]<11: y=FOOT[N]
        a=f[...,3]; ys,xs=np.where(a>8); x0,x1,y0,y1=max(0,xs.min()-4),min(N,xs.max()+5),max(0,ys.min()-4),min(N,ys.max()+5)
        c=f[y0:y1,x0:x1]; s=PPU/NAT[N]; al=c[...,3]
        # colour bleeds out under the transparent edge, so nothing gets a fringe
        solid=(al>200).astype('uint8'); _,lab=cv2.distanceTransformWithLabels(1-solid,cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
        yy,xx=np.where(solid>0); lut=np.zeros(lab.max()+1,int); lut[lab[yy,xx]]=np.arange(len(yy)); src=lut[lab]; rgb=c[...,:3].copy(); lo=al<=120; rgb[lo]=c[...,:3][yy[src],xx[src]][lo]
        w,h=round((x1-x0)*s),round((y1-y0)*s); big=cv2.resize(up(rgb[...,::-1]),(w,h),interpolation=cv2.INTER_AREA)[...,::-1]
        A=cv2.resize(cv2.GaussianBlur(al,(3,3),.7).astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC)/255; A=np.clip((A-.5)*1.5+.46,0,1)
        items.append((np.dstack([big,(A*255).astype('uint8')]),clip,i,(x-x0)*s,(y-y0)*s))
    meta[clip]=[None]*len(L); print(clip,len(L),flush=True)
# shelves, tallest first
P=4096; items.sort(key=lambda t:-t[0].shape[0]); pages=[]; X=Y=SH=0; pg=None
for f,c,i,ax,ay in items:
    h,w=f.shape[:2]
    if pg is None or X+w+4>P:
        if pg is not None: X=0; Y+=SH+4
        SH=h
    if pg is None or Y+h>P: pg=np.zeros((P,P,4),'uint8'); pages.append(pg); X=Y=0; SH=h
    pg[Y:Y+h,X:X+w]=f; meta[c][i]=[len(pages)-1,X,Y,w,h,round(ax,1),round(ay,1)]; X+=w+4; used=Y+SH
for n,p in enumerate(pages):
    if n==len(pages)-1: p=p[:(used+3)//4*4]
    cv2.imwrite(O+f'{WHO}{n}.webp',p,[cv2.IMWRITE_WEBP_QUALITY,86]); print('page',n,p.shape,os.path.getsize(O+f'{WHO}{n}.webp')//1024,'KB')
json.dump({'ppu':PPU,'pages':len(pages),'h':[4096]*(len(pages)-1)+[(used+3)//4*4],'clips':meta},open(f'src/assets/hd/{WHO}.json','w'),separators=(',',':'))
