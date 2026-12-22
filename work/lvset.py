# lvset.py : writes the three levels of src/bot.js from the table here
import re
L=dict(easy="tall: 2.36, jump: 0, speed: 2.05, react: .42, aim: .95, time: .022, smash: .08, power: .6, margin: .9, press: .3, ease: 7",
normal="tall: 2.46, jump: .2, speed: 2.35, react: .33, aim: .7, time: .017, smash: .18, power: .7, margin: .75, press: .44, ease: 5",
hard="tall: 2.56, jump: .5, speed: 2.7, react: .25, aim: .48, time: .011, smash: .32, power: .88, margin: .52, press: .65, ease: 2.4")
p='../src/bot.js'; s=open(p,encoding='utf8',newline='').read()
for k,v in L.items(): s,n=re.subn(r'  '+k+r': \{ tall[^}]*\}',f'  {k}: {{ {v} }}',s); assert n==1
open(p,'w',encoding='utf8',newline='').write(s)
