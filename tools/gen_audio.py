#!/usr/bin/env python3
"""Genera el audio del juego (docs/direccion-arte.md, sección 7), incluidos los efectos de Audiogen.

Solo usa la stdlib de Python y ffmpeg (la reverberación por convolución y el OGG final).
Cada sonido es una función que devuelve muestras mono a 44.1 kHz. Se procesa (reverberación y
filtros), se normaliza y se pega en su atlas con un silencio entre uno y otro. Los bucles van
dos veces seguidas y su región es la del medio: aunque el decodificador se corra unos
milisegundos, el bucle nunca pisa silencio.

Escribe:
  assets/audio/<atlas>.ogg              los atlas y las pistas mus_*.ogg, para subir a Roblox
  src/common/shared/SoundAtlas.ts       dónde empieza y termina cada sonido (lo lee common/shared/Sfx.ts)
  src/common/shared/PaisajeAtlas.ts     regiones de los efectos originales de Audiogen

Uso:
  python3 tools/gen_audio.py              todo, con todos los núcleos
  python3 tools/gen_audio.py --paisaje    solo las tomas de Audiogen, sin descargas
  python3 tools/gen_audio.py --work DIR   deja en DIR los intermedios y un espectrograma por atlas
  python3 tools/gen_audio.py --cache DIR  dónde guardar la música descargada (~/.cache/objetos-perdidos-audio)
"""
import argparse
import hashlib
import math
import os
import random
import shutil
import subprocess
import sys
import tempfile
import urllib.parse
import urllib.request
import wave
import zlib
from array import array
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

SR = 44100
TAU = 2 * math.pi
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "audio")
ATLAS_TS = os.path.join(ROOT, "src", "common", "shared", "SoundAtlas.ts")
ATLASES = ["interfaz", "voces", "mundo", "criatura", "ambiente", "lejanos", "musica", "mus_campo"]
GAP = 0.12  # silencio entre sonidos dentro de un atlas
# Salas de la reverberación: duración de la cola (s) y qué tan rápido se apagan los agudos
ROOMS = {"small": (0.45, 0.35), "room": (1.1, 0.4), "hall": (2.4, 0.5), "dream": (4.5, 0.6)}

SOUNDS = []  # registro: dict(atlas, name, fn, arg, loop, room, wet, post, peak)


def snd(atlas, name, variants=1, loop=False, room=None, wet=0.3, post="", peak=0.85):
    """Registra un sonido (o `variants` variantes: name.1, name.2…)."""
    def deco(fn):
        for v in range(1, variants + 1):
            SOUNDS.append(dict(atlas=atlas, name=name if variants == 1 else f"{name}.{v}", fn=fn, arg=v,
                               loop=loop, room=room, wet=wet, post=post, peak=peak))
        return fn
    return deco


# ------------------------------------------------------------------------------------------
# Herramientas de señal (listas de floats)
# ------------------------------------------------------------------------------------------

def n_of(sec):
    return max(0, int(round(sec * SR)))


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def zeros(n):
    return [0.0] * n


def add(dst, src, at=0, gain=1.0):
    """Suma src en dst desde la muestra `at`; dst crece si hace falta."""
    end = at + len(src)
    if end > len(dst):
        dst.extend([0.0] * (end - len(dst)))
    for i, x in enumerate(src):
        dst[at + i] += gain * x
    return dst


def add_circ(dst, src, at, gain=1.0):
    """Suma dando la vuelta: lo que pasa del final cae al principio (bucles sin costura)."""
    n = len(dst)
    for i, x in enumerate(src):
        dst[(at + i) % n] += gain * x


def scale(buf, g):
    return [x * g for x in buf]


def noise(n, rng):
    r = rng.random
    return [2 * r() - 1 for _ in range(n)]


def lp1(buf, fc):
    a = 1 - math.exp(-TAU * fc / SR)
    y = 0.0
    out = [0.0] * len(buf)
    for i, x in enumerate(buf):
        y += a * (x - y)
        out[i] = y
    return out


def hp1(buf, fc):
    return [x - lo for x, lo in zip(buf, lp1(buf, fc))]


def coefs(kind, f0, q, gain_db=0.0):
    f0 = min(max(f0, 10.0), SR * 0.45)
    w0 = TAU * f0 / SR
    cw, sw = math.cos(w0), math.sin(w0)
    alpha = sw / (2 * q)
    if kind == "lp":
        b0, b1, b2, a0, a1, a2 = (1 - cw) / 2, 1 - cw, (1 - cw) / 2, 1 + alpha, -2 * cw, 1 - alpha
    elif kind == "hp":
        b0, b1, b2, a0, a1, a2 = (1 + cw) / 2, -(1 + cw), (1 + cw) / 2, 1 + alpha, -2 * cw, 1 - alpha
    elif kind == "bp":
        b0, b1, b2, a0, a1, a2 = alpha, 0.0, -alpha, 1 + alpha, -2 * cw, 1 - alpha
    else:  # peak
        A = 10 ** (gain_db / 40)
        b0, b1, b2, a0, a1, a2 = 1 + alpha * A, -2 * cw, 1 - alpha * A, 1 + alpha / A, -2 * cw, 1 - alpha / A
    return b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0


def biquad(buf, kind, f0, q=0.707, gain_db=0.0):
    b0, b1, b2, a1, a2 = coefs(kind, f0, q, gain_db)
    x1 = x2 = y1 = y2 = 0.0
    out = [0.0] * len(buf)
    for i, x in enumerate(buf):
        y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
        x2, x1, y2, y1 = x1, x, y1, y
        out[i] = y
    return out


def sweep(buf, kind, f_start, f_end, q=1.0, block=32):
    """Filtro que va de f_start a f_end (en escala exponencial) a lo largo del buffer."""
    n = len(buf)
    out = [0.0] * n
    x1 = x2 = y1 = y2 = 0.0
    for s in range(0, n, block):
        u = s / max(1, n - 1)
        b0, b1, b2, a1, a2 = coefs(kind, f_start * (f_end / f_start) ** u, q)
        for i in range(s, min(n, s + block)):
            x = buf[i]
            y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
            x2, x1, y2, y1 = x1, x, y1, y
            out[i] = y
    return out


def env_exp(n, tau, attack=0.002):
    a = max(1, n_of(attack))
    k = math.exp(-1 / (tau * SR))
    out = [0.0] * n
    e = 1.0
    for i in range(n):
        out[i] = (i / a if i < a else 1.0) * e
        e *= k
    return out


def env_sin(n, power=1.0):
    return [math.sin(math.pi * i / n) ** power for i in range(n)]


def shape(buf, env):
    return [x * e for x, e in zip(buf, env)]


