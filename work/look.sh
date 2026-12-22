# bash look.sh : four pictures of play into shots/v.jpg
cd "$(dirname "$0")"; P="http://127.0.0.1:8821/court_05/work/main.html?qa&level=easy"
sh1(){ J=$(sed "s/SEED/$2/;s/NTH/$3/;s#WANT#$4#" look.js); node shot.mjs "$P" shots/v_$1.jpg "$J" 1280 720 $5; }
(sh1 1 77 1 "(q,m)=>q.game.last===1\&\&q.game.count>3\&\&m\&\&m.t<.26\&\&m.t>.16" 9551)& (sleep .7; sh1 2 77 3 "(q,m)=>q.game.last===1\&\&Math.abs(q.S.yaw-Math.PI)>.75" 9552)& (sleep 1.4; sh1 3 77 1 "(q,m)=>q.game.last===1\&\&q.S.pitch>.75" 9553)& (sleep 2.1; sh1 4 77 1 "(q,m)=>q.game.last===0\&\&q.game.count>4\&\&q.game.t-q.game.hitAt>.5" 9554)& wait
"C:/ffmpeg/bin/ffmpeg" -v error -y -i shots/v_1.jpg -i shots/v_2.jpg -i shots/v_3.jpg -i shots/v_4.jpg -filter_complex "[0][1]hstack[a];[2][3]hstack[b];[a][b]vstack,scale=2000:-1" shots/v.jpg
