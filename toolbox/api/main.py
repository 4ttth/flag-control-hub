"""CTF Hub toolbox API: wraps the CLI tools installed in this container.

Every endpoint takes files by their path relative to FILES_DIR (the hub's shared file store).
Long-running work (cracking, RsaCtfTool, stegseek) runs as background jobs that the UI polls.
"""
import asyncio
import os
import re
import shlex
import shutil
import signal
import time
import uuid
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

import rsa_quick

FILES = Path(os.environ.get("FILES_DIR", "/data/files")).resolve()
ANALYSIS = "_analysis"
ROCKYOU = "/usr/share/wordlists/rockyou.txt"
MAX_OUT = 400_000
DEFAULT_FLAG_RE = r"[A-Za-z0-9_]{2,20}\{[^}\s]{2,200}\}"

app = FastAPI(title="CTF Hub toolbox")
os.umask(0)
FILES.mkdir(parents=True, exist_ok=True)


# ---------------------------------------------------------------- helpers

def resolve(rel: str) -> Path:
    p = (FILES / rel).resolve()
    if not str(p).startswith(str(FILES) + os.sep) or not p.is_file():
        raise HTTPException(404, f"file not found: {rel}")
    return p


def relpath(p: Path) -> str:
    return p.resolve().relative_to(FILES).as_posix()


def slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:30] or "x"


def workdir(prefix: str) -> Path:
    d = FILES / ANALYSIS / f"{slug(prefix)}-{uuid.uuid4().hex[:8]}"
    d.mkdir(parents=True, exist_ok=True)
    return d


def flag_re(src: Optional[str]):
    try:
        return re.compile(src or DEFAULT_FLAG_RE)
    except re.error:
        return re.compile(DEFAULT_FLAG_RE)


def find_flags(texts, rx) -> list:
    seen = []
    for t in texts:
        for m in rx.findall(t or ""):
            m = m if isinstance(m, str) else m[0]
            if m not in seen:
                seen.append(m)
    return seen[:100]


def kill_group(proc):
    try:
        os.killpg(proc.pid, signal.SIGKILL)
    except Exception:
        pass


async def run(cmd, timeout=60, cwd=None, stdin: bytes = None, shell=False) -> dict:
    """Run a command, merge stdout/stderr, cap output, kill the whole process group on timeout."""
    shown = cmd if shell else " ".join(shlex.quote(c) for c in cmd)
    if not shell and not shutil.which(cmd[0]):
        return {"cmd": shown, "ok": False, "code": None, "output": f"{cmd[0]}: not installed in the toolbox", "missing": True}
    kw = dict(stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT,
              stdin=asyncio.subprocess.PIPE if stdin is not None else asyncio.subprocess.DEVNULL,
              cwd=cwd, start_new_session=True)
    proc = await (asyncio.create_subprocess_shell(cmd, **kw) if shell else asyncio.create_subprocess_exec(*cmd, **kw))
    buf = bytearray()

    async def reader():
        while True:
            chunk = await proc.stdout.read(65536)
            if not chunk:
                break
            if len(buf) < MAX_OUT:
                buf.extend(chunk[: MAX_OUT - len(buf)])

    if stdin is not None:
        proc.stdin.write(stdin)
        await proc.stdin.drain()
        proc.stdin.close()
    task = asyncio.create_task(reader())
    timed_out = False
    try:
        await asyncio.wait_for(proc.wait(), timeout)
    except asyncio.TimeoutError:
        timed_out = True
        kill_group(proc)
    try:
        await asyncio.wait_for(task, 5)
    except Exception:
        pass
    out = buf.decode("utf-8", "replace")
    if len(buf) >= MAX_OUT:
        out += "\n[output truncated]"
    if timed_out:
        out += f"\n[timed out after {timeout}s]"
    return {"cmd": shown, "ok": proc.returncode == 0 and not timed_out, "code": proc.returncode, "output": out}


def result(tool, r):
    return {"tool": tool, **r}


