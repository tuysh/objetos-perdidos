"""Genera el SoundFont de Objetos Perdidos, capítulo 1, en un archivo nuevo."""

import argparse
import math
import struct
from collections import namedtuple
from pathlib import Path

import numpy as np
from scipy import signal

import timbres as inst

# El nombre de programa del formato SF2 usa caracteres ASCII.
Patch = namedtuple("Patch", "key pgm name root rev")


def keys(low, high, step=5):
    return list(range(low, high + 1, step))


patches = [
    Patch("fieltro", 0, "Piano de fieltro", keys(31, 86), False),
    Patch("llave", 4, "Piano de lengueta", keys(37, 87), False),
    Patch("cristal", 8, "Cristal", keys(45, 90), False),
    Patch("laton", 10, "Laton", keys(45, 90), False),
    Patch("rota", 14, "Campana rota", keys(45, 90), False),
    Patch("pua", 46, "Cuerda pulsada", keys(31, 86), False),
    Patch("bajo", 38, "Pedal", keys(24, 64), False),
    Patch("arco", 49, "Cuerdas de arco", keys(31, 81), False),
    Patch("cinta", 89, "Cinta", keys(29, 79), False),
    Patch("velo", 91, "Velo", keys(31, 81), False),
    Patch("sombra", 92, "Sombra", keys(29, 79), False),
    Patch("eco", 95, "Reflejo", keys(33, 83), False),
    Patch("cristal", 96, "Cristal inverso", keys(50, 90), True),
    Patch("rota", 102, "Campana inversa", keys(55, 90), True),
]
LARGO = {
    "velo": (3.3, 5.5),
    "cinta": (2.0, 4.3),
    "eco": (0.71, 2.85),
    "arco": (1.27, 4.17),
    "bajo": (0.72, 3.13),
    "sombra": (1.77, 4.6),
}
RATE = 32000
# Identificadores de generadores SF2
chorusEffectsSend, reverbEffectsSend, panID = 15, 16, 17
attackVolEnv, releaseVolEnv = 34, 38
instrument, keyRange, initialAttenuation, sampleID, sampleModes = 41, 43, 48, 53, 54


def pack(fmt, *v):
    return struct.pack("<" + fmt, *v)


def title(name, size=20):
    raw = name.encode("ascii")
    assert len(raw) < size
    return raw.ljust(size, b"\0")


def chunk(label, body):
    data = bytes(body)
    return label.encode() + pack("I", len(data)) + data + b"\0" * (len(data) % 2)


def collection(label, els):
    return chunk("LIST", label.encode() + b"".join(chunk(k, v) for k, v in els))


def even(s):
    return s.encode("ascii") + b"\0" * (2 - len(s) % 2)


def info():
    return collection(
        "INFO",
        [
            ("ifil", pack("HH", 2, 1)),
            ("isng", even("EMU8000")),
            ("INAM", even("Objetos Perdidos - Capitulo 1")),
            ("IENG", even("Objetos Perdidos")),
            (
                "ICMT",
                even(
                    "Teclas, cuerdas, cristal y cintas. 14 programas originales para los arreglos de la banda sonora."
                ),
            ),
        ],
    )


def make_pad(p, f, rng):
    # Guardar la parte sostenida, la envolvente se aplica con la duración del intérprete.
    y = inst.pad(p.key, f, 4.68, rng, envolvente=False)
    y = signal.resample_poly(y, 2, 3, axis=0)
    n = round(0.735 * RATE)
    lead = round(0.675 * RATE)
    alpha = np.linspace(0, np.pi / 2, n)[:, None]
    # La cola acaba exactamente antes de la segunda sección del ataque.
    a = len(y) - n
    z = y.copy()
    z[a:] = np.cos(alpha) * y[a:] + np.sin(alpha) * y[lead : lead + n]
    beg = lead + n
    z[0:8] *= np.linspace(0, 1, 8)[:, None]
    return z, beg, len(z)


def sample(p, k):
    rng = np.random.default_rng(p.pgm * 1000 + k)
    if p.key in LARGO:
        z, a, b = make_pad(p, inst.pitch(k), rng)
    else:
        dur = {
            "fieltro": 7.6,
            "llave": 6.85,
            "pua": 5.2,
            "cristal": 6.28,
            "laton": 5.85,
            "rota": 7.09,
        }[p.key]
        dur = 3.88 if p.rev and p.key == "cristal" else (7.45 if p.rev else dur)
        z = inst.hit(p.key, inst.pitch(k), dur, 0.78, rng)
        z = signal.resample_poly(z, 2, 3)[:, None]
        a = 50
        b = len(z) - 64
        if p.rev:
            z = z[::-1]
    peak = np.abs(z).max()
    assert peak > 0 and len(z) >= b and b - a > 128
    z = z * (0.88 / peak)
    if p.key in LARGO and p.key != "bajo":
        z *= 0.76
    return z, a, b


