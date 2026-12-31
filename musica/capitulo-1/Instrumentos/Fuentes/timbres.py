"""Timbres de Objetos Perdidos, capítulo 1. Síntesis a 48 kHz sin grabaciones externas."""

import numpy as np
from scipy import signal

S = 48_000
T = 2 * np.pi


def ts(seconds):
    return round(S * seconds)


def sos(x, cut, btype, order=2):
    sections = signal.butter(order, cut, btype, fs=S, output="sos")
    return signal.sosfilt(sections.astype("f"), x, axis=0)


def pan(x, p=0):
    return x[:, None] * np.array([np.sqrt(1 - p), np.sqrt(1 + p)], dtype="f")


def fade(x, attack, release):
    for y, seconds in ((x, attack), (x[::-1], release)):
        length = ts(seconds)
        ramp = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, length))
        y[:length] *= ramp.astype("f").reshape((-1,) + (1,) * (x.ndim - 1))
    return x


# Cada parcial se describe mediante una razón de frecuencia, una amplitud
# y el tiempo de caída en segundos. ATTACK controla el inicio de la nota.
MODOS = {
    "cristal": [
        (1, 1, 2.2),
        (2.002, 0.116, 1.06),
        (3.037, 0.028, 0.63),
        (4.137, 0.115, 0.425),
        (5.431, 0.025, 0.14),
        (6.983, 0.013, 0.11),
        (8.77, 0.024, 0.095),
    ],
    "laton": [
        (1, 1, 1.52),
        (1.998, 0.098, 1.88),
        (2.82, 0.146, 0.49),
        (3.985, 0.079, 0.208),
        (5.38, 0.158, 0.094),
        (6.072, 0.052, 0.11),
        (8.161, 0.046, 0.074),
        (9.043, 0.018, 0.059),
    ],
    "llave": [
        (1, 1, 1.97),
        (2.003, 0.23, 0.95),
        (3.004, 0.12, 0.55),
        (4.015, 0.128, 0.47),
        (5.046, 0.063, 0.25),
        (6.075, 0.024, 0.16),
        (7.235, 0.024, 0.12),
        (9.322, 0.019, 0.07),
    ],
    "fieltro": [
        (1, 1, 2.17),
        (2.0006, 0.568, 1.41),
        (3.0027, 0.31, 0.95),
        (4.008, 0.27, 0.57),
        (5.012, 0.083, 0.29),
        (6.029, 0.097, 0.252),
        (7.044, 0.052, 0.224),
        (8.063, 0.019, 0.21),
        (9.092, 0.013, 0.091),
        (12.201, 0.024, 0.071),
    ],
    "pua": [
        (1, 1, 1.14),
        (2.006, 0.31, 0.84),
        (3.012, 0.12, 0.56),
        (4.033, 0.112, 0.23),
        (4.98, 0.069, 0.131),
        (7.047, 0.034, 0.17),
    ],
    "rota": [
        (1, 1, 2.49),
        (1.424, 0.13, 1.86),
        (1.981, 0.22, 0.93),
        (2.706, 0.129, 0.86),
        (4.173, 0.113, 0.34),
        (5.633, 0.064, 0.76),
        (7.939, 0.036, 0.074),
    ],
}
ATTACK = {
    "cristal": 0.028,
    "laton": 0.009,
    "llave": 0.032,
    "fieltro": 0.011,
    "pua": 0.006,
    "rota": 0.014,
}


def pitch(nt):
    return 440.0 * 2 ** ((nt - 69) / 12.0)