# ---------------------------------------------------------------- jobs

class Job:
    def __init__(self, title, cmd):
        self.id = uuid.uuid4().hex[:10]
        self.title = title
        self.cmd = cmd
        self.status = "running"
        self.output = bytearray()
        self.started = time.time()
        self.ended = None
        self.code = None
        self.proc = None
        self.meta = {}

    def summary(self, tail=0):
        d = {"id": self.id, "title": self.title, "cmd": self.cmd, "status": self.status, "code": self.code,
             "started": self.started, "ended": self.ended, "meta": self.meta}
        if tail:
            d["output"] = self.output[-tail:].decode("utf-8", "replace")
        return d


JOBS: dict = {}
MAX_JOB_OUT = 2_000_000


async def _job_runner(job: Job, cwd, timeout):
    try:
        job.proc = await asyncio.create_subprocess_shell(
            job.cmd, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT,
            stdin=asyncio.subprocess.DEVNULL, cwd=cwd, start_new_session=True)

        async def reader():
            while True:
                chunk = await job.proc.stdout.read(16384)
                if not chunk:
                    break
                job.output.extend(chunk)
                if len(job.output) > MAX_JOB_OUT:
                    del job.output[: len(job.output) - MAX_JOB_OUT]

        task = asyncio.create_task(reader())
        try:
            await asyncio.wait_for(job.proc.wait(), timeout)
        except asyncio.TimeoutError:
            kill_group(job.proc)
            job.output.extend(f"\n[timed out after {timeout}s]".encode())
        await asyncio.wait_for(task, 5)
        job.code = job.proc.returncode
        if job.status == "running":
            job.status = "done" if job.code == 0 else "failed"
    except Exception as e:  # noqa: BLE001
        job.output.extend(f"\n[job error: {e}]".encode())
        job.status = "failed"
    finally:
        job.ended = time.time()


def start_job(title, cmd, cwd=None, timeout=3600, meta=None) -> dict:
    running = [j for j in JOBS.values() if j.status == "running"]
    if len(running) >= 6:
        raise HTTPException(429, "Too many jobs running (6). Stop one first.")
    job = Job(title, cmd)
    job.meta = meta or {}
    JOBS[job.id] = job
    asyncio.create_task(_job_runner(job, cwd, timeout))
    # keep the 100 most recent jobs
    for old in sorted(JOBS.values(), key=lambda j: j.started)[:-100]:
        JOBS.pop(old.id, None)
    return job.summary()


@app.get("/jobs")
def list_jobs():
    return sorted((j.summary() for j in JOBS.values()), key=lambda j: -j["started"])


@app.get("/jobs/{job_id}")
def get_job(job_id: str, tail: int = 200_000):
    job = JOBS.get(job_id)
    if not job:
        raise HTTPException(404, "job not found")
    return job.summary(tail=min(max(tail, 1000), MAX_JOB_OUT))


@app.delete("/jobs/{job_id}")
def stop_job(job_id: str):
    job = JOBS.get(job_id)
    if not job:
        raise HTTPException(404, "job not found")
    if job.status == "running" and job.proc:
        job.status = "killed"
        kill_group(job.proc)
    return job.summary()


# ---------------------------------------------------------------- health

TOOLS = ["file", "exiftool", "binwalk", "foremost", "strings", "pngcheck", "zsteg", "steghide", "stegseek",
         "outguess", "sox", "john", "hashcat", "nth", "RsaCtfTool", "ROPgadget", "one_gadget", "objdump", "r2",
         "gdb", "tshark", "sqlmap", "ffuf", "gobuster", "nmap", "vol", "ttyd", "tmux"]


@app.get("/health")
def health():
    return {"ok": True, "tools": {t: bool(shutil.which(t)) for t in TOOLS},
            "rockyou": os.path.exists(ROCKYOU), "seclists": os.path.isdir("/usr/share/seclists")}


class FileReq(BaseModel):
    file: str
    flag_regex: Optional[str] = None