def tc(seconds):
    return round(1200 * math.log2(seconds))


def generators(p, side):
    pad = p.key in LARGO
    att, rel = LARGO.get(p.key, (0.0015, 1.85))
    if p.key == "pua":
        rel = 1
    attn = {
        "bajo": 58,
        "sombra": 44,
        "arco": 50,
        "eco": 32,
        "velo": 38,
        "cinta": 41,
        "laton": 12,
        "cristal": 16,
        "rota": 4,
    }.get(p.key, 0)
    gen = [
        (chorusEffectsSend, 73 if pad else 31),
        (reverbEffectsSend, 240 if pad else 353),
        (attackVolEnv, tc(att)),
        (releaseVolEnv, tc(rel)),
        (initialAttenuation, attn),
    ]
    if side != 0:
        gen.append((panID, side * 500))
    if pad:
        gen.append((sampleModes, 1))
    return gen


def create_bank(out):
    """Construye las tablas de programas, zonas, generadores y muestras de SF2 2.01."""
    phdr = bytearray()
    pbag = bytearray()
    pgen = bytearray()
    instruments = bytearray()
    ibag = bytearray()
    igen = bytearray()
    smpl = bytearray()
    shdr = bytearray()
    samples = 0
    for pidx, p in enumerate(sorted(patches, key=lambda p: p.pgm)):
        phdr += title(p.name) + pack("HHHIII", p.pgm, 0, len(pbag) // 4, 0, 0, 0)
        pbag += pack("HH", len(pgen) // 4, 0)
        pgen += pack("Hh", instrument, pidx)
        instruments += title(p.name) + pack("H", len(ibag) // 4)
        roots = p.root
        for j, k in enumerate(roots):
            y, a, b = sample(p, k)
            lo = (roots[j - 1] + k) // 2 + 1 if j else 0
            hi = (k + roots[j + 1]) // 2 if j < len(roots) - 1 else 127
            stereo = y.shape[1] == 2
            first = len(shdr) // 46
            for ch in range(y.shape[1]):
                side = (-1, 1)[ch] if stereo else 0
                sid = len(shdr) // 46
                ibag += pack("HH", len(igen) // 4, 0)
                igen += pack("HBB", keyRange, lo, hi)
                for code, value in sorted(generators(p, side)):
                    igen += pack("Hh", code, value)
                igen += pack("HH", sampleID, sid)
                start = len(smpl) // 2
                smpl += np.rint(y[:, ch] * 32767).astype("<i2").tobytes()
                end = len(smpl) // 2
                smpl += bytes(92)
                # Tipos de muestra en SF2. El 4 indica izquierda, el 2 derecha.
                stype = (4, 2)[ch] if stereo else 1
                link = (first + 1 - ch) if stereo else 0
                sname = (
                    ("inv-" if p.rev else "") + p.key + f"-{k}" + ("LR"[ch] if stereo else "")
                )
                shdr += title(sname) + pack(
                    "IIIIIBbHH", start, end, start + a, start + b, RATE, k, 0, link, stype
                )
                samples += 1
        print(f"Programa {p.pgm:3} · {p.name}", flush=True)
    phdr += title("EOP") + pack("HHHIII", 0, 0, len(pbag) // 4, 0, 0, 0)
    pbag += pack("HH", len(pgen) // 4, 0)
    pgen += bytes(4)
    instruments += title("EOI") + pack("H", len(ibag) // 4)
    ibag += pack("HH", len(igen) // 4, 0)
    igen += bytes(4)
    shdr += title("EOS") + bytes(26)
    sdta = collection("sdta", [("smpl", smpl)])
    pdta = collection(
        "pdta",
        [
            ("phdr", phdr),
            ("pbag", pbag),
            ("pmod", bytes(10)),
            ("pgen", pgen),
            ("inst", instruments),
            ("ibag", ibag),
            ("imod", bytes(10)),
            ("igen", igen),
            ("shdr", shdr),
        ],
    )
    with out.open("xb") as f:
        f.write(chunk("RIFF", b"sfbk" + info() + sdta + pdta))
    print(f"{out} · {len(patches)} programas · {samples} muestras")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("salida", type=Path, help="Ruta de un archivo .sf2 nuevo")
    target = parser.parse_args().salida
    if target.suffix.lower() != ".sf2":
        parser.error("La extensión de salida debe ser .sf2")
    if not target.parent.is_dir():
        parser.error("La carpeta de destino debe existir")
    if target.exists():
        parser.error("Elige otro nombre para conservar el banco existente")
    create_bank(target)
