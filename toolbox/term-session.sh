#!/bin/bash
# Called by ttyd for every terminal tab: $1 = nickname (set by the hub), $2 = tmux session to join.
clean() { echo "$1" | tr -cd 'A-Za-z0-9_-' | cut -c1-32; }
NICK=$(clean "${1:-guest}"); NICK=${NICK:-guest}
SESSION=$(clean "${2:-$NICK}"); SESSION=${SESSION:-$NICK}
export CTF_USER="$NICK"
cd /ctf 2>/dev/null || cd ~
exec tmux new-session -A -s "$SESSION"