# ---------------------------------------------------------------- stego / file analysis

def bitplanes(p: Path, wd: Path) -> list:
    from PIL import Image
    import numpy as np

    src = Image.open(p)
    mode = src.mode
    try:
        src.seek(0)
    except Exception:
        pass
    im = src.convert("RGBA")
    w, h = im.size
    if w * h > 16_000_000:
        return []
    arr = np.asarray(im)
    d = wd / "planes"
    d.mkdir(exist_ok=True)
    out = []

    def save(a, name, label, m="L"):
        fn = d / f"{name}.png"
        Image.fromarray(a, m).save(fn)
        out.append({"label": label, "path": relpath(fn)})

    save(arr[:, :, :3].copy(), "original", "Original (RGB)", "RGB")
    save((255 - arr[:, :, :3]).astype(np.uint8), "inverted", "Inverted", "RGB")
    save(((arr[:, :, :3] & 1) * 255).astype(np.uint8), "rgb_lsb", "RGB LSB combined", "RGB")
    if mode == "P":
        rng = np.random.default_rng(1337)
        pal = rng.integers(0, 256, size=(256, 3), dtype=np.uint8)
        idx = np.asarray(src.convert("P") if src.mode != "P" else src)
        save(pal[idx], "random_palette", "Random palette", "RGB")
    has_alpha = not (arr[:, :, 3] == 255).all()
    for ci, c in enumerate("RGBA"):
        if c == "A" and not has_alpha:
            continue
        ch = arr[:, :, ci]
        save(ch.copy(), f"{c}_full", f"{c} channel")
        for b in range(8):
            save((((ch >> b) & 1) * 255).astype(np.uint8), f"{c}{b}", f"{c} bit {b}")
    return out


def trailing_data(p: Path, wd: Path) -> dict:
    data = p.read_bytes()
    end = None
    kind = ""
    if data.startswith(b"\x89PNG"):
        i = data.find(b"IEND")
        if i >= 0:
            end, kind = i + 8, "PNG IEND"
    elif data.startswith(b"\xff\xd8"):
        i = data.rfind(b"\xff\xd9")
        if i >= 0:
            end, kind = i + 2, "JPEG EOI (last)"
    elif data[:6] in (b"GIF87a", b"GIF89a"):
        i = data.rfind(b"\x3b")
        if i >= 0:
            end, kind = i + 1, "GIF trailer"
    if end is None:
        return {"tool": "trailing data", "cmd": "(python)", "ok": True, "output": "Not a PNG/JPEG/GIF — skipped."}
    extra = data[end:]
    if not extra:
        return {"tool": "trailing data", "cmd": "(python)", "ok": True, "output": f"No data after {kind}."}
    fn = wd / "trailing.bin"
    fn.write_bytes(extra)
    preview = extra[:512]
    return {"tool": "trailing data", "cmd": "(python)", "ok": True,
            "output": f"{len(extra)} bytes after {kind} at offset {end} → saved as trailing.bin\n\n"
                      f"hex: {preview[:64].hex()}\ntext: {preview.decode('latin1')!r}"}


async def strings_summary(p: Path) -> dict:
    r = await run(["strings", "-a", "-n", "6", str(p)], 60)
    lines = r["output"].splitlines()
    wide = await run(["strings", "-a", "-n", "6", "-e", "l", str(p)], 60)
    out = f"{len(lines)} ASCII strings (≥6 chars). First 400:\n" + "\n".join(lines[:400])
    wl = wide["output"].splitlines()
    if wl:
        out += f"\n\n--- {len(wl)} UTF-16LE strings. First 100:\n" + "\n".join(wl[:100])
    return {"tool": "strings", "cmd": r["cmd"], "ok": r["ok"], "output": out, "_full": r["output"] + "\n" + wide["output"]}


