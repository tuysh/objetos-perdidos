#!/usr/bin/env python3
"""Genera los sonidos de assets/audio solo con la stdlib (sin numpy).

Escribe WAV mono 44100 Hz 16 bits normalizados a pico 0.8 y, si existe
ffmpeg, los convierte a OGG (libvorbis, calidad 4).
"""
import math
import os
import random
import shutil
import struct
import subprocess
import wave

SR = 44100
TAU = 2 * math.pi
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "audio")


def fade_edges(buf, n_fade):
    """Fade lineal en ambos extremos, in place."""
    n = len(buf)
    for i in range(min(n_fade, n)):
        g = i / n_fade
        buf[i] *= g
        buf[n - 1 - i] *= g
    return buf


def write_wav(name, buf):
    peak = max(abs(x) for x in buf) or 1.0
    k = 0.8 / peak
    frames = b"".join(
        struct.pack("<h", round(max(-1.0, min(1.0, x * k)) * 32767)) for x in buf
    )
    path = os.path.join(OUT, name + ".wav")
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(frames)
    return path


def hum():
    # 6 s * 120 Hz = 720 ciclos enteros -> loop sin costuras
    amps = [1.0, 0.5, 0.3, 0.2, 0.1]
    buf = []
    for i in range(6 * SR):
        t = i / SR
        s = sum(a * math.sin(TAU * 120 * (k + 1) * t) for k, a in enumerate(amps))
        buf.append(s + 0.02 * random.uniform(-1, 1))
    return buf


