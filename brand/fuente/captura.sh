# uso: shot2.sh html png ancho alto [escala]
D=$(cd $(dirname $0); pwd); case $1 in /*) I=$1;; *) I=$D/$1;; esac; case $2 in /*) O=$2;; *) O=$D/$2;; esac
P=$(mktemp -d); rm -f "$O"
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --user-data-dir=$P --hide-scrollbars --allow-file-access-from-files --default-background-color=00000000 --virtual-time-budget=9000 --force-device-scale-factor=${5:-1} --window-size=$3,$4 --screenshot="$O" "file://$I" >/dev/null 2>&1 &
C=$!; for i in $(seq 40); do sleep .5; [ -s "$O" ] && break; done; sleep .3; kill $C 2>/dev/null; [ -s "$O" ] && echo "ok $O" || echo "FALLO $O"