async def binwalk_extract(p: Path, wd: Path) -> dict:
    out_dir = wd / "binwalk"
    r = await run(["binwalk", "-e", "-C", str(out_dir), str(p)], 120)
    if "run-as" in r["output"]:
        r = await run(["binwalk", "-e", "--run-as=root", "-C", str(out_dir), str(p)], 120)
    return result("binwalk", r)


class AnalyzeReq(FileReq):
    password: str = ""


IMG = ("image/png", "image/bmp", "image/x-ms-bmp", "image/jpeg", "image/gif", "image/webp", "image/tiff", "image/x-portable-pixmap")


@app.post("/stego/analyze")
async def stego_analyze(req: AnalyzeReq):
    p = resolve(req.file)
    wd = workdir(p.stem)
    mime = (await run(["file", "-b", "--mime-type", str(p)]))["output"].strip()
    pw = req.password or ""
    jobs = [
        run(["file", "-b", str(p)]),
        run(["exiftool", str(p)]),
        binwalk_extract(p, wd),
        run(["foremost", "-Q", "-i", str(p), "-o", str(wd / "foremost")], 90),
        strings_summary(p),
        asyncio.to_thread(trailing_data, p, wd),
    ]
    names = ["file", "exiftool", None, "foremost", None, None]
    if mime == "image/png":
        jobs.append(run(["pngcheck", "-vtp7", str(p)])); names.append("pngcheck")
    if mime in ("image/png", "image/bmp", "image/x-ms-bmp"):
        jobs.append(run(["zsteg", "-a", str(p)], 90)); names.append("zsteg")
    if mime in ("image/jpeg", "image/bmp", "image/x-ms-bmp", "audio/x-wav", "audio/wav", "audio/basic"):
        jobs.append(run(["steghide", "info", "-p", pw, str(p)], 30, stdin=b"y\n")); names.append("steghide info")
        jobs.append(run(["steghide", "extract", "-sf", str(p), "-p", pw, "-xf", str(wd / "steghide.out"), "-f"], 30))
        names.append("steghide extract")
    if mime == "image/jpeg":
        jobs.append(run(["outguess", "-r", str(p), str(wd / "outguess.out")], 30)); names.append("outguess")
    if mime.startswith("audio/") or mime in ("video/x-ms-asf",):
        jobs.append(run(["sox", str(p), "-n", "spectrogram", "-o", str(wd / "spectrogram.png")], 60)); names.append("spectrogram")
    images_task = asyncio.to_thread(bitplanes, p, wd) if mime.startswith("image/") else None

    done = await asyncio.gather(*jobs, return_exceptions=True)
    results, full_texts = [], []
    for name, r in zip(names, done):
        if isinstance(r, Exception):
            r = {"tool": name or "?", "cmd": "", "ok": False, "output": f"error: {r}"}
        elif name:
            r = result(name, r)
        full_texts.append(r.pop("_full", r["output"]))
        results.append(r)

    images = []
    if images_task:
        try:
            images = await images_task
        except Exception as e:  # noqa: BLE001
            results.append({"tool": "bit planes", "cmd": "(python/PIL)", "ok": False, "output": f"error: {e}"})
    spec = wd / "spectrogram.png"
    if spec.exists():
        images.insert(0, {"label": "Spectrogram", "path": relpath(spec)})

    artifacts = []
    for f in sorted(wd.rglob("*")):
        if f.is_file() and "planes" not in f.relative_to(wd).parts and f.name != "spectrogram.png":
            artifacts.append({"path": relpath(f), "size": f.stat().st_size})
            if f.stat().st_size < 1_000_000:
                try:
                    full_texts.append(f.read_bytes().decode("latin1"))
                except Exception:
                    pass
        if len(artifacts) >= 300:
            break

    return {"mime": mime, "workdir": relpath(wd) if wd.exists() else None, "results": results, "images": images,
            "artifacts": artifacts, "flags": find_flags(full_texts, flag_re(req.flag_regex))}


class StegseekReq(BaseModel):
    file: str
    wordlist: str = "rockyou"


