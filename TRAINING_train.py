# Further-train the tiny educational model (requires Python 3.10+ and PyTorch).
# Run from this folder: python train.py --steps 500
import argparse, torch
import torch.nn as nn
import torch.nn.functional as F
from pathlib import Path
p=argparse.ArgumentParser(); p.add_argument("--steps",type=int,default=1000); a=p.parse_args()
text=Path("data/starter_corpus.txt").read_text(encoding="utf-8")
vocab=sorted(set(text)); ids={c:i for i,c in enumerate(vocab)}
d=torch.tensor([ids[c] for c in text]); split=int(.9*len(d)); tr=d[:split]
T,B,C,H=64,8,32,2
class Net(nn.Module):
 def __init__(self):
  super().__init__(); self.e=nn.Embedding(len(vocab),C); self.p=nn.Embedding(T,C); self.qkv=nn.Linear(C,3*C); self.o=nn.Linear(C,C); self.n=nn.LayerNorm(C); self.f=nn.Sequential(nn.Linear(C,4*C),nn.GELU(),nn.Linear(4*C,C)); self.h=nn.Linear(C,len(vocab)); self.register_buffer("mask",torch.tril(torch.ones(T,T)))
 def forward(self,x,y):
  b,t=x.shape; z=self.e(x)+self.p(torch.arange(t)); q,k,v=self.qkv(self.n(z)).chunk(3,-1); q=q.view(b,t,H,C//H).transpose(1,2); k=k.view(b,t,H,C//H).transpose(1,2); v=v.view(b,t,H,C//H).transpose(1,2); w=(q@k.transpose(-2,-1))*(C//H)**-.5; w=w.masked_fill(self.mask[:t,:t]==0,float("-inf")).softmax(-1); z=z+self.o((w@v).transpose(1,2).contiguous().view(b,t,C)); z=z+self.f(self.n(z)); logits=self.h(z); return F.cross_entropy(logits.reshape(-1,len(vocab)),y.reshape(-1))
m=Net(); opt=torch.optim.AdamW(m.parameters(),lr=.001)
for s in range(a.steps):
 ix=torch.randint(0,len(tr)-T-1,(B,)); x=torch.stack([tr[i:i+T] for i in ix]); y=torch.stack([tr[i+1:i+T+1] for i in ix]); loss=m(x,y); opt.zero_grad(); loss.backward(); opt.step()
 if (s+1)%50==0: print(s+1,round(loss.item(),4))
Path("checkpoints").mkdir(exist_ok=True); torch.save({"state_dict":m.state_dict(),"vocab":vocab,"steps":a.steps},"checkpoints/further_trained.pt")
