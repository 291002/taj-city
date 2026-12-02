import cv2, numpy as np, subprocess, imageio_ffmpeg, sys
SRC=r"D:\taj city\PixVerse_V6_Image_Text_720P_Create_a_4second_p.mp4"
DST=sys.argv[1]
v=cv2.VideoCapture(SRC); fr=[]
while True:
    ok,f=v.read()
    if not ok: break
    fr.append(f)
H,W=fr[0].shape[:2]
# working region (covers every watermark position) and an outer ring for sky sampling
X0,X1,Y0,Y1=925,1248,0,112
RX0,RX1,RY1=895,1248,150
ref=np.median(np.stack([f[:RY1,RX0:RX1] for f in fr[75:84]]),0).astype(np.float32)

yy,xx=np.mgrid[0:RY1,RX0:RX1].astype(np.float32)
def basis(y,x):
    y=y/100.0; x=(x-1000)/100.0
    return np.stack([np.ones_like(x),x,y,x*x,x*y,y*y],-1)
B=basis(yy,xx)
inR=np.zeros((RY1,RX1-RX0),bool); inR[Y0:Y1,X0-RX0:X1-RX0]=True

textzone=(xx>=1070)&(xx<=1235)&(yy>=100)
def skyfit(img, sample):
    sample=sample&~textzone
    out=np.empty_like(img)
    for c in range(3):
        m=sample.copy()
        for it in range(3):
            coef,*_=np.linalg.lstsq(B[m],img[...,c][m],rcond=None)
            fit=B@coef
            m=sample&(np.abs(img[...,c]-fit)<8)
        out[...,c]=fit
    return out

# logo mask from the clean reference: emblem/text differ strongly from the smooth sky
lm0=np.zeros(inR.shape,bool)
for it in range(2):
    samp=(~lm0)&(xx>=1060)
    sk=skyfit(ref,samp)
    lm0=(np.abs(ref-sk).max(-1)>22)&(xx>=1060)
hsv=cv2.cvtColor(np.clip(ref,0,255).astype(np.uint8),cv2.COLOR_BGR2HSV).astype(np.float32)
gold=(hsv[...,1]>80)&(hsv[...,0]<35)
dark=(ref.mean(-1) < sk.mean(-1)-35)
box=(xx>=1080)&(xx<=1225)&(yy>=12)&(yy<=118)
cand=((gold|dark)&box).astype(np.uint8)
cand=cv2.morphologyEx(cand,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))
n,lab,stats,_=cv2.connectedComponentsWithStats(cand)
keep=np.zeros_like(cand)
for k in range(1,n):
    if stats[k,cv2.CC_STAT_AREA]>=40: keep[lab==k]=1
logo=cv2.dilate(keep,np.ones((3,3),np.uint8)).astype(bool)
cv2.imwrite(sys.argv[1]+'.logomask.png',(logo*255).astype(np.uint8))
logoA=cv2.GaussianBlur(logo.astype(np.float32),(0,0),0.8)[...,None]
print('logo px',logo.sum())

ff=imageio_ffmpeg.get_ffmpeg_exe()
p=subprocess.Popen([ff,'-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r','24','-i','-',
   '-c:v','libx264','-preset','slow','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart','-an',DST],stdin=subprocess.PIPE)
core=np.zeros(inR.shape,np.float32); core[0:Y1-14, X0-RX0+16:]=1
feather=cv2.GaussianBlur(core,(0,0),5)
feather[0:6]=feather[6:7]; feather[:,-6:]=feather[:,-7:-6]  # frame top/right edges need no fade
union=np.zeros(inR.shape,bool)
for i,f in enumerate(fr):
    reg=f[:RY1,RX0:RX1].astype(np.float32)
    samp=(~inR)&(~logo)
    sk=skyfit(reg,samp)
    diff=reg-sk
    dm=diff.min(-1)
    seed=(dm>14)&inR&(~logo)
    low=((dm>3)&inR&(~logo)).astype(np.uint8)
    low=cv2.dilate(low,np.ones((3,3),np.uint8))
    n,lab=cv2.connectedComponents(low)
    ids=np.unique(lab[seed]); ids=ids[ids>0]
    wm=np.isin(lab,ids)&inR&(~logo)
    union|=seed
    wm=cv2.dilate(wm.astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(13,13))).astype(np.float32)
    wm=cv2.GaussianBlur(wm,(0,0),2.5)[...,None]*feather[...,None]
    grain=cv2.GaussianBlur(np.random.default_rng(i).normal(0,1.2,reg.shape).astype(np.float32),(0,0),0.7)
    out=reg*(1-wm)+(sk+grain)*wm
    la=logoA*inR[...,None]
    out=out*(1-la)+ref*la
    f2=f.copy(); f2[:RY1,RX0:RX1]=np.clip(out,0,255).astype(np.uint8)
    p.stdin.write(f2.tobytes())
p.stdin.close(); p.wait(); ys,xs=np.nonzero(union); print('done',len(fr),'wm bbox x',xs.min()+RX0,xs.max()+RX0,'y',ys.min(),ys.max())
