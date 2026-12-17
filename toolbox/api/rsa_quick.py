"""Fast RSA attacks for CTFs. Tries the cheap, common weaknesses in order and reports what worked."""
import gmpy2
from gmpy2 import mpz


def parse_int(s) -> int:
    s = str(s or "").strip().replace(" ", "").replace("\n", "")
    if not s:
        return 0
    if s.lower().startswith("0x"):
        return int(s, 16)
    if all(c in "0123456789" for c in s):
        return int(s)
    if all(c in "0123456789abcdefABCDEF" for c in s):
        return int(s, 16)
    raise ValueError(f"Cannot parse integer: {s[:40]}…")


def long_to_bytes(n: int) -> bytes:
    if n == 0:
        return b"\x00"
    return n.to_bytes((n.bit_length() + 7) // 8, "big")


def phi_from_factors(factors: dict) -> int:
    phi = 1
    for p, k in factors.items():
        phi *= (p - 1) * p ** (k - 1)
    return phi


def factorize_small(n, limit=1_000_000):
    p = mpz(2)
    while p < limit:
        if n % p == 0:
            return int(p)
        p = gmpy2.next_prime(p)
    return None


def fermat(n, iters=300_000):
    a = gmpy2.isqrt(n)
    if a * a < n:
        a += 1
    for _ in range(iters):
        b2 = a * a - n
        if b2 >= 0 and gmpy2.is_square(b2):
            b = gmpy2.isqrt(b2)
            if a - b > 1:
                return int(a - b)
        a += 1
    return None


def pollard_pm1(n, bound=200_000):
    a = mpz(2)
    for j in range(2, bound):
        a = gmpy2.powmod(a, j, n)
        if j % 2000 == 0:
            g = gmpy2.gcd(a - 1, n)
            if 1 < g < n:
                return int(g)
    g = gmpy2.gcd(a - 1, n)
    return int(g) if 1 < g < n else None


def wiener(e, n):
    def cf(num, den):
        while den:
            q = num // den
            yield q
            num, den = den, num - q * den

    h0, h1, k0, k1 = 0, 1, 1, 0
    for a in cf(e, n):
        h0, h1 = h1, a * h1 + h0
        k0, k1 = k1, a * k1 + k0
        k, d = h1, k1
        if k == 0 or (e * d - 1) % k:
            continue
        phi = (e * d - 1) // k
        s = n - phi + 1
        disc = s * s - 4 * n
        if disc >= 0 and gmpy2.is_square(disc):
            r = gmpy2.isqrt(disc)
            p = (s + r) // 2
            if p > 1 and n % p == 0:
                return int(p)
    return None


def factordb(n):
    import requests
    j = requests.get("http://factordb.com/api", params={"query": str(n)}, timeout=8).json()
    if j.get("status") not in ("FF",):
        return None
    return {int(f): int(k) for f, k in j["factors"]}


def solve(req: dict) -> dict:
    log = []
    n, e, c = parse_int(req.get("n")), parse_int(req.get("e") or 65537), parse_int(req.get("c"))
    p, q, d, dp = parse_int(req.get("p")), parse_int(req.get("q")), parse_int(req.get("d")), parse_int(req.get("dp"))

    pem = (req.get("pem") or "").strip()
    if pem:
        from Crypto.PublicKey import RSA
        k = RSA.import_key(pem)
        n, e = int(k.n), int(k.e)
        if k.has_private():
            d, p, q = int(k.d), int(k.p), int(k.q)
        log.append(f"Parsed key: {n.bit_length()}-bit n, e={e}")

    if not n and p and q:
        n = p * q
    if not n:
        raise ValueError("n (or a PEM key, or p and q) is required")
    log.append(f"n is {n.bit_length()} bits, e = {e}")

    factors = None
    method = None

    if p and not q and n % p == 0:
        q = n // p
    if p and q and p * q == n:
        factors, method = ({p: 1, q: 1} if p != q else {p: 2}), "given p, q"

    if not factors and dp and e:
        for k in range(1, min(e, 1_000_000)):
            if (e * dp - 1) % k == 0:
                cand = (e * dp - 1) // k + 1
                if cand > 1 and n % cand == 0:
                    factors, method = {cand: 1, n // cand: 1}, "dp leak"
                    break

    # Small-e root: m^e < n means c is just m^e over the integers.
    if c and not d and e <= 65537 and not factors:
        for k in range(0, 3000 if e <= 5 else 1):
            m, exact = gmpy2.iroot(mpz(c + k * n), e)
            if exact:
                log.append(f"Small-e root worked (k={k})")
                return finish(log, f"e-th root (k={k})", n, e, c, None, None, int(m))

    if not factors and gmpy2.is_prime(n):
        factors, method = {n: 1}, "n is prime"

    if not factors:
        r = gmpy2.isqrt(n)
        if r * r == n and gmpy2.is_prime(r):
            factors, method = {int(r): 2}, "n = p²"

    attempts = [
        ("trial division", lambda: factorize_small(n)),
        ("Fermat (close primes)", lambda: fermat(n)),
        ("Wiener (small d)", lambda: wiener(e, n)),
        ("Pollard p-1", lambda: pollard_pm1(n)),
    ]
    for name, fn in attempts:
        if factors:
            break
        try:
            f = fn()
        except Exception as ex:  # noqa: BLE001
            log.append(f"{name}: error {ex}")
            continue
        if f:
            other = n // f
            factors, method = ({f: 1, other: 1} if f != other else {f: 2}), name
        else:
            log.append(f"{name}: no luck")

    if not factors and req.get("online", True):
        try:
            fdb = factordb(n)
            if fdb:
                factors, method = fdb, "factordb.com"
            else:
                log.append("factordb: not fully factored")
        except Exception as ex:  # noqa: BLE001
            log.append(f"factordb unreachable: {ex}")

    if factors:
        log.append(f"Factored with {method}: {len(factors)} prime factor(s)")
        phi = phi_from_factors(factors)
        try:
            d = int(gmpy2.invert(e, phi))
        except ZeroDivisionError:
            log.append("e is not invertible mod phi (gcd(e, phi) != 1) — try RsaCtfTool or a manual approach")
            return {"log": log, "method": method, "factors": [str(x) for x in factors], "d": None, "plaintext": None}
    if d and c:
        m = int(gmpy2.powmod(c, d, n))
        return finish(log, method or "given d", n, e, c, factors, d, m)
    return {"log": log + (["No ciphertext given — factors/d only"] if d else ["Could not break n with quick attacks — try RsaCtfTool"]),
            "method": method, "factors": [str(x) for x in (factors or {})], "d": str(d) if d else None, "plaintext": None}


def finish(log, method, n, e, c, factors, d, m):
    b = long_to_bytes(m)
    # Strip PKCS#1 v1.5 padding if present.
    if b.startswith(b"\x02") and b"\x00" in b[1:]:
        b = b[b.index(b"\x00", 1) + 1:]
    return {
        "log": log, "method": method,
        "factors": [str(x) for x in (factors or {})],
        "d": str(d) if d else None,
        "m": str(m), "m_hex": hex(m),
        "plaintext": b.decode("utf-8", "replace"),
        "printable": all(32 <= x < 127 or x in (9, 10, 13) for x in b),
    }