def drone():
    buf = []
    lp = 0.0
    for i in range(12 * SR):
        t = i / SR
        env = 0.7 + 0.3 * math.sin(TAU * 0.08 * t)
        tones = (
            0.6 * math.sin(TAU * 55.0 * t)
            + 0.5 * math.sin(TAU * 55.4 * t)
            + 0.3 * math.sin(TAU * 82.5 * t)
        )
        lp += 0.01 * (random.uniform(-1, 1) - lp)  # one-pole lowpass alpha 0.01
        buf.append(env * tones + 0.15 * lp)
    return fade_edges(buf, SR // 2)  # fade 0.5 s entrada y salida


def alarm():
    seg_len = SR // 4  # 0.25 s por tono
    fade = int(0.02 * SR)  # 20 ms en cada borde de segmento
    buf = []
    for k in range(16):  # 16 * 0.25 s = 4.0 s, alterna 880 / 660 Hz
        base = 880.0 if k % 2 == 0 else 660.0
        f = base * (1 + random.uniform(-0.03, 0.03))  # wobble +-3% por segmento
        seg = []
        for i in range(seg_len):
            t = i / SR
            s = math.sin(TAU * f * t)
            sq = 1.0 if s >= 0 else -1.0
            h2 = math.sin(TAU * 2 * f * 1.006 * t)  # 2o armonico desafinado
            seg.append(0.6 * sq + 0.4 * s + 0.2 * h2)
        buf.extend(fade_edges(seg, fade))
    return buf


MELODY = [76, 74, 72, 74, 76, 76, 76, 0, 74, 74, 74, 0, 76, 79, 79, 0]


def lullaby():
    # 32 slots de 0.5 s = 16 s: melodia, luego repetida -0.4 semitonos
    total = 16 * SR
    buf = [0.0] * total
    eps, w = 0.006, TAU * 0.7  # wow: f(t) = f0 * (1 + eps*sin(w*t))
    tail = int(1.5 * SR)  # cola suficiente para que la exponencial caiga
    for rep, detune in ((0, 1.0), (1, 2 ** (-0.4 / 12))):
        for j, midi in enumerate(MELODY):
            if midi == 0:
                continue
            t0 = (rep * 16 + j) * 0.5
            f0 = 440.0 * 2 ** ((midi - 69) / 12) * detune
            start = int(round(t0 * SR))
            cos_t0 = math.cos(w * t0)
            for i in range(min(tail, total - start)):
                tau = i / SR
                t = t0 + tau
                # integral de f(t): fase continua con la modulacion de vibrato
                ph = TAU * f0 * (tau - eps / w * (math.cos(w * t) - cos_t0))
                env = math.exp(-tau / 0.35)
                buf[start + i] += env * (math.sin(ph) + 0.3 * math.sin(3 * ph))
    return fade_edges(buf, SR // 50)


def whisper():
    random.seed(317)
    centers = [random.uniform(0.0, 5.0) for _ in range(5)]  # 5 bumps gaussianos
    y1 = y2 = z = 0.0
    buf = []
    for i in range(5 * SR):
        t = i / SR
        x = random.uniform(-1, 1)
        y1 += 0.2 * (x - y1)  # dos lowpass alpha 0.2 en cascada
        y2 += 0.2 * (y1 - y2)
        z += 0.02 * (x - z)  # lowpass mas pesado (alpha 0.02)
        band = y2 - z
        env = sum(math.exp(-0.5 * ((t - c) / 0.3) ** 2) for c in centers)  # sigma 0.3 s
        buf.append(band * env)
    return buf


def wind():
    # g(t) en [0, 1]: rafagas lentas que mueven alpha, amplitud y silbido
    n = 15 * SR
    buf = []
    y = ph = 0.0
    for i in range(n):
        t = i / SR
        g = 0.5 + 0.3 * math.sin(TAU * 0.07 * t) + 0.2 * math.sin(TAU * 0.19 * t + 1.3)
        y += (0.02 + 0.10 * g) * (random.uniform(-1, 1) - y)  # lowpass alpha 0.02..0.12
        ph += TAU * (900 + 300 * g) / SR  # silbido con fase continua
        buf.append((0.3 + 0.7 * g) * y + 0.03 * g * math.sin(ph))
    return fade_edges(buf, SR)  # fade 1.0 s entrada y salida


VOWELS = {"a": (800, 1200), "e": (500, 1900), "i": (300, 2300), "o": (500, 900), "u": (350, 800)}


def bp_coef(f0, q=6.0):
    # RBJ bandpass de 0 dB de pico, ya dividido por a0: (b0, b2, a1, a2)
    w0 = TAU * f0 / SR
    alpha = math.sin(w0) / (2 * q)
    a0 = 1 + alpha
    return alpha / a0, -alpha / a0, -2 * math.cos(w0) / a0, (1 - alpha) / a0


def bp_step(x, c, st):
    # st = [x[n-1], x[n-2], y[n-1], y[n-2]]; b1 = 0 en RBJ bandpass
    b0, b2, a1, a2 = c
    y = b0 * x + b2 * st[1] - a1 * st[2] - a2 * st[3]
    st[1], st[0] = st[0], x
    st[3], st[2] = st[2], y
    return y


def voice(total):
    f0 = random.uniform(95, 210)  # pitch base
    fg = random.uniform(0.2, 0.6)  # frecuencia del glide
    pg = random.uniform(0, TAU)
    dur = total / SR
    segs = []  # silabas: (inicio, fin, vocal) en segundos
    t = random.uniform(0.05, 0.4)
    while t < dur:
        on = random.uniform(0.12, 0.35)
        segs.append((t, min(t + on, dur), random.choice(list(VOWELS))))
        t += on + random.uniform(0.05, 0.4)
    k, cur = 0, "a"  # vocal inicial "a" para que el filtro exista antes de la primera silaba
    coefs = [bp_coef(f) for f in VOWELS[cur]]
    st = [[0.0] * 4, [0.0] * 4]
    ph = 0.0
    buf = [0.0] * total
    for i in range(total):
        t = i / SR
        while k < len(segs) and t >= segs[k][1]:
            k += 1
        env = 0.0
        if k < len(segs) and t >= segs[k][0]:
            s0, s1, v = segs[k]
            env = min(1.0, (t - s0) / 0.01, (s1 - t) / 0.01)  # rampas de 10 ms
            if v != cur:  # coeficientes solo cuando cambia la vocal
                cur = v
                coefs = [bp_coef(f) for f in VOWELS[v]]
        f = f0 * (1 + 0.08 * math.sin(TAU * fg * t + pg))
        ph += f / SR
        if ph >= 1.0:
            ph -= 1.0
        src = env * (2 * ph - 1)  # tren de pulsos glotales (diente de sierra)
        buf[i] = bp_step(src, coefs[0], st[0]) + bp_step(src, coefs[1], st[1])
    return buf


def voices():
    random.seed(1996)
    total = 12 * SR
    mix = [0.0] * total
    for gain in (1.0, 0.8, 0.6, 0.5):  # 4 voces
        buf = voice(total)
        mix = [m + gain * b for m, b in zip(mix, buf)]
    lp = 0.0
    for i in range(total):
        lp += 0.1 * (random.uniform(-1, 1) - lp)  # ruido lowpass
        mix[i] += 0.03 * lp
    return mix


def growl():
    n = 4 * SR
    buf = []
    rw = ph1 = ph2 = lp = 0.0
    for i in range(n):
        t = i / SR
        rw = max(-1.0, min(1.0, rw + 0.002 * random.uniform(-1, 1)))  # random walk clamp +-1
        f = 48 + 14 * math.sin(TAU * 0.9 * t) + 6 * rw
        ph1 = (ph1 + f / SR) % 1.0
        ph2 = (ph2 + f * 1.5 * 0.997 / SR) % 1.0  # quinta desafinada
        lp += 0.05 * (random.uniform(-1, 1) - lp)  # lowpass alpha 0.05
        x = (2 * ph1 - 1) + (2 * ph2 - 1) + 0.25 * lp
        buf.append(math.tanh(4 * x) * (0.6 + 0.4 * math.sin(TAU * 7 * t)))  # saturacion + tremolo
    return fade_edges(buf, int(0.2 * SR))  # fade 0.2 s entrada y salida


def main():
    os.makedirs(OUT, exist_ok=True)
    jobs = [
        ("hum", hum),
        ("drone", drone),
        ("alarm", alarm),
        ("lullaby", lullaby),
        ("whisper", whisper),
        ("wind", wind),
        ("voices", voices),
        ("growl", growl),
    ]
    wavs = []
    for name, fn in jobs:
        wav = write_wav(name, fn())
        wavs.append(wav)
        print("WAV", wav, os.path.getsize(wav))

    if shutil.which("ffmpeg"):
        for wav in wavs:
            ogg = wav[:-4] + ".ogg"
            subprocess.run(
                ["ffmpeg", "-y", "-loglevel", "error", "-i", wav,
                 "-c:a", "libvorbis", "-q:a", "4", ogg],
                check=True,
            )
            print("OGG", ogg, os.path.getsize(ogg))
    else:
        print("ffmpeg no encontrado: solo se generaron los WAV")


if __name__ == "__main__":
    main()
