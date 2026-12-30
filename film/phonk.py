# 自作のフォンク風の曲を2つ。メロディーもここで作ったもの。→ snd/x_phonk1.wav, x_phonk2.wav
import numpy as np
from sfx import *
from scipy.signal import square
m2f=lambda m:440*2**((m-69)/12)
def bell(m,d=.5,g=1):
    f=m2f(m);t=T(d);x=square(TAU*f*t)+.75*square(TAU*f*1.504*t+.7);x=bp(x,f*.9,min(f*5.5,15000));a=np.exp(-t*22)*.55+np.exp(-t*6.5)*.45;y=np.tanh(x*a*2.4);return y*np.minimum(1,(d-t)/.02)*g
def b808(m,d,slide=None,g=1,dr=5):
    t=T(d);f=np.full(len(t),m2f(m))
    if slide is not None:f=m2f(m)*2**((slide-m)/12*np.clip((t-d*.45)/(d*.3),0,1))
    f=f*(1+1.6*np.exp(-t*55));x=np.sin(TAU*np.cumsum(f)/SR);x=np.tanh(x*dr*np.exp(-t*.9))*.8+.2*np.tanh(x*14*np.exp(-t*3));return lp(x,3800)*np.minimum(1,(d-t)/.025)*g
def kick():t=T(.32);return np.tanh((np.sin(TAU*np.cumsum(210*np.exp(-t*42)+49)/SR)*np.exp(-t*9))*3.5)*.95+hp(noise(len(t)),2500)*np.exp(-t*280)*.35
def clap():
    t=T(.32);e=sum(np.where(t>=q,np.exp(-(t-q)*(150 if q<.03 else 16)),0) for q in(0,.011,.022,.033));return np.tanh(bp(noise(len(t)),850,6500)*e*1.5)*.7
def snare():t=T(.25);return np.tanh((np.sin(TAU*np.cumsum(260*np.exp(-t*30)+175)/SR)*np.exp(-t*20)+hp(noise(len(t)),1400)*np.exp(-t*19)*.7)*2)*.7
def hat(o=False):t=T(.26 if o else .05);return hp(noise(len(t))*.6+.4*square(TAU*6137*t)*square(TAU*8311*t),7800)*np.exp(-t*(13 if o else 90))
def rim():t=T(.08);return np.sin(TAU*1720*t)*np.exp(-t*70)+bp(noise(len(t)),1200,4000)*np.exp(-t*110)*.6
def tom(m):t=T(.3);return np.tanh(np.sin(TAU*np.cumsum(m2f(m)*(1+.5*np.exp(-t*25)))/SR)*np.exp(-t*10)*2.2)
def chant(m,d,seed,v=0):
    t=T(d);e=np.minimum(1,t/.012)*np.exp(-t*(5/d*.5))*np.minimum(1,(d-t)/.04);f=np.full(len(t),m2f(m))*(1-.05*np.clip(t/d,0,1));F=[(720,90,1),(1180,110,.8),(2500,170,.3)] if v==0 else [(420,80,1),(820,100,.7),(2400,170,.2)];y=voice(f,e,F,e*.12);return np.tanh(y/np.abs(y).max()*2.2)*.8
class Song:
    def __init__(s,bpm,bars,tail=2.5):s.b=60/bpm;s.n=int((bars*4*s.b+tail)*SR);s.L={k:np.zeros((s.n,2)) for k in('drum','bass','mel','fx')};s.k=[]
    def add(s,l,x,beat,g=1,p=0):
        i=int(beat*s.b*SR);x=x[:max(0,s.n-i)];o=s.L[l];o[i:i+len(x),0]+=x*g*min(1,1-p);o[i:i+len(x),1]+=x*g*min(1,1+p)
        if l=='drum' and g>=.9:s.k.append(i)
    def master(s,intro=0,lpf=520):
        d=np.ones(s.n);t=np.arange(int(.2*SR))/SR
        for i in s.k:q=.25+.75*np.minimum(1,t/.16)**1.4;j=min(len(q),s.n-i);d[i:i+j]=np.minimum(d[i:i+j],q[:j])
        d=d[:,None];mel=wet(s.L['mel'],.2)[:s.n];B=s.L['bass'];B=np.stack([hp(B[:,c],38)*.42+hp(np.tanh(B[:,c]*2.5),160)*.32 for c in(0,1)],1);o=s.L['drum']*.5+B*d*.5+mel*d*.62+wet(s.L['fx'],.2)[:s.n]*.32
        if intro:
            i=int(intro*s.b*SR);q=s.L['mel'][:i]*.42+s.L['bass'][:i]*.1+s.L['drum'][:i]*.2;q=np.stack([lp(q[:,c],lpf,4) for c in(0,1)],1)
            t=np.linspace(0,1,i);u=np.stack([lp(mel[:i,c],2400) for c in(0,1)],1)*(t**3)[:,None]*.35;o[:i]=q+u+s.L['fx'][:i]*.22;o[i-int(.09*SR):i]*=np.linspace(1,0,int(.09*SR))[:,None]**2
        o=o+np.stack([hp(o[:,c],2300,1)*1.3+hp(o[:,c],6500)*.6 for c in(0,1)],1)*np.where(np.arange(s.n)<int(intro*s.b*SR),.5,1)[:,None]
        return np.tanh(o*1.0)/.95