def wordlist_path(w: str) -> str:
    if not w or w == "rockyou":
        if not os.path.exists(ROCKYOU):
            raise HTTPException(400, "rockyou.txt not found in toolbox")
        return ROCKYOU
    if w.startswith("/usr/share/") and os.path.isfile(w) and ".." not in w:
        return w
    return str(resolve(w))


@app.post("/stego/stegseek")
async def stegseek(req: StegseekReq):
    p = resolve(req.file)
    wd = workdir("stegseek")
    cmd = f"stegseek {shlex.quote(str(p))} {shlex.quote(wordlist_path(req.wordlist))} {shlex.quote(str(wd / 'stegseek.out'))} && echo && echo '--- extracted ---' && head -c 4000 {shlex.quote(str(wd / 'stegseek.out'))}"
    return start_job(f"stegseek {p.name}", cmd, cwd=str(wd), timeout=1800, meta={"workdir": relpath(wd)})


class StringsReq(FileReq):
    min: int = 4
    grep: str = ""


@app.post("/file/strings")
async def file_strings(req: StringsReq):
    p = resolve(req.file)
    r = await run(["strings", "-a", "-n", str(max(2, min(req.min, 64))), str(p)], 60)
    lines = r["output"].splitlines()
    if req.grep:
        try:
            rx = re.compile(req.grep, re.I)
        except re.error as e:
            raise HTTPException(400, f"bad regex: {e}")
        lines = [ln for ln in lines if rx.search(ln)]
    return {"count": len(lines), "lines": lines[:5000], "flags": find_flags([r["output"]], flag_re(req.flag_regex))}


# ---------------------------------------------------------------- crypto

class HashReq(BaseModel):
    hash: str


@app.post("/crypto/hashid")
async def hashid(req: HashReq):
    h = req.hash.strip()
    if not h:
        raise HTTPException(400, "hash required")
    r = await run(["nth", "--text", h, "-g"], 30)
    try:
        import json
        data = json.loads(r["output"])
        cands = next(iter(data.values()), [])
        return {"candidates": [{"name": c.get("name"), "hashcat": c.get("hashcat"), "john": c.get("john"),
                                "description": c.get("description")} for c in cands[:20]]}
    except Exception:
        return {"candidates": [], "raw": r["output"]}


class CrackReq(BaseModel):
    hash: str
    engine: str = "john"          # john | hashcat
    format: str = ""              # john --format
    mode: str = ""                # hashcat -m
    attack: str = "wordlist"      # wordlist | mask (hashcat)
    mask: str = ""
    wordlist: str = "rockyou"
    rules: bool = False


@app.post("/crypto/crack")
async def crack(req: CrackReq):
    if not req.hash.strip():
        raise HTTPException(400, "hash required")
    wd = workdir("crack")
    hf = wd / "hash.txt"
    hf.write_text(req.hash.strip() + "\n")
    q = shlex.quote
    if req.engine == "hashcat":
        if not re.fullmatch(r"\d{1,6}", req.mode or ""):
            raise HTTPException(400, "hashcat needs a numeric mode (-m)")
        pot = q(str(wd / "hc.pot"))
        base = f"hashcat -m {req.mode} --potfile-path {pot} --force"
        if req.attack == "mask":
            if not req.mask:
                raise HTTPException(400, "mask required, e.g. ?l?l?l?l?d?d")
            attack = f"-a 3 {q(str(hf))} {q(req.mask)}"
        else:
            rules = " -r /usr/share/hashcat/rules/best64.rule" if req.rules else ""
            attack = f"-a 0 {q(str(hf))} {q(wordlist_path(req.wordlist))}{rules}"
        cmd = f"{base} {attack} --status --status-timer 20; echo; echo '=== cracked ==='; {base} {q(str(hf))} --show"
    else:
        fmt = f" --format={q(req.format)}" if req.format else ""
        pot = q(str(wd / "john.pot"))
        if req.attack == "mask":
            attack = f"--mask={q(req.mask)}"
        else:
            attack = f"--wordlist={q(wordlist_path(req.wordlist))}" + (" --rules" if req.rules else "")
        cmd = f"john --pot={pot}{fmt} {attack} {q(str(hf))}; echo; echo '=== cracked ==='; john --pot={pot}{fmt} --show {q(str(hf))}"
    return start_job(f"{req.engine} crack", cmd, cwd=str(wd), timeout=6 * 3600)


