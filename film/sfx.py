# 効果音と音楽を計算で作る（録音は使わない）。 python sfx.py → snd/x_*.wav
import numpy as np
from scipy.signal import lfilter,butter,sosfilt,fftconvolve
from scipy.io import wavfile
SR=48000;rng=np.random.default_rng(5);TAU=2*np.pi
def T(d):return np.arange(int(d*SR))/SR
def save(n,x,p=.9):
    x=np.asarray(x,float);m=np.abs(x).max() or 1;x=x/m*p;f=min(len(x),400);x[-f:]=(x[-f:].T*np.linspace(1,0,f)).T;wavfile.write(f'snd/x_{n}.wav',SR,(x*32767).astype(np.int16))
def bp(x,a,b,o=2):return sosfilt(butter(o,[a,b],'band',fs=SR,output='sos'),x)
def lp(x,f,o=2):return sosfilt(butter(o,f,'low',fs=SR,output='sos'),x)
def hp(x,f,o=2):return sosfilt(butter(o,f,'high',fs=SR,output='sos'),x)
noise=lambda n:rng.standard_normal(n)
def sweep(f):return np.sin(TAU*np.cumsum(f)/SR)
def voice(f0,amp,F,asp,br=.06):
    """f0,amp,asp:時間ごと F:[(f,bw,g)…] f は時間ごとでもよい"""
    n=len(f0);jit=1+.012*lp(noise(n),30)*8/ (np.abs(lp(noise(n),30)).max()*8+1e-9)
    ph=np.cumsum(f0*jit)/SR;fr=ph%1
    src=np.where(fr<.6,.5-.5*np.cos(np.pi*fr/.6*1.0),0)*1.0;src=np.where((fr>=.6)&(fr<.75),np.cos(np.pi*(fr-.6)/.3),src)
    src=np.diff(src,prepend=0)*30+noise(n)*br*(fr<.7)
    ex=src*amp+noise(n)*asp*.35
    out=np.zeros(n);B=96
    for f,bw,g in F:
        f=np.broadcast_to(np.asarray(f,float),(n,));z=np.zeros(2);y=np.empty(n)
        for i in range(0,n,B):
            r=np.exp(-np.pi*bw/SR);c=2*r*np.cos(TAU*f[i]/SR)
            y[i:i+B],z=lfilter([1-r],[1,-c,r*r],ex[i:i+B],zi=z)
        out+=g*y
    return hp(out,90)
def laugh(base,hz,n,seed,vow='a',ln=1.):
    r=np.random.default_rng(seed);L=n/hz+.4;t=T(L);f0=np.zeros(len(t));am=np.zeros(len(t));asp=np.zeros(len(t))
    for i in range(n):
        s=(i+.08*r.random())/hz;d=.115*ln+.02*r.random();e=(1-.45*i/n)*(.85+.3*r.random());k=(t-s)/d;on=(k>0)&(k<1)
        env=np.where(on,np.sin(np.pi*np.clip(k,0,1)**.6)**1.2,0);am+=env*e
        h=(t-s+.05)/.07;asp+=np.where((h>0)&(h<1),np.sin(np.pi*np.clip(h,0,1)),0)*.5*e+env*.12
        g=base*(1.25-.35*i/n)*(1+.12*r.random());f0=np.where((t>s-.06)&(t<s+1/hz-.06),g*(1.18-.3*np.clip(k,0,1.5)),f0)
    f0=np.where(f0==0,base,f0);V={'a':[(820,90,1),(1300,110,.7),(2650,160,.32),(3500,220,.18)],'e':[(560,80,1),(1850,120,.55),(2550,160,.35),(3500,220,.15)],'o':[(520,80,1),(950,100,.7),(2500,160,.18),(3300,220,.1)]}[vow]
    s=1+.07*(r.random()-.5);return voice(f0,am,[(f*s,b,g) for f,b,g in V],asp)
def room(x,w=.25,d=.9):
    t=T(d);h=[noise(len(t))*np.exp(-t*5.5)*np.minimum(1,t/.012) for _ in 'LR'];o=[]
    for q in h:
        q=lp(q,5200);q/=np.sqrt((q**2).sum());y=fftconvolve(x,q);z=np.zeros(len(y));z[:len(x)]=x;o.append(z+w*y*2.2)
    return np.stack(o,1)