def riser(s,at,beats,g=.8):
    n=int(beats*s.b*SR);u=np.linspace(0,1,n);x=hp(lp(noise(n)*u**2.4,7500),700)+.3*np.sign(np.sin(TAU*np.cumsum(180*2**(3*u))/SR))*u**3*.5;s.add('fx',x,at,g)
def impact(s,at,g=1):
    t=T(2.2);x=sweep(130*np.exp(-t*7)+36)*np.exp(-t*2.3)*1.5+lp(noise(len(t))*np.exp(-t*5),3000)*.8+hp(noise(len(t)),5000)*np.exp(-t*2.6)*.28;s.add('fx',x,at,g)
if __name__=='__main__':
    # 1：ドリフト・フォンク 136。はじめ2小節（8拍）はこもった音、そこから本番4小節、おわり2小節
    s=Song(136,8);mel=[[(0,69),(.75,69),(1.5,72),(2,69),(2.75,67),(3.5,64)],[(0,69),(.75,69),(1.5,76),(2,74),(2.75,72),(3.5,71)],[(0,69),(.75,69),(1.5,72),(2,69),(2.75,67),(3.25,64),(3.5,62)],[(0,65),(.75,65),(1.5,69),(2,68),(2.75,71),(3.5,76)]];bs=[(33,33),(33,31),(33,28),(29,28)]
    for b in range(8):
        z=b*4;end=b>=6
        for q,m in mel[b%4]:
            if b==7 and q>0:break
            s.add('mel',bell(m,.55),z+q,.8,-.12);s.add('mel',bell(m+12,.3),z+q+.02,.2,.3)
            if not end:s.add('mel',bell(m-12,.4),z+q,.28,.1)
        a,c=bs[b%4]
        if b<7:
            s.add('bass',b808(a,1.4*s.b),z);s.add('bass',b808(a,.7*s.b),z+1.5);s.add('bass',b808(a,1.7*s.b,c),z+2.25)
        else:s.add('bass',b808(33,3.2,None,1,3),z)
        if b>=2 and b<7:
            for q in(0,1.5,2.25) if b%2==0 else(0,.75,2.25,2.75):s.add('drum',kick(),z+q,1)
            for q in(1,3):s.add('drum',clap(),z+q,.75);s.add('drum',snare(),z+q,.45)
            for i in range(8):s.add('drum',hat(i%4==3),z+i/2,.24 if i%2 else .34,.25)
            for q in((3.25,3.375,3.5,3.625,3.75,3.875) if b in(3,5) else(1.75,)):s.add('drum',hat(),z+q,.26,-.2)
        if b in(2,4):s.add('mel',chant(45,.35,1),z+0,.5);s.add('mel',chant(45,.25,2),z+2.5,.4)
    s.add('drum',kick(),28,1);riser(s,4,4);impact(s,8);impact(s,24,.7);impact(s,28,.6);save('phonk1',s.master(8),.95)
    # 2：ブラジル風 130。はじめ2小節はこもった音、本番6小節、おわり2小節
    s=Song(130,10);mel=[[(0,64),(.75,64),(1.5,64),(2.25,65),(3,64),(3.5,62)],[(0,64),(.75,64),(1.5,67),(2.25,65),(3,64),(3.5,60)],[(0,64),(.75,64),(1.5,64),(2.25,65),(3,64),(3.5,62)],[(0,59),(.75,59),(1.5,62),(2.25,60),(3,59),(3.25,62),(3.5,63)]]
    for b in range(10):
        z=b*4
        for q,m in mel[b%4]:
            if b==9 and q>0:break
            if b<2 and q in(.75,2.25):continue
            s.add('mel',bell(m+12,.32),z+q,.75,.1);s.add('mel',bell(m,.32),z+q,.35,-.1)
        if b>=2 and b<9:
            for i,q in enumerate((0,.75,1.5,2.25,3)):s.add('drum',kick(),z+q,1);s.add('bass',b808(28 if b%4<3 else 35-12,.62*s.b,None,1,9),z+q)
            for q in(.75,1.5,2.5,3.25,3.5):s.add('drum',rim(),z+q,.32,.3)
            for q in(1,3):s.add('drum',clap(),z+q,.6)
            for i in range(16):s.add('drum',hat(),z+i/4,(.3 if i%4==2 else .13),-.25)
            for q,m,v in((0,52,0),(.75,52,1),(1.5,52,0),(2.25,53,1),(3,52,0)):s.add('mel',chant(m,.17,3,v),z+q,.55,-.15)
            if b%2:
                for i in range(4):s.add('drum',tom(48-i*3),z+3+i/4,.5,-.3+i*.2)
        elif b<2:s.add('bass',b808(28,3*s.b,None,.8,2),z)
        else:s.add('bass',b808(28,3.2,None,1,3),z);s.add('drum',kick(),z,1)
    riser(s,4,4);impact(s,8);impact(s,24,.7);impact(s,36,.6);save('phonk2',s.master(8,620),.95)
