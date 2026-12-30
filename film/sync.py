# 音の山と、画面が光るコマがそろっているか
import sys,subprocess,numpy as np
v,dur=sys.argv[1],[float(q) for q in sys.argv[2:]]
a=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'out/{v}.mp4','-ac','1','-ar','16000','-f','s16le','-'],capture_output=True).stdout,np.int16)/32768
f=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'out/{v}.mp4','-vf','scale=36:64,format=gray','-f','rawvideo','-'],capture_output=True).stdout,np.uint8).reshape(-1,36*64).mean(1)
E=np.array([np.sqrt((a[i*80:i*80+240]**2).mean()) for i in range(len(a)//80-3)]);d=np.diff(f,prepend=f[0])
for t in dur:
    w=slice(int((t-.12)*200),int((t+.12)*200));g=np.diff(np.log(E[w]+1e-3));s=(w.start+int(g.argmax())+1)/200;j=range(int((t-.12)*30),int((t+.15)*30));k=max(j,key=lambda i:d[i]);print(f'{t:.3f} 音 {s:.3f} 画 {k/30:.3f} (明るさ +{d[k]:.0f})')