def mixv(L,d):
    o=np.zeros((int(d*SR),2))
    for x,at,g,pan in L:
        i=int(at*SR);x=x[:len(o)-i];o[i:i+len(x),0]+=x*g*np.sqrt((1-pan)/2)*1.4;o[i:i+len(x),1]+=x*g*np.sqrt((1+pan)/2)*1.4
    return o
def wet(o,w=.22):
    a=room(o[:,0],w);b=room(o[:,1],w);return np.stack([a[:,0],b[:,1]],1)
if __name__=='__main__':
    N=lambda x:x/np.abs(x).max()
    save('laugh3',wet(mixv([(N(laugh(175,4.6,11,1)),0,.8,-.5),(N(laugh(215,4.6,10,2,'e')),.12,.6,.5),(N(laugh(150,4.6,11,3)),.06,.8,.05)],3.)))
    save('laugh3b',wet(mixv([(N(laugh(190,4.6,14,11)),0,.8,-.45),(N(laugh(235,5.1,14,12)),.2,.65,.5),(N(laugh(140,4.3,12,13,'o')),.1,.8,.1),(N(laugh(260,5.4,8,14,'e',.8)),1.1,.45,-.2)],3.8)))
    save('laughbig',wet(mixv([(N(laugh(140+22*i,4.2+.25*i,13,20+i,'aeaoae'[i])),.07*i,.7,(-1)**i*.12*i) for i in range(6)],3.9),.3))
    save('chuckle',wet(mixv([(N(laugh(165,5,5,31,'e',.8)),0,.7,0)],1.6)))
    t=T(1.05);u=t/1.05;f0=np.interp(u,[0,.1,.35,.7,1],[230,300,345,280,190])*(1+.03*np.sin(TAU*6.5*t));am=np.interp(u,[0,.03,.5,.85,1],[0,1,.9,.5,0]);F1=np.interp(u,[0,.45,.8,1],[560,540,330,320]);F2=np.interp(u,[0,.45,.8,1],[900,950,2100,2200])
    save('ouch',wet(mixv([(N(voice(f0,am,[(F1,80,1),(F2,110,.7),(2600,170,.3),(3500,220,.15)],am*.1)),0,1,0)],1.3)))
    # はっと息をのむ「ห๊ะ!?」3人
    def ha(b,s):
        t=T(.42);u=t/.42;f=np.interp(u,[0,.2,1],[b,b*1.18,b*1.65]);a=np.interp(u,[0,.12,.6,1],[0,1,.8,0]);return N(voice(f,a,[(780+20*s,90,1),(1280,110,.7),(2650,160,.3)],np.interp(u,[0,.1,.25,1],[1,.7,.1,.05])))
    save('huh',wet(mixv([(ha(170,0),0,.8,-.4),(ha(205,1),.05,.7,.4),(ha(150,2),.09,.7,0)],.8)))
    # ばねの音
    t=T(.7);save('boing',np.sin(TAU*np.cumsum(190+140*np.exp(-t*2)+90*np.sin(TAU*(17-9*t)*t)*np.exp(-t*3))/SR)*np.exp(-t*4.5)+.3*np.sin(2*TAU*np.cumsum(190+140*np.exp(-t*2)+90*np.sin(TAU*(17-9*t)*t)*np.exp(-t*3))/SR)*np.exp(-t*7))
    # スローに入る
    t=T(1.1);save('slow',lp(noise(len(t))*np.exp(-t*3)*np.minimum(1,t/.05),900)*1.2+sweep(150*np.exp(-t*1.6)+34)*np.exp(-t*2.2)*.9)
    t=T(.9);save('rise',hp(lp(noise(len(t))*(t/.9)**2.2,6000),500)+.25*sweep(200+900*(t/.9)**2)*(t/.9)**2)
    # 心臓
    t=T(.6);b=lambda at,g:np.where(t>at,sweep(70*np.exp(-np.maximum(t-at,0)*9)+42)*np.exp(-np.maximum(t-at,0)*17)*g,0);save('heart',b(0,1)+b(.2,.75))
    t=T(3.4);save('ring',(np.sin(TAU*3950*t)+.5*np.sin(TAU*3961*t))*np.exp(-t*1.1)*np.minimum(1,t/.02)*.6+lp(noise(len(t)),160)*np.exp(-t*2.5)*2)
    # ピヨピヨ
    o=np.zeros(int(3.2*SR))
    for i in range(12):
        t=T(.12);c=np.sin(np.pi*t/.12)**1.5*sweep(2700+1500*np.sin(np.pi*t/.12*1.2)+(i%3)*330);j=int((i*.26+(.09 if i%2 else 0))*SR);o[j:j+len(c)]+=c*(.6+.4*(i%3==0))
    save('birds',room(o,.15))
    # 題字：低い一発と、きらっとした和音
    t=T(2.6);x=sweep(95*np.exp(-t*7)+41)*np.exp(-t*2.6)*1.3+lp(noise(len(t))*np.exp(-t*9),2600)*.6
    for f,g in((392,.3),(587.3,.28),(784,.24),(987.8,.2),(1174.7,.16),(1568,.1)):x+=g*np.sin(TAU*f*t+rng.random()*6)*np.exp(-t*(1.3+f/1500))*np.minimum(1,t/.004)
    save('title',room(x,.3))
    # 電球 ピコーン
    t=T(1.6);x=np.zeros(len(t))
    for at,f in((0,1318.5),(.085,1975.5)):
        q=np.maximum(t-at,0)
        for h,g in((1,1),(2.76,.35),(5.4,.12)):x+=np.where(t>=at,np.sin(TAU*f*h*q)*np.exp(-q*(3.2+h))*g,0)
    save('ding',room(x,.25))
    # 落ちてくる ヒュ〜
    t=T(1.6);u=t/1.6;save('fall',sweep(1900*(1-u)**1.0*.75+430+12*np.sin(TAU*6*t))*np.minimum(1,t/.05)*(.35+.65*u))
    t=T(.8);u=t/.8;save('up',sweep(420+1700*u**1.4+10*np.sin(TAU*7*t))*np.minimum(1,t/.03)*np.minimum(1,(1-u)/.1))
    # ポコッ
    t=T(.35);save('bonk',np.sin(TAU*np.cumsum(560+160*np.exp(-t*60))/SR)*np.exp(-t*24)+.5*np.sin(TAU*1420*t)*np.exp(-t*55)+.6*np.sin(TAU*np.cumsum(150*np.exp(-t*8)+80)/SR)*np.exp(-t*18)+bp(noise(len(t)),700,3500)*np.exp(-t*160)*.5)
    # 爆発とがれき
    t=T(3.2);x=sweep(120*np.exp(-t*5)+30)*np.exp(-t*2)*1.6+lp(noise(len(t)),420)*np.exp(-t*2.3)*3+bp(noise(len(t)),500,5000)*np.exp(-t*11)*1.2
    for i in range(60):
        at=.12+rng.random()**1.6*2.2;q=T(.05);c=bp(noise(len(q)),600+rng.random()*2500,3500+rng.random()*3000)*np.exp(-q*(90+rng.random()*120))*(.1+.35*rng.random())*(1-at/2.9);j=int(at*SR);x[j:j+len(c)]+=c
    save('blast',room(x,.3,1.4))
    # 耳をかすめる：左から右へ
    t=T(1.);u=(t-.45);e=np.exp(-(u/.13)**2);w=noise(len(t));y=np.zeros(len(t));B=128;z=np.zeros(4)
    from scipy.signal import iirpeak
    zz=np.zeros(2)
    for i in range(0,len(t),B):
        f=1500*(1.5-.75*np.tanh(u[i]/.12));b,a=iirpeak(f,1.6,fs=SR);y[i:i+B],zz=lfilter(b,a,w[i:i+B],zi=zz)
    y=y*e+.3*sweep(520*(1.35-.45*np.tanh(u/.1)))*e;p=np.clip(.5+.5*np.tanh(u/.13),.03,.97);save('graze',np.stack([y*np.sqrt(1-p),y*np.sqrt(p)],1))
    # ひざががくがく
    t=T(1.6);save('shiver',np.sin(TAU*np.cumsum(300+25*np.sin(TAU*13*t))/SR)*(.5+.5*np.sign(np.sin(TAU*13*t)))*np.minimum(1,t/.05)*np.exp(-t*.8)*.5)
    t=T(.5);save('pop',sweep(300+900*t/.5*np.exp(-t*3))*np.exp(-t*26))
    # ---- 音楽：しのび足（ピチカート）112 BPM ----
    def pluck(f,d,g=1,br=.5):
        n=int(d*SR);P=int(SR/f);b=lp(noise(P*3),min(9000,f*14))[P:2*P];b-=b.mean();y=np.zeros(n);y[:P]=b;a=np.zeros(P+2);a[0]=1;k=.994-.012*br;a[P]=-k*.5;a[P+1]=-k*.5;o=lfilter([1],a,y);return o/np.abs(o).max()*g*np.exp(-T(d)[:n]*(3+br*3))
    def kit(k):
        if k=='k':t=T(.25);return sweep(120*np.exp(-t*28)+46)*np.exp(-t*14)
        if k=='s':t=T(.2);return bp(noise(len(t)),900,7000)*np.exp(-t*24)*.6+np.sin(TAU*190*t)*np.exp(-t*30)*.6
        if k=='h':t=T(.06);return hp(noise(len(t)),7500)*np.exp(-t*75)*.35
        if k=='c':t=T(.12);return bp(noise(len(t)),1500,4500)*np.exp(-t*50)*.5
    m2f=lambda m:440*2**((m-69)/12)
    def sneak(bars,bpm=116,seed=1,major=False):
        b=60/bpm;o=np.zeros((int((bars*4*b+1.5)*SR),2));r=np.random.default_rng(seed)
        def add(x,at,g,p=0):
            i=int(at*SR);x=x[:len(o)-i];o[i:i+len(x),0]+=x*g*(1-p*.5);o[i:i+len(x),1]+=x*g*(1+p*.5)
        ch=[(48,(60,63,67)),(48,(60,63,67)),(44,(60,63,68)),(43,(59,62,65))] if not major else [(48,(60,64,67)),(45,(60,64,69)),(41,(60,65,69)),(43,(59,62,67))]
        mel=[[(0,72),(.5,75),(1,74),(1.5,72),(2,79),(3,78)],[(0,75),(.5,74),(1,72),(2,67),(2.5,68),(3,71)],[(0,72),(.5,75),(1,74),(1.5,72),(2,80),(3,79)],[(0,77),(.5,75),(1,74),(1.5,71),(2,72),(3,67)]] if not major else [[(0,76),(.5,79),(1,84),(1.5,79),(2,76),(3,79)],[(0,81),(.5,79),(1,76),(2,72),(2.5,74),(3,76)],[(0,77),(.5,81),(1,84),(1.5,81),(2,77),(3,81)],[(0,83),(.5,81),(1,79),(1.5,74),(2,79),(3,79)]]
        for n in range(bars):
            root,c=ch[n%4];s=n*4*b
            for q,m in((0,root),(1,root-5),(2,root),(3,root-5)):add(pluck(m2f(m-12),.6,1,.2),s+q*b,.75)
            for q in(.5,1.5,2.5,3.5):
                for m in c:add(pluck(m2f(m),.25,1,.8),s+q*b,.16,.3)
            for q,m in mel[n%4]:add(pluck(m2f(m),.45,1,.5),s+q*b,.38,-.25);q2=T(.3);add(np.sin(TAU*m2f(m)*q2)*np.exp(-q2*13)+.3*np.sin(TAU*4*m2f(m)*q2)*np.exp(-q2*35),s+q*b,.1,-.25)
            for q in range(8):add(kit('h'),s+q*b/2,.5 if q%2 else .3,.4)
            for q in(0,2):add(kit('k'),s+q*b,.7)
            for q in(1,3):add(kit('c'),s+q*b,.6,.1)
        return wet(o,.12)
    save('sneak',sneak(16));save('happy',sneak(12,132,2,True))
