# CTF toolbox: Kali-based container that runs the tools API (FastAPI) and the shared web terminal (ttyd + tmux).
FROM kalilinux/kali-rolling

ARG INSTALL_SECLISTS=true
ENV DEBIAN_FRONTEND=noninteractive \
    LANG=C.UTF-8 LC_ALL=C.UTF-8 \
    VIRTUAL_ENV=/opt/venv \
    PATH=/opt/venv/bin:/usr/local/bin:/usr/local/sbin:/usr/sbin:/usr/bin:/sbin:/bin \
    PWNLIB_NOTERM=1 \
    FILES_DIR=/data/files

# Retry flaky mirror downloads instead of failing the whole build.
RUN echo 'Acquire::Retries "5";' > /etc/apt/apt.conf.d/80-retries

# Core packages: a failure here should fail the build.
RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates curl wget git sudo tmux vim nano less jq file xxd bsdextrautils procps \
      zip unzip p7zip-full bzip2 xz-utils \
      python3 python3-venv python3-dev python3-pip build-essential pkg-config cmake \
      libgmp-dev libmpfr-dev libmpc-dev libssl-dev libffi-dev \
      ruby ruby-dev \
      binwalk foremost libimage-exiftool-perl steghide pngcheck sox libsox-fmt-all imagemagick \
      john wordlists tshark \
      gdb gdb-multiarch binutils ltrace strace patchelf elfutils nasm \
      nmap netcat-openbsd socat dnsutils iputils-ping net-tools \
      ttyd supervisor \
    && rm -rf /var/lib/apt/lists/*

# Optional packages: installed one by one so a missing package never breaks the build.
RUN apt-get update && for p in stegseek outguess hashcat ocl-icd-libopencl1 pocl-opencl-icd radare2 sqlmap ffuf gobuster whatweb \
      exiv2 qpdf poppler-utils ghostscript testdisk sleuthkit unrar-free hashid fcrackzip pdfcrack; do \
      apt-get install -y --no-install-recommends "$p" || echo "WARN: optional package $p not installed"; \
    done; \
    if [ "$INSTALL_SECLISTS" = "true" ]; then apt-get install -y --no-install-recommends seclists || echo "WARN: seclists"; fi; \
    rm -rf /var/lib/apt/lists/*; \
    if [ -f /usr/share/wordlists/rockyou.txt.gz ]; then gunzip -kf /usr/share/wordlists/rockyou.txt.gz; fi

# Python tooling in a venv (Kali enforces PEP 668).
RUN python3 -m venv /opt/venv && pip install --no-cache-dir --upgrade pip wheel setuptools && \
    pip install --no-cache-dir \
      fastapi "uvicorn[standard]" python-multipart pillow numpy \
      pwntools ropgadget name-that-hash gmpy2 pycryptodome sympy requests pyjwt \
      volatility3 z3-solver
RUN git clone --depth 1 https://github.com/RsaCtfTool/RsaCtfTool /opt/RsaCtfTool && \
    (pip install --no-cache-dir /opt/RsaCtfTool || pip install --no-cache-dir -r /opt/RsaCtfTool/requirements.txt) \
    || echo "WARN: RsaCtfTool install failed"
RUN gem install --no-document zsteg one_gadget || echo "WARN: ruby gems failed"

# Terminal user (shares tmux sessions so teammates can pair on the same shell).
RUN useradd -m -s /bin/bash ctf && echo 'ctf ALL=(ALL) NOPASSWD:ALL' > /etc/sudoers.d/ctf && chmod 440 /etc/sudoers.d/ctf && \
    (wget -q -O /home/ctf/.gef.py https://gef.blah.cat/py && echo 'source ~/.gef.py' > /home/ctf/.gdbinit || echo "WARN: gef") && \
    mkdir -p /data/files && ln -s /data/files /ctf

COPY tmux.conf /home/ctf/.tmux.conf
COPY bashrc-extra.sh /etc/profile.d/ctf-hub.sh
COPY term-session.sh /usr/local/bin/term-session.sh
COPY supervisord.conf /etc/supervisor/conf.d/ctf-hub.conf
COPY api /opt/toolbox
# Strip Windows line endings in case the repo was checked out with CRLF.
RUN sed -i 's/\r$//' /usr/local/bin/term-session.sh /etc/profile.d/ctf-hub.sh /home/ctf/.tmux.conf /etc/supervisor/conf.d/ctf-hub.conf && \
    chmod +x /usr/local/bin/term-session.sh && cat /etc/profile.d/ctf-hub.sh >> /home/ctf/.bashrc && \
    chown -R ctf:ctf /home/ctf

EXPOSE 8000 7681
CMD ["/usr/bin/supervisord", "-n", "-c", "/etc/supervisor/supervisord.conf"]
