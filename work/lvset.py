# lvset.py : writes the three levels of src/bot.js from the table here
import re
L=dict(easy="tall: 2.42, jump: .1, speed: 2.75, swift: .35, react: .36, aim: .78, time: .0175, smash: .18, power: .73, margin: .82, press: .38, ease: 5.2, dive: .3",
normal="tall: 2.54, jump: .4, speed: 3.95, swift: .9, react: .18, aim: .42, time: .0112, smash: .38, power: .87, margin: .54, press: .78, ease: 2.3, dive: .9",
hard="tall: 2.62, jump: .6, speed: 4.2, swift: 1, react: .15, aim: .3, time: .009, smash: .5, power: .95, margin: .42, press: .9, ease: 1.6, dive: 1")
p='../src/bot.js'; s=open(p,encoding='utf8',newline='').read()
for k,v in L.items(): s,n=re.subn(r'  '+k+r': \{ tall[^}]*\}',f'  {k}: {{ {v} }}',s); assert n==1
open(p,'w',encoding='utf8',newline='').write(s)
