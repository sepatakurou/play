# python mix.py 動画名 → out/名.wav  合図の表から音をならべる
import json,sys,glob,os,numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly,butter,sosfilt
from math import gcd
SR=48000;n=sys.argv[1];J=json.load(open(f'out/{n}.cues.json'));L=J['len'];o=np.zeros((int((L+.05)*SR),2));r=np.random.default_rng(3)
C={}
LEV=dict(spike=.8,inside=.45,thigh=.5,head=.6,body=.8,boom=.9,floor=.55,step=.22,land=.8,palm=.5,net=.5,whoosh=.45,pip=.35,peep=.35,fweet=.35,cheer=.6,aah=.55,ooh=.6,clap=.45,murmur=.5,beat=.5,x_laugh3=.62,x_laugh3b=.68,x_laughbig=.75,x_ouch=.6,x_ring=.35,x_birds=.32,x_title=.75,x_heart=.9,x_sneak=.42,x_happy=.42,x_slow=.7,x_boing=.45,x_ding=.5,x_fall=.3,x_up=.35,x_bonk=.85,x_blast=1.,x_graze=.8,x_huh=.6,x_shiver=.3,x_pop=.5,x_rise=.45,x_chuckle=.5)
def get(k):
    f=sorted(glob.glob(f'snd/x_{k}.wav'));kk='x_'+k
    if not f:f=sorted(glob.glob(f'snd/{k}_*.wav'));kk=k
    if not f:raise SystemExit('音がない: '+k)
    p=f[r.integers(len(f))]
    if p not in C:
        s,x=wavfile.read(p);x=x/32768
        if x.ndim==1:x=np.stack([x,x],1)
        if s!=SR:g=gcd(s,SR);x=resample_poly(x,SR//g,s//g,axis=0)
        C[p]=x
    return C[p],LEV.get(kk,.6)
def rate(x,q):
    if abs(q-1)<1e-3:return x
    i=np.arange(0,len(x)-1,q);return np.stack([np.interp(i,np.arange(len(x)),x[:,c]) for c in(0,1)],1)
def put(x,t,g):
    i=int(t*SR);x=x[:max(0,len(o)-i)];o[i:i+len(x)]+=x*g
for t,k,g,*a in J['cues']:
    if k.startswith('music:'):
        x,l=get(k[6:]);d=a[0];off=a[1] if len(a)>1 else 0;m=int(d*SR);x=x[int(off*SR):][:m].copy();f=min(len(x),int((a[2] if len(a)>2 else .06)*SR));x[-f:]*=np.linspace(1,0,f)[:,None];h=min(len(x),200);x[:h]*=np.linspace(0,1,h)[:,None];put(x,t,g*l)
    elif k.startswith('bed:'):
        x,l=get(k[4:]);d=int(a[0]*SR);x=x[int(.5*SR):];x=np.tile(x,(d//len(x)+1,1))[:d];e=np.minimum(1,np.minimum(np.arange(d),np.arange(d)[::-1])/(.3*SR));put(x*e[:,None],t,g*l)
    else:x,l=get(k);put(rate(x,a[0] if a else 1),t,g*l)
o=np.tanh(o*.9)/.9;m=np.abs(o).max();o*=.93/max(m,.3);wavfile.write(f'out/{n}.wav',SR,(o*32767).astype(np.int16));print(n,'秒',round(len(o)/SR,2),'最大',round(m,2))