class RsaReq(BaseModel):
    n: str = ""
    e: str = "65537"
    c: str = ""
    p: str = ""
    q: str = ""
    d: str = ""
    dp: str = ""
    pem: str = ""
    online: bool = True
    flag_regex: Optional[str] = None


@app.post("/crypto/rsa")
async def rsa(req: RsaReq):
    try:
        out = await asyncio.wait_for(asyncio.to_thread(rsa_quick.solve, req.model_dump()), 90)
    except asyncio.TimeoutError:
        raise HTTPException(504, "RSA quick-solve timed out; try RsaCtfTool")
    except ValueError as e:
        raise HTTPException(400, str(e))
    out["flags"] = find_flags([out.get("plaintext") or ""], flag_re(req.flag_regex))
    return out


class RsaToolReq(BaseModel):
    n: str = ""
    e: str = "65537"
    c: str = ""
    pem: str = ""
    attack: str = "all"
    timeout: int = 120


_rsatool_cmd = None


async def rsactftool_base():
    global _rsatool_cmd
    if _rsatool_cmd:
        return _rsatool_cmd
    if shutil.which("RsaCtfTool"):
        base = "RsaCtfTool"
    elif os.path.exists("/opt/RsaCtfTool/RsaCtfTool.py"):
        base = "python3 /opt/RsaCtfTool/RsaCtfTool.py"
    elif os.path.exists("/opt/RsaCtfTool/src/RsaCtfTool/main.py"):
        base = "python3 /opt/RsaCtfTool/src/RsaCtfTool/main.py"
    else:
        raise HTTPException(500, "RsaCtfTool is not installed in the toolbox")
    h = await run(f"{base} --help", 30, shell=True)
    decrypt = "--decrypt" if "--decrypt" in h["output"] else "--uncipher"
    _rsatool_cmd = (base, decrypt)
    return _rsatool_cmd


@app.post("/crypto/rsactftool")
async def rsactftool(req: RsaToolReq):
    base, decrypt = await rsactftool_base()
    wd = workdir("rsactftool")
    q = shlex.quote
    args = []
    if req.pem.strip():
        (wd / "key.pub").write_text(req.pem.strip() + "\n")
        args += ["--publickey", str(wd / "key.pub")]
    elif req.n.strip():
        args += ["-n", req.n.strip(), "-e", req.e.strip() or "65537"]
    else:
        raise HTTPException(400, "n or a public key is required")
    if req.c.strip():
        args += [decrypt, req.c.strip()]
    args += ["--attack", req.attack or "all", "--timeout", str(max(10, min(req.timeout, 3600)))]
    cmd = base + " " + " ".join(q(a) for a in args)
    return start_job("RsaCtfTool", cmd, cwd=str(wd), timeout=4 * 3600)


class JwtSignReq(BaseModel):
    header: dict = {}
    payload: dict = {}
    secret: str = ""
    alg: str = "HS256"


@app.post("/web/jwt/sign")
def jwt_sign(req: JwtSignReq):
    import jwt
    if req.alg not in ("HS256", "HS384", "HS512"):
        raise HTTPException(400, "only HS256/384/512 signing is supported")
    headers = {k: v for k, v in req.header.items() if k not in ("alg", "typ")}
    return {"token": jwt.encode(req.payload, req.secret, algorithm=req.alg, headers=headers or None)}


# ---------------------------------------------------------------- pwn / reversing

INTERESTING = ("win", "flag", "shell", "system", "main", "vuln", "backdoor", "secret", "admin", "gets", "read",
               "puts", "printf", "execve", "exec", "mprotect", "syscall", "debug", "hidden", "give", "print")