def fade(buf, fin=0.003, fout=0.01):
    n = len(buf)
    a, b = min(n // 2, n_of(fin)), min(n // 2, n_of(fout))
    for i in range(a):
        buf[i] *= i / a
    for i in range(b):
        buf[n - 1 - i] *= i / b
    return buf


def sat(buf, drive):
    t = math.tanh
    return [t(drive * x) for x in buf]


def crush(buf, bits=6, hold=3):
    q = 2 ** (bits - 1)
    out = [0.0] * len(buf)
    v = 0.0
    for i, x in enumerate(buf):
        if i % hold == 0:
            v = round(x * q) / q
        out[i] = v
    return out


def normalize(buf, peak=0.9):
    m = max((abs(x) for x in buf), default=0.0)
    return buf if m < 1e-9 else [x * (peak / m) for x in buf]


def loopable(buf, xfade, power=False):
    """Funde el final con el principio para que el bucle no tenga costura (devuelve len - xfade)."""
    x = n_of(xfade)
    n = len(buf) - x
    out = buf[:n]
    for i in range(x):
        g = i / x
        a, b = (math.sqrt(1 - g), math.sqrt(g)) if power else (1 - g, g)
        out[i] = buf[n + i] * a + buf[i] * b
    return out


def burst(rng, dur, kind="bp", f=2000, q=1.0, tau=0.01, amp=1.0):
    """Ráfaga de ruido filtrado con caída exponencial."""
    n = n_of(dur)
    nz = noise(n, rng)
    nz = biquad(nz, kind, f, q) if kind in ("bp", "lp", "hp") else nz
    return shape(nz, env_exp(n, tau, 0.0005)) if amp == 1.0 else scale(shape(nz, env_exp(n, tau, 0.0005)), amp)


def chirp(f0, f1, dur, tau, amp=1.0):
    """Seno que se desliza de f0 a f1 con caída exponencial (pops, golpes graves)."""
    n = n_of(dur)
    out = [0.0] * n
    ph = 0.0
    k = math.exp(-1 / (tau * SR))
    e = amp
    sin = math.sin
    for i in range(n):
        ph += TAU * f0 * (f1 / f0) ** (i / n) / SR
        out[i] = sin(ph) * e
        e *= k
    return fade(out, 0.001, 0.005)


# ------------------------------------------------------------------------------------------
# Timbres: campanas, caja de música, piano, pads
# ------------------------------------------------------------------------------------------

def partials(freq, dur, parts, amp=1.0, attack=0.002, detune=0.0):
    """Suma de parciales (razón, amplitud, decaimiento en s) con un ataque corto."""
    n = n_of(dur)
    out = [0.0] * n
    sin = math.sin
    for ratio, pa, tau in parts:
        f = freq * ratio * (1 + detune)
        if f >= SR * 0.45:
            continue
        w = TAU * f / SR
        k = math.exp(-1 / (tau * SR))
        e = pa * amp
        for i in range(n):
            out[i] += e * sin(w * i)
            e *= k
    a = max(1, n_of(attack))
    for i in range(min(a, n)):
        out[i] *= i / a
    return fade(out, 0, 0.01)


TINE = ((1.0, 1.0, 1.1), (2.756, 0.32, 0.32), (5.404, 0.12, 0.11), (8.933, 0.05, 0.05))  # caja de música
GLASS = ((1.0, 1.0, 0.8), (2.32, 0.45, 0.4), (4.25, 0.25, 0.18), (6.63, 0.12, 0.09))  # campanita de vidrio
BELL = ((0.5, 0.5, 2.6), (1.0, 1.0, 2.0), (1.19, 0.55, 1.5), (1.5, 0.35, 1.2), (2.0, 0.45, 1.0),
        (2.52, 0.28, 0.7), (2.66, 0.22, 0.6), (3.01, 0.18, 0.45), (4.1, 0.1, 0.3))  # campana grande
COIN = ((1.0, 1.0, 0.12), (1.5, 0.5, 0.08), (2.24, 0.35, 0.06), (3.0, 0.2, 0.04))


def tine(freq, dur=1.6, amp=1.0, detune=0.0):
    return partials(freq, dur, TINE, amp, 0.001, detune)


def glass(freq, dur=1.4, amp=1.0):
    return partials(freq, dur, GLASS, amp, 0.001)


def piano(freq, dur=2.5, amp=1.0, rng=None):
    parts = [(k * math.sqrt(1 + 0.0004 * k * k), 1 / k ** 1.3, 2.4 / k ** 0.7) for k in range(1, 9)]
    out = partials(freq, dur, parts, amp, 0.003)
    if rng:
        add(out, burst(rng, 0.02, "lp", 2500, 0.7, 0.004), 0, 0.12 * amp)
    return out


def pad_note(freq, dur, amp=1.0, attack=0.6, release=1.0, detune=0.004, bright=0.25):
    """Nota de pad suave: dos voces apenas desafinadas con un poco de segundo y tercer armónico."""
    nh, nr = n_of(dur), n_of(release)
    n = nh + nr
    na = max(1, n_of(attack))
    out = [0.0] * n
    sin = math.sin
    for d in (-detune, detune):
        w = TAU * freq * (1 + d) / SR
        b2, b3 = bright, bright * 0.4
        for i in range(n):
            ph = w * i
            out[i] += sin(ph) + b2 * sin(2 * ph) + b3 * sin(3 * ph)
    for i in range(n):
        e = min(1.0, i / na) if i < nh else max(0.0, 1 - (i - nh) / nr)
        out[i] *= e * amp * 0.5
    return out


# ------------------------------------------------------------------------------------------
# Voces: fuente glotal + formantes
# ------------------------------------------------------------------------------------------

VOWELS = {"a": (800, 1200, 2500), "e": (450, 2000, 2600), "i": (300, 2300, 3000), "o": (500, 850, 2400), "u": (350, 700, 2300)}


def formants(src, vowel, fscale=1.0, qs=(5.0, 7.0, 9.0), gains=(1.0, 0.65, 0.3)):
    out = [0.0] * len(src)
    for f, q, g in zip(VOWELS[vowel], qs, gains):
        b0, _, b2, a1, a2 = coefs("bp", f * fscale, q)
        x1 = x2 = y1 = y2 = 0.0
        for i, x in enumerate(src):
            y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2
            x2, x1, y2, y1 = x1, x, y1, y
            out[i] += g * y
    return out


def glottal(n, f_at, rng, breath=0.1, jitter=0.0):
    """Diente de sierra suavizado + aire. f_at(u) da la frecuencia para u de 0 a 1."""
    out = [0.0] * n
    ph = 0.0
    j = 0.0
    r = rng.random
    for i in range(n):
        if jitter and i % 96 == 0:
            j = (2 * r() - 1) * jitter
        ph += f_at(i / n) * (1 + j) / SR
        ph -= int(ph)
        out[i] = (2 * ph - 1) * (1 - breath) + breath * 1.6 * (2 * r() - 1)
    return lp1(out, 4200)


def consonant(kind, rng, vowel="a", fscale=1.0):
    if kind in ("p", "b"):
        return burst(rng, 0.014, "lp", 1500, 0.7, 0.004, 0.7)
    if kind in ("t", "d"):
        return burst(rng, 0.012, "hp", 2600, 0.7, 0.003, 0.6)
    if kind in ("k", "g"):
        return burst(rng, 0.02, "bp", 2200, 3.0, 0.006, 0.8)
    if kind == "s":
        n = n_of(0.05)
        return scale(shape(hp1(noise(n, rng), 4500), env_sin(n)), 0.5)
    if kind == "h":  # aspiración: ruido con la forma de la vocal
        n = n_of(0.03)
        return scale(shape(formants(noise(n, rng), vowel, fscale), env_sin(n)), 0.9)
    if kind in ("m", "n"):  # nasal: zumbido grave antes de la vocal
        n = n_of(0.035)
        src = glottal(n, lambda u: 140.0, rng, 0.05)
        return scale(shape(lp1(src, 320), env_sin(n, 0.5)), 1.4)
    return []


def syllable(rng, f0, vowel, dur, glide=0.0, vib=(0.0, 0.0), jitter=0.0, breath=0.12, fscale=1.0,
             cons=None, voiced=True, vowel2=None, release=0.03):
    n = n_of(dur)
    vr, vd = vib
    sin = math.sin

    def f_at(u):
        return f0 * (1 + glide * u) * (1 + vd * sin(TAU * vr * u * dur))

    src = glottal(n, f_at, rng, breath, jitter) if voiced else noise(n, rng)
    na, nr = max(1, n_of(0.008)), max(1, n_of(release))
    for i in range(n):
        src[i] *= min(1.0, i / na, (n - i) / nr)
    out = formants(src, vowel, fscale)
    if vowel2:
        other = formants(src, vowel2, fscale)
        out = [a * (1 - i / n) + b * (i / n) for i, (a, b) in enumerate(zip(out, other))]
    if cons:
        c = consonant(cons, rng, vowel, fscale)
        if c:
            c = normalize(c, max(abs(x) for x in out) * 0.8 if out else 0.5)
            out = c + out
    return out


# Balbuceo de cada personaje (Animal Crossing a la dreamcore): una sílaba por variante
VOICES = {
    "cartero": dict(f0=108, spread=0.07, vowels="ouaoua", dur=(0.14, 0.2), cons="pmkbpm", breath=0.16, vib=(5.5, 0.025), fscale=0.92, jitter=0.01),
    "oculista": dict(f0=238, spread=0.12, vowels="ieiiee", dur=(0.07, 0.1), cons="tkstkt", breath=0.08, vib=(9.0, 0.01), fscale=1.12, jitter=0.05),
    "otro": dict(f0=150, spread=0.05, vowels="aoueoa", dur=(0.12, 0.16), cons="shshsh", breath=1.0, fscale=1.0, voiced=False),
    "visitante": dict(f0=176, spread=0.08, vowels="uoauou", dur=(0.16, 0.22), cons="hmhmhm", breath=0.35, vib=(7.0, 0.06), glide=-0.15, fscale=1.05),
    "eco": dict(f0=330, spread=0.1, vowels="iauiau", dur=(0.08, 0.11), cons="ptptpt", breath=0.05, fscale=1.32, crush=True),
    "phone": dict(f0=140, spread=0.08, vowels="aoea", dur=(0.12, 0.16), cons="kptk", breath=0.2, fscale=1.0, phone=True),
    "generic": dict(f0=200, spread=0.1, vowels="aeio", dur=(0.09, 0.13), cons="ptkm", breath=0.1, fscale=1.1),
}


def babble(voice, v, rng):
    p = VOICES[voice]
    f0 = p["f0"] * (1 + (rng.random() * 2 - 1) * p["spread"])
    vowel = p["vowels"][(v - 1) % len(p["vowels"])]
    cons = p["cons"][(v - 1) % len(p["cons"])]
    out = syllable(rng, f0, vowel, rng.uniform(*p["dur"]), glide=p.get("glide", rng.uniform(-0.1, 0.06)),
                   vib=p.get("vib", (0.0, 0.0)), jitter=p.get("jitter", 0.0), breath=p["breath"],
                   fscale=p["fscale"], cons=cons, voiced=p.get("voiced", True))
    if p.get("crush"):
        out = crush(normalize(out), 5, 2)
    if p.get("phone"):
        out = biquad(biquad(out, "hp", 380, 0.7), "lp", 3000, 0.7)
        out = crush(sat(normalize(out), 3.0), 6, 2)
    return out


# ------------------------------------------------------------------------------------------
# Atlas: interfaz
# ------------------------------------------------------------------------------------------

@snd("interfaz", "ui.hover", peak=0.6)
def ui_hover(v, rng):
    return partials(2637, 0.06, ((1, 1, 0.012), (1.5, 0.4, 0.008)))


@snd("interfaz", "ui.select", peak=0.6)
def ui_select(v, rng):
    out = partials(1976, 0.08, ((1, 1, 0.02), (2, 0.3, 0.01)))
    return add(out, burst(rng, 0.004, "hp", 3000, 0.7, 0.001), 0, 0.2)


@snd("interfaz", "ui.click", peak=0.75)
def ui_click(v, rng):
    out = chirp(1100, 420, 0.05, 0.015)
    return add(out, burst(rng, 0.004, "hp", 2500, 0.7, 0.001), 0, 0.35)


@snd("interfaz", "ui.confirm", room="room", wet=0.25)
def ui_confirm(v, rng):
    out = tine(midi(88), 0.8)
    return add(out, tine(midi(95), 0.8), n_of(0.07))


@snd("interfaz", "ui.back", room="small", wet=0.2)
def ui_back(v, rng):
    out = tine(midi(83), 0.7, 0.9)
    return add(out, tine(midi(76), 0.7, 0.9), n_of(0.07))


def swish(rng, f0, f1, dur=0.2):
    n = n_of(dur)
    return shape(sweep(noise(n, rng), "bp", f0, f1, 1.2), env_sin(n, 1.5))


@snd("interfaz", "ui.open", room="room", wet=0.2)
def ui_open(v, rng):
    out = swish(rng, 700, 2800)
    return add(out, glass(midi(91), 0.9, 0.35), n_of(0.08))


@snd("interfaz", "ui.close", room="small", wet=0.15)
def ui_close(v, rng):
    out = swish(rng, 2800, 700, 0.18)
    return add(out, glass(midi(86), 0.7, 0.3), n_of(0.06))


@snd("interfaz", "ui.tab", peak=0.7)
def ui_tab(v, rng):
    out = burst(rng, 0.03, "bp", 1500, 4.0, 0.006)
    return add(out, partials(700, 0.05, ((1, 1, 0.012),)), 0, 0.6)


@snd("interfaz", "ui.error", peak=0.7)
def ui_error(v, rng):
    out = []
    for k, f in enumerate((233.0, 220.0)):
        tone = partials(f, 0.11, ((1, 1, 0.08), (3, 0.3, 0.05), (5, 0.15, 0.03)), attack=0.004)
        add(out, lp1(tone, 1200), n_of(k * 0.13))
    return out


@snd("interfaz", "ui.toast", room="room", wet=0.25)
def ui_toast(v, rng):
    out = glass(880, 1.0, 0.8)
    return add(out, glass(1320, 0.9, 0.3), n_of(0.04))


@snd("interfaz", "ui.prompt", peak=0.6)
def ui_prompt(v, rng):
    return chirp(1400, 1750, 0.05, 0.015)


@snd("interfaz", "ui.coin", variants=3, room="small", wet=0.2)
def ui_coin(v, rng):
    base = 2093 * (1 + 0.04 * v)
    out = partials(base, 0.45, COIN)
    add(out, partials(base * 1.26, 0.4, COIN, 0.7), n_of(rng.uniform(0.05, 0.09)))
    if v != 2:
        add(out, partials(base * 0.84, 0.35, COIN, 0.5), n_of(rng.uniform(0.12, 0.16)))
    return out


@snd("interfaz", "ui.buy", room="room", wet=0.25)
def ui_buy(v, rng):
    out = partials(1567, 1.2, ((1, 1, 0.6), (2.0, 0.4, 0.35), (3.0, 0.25, 0.2), (4.2, 0.12, 0.1)))
    return add(out, partials(2349, 0.45, COIN, 0.6), n_of(0.06))


@snd("interfaz", "ui.type", variants=4, peak=0.55)
def ui_type(v, rng):
    out = burst(rng, 0.008, "hp", 2200 + 300 * v, 0.7, 0.002)
    return add(out, burst(rng, 0.03, "bp", 280 + 40 * v, 2.0, 0.01), 0, 0.8)


@snd("interfaz", "ui.page", room="small", wet=0.15)
def ui_page(v, rng):
    n = n_of(0.36)
    env = [0.0] * n
    i = 0
    while i < n:
        a = rng.uniform(0.2, 1.0)
        length = n_of(rng.uniform(0.008, 0.02))
        for k in range(length):
            if i + k < n:
                env[i + k] = a
        i += length
    bell = env_sin(n, 0.7)
    return shape(biquad(noise(n, rng), "bp", 3000, 0.8), [e * b for e, b in zip(env, bell)])


@snd("interfaz", "ui.card", room="small", wet=0.15)
def ui_card(v, rng):
    out = swish(rng, 1500, 5000, 0.06)
    add(out, swish(rng, 1800, 5500, 0.06), n_of(0.1))
    return add(out, burst(rng, 0.006, "hp", 3000, 0.7, 0.0015), n_of(0.17), 0.6)


@snd("interfaz", "ui.vote", peak=0.7)
def ui_vote(v, rng):
    out = partials(880, 0.12, ((1, 1, 0.03), (2.7, 0.4, 0.015)))
    return add(out, burst(rng, 0.006, "bp", 2000, 2.0, 0.002), 0, 0.4)


@snd("interfaz", "ui.tick", peak=0.6)
def ui_tick(v, rng):
    out = partials(2600, 0.04, ((1, 1, 0.006),))
    return add(out, partials(1200, 0.06, ((1, 0.5, 0.015),)))


def shimmer(rng, dur, lo=3000, hi=6500, count=6, rise=True):
    n = n_of(dur)
    out = [0.0] * n
    sin = math.sin
    for _ in range(count):
        f = rng.uniform(lo, hi)
        trem = rng.uniform(8, 14)
        w = TAU * f / SR
        wt = TAU * trem / SR
        for i in range(n):
            out[i] += sin(w * i) * (0.6 + 0.4 * sin(wt * i))
    env = [((i / n) if rise else (1 - i / n)) * math.sin(math.pi * i / n) for i in range(n)]
    return shape(out, env)


@snd("interfaz", "ui.achievement", room="hall", wet=0.3)
def ui_achievement(v, rng):
    out = []
    for k, m in enumerate((84, 88, 91, 96)):
        add(out, tine(midi(m), 1.2), n_of(k * 0.08))
    return add(out, shimmer(rng, 1.0, rise=False), n_of(0.1), 0.05)


@snd("interfaz", "ui.fragment", room="dream", wet=0.55)
def ui_fragment(v, rng):
    # Único en todo el juego: una campana al revés que crece hasta un acorde desafinado y un coro
    swell = glass(midi(84), 1.2)[::-1]
    out = scale(swell, 0.8)
    t = len(out)
    for k, m in enumerate((74, 78, 81, 85)):
        add(out, tine(midi(m), 2.4, 0.8, rng.uniform(-0.009, 0.009)), t + n_of(k * 0.03))
    for f in (midi(62), midi(66)):
        add(out, syllable(rng, f, "a", 2.2, vib=(4.5, 0.01), breath=0.25, fscale=1.1, release=0.8), t, 0.25)
    return out


@snd("interfaz", "ui.dawn", room="hall", wet=0.35, post="lowpass=f=6000")
def ui_dawn(v, rng):
    out = []
    for m in (53, 57, 60, 64, 67):
        add(out, pad_note(midi(m), 1.6, 0.5, 0.6, 1.6), 0)
    return add(out, glass(midi(89), 1.4, 0.4), n_of(0.5))


@snd("interfaz", "ui.dusk", room="hall", wet=0.4)
def ui_dusk(v, rng):
    out = partials(196, 3.2, BELL)
    return add(out, partials(196, 2.4, BELL, 0.5), n_of(1.6))


@snd("interfaz", "ui.night", room="hall", wet=0.35, post="lowpass=f=4000")
def ui_night(v, rng):
    n = n_of(0.9)
    rise = shape(hp1(noise(n, rng), 3000), [(i / n) ** 2.5 for i in range(n)])
    out = scale(rise, 0.5)
    add(out, chirp(55, 32, 1.7, 0.7), n)
    return add(out, shape(lp1(noise(n_of(1.2), rng), 300), env_exp(n_of(1.2), 0.5)), n, 0.8)


@snd("interfaz", "ui.death", room="hall", wet=0.35, post="lowpass=f=3200")
def ui_death(v, rng):
    out = []
    for m in (45, 46, 52, 53):
        add(out, piano(midi(m), 2.6, 0.7, rng))
    add(out, burst(rng, 0.25, "lp", 900, 0.7, 0.08), 0, 0.5)
    n = n_of(3.0)
    drone = [math.sin(TAU * 55 * i / SR) + math.sin(TAU * 58.3 * i / SR) for i in range(n)]
    return add(out, shape(drone, env_sin(n)), 0, 0.25)


@snd("interfaz", "ui.deliver", room="hall", wet=0.3)
def ui_deliver(v, rng):
    out = []
    for k, m in enumerate((79, 83, 86, 91)):
        add(out, tine(midi(m), 1.5), n_of(k * 0.12))
    return add(out, glass(midi(98), 1.2, 0.25), n_of(0.48))


@snd("interfaz", "ui.lost", room="dream", wet=0.4)
def ui_lost(v, rng):
    out = scale(shimmer(rng, 0.6, rise=True), 0.08)
    for m in (84, 88, 91):
        add(out, tine(midi(m), 1.6), n_of(0.5))
    for m in (48, 55):
        add(out, pad_note(midi(m), 1.0, 0.3, 0.3, 0.8), n_of(0.45))
    return out


@snd("interfaz", "ui.record", room="hall", wet=0.3)
def ui_record(v, rng):
    out = []
    for k, m in enumerate((84, 91, 96)):
        add(out, tine(midi(m), 1.3), n_of(k * 0.1))
        add(out, glass(midi(m + 12), 0.8, 0.2), n_of(k * 0.1))
    return out


# ------------------------------------------------------------------------------------------
# Atlas: voces (balbuceo, llantos y risas)
# ------------------------------------------------------------------------------------------

for _voice, _count, _room, _wet in (("cartero", 6, "small", 0.15), ("oculista", 6, "small", 0.12), ("otro", 6, "room", 0.3),
                                    ("visitante", 6, "room", 0.25), ("eco", 6, "small", 0.1), ("phone", 4, None, 0.0), ("generic", 4, "small", 0.1)):
    snd("voces", "voice." + _voice, variants=_count, room=_room, wet=_wet, peak=0.8)((lambda name: (lambda v, rng: babble(name, v, rng)))(_voice))


def baby_cry(rng, f0, dur, twice=False):
    def one(f, d):
        n = n_of(d)

        def f_at(u):
            t = u * d
            return f * (0.8 + 0.35 * min(1.0, t / 0.15) - 0.3 * max(0.0, (u - 0.75) / 0.25)) * (1 + 0.03 * math.sin(TAU * 6.5 * t))
        src = glottal(n, f_at, rng, breath=0.18, jitter=0.02)
        na, nr = n_of(0.03), n_of(0.25)
        for i in range(n):
            src[i] *= min(1.0, i / na, (n - i) / nr)
        voice = formants(src, "a", 1.25)
        other = formants(src, "e", 1.25)
        return [a * (1 - i / n) + b * (i / n) for i, (a, b) in enumerate(zip(voice, other))]
    out = sat(normalize(one(f0, dur)), 2.2)
    low = sat(normalize(one(f0 / 2, dur)), 2.0)  # una octava abajo: no es un bebé de verdad
    add(out, low, 0, 0.35)
    if twice:
        add(out, sat(normalize(one(f0 * 1.05, dur * 0.7)), 2.2), n_of(dur + 0.35))
    n = n_of(0.3)
    gasp = shape(hp1(noise(n, rng), 1200), [(i / n) ** 0.5 * (1 - i / n) for i in range(n)])
    return add(out, gasp, len(out) + n_of(0.05), 0.35)


@snd("voces", "cry.baby", variants=3, room="hall", wet=0.3, post="lowpass=f=5000")
def cry_baby(v, rng):
    f0, dur = ((340, 1.8), (380, 1.3), (310, 1.5))[v - 1]
    return baby_cry(rng, f0, dur, twice=(v == 2))


@snd("voces", "cry.moon", variants=2, room="dream", wet=0.6, post="lowpass=f=3200")
def cry_moon(v, rng):
    out = []
    base = 290 if v == 1 else 250
    for d in (-0.012, 0.0, 0.011):
        add(out, syllable(rng, base * (1 + d), "o", 4.5, glide=-0.28, vib=(4.5, 0.02), breath=0.3, fscale=1.15, vowel2="u", release=1.5))
    n = len(out)
    na = n_of(0.8)
    return [x * min(1.0, i / na) for i, x in enumerate(out)]


@snd("voces", "cry.sob", loop=True, room="room", wet=0.25)
def cry_sob(v, rng):
    # Sollozos del visitante: voz de formantes que pasa de "a" a "u", con inhalaciones secas
    total = n_of(9.6)
    out = [0.0] * total
    f0 = rng.uniform(300, 400)
    t = 0.1
    while t < 9.0:
        d = rng.uniform(0.6, 1.1)
        n = n_of(d)
        src = glottal(n, lambda u, d=d: f0 * (1 - 0.25 * u) * (1 + 0.03 * math.sin(TAU * 6 * u * d)), rng, 0.2)
        env = env_sin(n, 0.8)
        src = shape(src, env)
        a, b = formants(src, "a", 1.2), formants(src, "u", 1.2)
        add_circ(out, [x * (1 - i / n) + y * (i / n) for i, (x, y) in enumerate(zip(a, b))], n_of(t))
        t += d
        gasp = n_of(rng.uniform(0.15, 0.25))
        add_circ(out, scale(shape(hp1(noise(gasp, rng), 1500), [(1 - i / gasp) ** 2 for i in range(gasp)]), 0.4), n_of(t))
        t += gasp / SR + rng.uniform(0.05, 0.2)
    return out


def child_laugh(rng, f0, count, syl=0.085, gap=0.06, vowel="i", fscale=1.3, breath=0.15, glide=-0.18):
    out = []
    t = 0.0
    for k in range(count):
        f = f0 * (1 - 0.035 * k) * (1 + rng.uniform(-0.03, 0.03))
        d = syl * (2.2 if k == count - 1 else 1.0)
        s = syllable(rng, f, vowel if rng.random() < 0.7 else "e", d, glide=glide, breath=breath, fscale=fscale, cons="h", release=0.02)
        add(out, s, n_of(t), 1.0 - 0.07 * k)
        t += len(s) / SR + gap * (1 + rng.uniform(-0.2, 0.3))
    return out


@snd("voces", "laugh.child", variants=4, room="hall", wet=0.45, post="lowpass=f=4500,aecho=0.8:0.5:180:0.25")
def laugh_child(v, rng):
    f0, count = ((410, 5), (380, 4), (440, 6), (360, 5))[v - 1]
    return child_laugh(rng, f0, count)


@snd("voces", "laugh.eco", variants=2, room="small", wet=0.15, post="chorus=0.6:0.9:40:0.5:0.3:2.5")
def laugh_eco(v, rng):
    out = child_laugh(rng, 480 if v == 1 else 520, 5, syl=0.06, gap=0.045, vowel="e", fscale=1.35, breath=0.08)
    return crush(normalize(out), 5, 2)


@snd("voces", "laugh.broken", variants=2, room="hall", wet=0.4, post="areverse,aecho=0.8:0.7:60|140:0.4|0.25,areverse,lowpass=f=3000")
def laugh_broken(v, rng):
    return child_laugh(rng, 220 if v == 1 else 190, 4, syl=0.16, gap=0.12, vowel="a", fscale=1.1, breath=0.25, glide=-0.3)


@snd("voces", "laugh.baby", variants=2, room="hall", wet=0.4, post="lowpass=f=4000")
def laugh_baby(v, rng):
    out = child_laugh(rng, 240 if v == 1 else 270, 4, syl=0.1, gap=0.07, vowel="a", fscale=1.25, breath=0.2)
    low = child_laugh(random.Random(v), 120 if v == 1 else 135, 4, syl=0.1, gap=0.07, vowel="a", fscale=1.0, breath=0.2)
    add(out, low, 0, 0.4)
    return sat(normalize(out), 2.5)


# ------------------------------------------------------------------------------------------
# Atlas: mundo
# ------------------------------------------------------------------------------------------

def crunch(rng, dur=0.11, f=2600, q=0.9, grains=7, thump=0.5):
    n = n_of(dur)
    nz = biquad(noise(n, rng), "bp", f, q)
    env = [0.0] * n
    for _ in range(grains):
        s = rng.randrange(0, max(1, int(n * 0.6)))
        length = n_of(rng.uniform(0.004, 0.012))
        a = rng.uniform(0.4, 1.0)
        for i in range(length):
            if s + i < n:
                env[s + i] += a * math.exp(-i / (0.003 * SR))
    out = shape(nz, env)
    if thump:
        add(out, shape(biquad(noise(n_of(0.05), rng), "lp", 160, 0.8), env_exp(n_of(0.05), 0.012)), 0, thump * 3)
    return out


@snd("mundo", "step.grass", variants=4, peak=0.7)
def step_grass(v, rng):
    return crunch(rng, 0.12, 2300 + 250 * v, 0.9, 6 + v)


@snd("mundo", "step.wood", variants=3, room="small", wet=0.15, peak=0.7)
def step_wood(v, rng):
    out = partials(rng.uniform(170, 220), 0.14, ((1, 1, 0.05), (2.4, 0.5, 0.03), (3.9, 0.2, 0.015)))
    add(out, burst(rng, 0.004, "hp", 3000, 0.7, 0.001), 0, 0.3)
    return add(out, burst(rng, 0.05, "bp", 600, 2.0, 0.02), 0, 0.5)


@snd("mundo", "step.fabric", variants=2, peak=0.6)
def step_fabric(v, rng):
    return burst(rng, 0.1, "lp", 350, 0.7, 0.04)


@snd("mundo", "step.tile", variants=2, room="room", wet=0.25, peak=0.7)
def step_tile(v, rng):
    out = burst(rng, 0.004, "hp", 3500, 0.7, 0.002)
    return add(out, partials(2200 + 150 * v, 0.1, ((1, 1, 0.03), (2.9, 0.3, 0.015))), 0, 0.3)


@snd("mundo", "jump", peak=0.6)
def jump(v, rng):
    n = n_of(0.18)
    return shape(sweep(noise(n, rng), "bp", 400, 1300, 1.5), env_sin(n))


@snd("mundo", "land", peak=0.75)
def land(v, rng):
    out = chirp(90, 55, 0.18, 0.06)
    return add(out, burst(rng, 0.08, "lp", 400, 0.7, 0.03), 0, 0.7)


@snd("mundo", "dig.hit", variants=3, room="small", wet=0.15)
def dig_hit(v, rng):
    out = burst(rng, 0.03, "bp", 3200, 2.0, 0.02, 0.6)
    add(out, partials(1150 * (1 + 0.06 * v), 0.15, ((1, 0.25, 0.06), (2.6, 0.15, 0.03))))
    add(out, crunch(rng, 0.2, 1800, 0.8, 10, 0.0), n_of(0.01))
    return add(out, chirp(110, 70, 0.14, 0.04), 0, 0.9)


@snd("mundo", "dig.reveal", room="hall", wet=0.25)
def dig_reveal(v, rng):
    out = crunch(rng, 0.25, 1600, 0.8, 12, 0.3)
    n = n_of(0.6)
    gl = [0.0] * n
    ph = 0.0
    for i in range(n):
        ph += TAU * (1800 * 2 ** (i / n)) / SR
        gl[i] = math.sin(ph) * (0.6 + 0.4 * math.sin(TAU * 14 * i / SR)) * math.sin(math.pi * i / n)
    add(out, gl, n_of(0.1), 0.3)
    return add(out, tine(midi(88), 1.0, 0.7), n_of(0.35))


@snd("mundo", "dig.empty", peak=0.7)
def dig_empty(v, rng):
    out = chirp(80, 50, 0.15, 0.05)
    n = n_of(0.5)
    trickle = [0.0] * n
    for _ in range(18):
        s = rng.randrange(0, n - n_of(0.02))
        add(trickle, burst(rng, 0.015, "bp", rng.uniform(1500, 3000), 1.5, 0.004, rng.uniform(0.2, 0.6) * (1 - s / n)), s)
    return add(out, trickle[:n], n_of(0.05))


@snd("mundo", "item.pick", room="small", wet=0.15)
def item_pick(v, rng):
    out = chirp(320, 950, 0.08, 0.05)
    return add(out, glass(midi(88), 0.6, 0.5), n_of(0.05))


@snd("mundo", "bag.full", peak=0.7)
def bag_full(v, rng):
    out = burst(rng, 0.08, "lp", 250, 0.7, 0.05)
    add(out, burst(rng, 0.08, "lp", 230, 0.7, 0.05), n_of(0.12))
    return add(out, partials(196, 0.25, ((1, 1, 0.08),)), 0, 0.4)


@snd("mundo", "mine.blast", room="hall", wet=0.3, post="lowpass=f=5000")
def mine_blast(v, rng):
    n = n_of(1.3)
    out = shape(sweep(noise(n, rng), "lp", 3000, 150, 0.8), env_exp(n, 0.35))
    add(out, chirp(60, 30, 1.2, 0.4), 0, 1.2)
    for _ in range(14):
        add(out, burst(rng, 0.01, "hp", 2500, 0.7, 0.002, rng.uniform(0.1, 0.3)), n_of(rng.uniform(0.2, 1.0)))
    return out


@snd("mundo", "door.open", variants=2, room="room", wet=0.3)
def door_open(v, rng):
    n = n_of(0.85)
    src = [0.0] * n
    t = 0.0
    while t < 0.8:  # palo que se pega y se suelta: un tren de golpecitos cada vez más rápido
        i = n_of(t)
        if i < n:
            src[i] += rng.uniform(0.5, 1.0)
        t += 1 / (30 + 45 * t / 0.8) * rng.uniform(0.7, 1.3)
    lo = 450 if v == 1 else 380
    out = sweep(src, "bp", lo, lo * 1.7, 18.0)
    add(out, sweep(src, "bp", lo * 2.3, lo * 3.6, 14.0), 0, 0.5)
    out = scale(out, 6.0)
    return add(out, partials(160, 0.15, ((1, 1, 0.04), (2.3, 0.4, 0.02))), n_of(0.82), 0.6)


@snd("mundo", "teleport", room="hall", wet=0.4)
def teleport(v, rng):
    n = n_of(0.7)
    out = shape(sweep(noise(n, rng), "lp", 6000, 300, 0.9), env_sin(n))
    return add(out, glass(midi(84), 0.9, 0.5)[::-1], 0, 0.6)


@snd("mundo", "phone.ring", loop=True, room="small", wet=0.1)
def phone_ring(v, rng):
    # Teléfono de disco: el badajo golpea dos campanas a 20 Hz durante 1.9 s, luego silencio
    out = [0.0] * n_of(4.0)
    parts = ((1, 1, 0.08), (2.7, 0.4, 0.04), (5.1, 0.15, 0.02))
    k = 0
    t = 0.0
    while t < 1.9:
        add_circ(out, partials(1150 if k % 2 == 0 else 1380, 0.12, parts), n_of(t))
        k += 1
        t += 0.05
    return out


@snd("mundo", "alarm")
def alarm(v, rng):
    out = []
    for k in range(16):  # 4 s: alterna 880 / 660 Hz con un poco de vaivén
        f = (880.0 if k % 2 == 0 else 660.0) * (1 + rng.uniform(-0.03, 0.03))
        n = SR // 4
        seg = [0.6 * (1.0 if math.sin(TAU * f * i / SR) >= 0 else -1.0) + 0.4 * math.sin(TAU * f * i / SR)
               + 0.2 * math.sin(TAU * 2 * f * 1.006 * i / SR) for i in range(n)]
        out.extend(fade(seg, 0.02, 0.02))
    return lp1(out, 5000)


@snd("mundo", "heartbeat", loop=True)
def heartbeat(v, rng):
    out = [0.0] * (2 * SR)
    for b in (0.0, 1.0):
        for t0, f, dur, tau, amp in ((b, 55.0, 0.09, 0.05, 1.0), (b + 0.18, 70.0, 0.07, 0.04, 0.7)):
            add_circ(out, partials(f, dur, ((1, amp, tau),), attack=0.002), n_of(t0))
            add_circ(out, burst(rng, dur, "lp", 300, 0.7, 0.015, 0.3), n_of(t0))
    return out


@snd("mundo", "switch", peak=0.7)
def switch(v, rng):
    out = burst(rng, 0.003, "hp", 3000, 0.7, 0.0008)
    add(out, burst(rng, 0.003, "hp", 2600, 0.7, 0.0008), n_of(0.025))
    return add(out, partials(300, 0.06, ((1, 1, 0.015),)), 0, 0.5)


@snd("mundo", "lamp.buzz")
def lamp_buzz(v, rng):
    n = n_of(0.9)
    out = [0.0] * n
    gate = [0.0] * n
    pattern = ((0.0, 0.06), (0.12, 0.05), (0.25, 0.12), (0.45, 0.45))
    for s, d in pattern:
        for i in range(n_of(s), min(n, n_of(s + d))):
            gate[i] = 1.0
    for i in range(n):
        t = i / SR
        out[i] = gate[i] * sum(math.sin(TAU * 120 * h * t) / h for h in (1, 2, 3, 5))
    out = fade(out, 0.002, 0.1)
    return add(out, burst(rng, 0.004, "hp", 3000, 0.7, 0.001), 0, 0.5)


@snd("mundo", "candle", room="small", wet=0.15)
def candle(v, rng):
    out = burst(rng, 0.08, "hp", 4000, 0.7, 0.03, 0.7)
    n = n_of(0.35)
    add(out, shape(sweep(noise(n, rng), "bp", 400, 1200, 0.8), env_sin(n)), n_of(0.05))
    for _ in range(6):
        add(out, burst(rng, 0.006, "hp", 3000, 0.7, 0.0015, rng.uniform(0.2, 0.5)), n_of(rng.uniform(0.15, 0.6)))
    return out


@snd("mundo", "bandage", peak=0.7)
def bandage(v, rng):
    n = n_of(0.5)
    am = lp1(noise(n, rng), 12)
    out = shape(biquad(noise(n, rng), "bp", 2500, 0.7), [0.4 + 8 * abs(a) for a in am])
    out = shape(out, env_sin(n))
    return add(out, tine(midi(96), 0.4, 0.25), n_of(0.42))


@snd("mundo", "static", peak=0.7)
def static(v, rng):
    n = n_of(0.6)
    out = noise(n, rng)
    gate, change = 1.0, 0
    for i in range(n):
        if i >= change:  # la señal se corta y vuelve cada 15-35 ms
            gate, change = rng.uniform(0.2, 1.0), i + n_of(rng.uniform(0.015, 0.035))
        out[i] *= gate
    return fade(crush(out, 4, 4), 0.002, 0.05)


@snd("mundo", "glitch", variants=2, peak=0.7)
def glitch(v, rng):
    out = []
    for _ in range(rng.randint(6, 10)):
        d = rng.uniform(0.02, 0.04)
        n = n_of(d)
        if rng.random() < 0.5:
            f = rng.uniform(200, 3000)
            g = [1.0 if math.sin(TAU * f * i / SR) >= 0 else -1.0 for i in range(n)]
        else:
            g = crush(noise(n, rng), 3, 6)
        g = scale(g, rng.uniform(0.3, 1.0))
        out.extend(g)
        if rng.random() < 0.3:
            out.extend(g)  # tartamudeo
    return fade(out, 0.002, 0.01)


@snd("mundo", "beacon", room="hall", wet=0.35)
def beacon(v, rng):
    out = []
    for k, f in enumerate((3520, 5274, 7040)):
        n = n_of(0.9)
        tone = [math.sin(TAU * f * i / SR) * (0.6 + 0.4 * math.sin(TAU * 11 * i / SR)) for i in range(n)]
        add(out, shape(tone, env_exp(n, 0.35, 0.01)), n_of(k * 0.03), 0.4)
    return add(out, glass(2637, 0.8, 0.3))


@snd("mundo", "eco.sniff", peak=0.6)
def eco_sniff(v, rng):
    out = []
    for t in (0.0, 0.13):
        n = n_of(0.07)
        add(out, shape(biquad(noise(n, rng), "bp", 2800, 1.5), [min(1.0, i / (n * 0.15)) * (1 - i / n) for i in range(n)]), n_of(t))
    return out


@snd("mundo", "eco.step", variants=2, peak=0.5)
def eco_step(v, rng):
    out = chirp(1150 + 100 * v, 1600 + 100 * v, 0.06, 0.03, 0.5)
    return add(out, burst(rng, 0.03, "lp", 300, 0.7, 0.01), 0, 0.6)


@snd("mundo", "shop.bell", room="room", wet=0.25)
def shop_bell(v, rng):
    return partials(2093, 1.3, ((1, 1, 0.7), (2.7, 0.45, 0.35), (5.2, 0.2, 0.15)))


@snd("mundo", "splash", room="small", wet=0.2)
def splash(v, rng):
    out = burst(rng, 0.5, "bp", 1400, 0.6, 0.18)
    for _ in range(10):
        f = rng.uniform(400, 1200)
        add(out, chirp(f, f * 1.6, 0.04, 0.02, rng.uniform(0.2, 0.5)), n_of(rng.uniform(0.05, 0.5)))
    return out


@snd("mundo", "hammer", variants=2, room="small", wet=0.2)
def hammer(v, rng):
    out = partials(200 + 25 * v, 0.18, ((1, 1, 0.04), (2.3, 0.5, 0.02)))
    add(out, burst(rng, 0.004, "hp", 3000, 0.7, 0.001), 0, 0.5)
    return add(out, burst(rng, 0.06, "bp", 900, 2.0, 0.02), 0, 0.5)


@snd("mundo", "detector", peak=0.6)
def detector(v, rng):
    # Sonar suave: el HUD lo acelera y lo sube de tono cuanto más cerca está algo
    return partials(1320, 0.2, ((1, 1, 0.05), (2.0, 0.2, 0.03), (3.01, 0.08, 0.02)), attack=0.003)


@snd("mundo", "whisper", loop=True, room="room", wet=0.3)
def whisper(v, rng):
    centers = [rng.uniform(0.0, 5.0) for _ in range(5)]
    n = 5 * SR
    out = [0.0] * n
    y1 = y2 = z = 0.0
    r = rng.random
    for i in range(n):
        t = i / SR
        x = 2 * r() - 1
        y1 += 0.2 * (x - y1)
        y2 += 0.2 * (y1 - y2)
        z += 0.02 * (x - z)
        env = sum(math.exp(-0.5 * (min(abs(t - c), 5 - abs(t - c)) / 0.3) ** 2) for c in centers)  # da la vuelta: bucle
        out[i] = (y2 - z) * env
    return out


# ------------------------------------------------------------------------------------------
# Atlas: criatura (el hijo y el Ahogado)
# ------------------------------------------------------------------------------------------

def growl_buf(rng, seconds, base=48.0, wobble=14.0):
    n = n_of(seconds)
    out = [0.0] * n
    rw = ph1 = ph2 = lp = 0.0
    r = rng.random
    tanh, sin = math.tanh, math.sin
    for i in range(n):
        t = i / SR
        rw = max(-1.0, min(1.0, rw + 0.002 * (2 * r() - 1)))
        f = base + wobble * sin(TAU * 0.9 * t) + 6 * rw
        ph1 = (ph1 + f / SR) % 1.0
        ph2 = (ph2 + f * 1.5 * 0.997 / SR) % 1.0
        lp += 0.05 * ((2 * r() - 1) - lp)
        x = (2 * ph1 - 1) + (2 * ph2 - 1) + 0.25 * lp
        out[i] = tanh(4 * x) * (0.6 + 0.4 * sin(TAU * 7 * t))
    return out


@snd("criatura", "son.growl", loop=True)
def son_growl(v, rng):
    return loopable(growl_buf(rng, 4.3), 0.3)


@snd("criatura", "son.scream", room="hall", wet=0.25)
def son_scream(v, rng):
    total = 3 * SR
    out = [0.0] * total
    ph = 0.0
    st1, st2 = [0.0] * 4, [0.0] * 4
    for i in range(total):
        t = i / SR
        f = 520 + 260 * (t / 0.4) if t < 0.4 else 780 * (1 + 0.08 * math.sin(TAU * 9 * (t - 0.4)))
        ph = (ph + f / SR) % 1.0
        g = min(1.0, max(0.0, (t - 0.4) / 2.6))
        y = 0.0
        for st, fc in ((st1, 900 - 200 * g), (st2, 1400 - 300 * g)):
            b0, _, b2, a1, a2 = coefs("bp", fc, 4.0)
            x = 2 * ph - 1
            yy = b0 * x + b2 * st[1] - a1 * st[2] - a2 * st[3]
            st[1], st[0], st[3], st[2] = st[0], x, st[2], yy
            y += yy
        out[i] = math.tanh(5 * (y + 0.3 * (2 * rng.random() - 1)))
    fo = n_of(0.8)
    for i in range(total - fo, total):
        out[i] *= (total - i) / fo
    return fade(out, 0.005, 0.0)


@snd("criatura", "son.breath", loop=True, room="room", wet=0.2)
def son_breath(v, rng):
    out = []
    n = n_of(1.7)
    add(out, shape(sweep(noise(n, rng), "bp", 500, 900, 1.2), env_sin(n, 1.5)), 0, 0.8)
    m = n_of(2.2)
    ex = shape(lp1(noise(m, rng), 600), env_sin(m))
    rumble = [math.sin(TAU * 65 * i / SR) * 0.4 for i in range(m)]
    add(out, add(ex, shape(rumble, env_sin(m))), n_of(1.8))
    out.extend([0.0] * n_of(0.4))
    return loopable(out, 0.2)


@snd("criatura", "son.step", variants=3, room="room", wet=0.2)
def son_step(v, rng):
    out = chirp(58 - 3 * v, 40, 0.35, 0.12)
    add(out, burst(rng, 0.1, "lp", 300, 0.7, 0.05), 0, 0.6)
    return add(out, burst(rng, 0.05, "bp", 900, 2.0, 0.03), n_of(0.01), 0.4)


@snd("criatura", "son.jaw", variants=2, room="small", wet=0.2)
def son_jaw(v, rng):
    out = burst(rng, 0.02, "bp", 1800, 3.0, 0.004)
    add(out, burst(rng, 0.02, "bp", 2900, 3.0, 0.003), n_of(0.025), 0.8)
    return add(out, partials(420 + 40 * v, 0.12, ((1, 0.5, 0.03), (2.3, 0.3, 0.02))))


@snd("criatura", "son.babble", variants=3, room="hall", wet=0.3)
def son_babble(v, rng):
    cons = "gbd"[v - 1]
    out = syllable(rng, 250, "a", 0.22, glide=0.1, breath=0.2, fscale=1.25, cons=cons)
    low = syllable(random.Random(v), 125, "a", 0.22, glide=0.1, breath=0.2, fscale=1.0, cons=cons)
    add(out, low, 0, 0.5)
    return sat(normalize(out), 3.0)


@snd("criatura", "drowned.growl", loop=True, post="lowpass=f=1400")
def drowned_growl(v, rng):
    out = growl_buf(rng, 4.4, base=36.0, wobble=8.0)
    for _ in range(40):
        f = rng.uniform(300, 900)
        add(out, chirp(f, f * 1.4, 0.05, 0.02, rng.uniform(0.2, 0.5)), n_of(rng.uniform(0, 4.3)))
    return loopable(out[: n_of(4.4)], 0.4)


@snd("criatura", "drowned.step", variants=2, room="small", wet=0.25)
def drowned_step(v, rng):
    out = burst(rng, 0.08, "bp", 1200, 1.0, 0.03)
    return add(out, burst(rng, 0.1, "lp", 250, 0.7, 0.04), 0, 0.8)


@snd("criatura", "runner.screech", loop=True, post="bandpass=f=1800:width_type=q:w=0.7")
def runner_screech(v, rng):
    n = n_of(2.6)
    out = [0.0] * n
    walk = 0.5
    for d in (-0.01, 0.0, 0.013):
        ph = 0.0
        for i in range(n):
            if i % 256 == 0:
                walk = max(0.0, min(1.0, walk + rng.uniform(-0.08, 0.08)))
            f = (900 + 600 * walk) * (1 + d) * (1 + 0.04 * math.sin(TAU * 18 * i / SR))
            ph = (ph + f / SR) % 1.0
            out[i] += 2 * ph - 1
    return loopable(sat(normalize(out), 3.0), 0.2)


# ------------------------------------------------------------------------------------------
# Atlas: ambiente (todos en bucle)
# ------------------------------------------------------------------------------------------

# Sin ruido largo en este atlas: el viento, la lluvia y el fuego hechos con ruido los tumbaba el
# filtro de copyright de Roblox (hay "brown noise" y "rain sounds" registrados). Esos tres salen
# de la biblioteca con licencia de Roblox (Common.Sfx, LIBRARY). Lo que queda cambió de tonos y de
# semilla respecto a la versión moderada, para no parecerse a ella.
@snd("ambiente", "amb.drone", loop=True)
def amb_drone(v, rng):
    n = n_of(12.3)
    out = [0.0] * n
    sin = math.sin
    for i in range(n):
        t = i / SR
        tones = 0.6 * sin(TAU * 49.0 * t) + 0.5 * sin(TAU * 49.4 * t) + 0.3 * sin(TAU * 73.5 * t)
        out[i] = (0.7 + 0.3 * sin(TAU * t / 12.0)) * tones
    return loopable(out, 0.3)


@snd("ambiente", "amb.hum", loop=True)
def amb_hum(v, rng):
    n = n_of(6.2)
    amps = (1.0, 0.5, 0.3, 0.2, 0.1)
    out = [sum(a * math.sin(TAU * 100 * (k + 1) * i / SR) for k, a in enumerate(amps)) for i in range(n)]
    return loopable(out, 0.2)


@snd("lejanos", "amb.voices", loop=True, room="hall", wet=0.4)
def amb_voices(v, rng):
    # Gente que tararea lejos, detrás de una pared: notas largas con la boca cerrada, sin
    # sílabas (un murmullo con vocales sonaba a palabras y Roblox lo moderó)
    total = n_of(12.5)
    mix = [0.0] * total
    for gain, base in ((1.0, 52), (0.7, 57), (0.5, 48)):
        t = rng.uniform(0.1, 1.5)
        while t < 11.5:
            d = rng.uniform(0.9, 2.2)
            f0 = midi(base + rng.choice((0, 2, 3, 5, 7)))
            src = glottal(n_of(d), lambda u, f=f0, dd=d: f * (1 + 0.012 * math.sin(TAU * 5 * u * dd)), rng, 0.06)
            hum = lp1(formants(src, "u", 0.9), 900)
            add(mix, scale(shape(hum, env_sin(len(hum), 1.0)), gain), n_of(t))
            t += d + rng.uniform(0.4, 1.6)
    return loopable(mix[:total], 0.5, power=True)


@snd("ambiente", "amb.sewer", loop=True, room="hall", wet=0.35)
def amb_sewer(v, rng):
    rng = random.Random("amb.sewer/2")
    n = n_of(10.0)
    out = [0.0] * n
    for _ in range(12):
        f = rng.uniform(900, 1700)
        drip = chirp(f, f * 1.3, rng.uniform(0.08, 0.14), rng.uniform(0.04, 0.08))
        t = n_of(rng.uniform(0, 10))
        for delay, g in ((0.0, 1.0), (0.23, 0.35), (0.47, 0.15)):
            add_circ(out, drip, t + n_of(delay), g * rng.uniform(0.5, 1.0))
    # un tubo que resuena lejos (10 s = vueltas enteras de cada tono)
    rumble = [0.18 * math.sin(TAU * 41 * i / SR) * (0.6 + 0.4 * math.sin(TAU * 0.3 * i / SR)) + 0.08 * math.sin(TAU * 62 * i / SR) for i in range(n)]
    add_circ(out, rumble, 0)
    return out


@snd("ambiente", "amb.night", loop=True, room="hall", wet=0.25)
def amb_night(v, rng):
    # Grillos de sueño: tres a destiempo, uno demasiado lento y grave
    rng = random.Random("amb.night/2")
    n = n_of(12.0)
    out = [0.0] * n
    for f, every, pulses, amp in ((4100, (0.6, 0.9), 3, 0.5), (3700, (0.8, 1.1), 3, 0.4), (1900, (1.6, 2.4), 2, 0.3)):
        t = rng.uniform(0, 0.5)
        while t < 12.0:
            for p in range(pulses):
                m = n_of(0.025)
                tone = [math.sin(TAU * f * i / SR) * math.sin(math.pi * i / m) for i in range(m)]
                add_circ(out, tone, n_of(t + p * 0.04), amp)
            t += rng.uniform(*every)
    hum = [0.05 * math.sin(TAU * 50 * i / SR) for i in range(n)]  # 50 Hz × 12 s: vueltas enteras
    add_circ(out, hum, 0)
    return out


@snd("ambiente", "amb.day", loop=True, room="hall", wet=0.3)
def amb_day(v, rng):
    # Campanitas de viento en pentatónica
    rng = random.Random("amb.day/2")
    n = n_of(12.0)
    out = [0.0] * n
    notes = (86, 88, 91, 93, 95, 98)
    t = 0.0
    while t < 12.0:
        add_circ(out, glass(midi(rng.choice(notes)), 1.6, rng.uniform(0.2, 0.6)), n_of(t))
        t += rng.expovariate(1.2)
    return out


# ------------------------------------------------------------------------------------------
# Atlas: música (bucles; las notas que pasan del final caen al principio)
# ------------------------------------------------------------------------------------------

def tape_wow(buf, freq, depth):
    """Cinta que se estira: retardo que oscila (`freq` debe dar vueltas enteras en el bucle)."""
    n = len(buf)
    out = [0.0] * n
    d0 = depth * SR
    for i in range(n):
        d = d0 * (1 + math.sin(TAU * freq * i / SR))
        pos = i - d
        k = math.floor(pos)
        f = pos - k
        out[i] = buf[k % n] * (1 - f) + buf[(k + 1) % n] * f
    return out


def crackle(rng, n, density=6.0, amp=0.04):
    out = [0.0] * n
    t = 0.0
    while t < n / SR:
        add_circ(out, burst(rng, 0.003, "hp", 2000, 0.7, 0.0007, rng.uniform(0.3, 1.0) * amp), n_of(t))
        t += rng.expovariate(density)
    add_circ(out, scale(lp1(noise(n, rng), 1200), amp * 0.15), 0)
    return out


def song(rng, bpm, beats, chords, melody, bass=True, detune=0.0, wow=(0.0, 0.0), tine_amp=0.5, pad_amp=0.35):
    beat = 60.0 / bpm
    n = n_of(beats * beat)
    out = [0.0] * n
    for start, length, notes in chords:  # (tiempo, duración en tiempos, [midi])
        for m in notes:
            add_circ(out, pad_note(midi(m), length * beat, pad_amp, 0.6, 1.2), n_of(start * beat))
        if bass:
            for k in range(0, int(length), 2):
                add_circ(out, partials(midi(notes[0] - 12), beat * 1.8, ((1, 1, 0.6), (2, 0.2, 0.3)), 0.5, 0.01), n_of((start + k) * beat))
    for t, m in melody:
        add_circ(out, tine(midi(m), 1.8, tine_amp, rng.uniform(-detune, detune)), n_of(t * beat))
    add_circ(out, crackle(rng, n), 0)
    if wow[1] > 0:
        out = tape_wow(out, wow[0], wow[1])
    return out


@snd("musica", "mus.day", loop=True, room="dream", wet=0.35, post="lowpass=f=7000", peak=0.8)
def mus_day(v, rng):
    # Fmaj7 · Am7 · Dm7 · Bbmaj7, 72 bpm, 8 compases (26.7 s). La cinta da 12 vueltas exactas.
    chords = [(0, 8, [53, 57, 60, 64]), (8, 8, [57, 60, 64, 67]), (16, 8, [50, 53, 57, 60]), (24, 8, [46, 50, 53, 57])]
    melody = [(0, 81), (1, 84), (2, 81), (3, 79), (4, 77), (5.5, 79), (6, 81),
              (8, 76), (9, 79), (10, 81), (11, 84), (12, 79), (13.5, 76),
              (16, 81), (17, 77), (18, 74), (19, 77), (20, 72), (21.5, 74), (22, 77),
              (24, 74), (25, 77), (26, 81), (27, 79), (28, 77), (29.5, 74), (30, 72)]
    return song(rng, 72, 32, chords, melody, detune=0.002, wow=(12 / (32 * 60 / 72), 0.0012))


@snd("musica", "mus.lobby", loop=True, room="dream", wet=0.4, post="lowpass=f=6000", peak=0.75)
def mus_lobby(v, rng):
    # Nana en 3/4: C · Am · F · G, 63 bpm, 12 compases
    chords = [(0, 6, [48, 55, 60, 64]), (6, 6, [45, 52, 57, 60]), (12, 6, [41, 48, 53, 57]), (18, 6, [43, 50, 55, 59]),
              (24, 6, [48, 55, 60, 64]), (30, 6, [43, 50, 55, 59])]
    melody = [(0, 79), (1, 76), (2, 76), (3, 77), (4, 74), (5, 74),
              (6, 72), (7, 74), (8, 76), (9, 77), (10, 79), (11, 79),
              (12, 81), (13, 79), (14, 77), (15, 76), (16, 74), (17, 72),
              (18, 74), (20, 71), (21, 74), (22, 79),
              (24, 79), (25, 76), (26, 76), (27, 77), (28, 74), (29, 74),
              (30, 72), (31, 76), (32, 74), (33, 71), (34, 72)]
    return song(rng, 63, 36, chords, melody, detune=0.003, wow=(12 / (36 * 60 / 63), 0.001), tine_amp=0.55, pad_amp=0.25)


@snd("mus_campo", "mus.campo", room="dream", wet=0.4, post="lowpass=f=6500", peak=0.8)
def mus_campo(notes, rng):
    # La Gymnopédie n.º 1 (de la partitura, ver SCORES) en una caja de música que se queda sin
    # cuerda: la melodía en púas, los acordes más suaves, el bajo en un piano lejano; lenta, un
    # poco desafinada y con la cinta gastada. `notes` = midi_notes() de la partitura.
    beat = 60 / 54
    out = [0.0] * n_of(max(st + d for st, d, *_ in notes) * beat + 5)
    size = {}  # cuántas notas de la mano derecha empiezan juntas y duran lo mismo (3 = acorde)
    for st, d, m, vel, track in notes:
        size[(st, d, track)] = size.get((st, d, track), 0) + 1
    cache = {}  # acordes y bajo se repiten: cada nota se sintetiza una vez

    def once(kind, m):
        if (kind, m) not in cache:
            cache[(kind, m)] = piano(midi(m), 3.2, 1.0) if kind == "bass" else tine(midi(m), 2.2, 1.0)
        return cache[(kind, m)]

    for st, d, m, vel, track in notes:
        at = max(0, n_of(st * beat + rng.uniform(-0.012, 0.012)))
        if track == max(t for *_, t in notes):  # la pista de abajo: el bajo
            add(out, once("bass", m), at, 0.45 * vel)
        elif size[(st, d, track)] >= 3:
            add(out, once("chord", m), at, 0.22 * vel)
        else:
            add(out, tine(midi(m), 3.0, 0.8 * vel, rng.uniform(-0.004, 0.004)), at)
    add_circ(out, crackle(rng, len(out), 4.0, 0.025), 0)
    return tape_wow(out, 0.23, 0.0018)


# ------------------------------------------------------------------------------------------
# Música descargada: grabaciones en dominio público o CC0 de Wikimedia Commons (créditos en
# assets/audio/README.md). Cada pista va en su propio archivo, en estéreo, y pasa por un
# tratamiento que la vuelve del sueño:
#   dream  ralentizada y más grave (slowed + reverb), la cinta que se estira, sin agudos, siseo
#   old    un gramófono en otro cuarto: solo los medios, más lenta y con mucha sala
# Se descargan una vez a --cache y se comprueba su SHA-1 (el que publica Commons).
# ------------------------------------------------------------------------------------------

COMMONS = "https://upload.wikimedia.org/wikipedia/commons/"
STYLES = {
    "dream": dict(room="dream", wet=0.3, hp=60, lp=6500, wow=0.05, hiss=0.0035, lufs=-20),
    "old": dict(room="hall", wet=0.55, hp=300, lp=2600, wow=0.02, hiss=0.0, lufs=-22),
}
# cut = tramo del original (s); speed < 1 = más lenta y más grave; loop = se repite sin costura
TRACKS = [
    dict(name="mus.gnossienne", style="dream", speed=0.88, cut=(0.0, 104.0), lp=4200, wow=0.09,
         path="9/91/Satie_-_Gnossienne_1.ogg",
         sha1="0c33bce5b2f7887939b07dfb21137b82bd7b4d81"),
    dict(name="mus.nocturne", style="dream", speed=0.92, cut=(1.5, 236.0),
         path="c/cd/Chopin_Nocturne_in_Em%2C_Op._posth._72.ogg",
         sha1="d9a06db3d557b242bce9f11aa9fd0f65148bfe4a"),
    dict(name="mus.musicbox", style="dream", speed=0.9, cut=(0.0, 42.0), loop=True,
         path="c/cf/Lullaby_wound_up_clock_guten_abend_gute_nacht.ogg",
         sha1="502f7642ca2c4d1d73f250cc87e45eed9bf2550b"),
    dict(name="mus.waltz", style="old", speed=0.94, cut=(2.0, 150.0), loop=True,
         path="6/69/Mondnacht_auf_der_Alster.flac",
         sha1="dab2d6ed075802d856849927e60b974d23ab7378"),
    dict(name="mus.cradle", style="old", speed=0.96, cut=(3.0, 108.0),
         path="8/87/Brahms_-_Schumann-Heink_-_Wiegenlied_%28Berceuse%29_%281915%29.ogg",
         sha1="9d18cb4395ffa3d0fc561de2dd84e64eb2af148e"),
]


# Partituras (MIDI) que tocamos aquí con nuestros timbres: un sonido @snd con el mismo nombre
# recibe sus notas. Para lo muy famoso: una grabación así la detecta el filtro de copyright de
# Roblox aunque esté en dominio público (le pasó a la Gymnopédie).
SCORES = [
    dict(name="mus.campo", url="https://www.mutopiaproject.org/ftp/SatieE/gymnopedie_1/gymnopedie_1.mid",
         sha1="075c4b47d106e312f97d54f5c052cc4808b72f4b"),  # Mutopia, dominio público
]


def midi_notes(path):
    """Notas de un MIDI: [(inicio y duración en negras, nota, fuerza 0..1, pista)], por inicio."""
    with open(path, "rb") as f:
        data = f.read()

    def var(i):
        v = 0
        while True:
            b = data[i]
            i += 1
            v = (v << 7) | (b & 0x7F)
            if b < 0x80:
                return v, i

    ntracks, division = int.from_bytes(data[10:12], "big"), int.from_bytes(data[12:14], "big")
    notes, i = [], 14
    for track in range(ntracks):
        end = i + 8 + int.from_bytes(data[i + 4:i + 8], "big")
        i, t, status, held = i + 8, 0, 0, {}
        while i < end:
            dt, i = var(i)
            t += dt
            if data[i] == 0xFF:  # meta
                length, i = var(i + 2)
                i += length
                continue
            if data[i] in (0xF0, 0xF7):  # sysex
                length, i = var(i + 1)
                i += length
                continue
            if data[i] & 0x80:
                status = data[i]
                i += 1
            kind = status & 0xF0
            if kind in (0x80, 0x90):
                m, vel = data[i], data[i + 1]
                if kind == 0x90 and vel > 0:
                    held[m] = (t, vel)
                elif m in held:
                    start, v = held.pop(m)
                    notes.append((start / division, (t - start) / division, m, v / 127, track))
            i += 1 if kind in (0xC0, 0xD0) else 2
        i = end
    return sorted(notes)


def track_atlas(track):
    return track["name"].replace(".", "_")  # mus.waltz → mus_waltz.ogg


def fetch(track, cache):
    """El original, descargado una vez y verificado."""
    url = track.get("url") or COMMONS + track["path"]
    path = os.path.join(cache, urllib.parse.unquote(os.path.basename(url)))
    if not os.path.exists(path):
        print(f"descargando {os.path.basename(path)}")
        req = urllib.request.Request(url, headers={"User-Agent": "objetos-perdidos-gen-audio/1.0"})
        with urllib.request.urlopen(req, timeout=120) as r, open(path + ".part", "wb") as f:
            shutil.copyfileobj(r, f)
        os.replace(path + ".part", path)
    with open(path, "rb") as f:
        digest = hashlib.sha1(f.read()).hexdigest()
    if digest != track["sha1"]:
        os.remove(path)
        sys.exit(f"{os.path.basename(path)}: el SHA-1 no coincide ({digest}); se borró, vuelve a correr el generador")
    return path


def render_track(track, src, work):
    """Recorta, trata y normaliza una pista; escribe assets/audio/<atlas>.ogg. Devuelve su duración."""
    st = {**STYLES[track["style"]], **{k: v for k, v in track.items() if k in STYLES["dream"]}}
    a, b = track["cut"]
    speed = track["speed"]
    dur = (b - a) / speed
    loop = track.get("loop", False)
    w = st["wet"]
    g = (f"[0:a]atrim=start={a}:end={b},asetpts=PTS-STARTPTS,aformat=sample_fmts=fltp:channel_layouts=stereo,"
         f"aresample={SR},asetrate={SR * speed:.0f},aresample={SR},"
         f"highpass=f={st['hp']},lowpass=f={st['lp']},vibrato=f=0.35:d={st['wow']},vibrato=f=5.5:d=0.01[m];"
         f"[m]{'anull' if loop else 'apad=pad_dur=3'}[p];"
         f"[p][1:a]afir=dry={1 - w * 0.5:.3f}:wet={w * 2.5:.3f}:gtype=none:irnorm=-1[r];")
    if st["hiss"] > 0:
        g += (f"anoisesrc=d={dur + 3:.2f}:c=pink:a={st['hiss']}:r={SR}:seed=7,lowpass=f=5000,aformat=channel_layouts=stereo[n];"
              "[r][n]amix=inputs=2:normalize=0:duration=first[r];")
    g += f"[r]loudnorm=I={st['lufs']}:TP=-2:LRA=14,aresample={SR}"
    if loop:
        # El final se funde con el principio: repetido, no tiene costura
        x = 2.5
        g += (f",atrim=end={dur:.3f},asplit[h][t];[h]atrim=start={x},asetpts=PTS-STARTPTS[h2];"
              f"[t]atrim=end={x}[t2];[h2][t2]acrossfade=d={x}:c1=qsin:c2=qsin")
    else:
        g += f",atrim=end={dur + 2:.3f},afade=t=in:d=1.5,afade=t=out:st={dur - 3:.3f}:d=5"
    ir = os.path.join(work, f"ir_{st['room']}_st.raw")
    ogg = os.path.join(OUT, f"{track_atlas(track)}.ogg")
    ffmpeg(["-i", src, "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", ir, "-filter_complex", g,
            "-ac", "2", "-ar", str(SR), "-c:a", "libvorbis", "-q:a", "4", *BITEXACT, ogg])
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", ogg],
                         capture_output=True, text=True, check=True)
    length = float(out.stdout.strip())
    print(f"{track_atlas(track):15s} {length:7.1f} s  {os.path.getsize(ogg) / 1024:7.0f} KB  {ogg}")
    return track["name"], track_atlas(track), length, loop