def hit(inst, f, length, velocity, rng, slide=0, bend=0):
    """Nota percutida, mono. Frecuencia en Hz, duración en segundos y desvíos en cents."""
    # Integrar la desviación de afinación evita el salto de fase al cambiar de tono.
    t = np.arange(ts(length)) / S
    dx = rng.uniform(0.18, 0.36)
    cents = 1.65 * np.sin(t * T * dx + rng.uniform(0, 6)) + 0.55 * np.sin(t * T * 3.85)
    cents += slide * np.minimum(t / length * 1.32, 1) ** 1.44 + bend * np.exp(-t / 0.067)
    phi = np.cumsum(2 ** (cents / 1200)) * (T * f / S)
    y = np.zeros(len(t))
    stretch = (294 / f) ** 0.32
    upper = rng.uniform(0.91, 1.09)
    for i, (ratio, amount, life) in enumerate(MODOS[inst]):
        if ratio * f > 14200:
            break
        b = 1 if i == 0 else velocity**0.32 * upper
        wobble = rng.uniform(-0.2, 0.2)
        if inst == "llave" and i == 0:
            # Lengüeta contra el diapasón, el golpe se funde en una nota muy pura.
            q = np.sin(phi + 0.26 * np.exp(-t / 0.31) * np.sin(phi * 2.00061))
        else:
            q = np.sin(phi * ratio + wobble)
        if i < 4 and inst in ("fieltro", "llave", "rota"):
            deviation = 0.00113 if inst != "rota" else 0.0091
            q = 0.67 * q + 0.33 * np.sin(phi * ratio * (1 + deviation) + 0.2)
        y += q * amount * b * np.exp(-t / (life * stretch))
    y *= (1 - np.exp(-t / ATTACK[inst])) ** 1.5
    if inst == "llave":
        y *= 0.92 + 0.08 * np.sin(3.36 * T * t + 0.13 * np.sin(10 * t))
    y += (
        rng.uniform(0.028, 0.056)
        * np.sin(phi * 1.00042 + 0.32)
        * (1 - np.exp(-t * 7))
        * np.exp(-t / (2.8 * stretch))
    )
    if inst in ("pua", "laton", "fieltro", "llave"):
        # Macillo corto y resonancia de la tapa, cada ataque tiene grano propio.
        grain = rng.standard_normal(min(len(t), ts(0.135)), dtype="f")
        gt = t[: len(grain)]
        dust = sos(grain, [305, 4400 if inst == "laton" else 2260], "bandpass")
        y[: len(gt)] += (
            (dust * 0.115 + 0.066 * np.sin(T * gt * (107 + rng.uniform(-7, 7))))
            * np.exp(-gt / 0.018)
            * (1 - np.exp(-gt / 0.003))
        )
    y = np.tanh(y * 0.916) / 0.916
    return fade(y.astype("f"), 0.0015, min(0.44, 0.235 * length))


def pad(inst, f, d, rng, slide=0, bend=0, *, envolvente=True):
    """Sonido sostenido, estéreo. El banco añade la envolvente al pulsar la tecla."""
    # Pequeñas diferencias de velocidad a ambos lados. El registro grave permanece en el centro.
    t = np.arange(ts(d)) / S
    phi = (
        T * f * t
        if not (slide or bend)
        else T * f / S * np.cumsum(2 ** ((slide * (t / d) + bend * np.exp(-t / 0.17)) / 1200))
    )
    wet = {
        "cinta": 0.0029,
        "velo": 0.0045,
        "eco": 0.00198,
        "arco": 0.0045,
        "bajo": 0.00095,
        "sombra": 0.00775,
    }[inst]
    parts = {
        "cinta": [1, 0.328, 0.143, 0.068, 0.03, 0.014],
        "velo": [1, 0.148, 0.043, 0.024, 0.012],
        "eco": [1, 0.15, 0.11, 0.025],
        "arco": [1, 0.455, 0.32, 0.316, 0.145, 0.195, 0.086, 0.071, 0.043, 0.01],
        "bajo": [1, 0.446, 0.182, 0.071, 0.02],
        "sombra": [1, 0.51, 0.379, 0.26, 0.182, 0.108, 0.037],
    }[inst]
    y = np.zeros((len(t), 2), dtype="f")
    for k in (0, -1, 1):
        phase = rng.random() * T
        a = phi * (1 + wet * k) + phase
        a += 0.55 * (f / 440) * np.sin(T * rng.uniform(0.116, 0.239) * t + phase)
        flutter = 0.28 if inst in ("sombra", "arco") else 0.041
        a += flutter * np.sin(T * rng.uniform(3.3, 4.9) * t + np.sin(t * 0.95))
        sc = 1 + 0.121 * np.sin(T * t * rng.uniform(0.093, 0.25) - phase)
        v = np.zeros_like(t)
        for j, amp in enumerate(parts):
            if (j + 1) * f > 7500:
                break
            v += amp * np.sin(a * (j + 1) + j**1.11 * 0.138) * sc ** (j * 0.36)
        if k == 0:
            y += pan(v * 0.64)
        else:
            y += pan(v * 0.30, k * (0.62 if inst != "bajo" else 0.18))
    if not envolvente:
        return np.tanh(y * 0.94) / 0.94
    ins, rel = {
        "cinta": (2.7, 3.9),
        "velo": (4.9, 5.2),
        "eco": (1.12, 2.58),
        "arco": (1.82, 3.38),
        "bajo": (0.89, 2.16),
        "sombra": (2.1, 3.73),
    }[inst]
    return fade(np.tanh(y * 0.94) / 0.94, min(ins, d * 0.42), min(rel, d * 0.57))
