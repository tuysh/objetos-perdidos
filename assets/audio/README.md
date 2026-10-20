# Audio procedural

Sonidos generados con `tools/gen_audio.py` usando solo la librería estándar de Python. No son samples de terceros, así que no hay problemas de licencia.

Para regenerarlos: `python3 tools/gen_audio.py` (los `.ogg` requieren ffmpeg).

## Archivos

| Archivo | Duración | Clave en `Config.SOUNDS` |
|---|---|---|
| `hum.wav` / `hum.ogg` | 6 s, en loop | `Hum` |
| `drone.wav` / `drone.ogg` | 12 s, en loop | `Drone` |
| `alarm.wav` / `alarm.ogg` | 4 s | `Alarm` |
| `lullaby.wav` / `lullaby.ogg` | 16 s | `Lullaby` |
| `whisper.wav` / `whisper.ogg` | 5 s | `Whisper` |
| `wind.wav` / `wind.ogg` | 15 s, en loop | `Wind` |
| `voices.wav` / `voices.ogg` | 12 s | `Voices` |
| `growl.wav` / `growl.ogg` | 4 s, en loop | `Growl` |
| `cry.wav` / `cry.ogg` | 10 s | `Cry` |
| `scream.wav` / `scream.ogg` | 3 s | `Scream` |
| `heartbeat.wav` / `heartbeat.ogg` | 2 s, en loop | `Heartbeat` |

## Cómo subirlos a Roblox

1. Sube los `.ogg` en Roblox Creator Hub (Creations → Audio) o con Studio Asset Manager → Bulk Import.
2. Copia el ID de cada audio.
3. Pega `rbxassetid://<id>` en `Config.SOUNDS` dentro de `src/game/shared/Config.luau`.
