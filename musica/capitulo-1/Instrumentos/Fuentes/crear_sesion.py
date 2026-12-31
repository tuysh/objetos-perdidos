"""Mezcla los ocho WAV de exploración siguiendo las curvas de Fundidos.csv."""

import argparse
import csv
import struct
import wave
from itertools import pairwise
from pathlib import Path

import numpy as np
from scipy.interpolate import PchipInterpolator

HZ = 48000
CHANNELS = 2
SAMPLE_BYTES = 3
RAMP_STEP = 480
ORDER = ("01", "02", "03", "04", "06", "07", "08", "09")


def rows(path):
    with path.open(encoding="utf-8-sig", newline="") as file:
        return list(csv.DictReader(file))


def sources(folder):
    """Comprobar formato y longitud antes de escribir la mezcla."""
    sounds = {}
    entries = {row["numero"]: row for row in rows(folder / "Mezcla.csv")}
    for number in ORDER:
        entry = entries[number]
        candidates = list(folder.glob(f"{number}-*.wav"))
        if len(candidates) != 1:
            raise ValueError(f"Se espera un único WAV para la pista {number}")
        path = candidates[0]
        samples = int(entry["muestras_por_canal"])
        with wave.open(str(path), "rb") as track:
            fmt = track.getframerate(), track.getnchannels(), track.getsampwidth()
            if fmt != (HZ, CHANNELS, SAMPLE_BYTES) or track.getnframes() != samples:
                raise ValueError(f"Formato o duración incompatible en {path.name}")
        sounds[number] = path, samples, entry["titulo"]
    return sounds


def transitions(folder, tracks):
    """Leer la posición de cada pista y los puntos de los dos fundidos."""
    points = rows(folder / "Fundidos.csv")
    positions = {ORDER[0]: 0}
    curves = {}
    for outgoing, incoming in pairwise(ORDER):
        group = [r for r in points if r["sale"] == outgoing and r["entra"] == incoming]
        end = positions[outgoing] + tracks[outgoing][1]
        for role in ("sale", "entra"):
            data = [r for r in group if r["pista"] == role]
            if len(data) < 2:
                raise ValueError(f"Faltan puntos en el fundido de {outgoing} a {incoming}")
            envelope = []
            for row in data:
                start = int(row["entrada_muestra_48000"])
                length = round(float(row["solapamiento_s"]) * HZ)
                if start + length != end or start != positions.setdefault(incoming, start):
                    raise ValueError(f"Revisa la posición de la pista {incoming}")
                envelope.append(
                    (float(row["tiempo_desde_entrada_s"]), float(row["ganancia_db"]))
                )
            t, db = np.transpose(envelope)
            if not 0 < length < tracks[incoming][1] or t[0] != 0 or round(t[-1] * HZ) != length:
                raise ValueError(f"Duración del fundido incorrecta en la pista {incoming}")
            # Interpolación cúbica sin sobrepasar los puntos definidos en dB.
            time = np.arange(0, length + RAMP_STEP, RAMP_STEP) / HZ
            values = PchipInterpolator(t, db)(np.clip(time, t[0], t[-1]))
            gain_db = np.interp(np.arange(length), time * HZ, values).astype("f")
            curves[incoming, role] = np.power(10.0, gain_db * 0.05)[:, None]
    return positions, curves


def read_float(track, n):
    """Leer sólo la parte del máster que participa en el solapamiento."""
    raw = np.frombuffer(track.readframes(n), "u1").reshape(-1, 3)
    full = np.zeros((len(raw), 4), dtype="u1")
    full[:, 1:] = raw
    return full.view("<i4").reshape(-1, 2).astype("f") / 2147483648


def join(left, right, number, curves):
    fade_out = curves[number, "sale"]
    n = len(fade_out)
    left.setpos(left.getnframes() - n)
    a = read_float(left, n)
    b = read_float(right, n)
    mix = a * fade_out + b * curves[number, "entra"]
    if not np.isfinite(mix).all() or np.abs(mix).max() >= 0.999:
        raise ValueError(f"Revisa el nivel del fundido hacia {number}")
    # Tramado triangular en los fundidos. El resto del PCM se copia sin cuantizar.
    rng = np.random.default_rng(261217 + int(number))
    for i in range(0, n, HZ):
        block = mix[i : i + HZ].astype(np.float64)
        noise = rng.random(block.shape) - rng.random(block.shape)
        data = np.rint(block * 8388608 + noise).astype("<i4")
        yield data.view(np.uint8).reshape(-1, 4)[:, :3].tobytes()


def chunk(tag, data):
    return tag + struct.pack("<I", len(data)) + data + b"\0" * (len(data) % 2)


def labels(file, tracks, marks):
    """Añadir puntos de acceso RIFF para los editores de audio que los admiten."""
    cues = struct.pack("<I", len(ORDER))
    names = b"adtl"
    for idx, number in enumerate(ORDER, 1):
        start = marks[number]
        cues += struct.pack("<II4sIII", idx, start, b"data", 0, 0, start)
        names += chunk(
            b"labl", struct.pack("<I", idx) + tracks[number][2].encode("utf8") + b"\0"
        )
    file.seek(0, 2)
    file.write(chunk(b"cue ", cues))
    file.write(chunk(b"LIST", names))
    info = b"INFO"
    fields = [
        (b"INAM", "Solo sueños · Sesión continua"),
        (b"IART", "Objetos Perdidos"),
        (b"IPRD", "Objetos Perdidos · Capítulo 1"),
        (b"ICMT", "Mezcla continua de las ocho piezas de exploración."),
    ]
    for tag, title in fields:
        info += chunk(tag, title.encode("utf8") + b"\0")
    file.write(chunk(b"LIST", info))
    size = file.tell()
    file.seek(4)
    file.write(struct.pack("<I", size - 8))


def render(folder, target):
    tracks = sources(folder)
    marks, curves = transitions(folder, tracks)
    end = marks[ORDER[-1]] + tracks[ORDER[-1]][1]
    with target.open("xb") as file:
        try:
            with wave.open(file, "wb") as out:
                out.setparams((CHANNELS, SAMPLE_BYTES, HZ, end, "NONE", "not compressed"))
                for i, number in enumerate(ORDER):
                    if out.tell() != marks[number]:
                        raise ValueError(f"Hay más de dos pistas superpuestas en {number}")
                    print(f"{marks[number] / HZ:7.2f} s   {tracks[number][2]}")
                    with wave.open(str(tracks[number][0]), "rb") as right:
                        if i:
                            with wave.open(str(tracks[ORDER[i - 1]][0]), "rb") as left:
                                for block in join(left, right, number, curves):
                                    out.writeframesraw(block)
                        stop = marks[ORDER[i + 1]] if i + 1 < len(ORDER) else end
                        while out.tell() < stop:
                            data = right.readframes(min(4 * HZ, stop - out.tell()))
                            if not data:
                                raise ValueError(f"Faltan datos en la pista {number}")
                            out.writeframesraw(data)
            labels(file, tracks, marks)
        except BaseException:
            file.close()
            target.unlink(missing_ok=True)
            raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "carpeta", type=Path, help="Carpeta de los WAV, Mezcla.csv y Fundidos.csv"
    )
    parser.add_argument("salida", type=Path, help="Nombre del nuevo WAV")
    args = parser.parse_args()
    if args.salida.suffix.lower() != ".wav":
        parser.error("La extensión de salida debe ser .wav")
    if args.salida.exists():
        parser.error("Elige otro nombre para conservar el archivo existente")
    render(args.carpeta, args.salida)
