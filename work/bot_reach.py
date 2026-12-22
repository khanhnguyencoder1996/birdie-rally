"""NOT APPLIED. python bot_reach.py : the opponent stops reaching for shuttles .12 to .35 m above his arm (he met them with the top of the frame or missed). Changes where the shuttle is met, so whoever merges decides."""
from patch import sub
B='../src/bot.js'
sub(B,"p.up ? 2.85 : 2.62","p.up ? 2.72 : 2.42"); sub(B,"easy: { tall: 2.36,","easy: { tall: 2.32,"); sub(B,"normal: { tall: 2.5,","normal: { tall: 2.36,"); sub(B,"hard: { tall: 2.6,","hard: { tall: 2.36,")
