# ---- CTF Hub toolbox ----
export PATH=/opt/venv/bin:$PATH
export PWNLIB_NOTERM=0
export ROCKYOU=/usr/share/wordlists/rockyou.txt
export PS1='\[\e[1;32m\]${CTF_USER:-ctf}\[\e[0m\]@\[\e[1;36m\]toolbox\[\e[0m\]:\[\e[1;34m\]\w\[\e[0m\]\$ '
alias ll='ls -lah --color=auto'
alias serve='python3 -m http.server'
alias rsactftool='RsaCtfTool'
if [ -n "$PS1" ] && [ -z "$CTF_MOTD_SHOWN" ]; then
  export CTF_MOTD_SHOWN=1
  echo -e "\e[1;36mCTF Hub toolbox\e[0m — challenge files are in \e[1m/ctf\e[0m (one folder per challenge)."
  echo "Tools: pwntools gdb(gef) r2 ROPgadget one_gadget checksec binwalk foremost zsteg steghide stegseek"
  echo "       exiftool john hashcat RsaCtfTool tshark sqlmap ffuf gobuster nmap vol (volatility3)  wordlist: \$ROCKYOU"
  echo "Teammates' shells: tmux ls  →  tmux attach -t <name>    (the 'team' session is shared)"
fi
