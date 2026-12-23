#!/usr/bin/env python3
"""Clips -> upscaled, trimmed, foot-anchored frames on big pages. python3 tools/bake_fighter.py nox|kries"""
import sys; sys.path.insert(0,'/home/claude/esr')
import numpy as np, cv2, json, os
from fast import up
os.chdir(os.path.dirname(__file__)+'/..'); O='public/art/'
PPU=7.4; NAT={768:5.28,1024:4.815,1536:9.94}; FOOT={768:674,1024:967,1536:1511}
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
MATHILDE={
 'idle':('guardk',range(4,50,4),'cell','ground'),
 'walk':('walk',[20,22,24,26,27,29,31,33,35,37,39,40,42,44],'cell','ground'),
 'run':('run',[16,17,19,20,21,23,24,25,27,28,29,31],'clip','ground'),
 'roll':('roll',[10,12,14,16,18,20,22,24,26,28,30,34,38],'mid','ground'),
 'squat':('jump',[14,17],'cell','ground'),
 'rise':('jump',[21,22],'mid','body'),
 'apex':('jump',[24,28,32],'mid','body'),
 'down':('jump',[35],'mid','body'),
 'land':('jump',[38,41],'mid','ground'),
 'block':('block',[18,22,30],'cell','ground'),
 'hurt':('hurt',[10,12,14,18,22],'cell','ground'),
 'fly':('knock',[20,22,25,29],'mid','body'),
 'drop':('knock',[31,32,33],'mid','body'),
 'thud':('knock',[35,37,39,42],'mid','ground'),
 'lie':('knock',[50],'mid','ground'),
 'wall':('wall',[31,32,33,34,36,40,44],'mid','body'),
 'getup':('getup',[6,9,12,16,20,25,27,30,32,34,38],'blend','ground'),
 'jab':('combo',[6,7,8,9,10,12],'cell','ground'),
 'poke':('combo',[16,17,18,19,20,22,25],'cell','ground'),
 'smash':('combo',[26,28,30,33,35,36,37,44,46],'cell','ground'),
 'thrust':('thrust',[8,11,15,19,20,24,32,44,49,52],'cell','ground'),
 'air':('airs',[11,14,20,23,24,26,28],'mid','body'),
 'vault':('vault',[14,16,18,20,22,24,27,31,34,36,37,38,39,41],'mid','body'),
 'launch':('launch',[19,21,22,23,24,25,27,30,36],'mid','body'),
 'whirl':('whirl',[4,5,7,9,12,15,17,20,22,25,27,31,34,37,40,43,45,47],'cell','ground'),
 'toss':('cast',[4,7,10,13,16,20,28,36,40],'cell','ground'),
 'twirl':('twirl',[8,10,12,14,16,18,20,22,24,26,28,30,32,34,38,41,43,46,48],'cell','ground'),
 'dive':('dive',[10,12,13,15,17,18,19,21,30,50],'mid','body'),
}
COD1EH={
 'idle':('guardk',range(4,50,4),'cell','ground'),
 'walk':('walk',[10,12,14,15,17,19,21,22,24,26,28,30,31,33],'cell','ground'),
 'run':('run',[27,29,31,33,35,37,38,40,42,44,46,48],'clip','ground'),
 'roll':('roll',[8,10,14,16,18,20,22,24,26,28],'cell','ground'),
 'squat':('jump',[12,15],'cell','ground'),
 'rise':('jump',[19,20],'mid','body'),
 'apex':('jump',[22,26,30],'mid','body'),
 'down':('jump',[32],'mid','body'),
 'land':('jump',[36,40],'mid','ground'),
 'block':('block',[13,17,26],'cell','ground'),
 'hurt':('hurt',[12,14,16,20,28],'cell','ground'),
 'fly':('knock',[14,20,26,30],'mid','body'),
 'drop':('knock',[32,34,36],'mid','body'),
 'thud':('knock',[38,40,43,47],'mid','ground'),
 'lie':('knock',[52],'mid','ground'),
 'wall':('wall',[12,14,16,19,22,28,36],'mid','body'),
 'getup':('getup',[12,14,18,22,23,25,27,29,31,33,38],'blend','ground'),
 'stab':('blade',[5,7,8,9,13,16,24],'cell','ground'),
 'up':('blade',[34,36,37,38,40,42,44,46],'cell','ground'),
 'lunge':('lunge',[11,12,13,14,16,20,30,41,43,45],'cell','ground'),
 'air':('airs',[7,10,13,16,18,20,22,25,27],'mid','body'),
 'throw':('throw',[8,9,10,11,13,17,24,25,26,28,32,40,43],'cell','ground'),
 'fan':('fan',[8,11,14,17,19,21,26,36,40,44],'cell','ground'),
 'bomb':('flip',[7,9,11,12,13],'cell','ground'),
 'flip':('flip',[20,22,23,24,25,26,28,29,31,32],'mid','body'),
 'rope':('rope',[7,10,12,15,18,24,32,38,42],'cell','ground'),
 'seal':('seal',[10,13,16,22,30],'cell','ground'),
 'izuna':('izuna',[10,15,16],'cell','ground'),
 'drop2':('izuna',[17,18,20,26,30,31,33,34,35,37],'mid','body'),
}
J4JC3={
 'idle':('guardk',range(4,50,4),'cell','ground'),
 'walk':('walk',[15,17,19,21,23,25,27,28,30,32,34,36,38,40],'cell','ground'),
 'run':('run',[24,25,26,28,29,30,31,32,33,34,36,37],'clip','ground'),
 'roll':('roll',[10,12,13,14,16,18,22,23,26,28,30,33],'cell','ground'),
 'squat':('jump',[7,10],'cell','ground'),
 'rise':('jump',[15,16],'mid','body'),
 'apex':('jump',[19,24,29],'mid','body'),
 'down':('jump',[32],'mid','body'),
 'land':('jump',[33,43],'mid','ground'),
 'block':('block',[18,20,30],'cell','ground'),
 'hurt':('hurt',[2,4,6,10,22],'cell','ground'),
 'fly':('knock',[11,16,24,33],'mid','body'),
 'drop':('knock',[36,37,38],'mid','body'),
 'thud':('knock',[40,42,44,48],'mid','ground'),
 'lie':('knock',[53],'mid','ground'),
 'wall':('wall',[4,6,8,12,20,32,44],'mid','body'),
 'getup':('getup',[2,8,13,16,20,25,30,34,38,41,44],'blend','ground'),
 'jab':('punch',[4,5,7,9,12,13],'cell','ground'),
 'hook':('punch',[14,15,17,20,22,25,28],'cell','ground'),
 'upper':('punch',[28,30,31,32,33,36,41,43,45],'cell','ground'),
 'hop':('airs',[18,20,22,24,28,34,40,44,50],'cell','ground'),
 'air':('airs',[18,20,22,24,28,34,40],'mid','body'),
 'ram':('headbutt',[4,6,7,8,12,20,34,37,39],'cell','ground'),
 'call':('call',[3,4,5,6,12,19,20,21,23,28,38,43,45],'cell','ground'),
 'swing':('swing',[5,7,9,10,12,14,16,18,20,36,38,40,42],'cell','ground'),
 'blow':('blow',[2,4,6,10,16,20,22,25,30,38,47,50,52],'cell','ground'),
 'whistle':('whistle',[4,7,10,14,20,26,29,31,33,40,46,49],'cell','ground'),
 'hammer':('hammer',[2,3,4,6,8,9,10,11,12,13,14,15,17],'cell','ground'),
}
GODSCHALK={
 'idle':('guardk',range(4,50,4),'cell','ground'),
 'walk':('walk',[14,16,18,20,23,25,27,29,31,33,35,38,40,42],'cell','ground'),
 'run':('run',[16,18,19,20,22,24,25,26,28,30,31,32],'clip','ground'),
 'roll':('roll',[9,11,13,15,17,19,21,23,26,29,33,39],'cell','ground'),
 'squat':('jump',[6,9],'cell','ground'),
 'rise':('jump',[14,15],'mid','body'),
 'apex':('jump',[18,22,28],'mid','body'),
 'down':('jump',[30],'mid','body'),
 'land':('jump',[34,42],'mid','ground'),
 'block':('block',[10,12,24],'cell','ground'),
 'hurt':('hurt',[14,16,20,26,32],'cell','ground'),
 'fly':('knock',[12,16,22,28],'mid','body'),
 'drop':('knock',[31,32,34],'mid','body'),
 'thud':('knock',[35,37,39,42],'mid','ground'),
 'lie':('knock',[50],'mid','ground'),
 'wall':('wall',[8,12,14,16,20,28,46],'mid','body'),
 'getup':('getup',[6,9,11,14,18,22,28,33,35,37,41],'blend','ground'),
 'shoot':('shoot',[4,8,11,12,14,20,30],'cell','ground'),
 'whip':('whip',[5,8,10,11,13,17],'cell','ground'),
 'over':('whip',[20,22,23,24,25,26,28,34],'cell','ground'),
 'hop':('airs',[8,10,12,14,16,20,30,36,38,42],'cell','ground'),
 'air':('airs',[10,12,14,16,22,30,36,38],'mid','body'),
 'aim':('aim',[6,10,14,15,20,24,30,40],'cell','ground'),
 'spin':('spin',range(4,42,2),'cell','ground'),
 'drink':('drink',[6,10,14,17,20,24,28,32,35,38,42,46,49],'cell','ground'),
 'coin':('coin',[6,10,14,16,18,20,24,28,32,38],'cell','ground'),
 'arms':('arms',[2,5,7,8,9,10,12,16,24,34,44,49,51,53],'cell','ground'),
}
CFG={'nox':(NOX,'raw/b',30,1),'kries':(KRIES,'raw/k',15,1),'mathilde':(MATHILDE,'raw/m',34,1),'cod1eh':(COD1EH,'raw/c',37,1),'j4jc3':(J4JC3,'raw/j',39,5.28/6.25),'godschalk':(GODSCHALK,'raw/g',35,1)}
WHO=sys.argv[1] if len(sys.argv)>1 else 'nox'; C,DIR,KNOCK,SIZE=CFG[WHO]; OLD=WHO in('nox','kries'); CACHE=f'raw/cache/{WHO}'; os.makedirs(CACHE,exist_ok=True)
sheets={}
def sheet(n):
    if n not in sheets: sheets[n]=(cv2.imread(f'{DIR}/{n}.png',cv2.IMREAD_UNCHANGED),json.load(open(f'{DIR}/{n}.json'))['frames'])
    return sheets[n]