def _elf_info(path: str) -> dict:
    from pwn import ELF, context
    context.log_level = "error"
    e = ELF(path, checksec=False)

    def h(v):
        return hex(v) if isinstance(v, int) else v

    binsh = next(e.search(b"/bin/sh\x00"), None)
    funcs = sorted(((name, f.address) for name, f in e.functions.items()), key=lambda x: x[1])
    return {
        "arch": e.arch, "bits": e.bits, "endian": e.endian, "type": e.elftype, "static": e.statically_linked,
        "relro": e.relro, "canary": e.canary, "nx": e.nx, "pie": e.pie,
        "rpath": e.rpath.decode() if isinstance(e.rpath, bytes) else e.rpath,
        "checksec": e.checksec(banner=False, color=False),
        "entry": h(e.entry),
        "binsh": h(binsh),
        "interesting": {k: h(v) for k, v in e.symbols.items() if any(w in k.lower() for w in INTERESTING) and v}
        if len(e.symbols) < 20000 else {},
        "functions": [{"name": n, "addr": h(a)} for n, a in funcs[:400]],
        "plt": {k: h(v) for k, v in list(e.plt.items())[:200]},
        "got": {k: h(v) for k, v in list(e.got.items())[:200]},
    }


@app.post("/pwn/info")
async def pwn_info(req: FileReq):
    p = resolve(req.file)
    f = await run(["file", "-b", str(p)])
    try:
        info = await asyncio.wait_for(asyncio.to_thread(_elf_info, str(p)), 60)
    except Exception as e:  # noqa: BLE001
        return {"file": f["output"].strip(), "error": f"Not an ELF pwntools can parse: {e}"}
    return {"file": f["output"].strip(), **info}


class RopReq(FileReq):
    filter: str = ""
    depth: int = 10


USEFUL_GADGETS = [r"pop rdi ; ret$", r"pop rsi ; (pop r15 ; )?ret$", r"pop rdx ; ret$", r"pop rax ; ret$",
                  r"syscall", r"int 0x80", r": ret$", r"leave ; ret$", r"pop rsp", r"pop rbp ; ret$",
                  r"pop eax ; ret$", r"pop ebx ; ret$", r"pop ecx ; ret$", r"pop edx ; ret$", r"jmp rsp", r"jmp esp"]


@app.post("/pwn/rop")
async def rop(req: RopReq):
    p = resolve(req.file)
    r = await run(["ROPgadget", "--binary", str(p), "--depth", str(max(2, min(req.depth, 20)))], 180)
    lines = [ln for ln in r["output"].splitlines() if ln.startswith("0x")]
    useful = {}
    for pat in USEFUL_GADGETS:
        rx = re.compile(pat)
        hit = next((ln for ln in lines if rx.search(ln)), None)
        if hit:
            useful[pat.replace("$", "").replace("\\", "")] = hit
    if req.filter:
        try:
            rx = re.compile(req.filter, re.I)
        except re.error as e:
            raise HTTPException(400, f"bad regex: {e}")
        lines = [ln for ln in lines if rx.search(ln)]
    return {"total": len(lines), "lines": lines[:3000], "useful": useful, "error": None if r["ok"] else r["output"][-2000:]}


class DisasmReq(FileReq):
    func: str = "main"
    engine: str = "objdump"   # objdump | r2 | r2dec