def render_track_star(args):
    return render_track(*args)


# ------------------------------------------------------------------------------------------
# Proceso: reverberación y filtros con ffmpeg, atlas, OGG y SoundAtlas.ts
# ------------------------------------------------------------------------------------------

def write_raw(path, buf):
    with open(path, "wb") as f:
        array("f", buf).tofile(f)


def read_raw(path):
    a = array("f")
    with open(path, "rb") as f:
        a.frombytes(f.read())
    return list(a)


def write_wav(path, buf):
    frames = array("h", (int(max(-1.0, min(1.0, x)) * 32767) for x in buf))
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(frames.tobytes())


def make_ir(seconds, damp, rng):
    """Respuesta al impulso: reflexiones tempranas y una cola de ruido que se oscurece."""
    n = n_of(seconds)
    out = [0.0] * n
    pre = n_of(0.01)
    for _ in range(6):
        out[pre + n_of(rng.uniform(0.004, 0.05))] += rng.uniform(0.3, 0.7) * rng.choice((-1, 1))
    tau = seconds / 6.9  # -60 dB al final
    y = 0.0
    r = rng.random
    for i in range(pre, n):
        t = (i - pre) / SR
        a = 0.85 * math.exp(-t / (seconds * damp)) + 0.05
        y += a * ((2 * r() - 1) - y)
        out[i] += y * math.exp(-t / tau)
    e = math.sqrt(sum(x * x for x in out))
    return [x / e for x in out]