def body(f):
    m=((f[...,3]>170)&((f[...,:3].max(2)<165) if OLD else (f[...,:3].min(2)<140))).astype('uint8'); m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((9,9),'uint8'))
    n,l,s,_=cv2.connectedComponentsWithStats(m); return l==1+np.argmax(s[1:,4])
items=[]; meta={}; same={}
for clip,(sh,fr,ax,ay) in C.items():
    if not os.path.exists(f'{DIR}/{sh}.png'): print('MISSING',sh); continue
    im,at=sheet(sh); L=[]
    for k in fr:
        r=at[str(k)]; f=im[r['y']:r['y']+r['h'],r['x']:r['x']+r['w']].copy(); N=r['w']; b=body(f); ys,xs=np.where(b)
        if not OLD and (sh in('wall','jump','roll','getup') or sh=='knock'):                      # bright loose bits: dust and flashes
            n,l,s,_=cv2.connectedComponentsWithStats((f[...,3]>20).astype('uint8')); main=l[ys[len(ys)//2],xs[len(xs)//2]]
            for q in range(1,n):
                if q!=main and (s[q,4]<60 or f[...,:3][l==q].min(1).mean()>95 or k<=KNOCK and sh=='knock' and s[q,4]<900): f[l==q]=0
        if sh=='blow' and k>=22:                                                                  # his breath is drawn by the game, as fire
            f[cv2.dilate(cv2.morphologyEx(((f[...,:3].min(2)>205)&(f[...,3]>40)).astype('uint8'),cv2.MORPH_OPEN,np.ones((5,5),'uint8')),np.ones((13,13),'uint8'))>0,3]=0
            n,l,s,_=cv2.connectedComponentsWithStats((f[...,3]>20).astype('uint8'))
            for q in range(1,n):
                if s[q,4]<2500: f[l==q]=0
        if WHO=='cod1eh' and sh in('run','roll','flip','izuna','jump'):                           # white holes left by the background removal
            n,l,s,_=cv2.connectedComponentsWithStats(((f[...,:3].min(2)>225)&(f[...,3]>150)).astype('uint8'))
            for q in range(1,n):
                if s[q,4]>45: f[cv2.dilate((l==q).astype('uint8'),np.ones((5,5),'uint8'))>0,3]=0
        if OLD and ((sh=='knock' and k>KNOCK) or sh in('punch','wall')):                                    # loose white dust blobs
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
        c=f[y0:y1,x0:x1]; s=PPU/NAT[N]*SIZE; al=c[...,3]
        if (sh,fr[i]) in same: same[(sh,fr[i])].append((clip,i,(x-x0)*s,(y-y0)*s)); continue
        same[(sh,fr[i])]=[(clip,i,(x-x0)*s,(y-y0)*s)]
        key=f'{CACHE}/{sh}_{fr[i]}_{round(s*1000)}'
        if os.path.exists(key+'.png') and os.path.getmtime(key+'.png')>os.path.getmtime(f'{DIR}/{sh}.png'): b=cv2.imread(key+'.png',-1)
        else: b=None
        if b is not None and b.shape[:2]==(round((y1-y0)*s),round((x1-x0)*s)): items.append((b,(sh,fr[i]))); continue
        # colour bleeds out under the transparent edge, so nothing gets a fringe
        solid=(al>200).astype('uint8'); _,lab=cv2.distanceTransformWithLabels(1-solid,cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
        yy,xx=np.where(solid>0); lut=np.zeros(lab.max()+1,int); lut[lab[yy,xx]]=np.arange(len(yy)); src=lut[lab]; rgb=c[...,:3].copy(); lo=al<=120; rgb[lo]=c[...,:3][yy[src],xx[src]][lo]
        w,h=round((x1-x0)*s),round((y1-y0)*s); big=cv2.resize(up(rgb[...,::-1]) if N<1536 else rgb[...,::-1],(w,h),interpolation=cv2.INTER_AREA)[...,::-1]
        A=cv2.resize(cv2.GaussianBlur(al,(3,3),.7).astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC)/255; A=np.clip((A-.5)*1.5+.46,0,1)
        out=np.dstack([big,(A*255).astype('uint8')]); cv2.imwrite(key+'.png',out); items.append((out,(sh,fr[i])))
    meta[clip]=[None]*len(L); print(clip,len(L),flush=True)
# shelves, tallest first
P=4096; items.sort(key=lambda t:-t[0].shape[0]); pages=[]; X=Y=SH=0; pg=None
for f,k in items:
    h,w=f.shape[:2]
    if pg is None or X+w+4>P:
        if pg is not None: X=0; Y+=SH+4
        SH=h
    if pg is None or Y+h>P: pg=np.zeros((P,P,4),'uint8'); pages.append(pg); X=Y=0; SH=h
    pg[Y:Y+h,X:X+w]=f; 
    for c,i,ax,ay in same[k]: meta[c][i]=[len(pages)-1,X,Y,w,h,round(ax,1),round(ay,1)]
    X+=w+4; used=Y+SH
for n,p in enumerate(pages):
    if n==len(pages)-1: p=p[:(used+3)//4*4]
    cv2.imwrite(O+f'{WHO}{n}.webp',p,[cv2.IMWRITE_WEBP_QUALITY,86]); print('page',n,p.shape,os.path.getsize(O+f'{WHO}{n}.webp')//1024,'KB')
json.dump({'ppu':PPU,'pages':len(pages),'h':[4096]*(len(pages)-1)+[(used+3)//4*4],'clips':meta},open(f'src/assets/hd/{WHO}.json','w'),separators=(',',':'))

if len(sys.argv)>2:                                                 # proof sheet: every frame at a common foot line
    S=150; cols=20; L=[(c,i,m) for c,M in meta.items() for i,m in enumerate(M)]; W=np.full((S*((len(L)+cols-1)//cols),S*cols,3),(130,112,104),'uint8')
    for n,(c,i,(p,X,Y,w,h,ax,ay)) in enumerate(L):
        q=.19*(1 if SIZE==1 else 1); f=pages[p][Y:Y+h,X:X+w]; f=cv2.resize(f,(max(1,int(w*q)),max(1,int(h*q))),interpolation=cv2.INTER_AREA); ox=n%cols*S+S//2-int(ax*q); oy=n//cols*S+S-22-int(ay*q)
        for yy in range(f.shape[0]):
            for_x0=max(0,-ox); Yy=oy+yy
            if 0<=Yy<W.shape[0]:
                x1=min(f.shape[1],W.shape[1]-ox); al=f[yy,for_x0:x1,3:]/255.; W[Yy,ox+for_x0:ox+x1]=W[Yy,ox+for_x0:ox+x1]*(1-al)+f[yy,for_x0:x1,:3]*al
        cv2.putText(W,f'{c}{i}',(n%cols*S+3,n//cols*S+12),0,.38,(0,255,255),1)
    cv2.imwrite(sys.argv[2],W)
