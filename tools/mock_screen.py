import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
bg=cv2.cvtColor(cv2.imread('bg.png'),cv2.COLOR_BGR2RGB)[0:576]
bg=cv2.resize(bg,(1920,1080),interpolation=cv2.INTER_LANCZOS4)
S=Image.fromarray(bg).convert('RGBA')
def cut(f):
    im=cv2.cvtColor(cv2.imread(f),cv2.COLOR_BGR2RGB); mn=im.min(2)
    seed=(mn>225).astype('uint8'); n,lab,st,_=cv2.connectedComponentsWithStats(seed)
    edge=set(lab[0])|set(lab[-1])|set(lab[:,0])|set(lab[:,-1]); edge.discard(0)
    bgm=np.isin(lab,list(edge))
    for i in range(1,n):   # closed gaps between arm, coat and legs: large flat near-white areas
        if i not in edge and st[i,4]>700 and im[lab==i].mean()>250 and im[lab==i].std()<4: bgm|=lab==i
    near=cv2.dilate(bgm.astype('uint8'),np.ones((5,5),'uint8'))>0
    a=np.where(bgm,0,255).astype('float32'); soft=near&~bgm; a[soft]=np.clip((250-mn[soft].astype('float32'))/250*330,0,255)
    af=(a/255)[...,None]; col=np.where(af>0.02,(im-255*(1-af))/np.maximum(af,.02),0).clip(0,255)
    o=Image.fromarray(np.dstack([col,a]).astype('uint8'),'RGBA'); return o.crop(o.getbbox())
def put(f,x,foot,h,flip=False,tint=(1,1,1.06),rim=(255,120,60),dim=.94):
    c=cut(f); k=h/c.height; c=c.resize((int(c.width*k),h),Image.LANCZOS)
    if flip: c=c.transpose(Image.FLIP_LEFT_RIGHT)
    r=np.array(c).astype('float32'); r[...,:3]*=np.array(tint)*dim
    al=r[...,3]/255; sh=np.roll(al,(3,5 if not flip else -5),(0,1)); e=np.clip(al-sh,0,1)[...,None]; r[...,:3]=r[...,:3]*(1-.55*e)+np.array(rim)*.55*e
    c=Image.fromarray(r.clip(0,255).astype('uint8'),'RGBA'); y=foot-h; px=x-c.width//2
    ref=c.transpose(Image.FLIP_TOP_BOTTOM).resize((c.width,int(h*.7))); ra=np.array(ref).astype('float32'); ra[...,3]*=np.linspace(.36,0,ref.height)[:,None]; ref=Image.fromarray(ra.astype('uint8'),'RGBA').filter(ImageFilter.GaussianBlur(3)); S.alpha_composite(ref,(px,foot-8))
    s=Image.new('RGBA',S.size); ImageDraw.Draw(s).ellipse([x-h*.36,foot-16,x+h*.3,foot+12],fill=(0,0,6,170)); S.alpha_composite(s.filter(ImageFilter.GaussianBlur(5)))
    S.alpha_composite(c,(px,y))
H=292
put('A.png',690,850,H); put('B.png',1240,905,H+10,True,rim=(90,190,255))
# inked slash
L=Image.new('RGBA',(3840,2160)); d=ImageDraw.Draw(L); cx,cy=1500,1400
def arc(r0,r1,a0,a1,col):
    n=60; t=np.linspace(0,1,n); an=np.radians(a0+(a1-a0)*t); ri=r1-(r1-r0)*np.sin(np.pi*t)**.8
    d.polygon([(cx+r1*np.cos(q),cy+r1*.62*np.sin(q)) for q in an]+[(cx+r*np.cos(q),cy+r*.62*np.sin(q)) for q,r in zip(an[::-1],ri[::-1])],fill=col)
arc(300,452,-62,70,(20,60,190,255)); arc(330,446,-54,62,(70,170,255,255)); arc(388,440,-42,50,(235,250,255,255))
L=L.resize((1920,1080),Image.LANCZOS); g=L.filter(ImageFilter.GaussianBlur(16)); S.alpha_composite(g); S.alpha_composite(L)
# simple bars
d=ImageDraw.Draw(S,'RGBA'); F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',22)
for x,n,v,m in ((60,'DarthNox A',.86,.6),(1400,'DarthNox B',.63,.4)):
    d.text((x,40),n,font=F,fill='white',stroke_width=3,stroke_fill='black'); d.rectangle([x-3,73,x+463,95],fill=(0,0,0,235)); d.rectangle([x,76,x+460*v,92],fill=(255,190,40)); d.rectangle([x-3,99,x+300,109],fill=(0,0,0,235)); d.rectangle([x,101,x+297*m,107],fill=(70,170,255))
S.convert('RGB').save('mock.png')