@app.post("/pwn/disasm")
async def disasm(req: DisasmReq):
    p = resolve(req.file)
    func = re.sub(r"[^\w.@:$-]", "", req.func or "main")[:100] or "main"
    if req.engine.startswith("r2"):
        cmd = "pdc" if req.engine == "r2dec" else "pdf"
        target = func if func.startswith(("0x", "sym.")) else f"sym.{func}"
        r = await run(["r2", "-q", "-e", "scr.color=0", "-e", "bin.relocs.apply=true", "-c", f"aaa; s {target}; {cmd}", str(p)], 120)
        return {"output": r["output"]}
    r = await run(["objdump", "-d", "-M", "intel", "--no-show-raw-insn", "-C", str(p)], 120)
    out = r["output"]
    if func and func != "*":
        m = re.search(rf"^[0-9a-f]+ <{re.escape(func)}>:\n(.*?)(?:\n\n|\Z)", out, re.S | re.M)
        if m:
            out = m.group(0)
        else:
            names = re.findall(r"^[0-9a-f]+ <([^>]+)>:", out, re.M)
            out = f"Function '{func}' not found. Available: " + ", ".join(names[:200])
    return {"output": out[:MAX_OUT]}


@app.post("/pwn/onegadget")
async def onegadget(req: FileReq):
    p = resolve(req.file)
    r = await run(["one_gadget", str(p)], 120)
    return {"output": r["output"]}


# ---------------------------------------------------------------- network forensics

@app.post("/forensics/pcap")
async def pcap(req: FileReq):
    p = resolve(req.file)
    wd = workdir(p.stem)
    s = str(p)
    exports = []
    for proto in ("http", "smb", "tftp", "imf", "ftp-data"):
        (wd / proto).mkdir(exist_ok=True)
        exports += ["--export-objects", f"{proto},{wd / proto}"]
    names = ["protocol hierarchy", "conversations (IP)", "conversations (TCP)", "HTTP requests", "DNS queries",
             "credentials", "export objects", "strings"]
    tasks = [
        run(["tshark", "-r", s, "-q", "-z", "io,phs"], 120),
        run(["tshark", "-r", s, "-q", "-z", "conv,ip"], 120),
        run(["tshark", "-r", s, "-q", "-z", "conv,tcp"], 120),
        run(["tshark", "-r", s, "-Y", "http.request", "-T", "fields", "-E", "separator=\t", "-e", "frame.number",
             "-e", "tcp.stream", "-e", "ip.src", "-e", "http.request.method", "-e", "http.host", "-e", "http.request.uri",
             "-e", "http.user_agent"], 120),
        run(["tshark", "-r", s, "-Y", "dns.flags.response == 0", "-T", "fields", "-e", "dns.qry.name"], 120),
        run(["tshark", "-r", s, "-q", "-z", "credentials"], 120),
        run(["tshark", "-r", s, "-q"] + exports, 180),
        run(["strings", "-a", "-n", "6", s], 60),
    ]
    done = await asyncio.gather(*tasks)
    results = []
    texts = []
    for name, r in zip(names, done):
        texts.append(r["output"])
        if name == "DNS queries":
            qs = [x for x in r["output"].splitlines() if x.strip()]
            uniq = []
            for x in qs:
                if x not in uniq:
                    uniq.append(x)
            r = {**r, "output": f"{len(qs)} queries, {len(uniq)} unique (in order of appearance):\n" + "\n".join(uniq[:1000])}
        if name == "strings":
            continue
        results.append(result(name, r))
    artifacts = [{"path": relpath(f), "size": f.stat().st_size} for f in sorted(wd.rglob("*")) if f.is_file()][:500]
    return {"results": results, "artifacts": artifacts, "workdir": relpath(wd),
            "flags": find_flags(texts, flag_re(req.flag_regex))}


class StreamReq(FileReq):
    index: int = 0
    proto: str = "tcp"     # tcp | udp | http | tls
    mode: str = "ascii"    # ascii | hex | raw


@app.post("/forensics/stream")
async def follow_stream(req: StreamReq):
    p = resolve(req.file)
    if req.proto not in ("tcp", "udp", "http", "tls") or req.mode not in ("ascii", "hex", "raw"):
        raise HTTPException(400, "bad proto/mode")
    r = await run(["tshark", "-r", str(p), "-q", "-z", f"follow,{req.proto},{req.mode},{int(req.index)}"], 120)
    return {"output": r["output"], "flags": find_flags([r["output"]], flag_re(req.flag_regex))}