def ffmpeg(args):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *args], check=True)


RAW = ["-f", "f32le", "-ar", str(SR), "-ac", "1"]
# Mismo audio = mismos bytes (si no, el OGG lleva un número de serie al azar y git lo ve cambiado)
BITEXACT = ["-fflags", "+bitexact", "-flags:a", "+bitexact", "-map_metadata", "-1"]


def render(index, work, notes=None):
    job = SOUNDS[index]
    rng = random.Random(zlib.crc32(job["name"].encode()))
    buf = normalize(job["fn"](job["arg"] if notes is None else notes, rng), 0.9)
    loop = job["loop"]
    length = len(buf)
    tag = job["name"].replace(".", "_")
    if job["room"] or job["post"]:
        dry = os.path.join(work, f"dry_{tag}.raw")
        wet = os.path.join(work, f"wet_{tag}.raw")
        write_raw(dry, buf * 3 if loop else buf)
        if job["room"]:
            secs = ROOMS[job["room"]][0]
            w = job["wet"]
            graph = ("[0:a]anull[d];" if loop else f"[0:a]apad=pad_dur={secs:.2f}[d];")
            graph += f"[d][1:a]afir=dry={1 - w * 0.5:.3f}:wet={w * 2.5:.3f}:gtype=none:irnorm=-1"
            if job["post"]:
                graph += "," + job["post"]
            ffmpeg([*RAW, "-i", dry, *RAW, "-i", os.path.join(work, f"ir_{job['room']}.raw"), "-filter_complex", graph, *RAW, wet])
        else:
            ffmpeg([*RAW, "-i", dry, "-af", job["post"], *RAW, wet])
        out = read_raw(wet)
        buf = out[length: 2 * length] if loop else out
    if not loop:
        floor = max(abs(x) for x in buf) * 0.002  # -54 dB: corta la cola en silencio
        end = len(buf)
        while end > 1 and abs(buf[end - 1]) < floor:
            end -= 1
        buf = fade(buf[: end + n_of(0.01)], 0.0, 0.01)
    buf = normalize(buf, job["peak"])
    path = os.path.join(work, f"clip_{tag}.raw")
    write_raw(path, buf)
    return job["name"], path, len(buf)


