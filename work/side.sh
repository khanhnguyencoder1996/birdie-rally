# side.sh <page> <out> <port> f|b : side drives, the same feeds every time
cd "$(dirname "$0")"; F='[[-.3,1.2,4.4,.18,.1,4.5],[-.3,1.2,5,.18,.1,4.5],[-.3,1.2,4.4,.22,.1,4.5]]'; [ "$4" = b ] && F='[[.3,-1.2,4.4,.14,0,4.5],[.3,-1.2,5,.14,0,4.5],[.3,-1.35,4.4,.16,0,4.5]]'
node shot.mjs "http://127.0.0.1:8821/court_05/work/$1" $([ "$2" = - ] && echo - || echo "shots/$2.jpg") "qa.aim=$(grep -v '^//' aimjs.txt);const FEED=${FEED:-$F},TS=${TS:-[-.4,-.3,-.2,-.13,-.07,-.03,0,.03,.07,.13,.2,.3,.4,.55,.7]},AZ=${AZ:-[-.45]},W_=170,H_=250,DRAW=${DRAW:-1};$(cat side.js)" 2550 750 $3
