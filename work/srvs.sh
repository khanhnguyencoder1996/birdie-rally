# srvs.sh <page> <out prefix> : both services, two cameras each
cd "$(dirname "$0")"; U="http://127.0.0.1:8821/court_05/work/$1"
g(){ node shot.mjs "$U" shots/$2_$4.jpg "const FACE=$1,HOLDS=${H:-[.9]},AZS=[.35,-1.45],W_=190,H_=300,TS=$3;$(cat srvs.js)" 2700 600 $5; }
g 1 $2 "${TS:-[-.3,-.2,-.1,-.05,0,.05,.1,.17,.25,.35,.5]}" fs ${P:-9361} & g -1 $2 "${TS:-[-.3,-.2,-.1,-.05,0,.05,.1,.17,.25,.35,.5]}" bs $((${P:-9361}+1)) & wait