def render_star(args):
    return render(*args)


def pack_atlas(atlas, data, work):
    wav = os.path.join(work, f"{atlas}.wav")
    write_wav(wav, data)
    ogg = os.path.join(OUT, f"{atlas}.ogg")
    ffmpeg(["-i", wav, "-c:a", "libvorbis", "-q:a", "5", *BITEXACT, ogg])
    ffmpeg(["-i", wav, "-lavfi", "showspectrumpic=s=2400x500:legend=0", os.path.join(work, f"spec_{atlas}.png")])
    print(f"{atlas:9s} {len(data) / SR:7.1f} s  {os.path.getsize(ogg) / 1024:7.0f} KB  {ogg}")


def paisaje(work):
    """Tomas ya editadas y niveladas. Separadas para conservar los tiempos de los archivos publicados."""
    sources = sorted((Path(OUT) / "fuentes" / "paisaje").glob("*.wav"))
    if not sources:
        sys.exit("Faltan las tomas en assets/audio/fuentes/paisaje.")
    data = array("f", [0]) * n_of(0.05)
    gap = array("f", [0]) * n_of(GAP)
    names = set()
    rows = []
    for path in sources:
        try:
            with wave.open(str(path), "rb") as f:
                if (f.getnchannels(), f.getsampwidth(), f.getframerate()) != (1, 2, SR):
                    sys.exit(f"{path}: se espera PCM16 mono a {SR} Hz.")
                clip = array("h", f.readframes(f.getnframes()))
        except wave.Error:
            sys.exit(f"{path}: WAV no válido. Comprueba git lfs pull.")
        if not clip or not any(clip):
            sys.exit(f"{path}: toma vacía.")
        start = len(data) / SR
        data.extend(x / 32768 for x in clip)
        end = len(data) / SR
        data.extend(gap)
        names.add(path.stem.split(".")[0])
        rows.append(f"  'foley.{path.stem}': ['paisaje', {start:.4f}, {end:.4f}],")
    pack_atlas("paisaje", data, work)
    dest = Path(ATLAS_TS).with_name("PaisajeAtlas.ts")
    lines = [
        "// Generado por tools/gen_audio.py --paisaje a partir de assets/audio/fuentes/paisaje.",
        "import type { SoundRegion } from './SoundAtlas';",
        "",
        "export type FoleyName =",
        "  | " + "\n  | ".join(f"'foley.{name}'" for name in sorted(names)) + ";",
        "",
        "export const PaisajeAtlas: Record<string, SoundRegion> = {",
        *rows,
        "};",
    ]
    dest.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"{len(rows)} sonidos en {dest}")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--work", help="carpeta para los intermedios (por defecto, una temporal que se borra)")
    parser.add_argument("--jobs", type=int, default=os.cpu_count() or 4)
    parser.add_argument("--paisaje", action="store_true", help="solo los efectos de Audiogen, sin descargar música")
    parser.add_argument("--cache", default=os.path.expanduser("~/.cache/objetos-perdidos-audio"),
                        help="dónde se guardan las grabaciones descargadas")
    args = parser.parse_args()
    if not shutil.which("ffmpeg"):
        sys.exit("Falta ffmpeg: hace la reverberación y el OGG.")
    work = args.work or tempfile.mkdtemp(prefix="gen_audio_")
    os.makedirs(work, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)

    paisaje(work)
    if args.paisaje:
        if not args.work:
            shutil.rmtree(work)
        return

    rng = random.Random(4096)
    for room, (secs, damp) in ROOMS.items():
        write_raw(os.path.join(work, f"ir_{room}.raw"), make_ir(secs, damp, rng))
        # estéreo (para la música descargada): una cola distinta por oído. Con su propio azar,
        # para que las de los atlas no cambien
        st_rng = random.Random(room)
        left, right = make_ir(secs, damp, st_rng), make_ir(secs, damp, st_rng)
        write_raw(os.path.join(work, f"ir_{room}_st.raw"), [x for pair in zip(left, right) for x in pair])
    os.makedirs(args.cache, exist_ok=True)
    sources = [fetch(t, args.cache) for t in TRACKS]
    scores = {sc["name"]: midi_notes(fetch(sc, args.cache)) for sc in SCORES}

    names = [s["name"] for s in SOUNDS]
    dup = {n for n in names if names.count(n) > 1}
    if dup:
        sys.exit(f"Nombres repetidos: {sorted(dup)}")

    # Los más largos primero: así los núcleos terminan parejos
    order = sorted(range(len(SOUNDS)), key=lambda i: SOUNDS[i]["atlas"] not in ("mus_campo", "musica", "ambiente"))
    with ProcessPoolExecutor(max_workers=args.jobs) as ex:
        tracks = ex.map(render_track_star, [(t, src, work) for t, src in zip(TRACKS, sources)])
        results = {name: (path, n) for name, path, n in ex.map(render_star, [(i, work, scores.get(SOUNDS[i]["name"])) for i in order])}
        tracks = list(tracks)

    regions = {}
    for atlas in ATLASES:
        data = [0.0] * n_of(0.05)
        for job in SOUNDS:
            if job["atlas"] != atlas:
                continue
            path, n = results[job["name"]]
            clip = read_raw(path)
            start = len(data)
            if job["loop"]:
                data.extend(clip)
                data.extend(clip)
                regions[job["name"]] = (atlas, (start + n / 2) / SR, (start + 3 * n / 2) / SR, True)
            else:
                data.extend(clip)
                regions[job["name"]] = (atlas, start / SR, (start + n) / SR, False)
            data.extend([0.0] * n_of(GAP))
        pack_atlas(atlas, data, work)

    for name, atlas, length, loop in tracks:
        regions[name] = (atlas, 0.0, length, loop)

    lines = [
        "// GENERADO por tools/gen_audio.py. No lo edites a mano: cambia el generador y vuelve a correrlo.",
        "// [nombre] = [archivo, inicio (s), fin (s), ¿en bucle?]",
        "export type SoundRegion = [file: string, start: number, finish: number, looped?: boolean];",
        "",
        "export const SoundAtlas: Record<string, SoundRegion> = {",
    ]
    for name in sorted(regions):
        atlas, a, b, loop = regions[name]
        lines.append(f'\t"{name}": ["{atlas}", {a:.4f}, {b:.4f}{", true" if loop else ""}],')
    lines.append("};")
    with open(ATLAS_TS, "w") as f:
        f.write("\n".join(lines) + "\n")
    print(f"{len(regions)} sonidos en {ATLAS_TS}")
    if not args.work:
        shutil.rmtree(work)


if __name__ == "__main__":
    main()
