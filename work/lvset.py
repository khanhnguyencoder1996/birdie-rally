# lvset.py : writes the three levels of src/bot.js from the table here
import re
L=dict(easy="tall: 2.4, jump: 0, speed: 2.02, react: .475, aim: .96, time: .0203, smash: .115, power: .667, margin: .935, press: .24, ease: 7.1",
normal="tall: 2.485, jump: .245, speed: 2.455, react: .312, aim: .69, time: .0158, smash: .212, power: .744, margin: .754, press: .432, ease: 4.6",
hard="tall: 2.55, jump: .45, speed: 2.745, react: .225, aim: .51, time: .0125, smash: .304, power: .834, margin: .596, press: .635, ease: 2.82")
p='../src/bot.js'; s=open(p,encoding='utf8',newline='').read()
for k,v in L.items(): s,n=re.subn(r'  '+k+r': \{ tall[^}]*\}',f'  {k}: {{ {v} }}',s); assert n==1
open(p,'w',encoding='utf8',newline='').write(s)
