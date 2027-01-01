"""Prepara un paquete local del capítulo 1. Ejecutar con npm run package:chapter."""
from hashlib import sha256
from html import escape
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / "dist/Capitulo-1-Studio.zip"


def guide(script):
    source = (ROOT / "docs/ensayo-capitulo-1.md").read_text(encoding="utf-8")
    html = (ROOT / "tools/guia-capitulo-1.html").read_text(encoding="utf-8")
    # La tabla y las soluciones plegadas comparten el texto con la guía de GitHub.
    rows = re.findall(r'^\| `local inicio = (nil|"[a-z]+")` \| (.+?) \|$', source, re.M)
    keys = ["" if value == "nil" else json.loads(value) for value, _ in rows]
    choices = re.search(r"local escenas = \{([^}]+)\}", script)
    if not choices or keys != ["", *re.findall(r'"([a-z]+)"', choices[1])]:
        raise ValueError("Revisa los inicios de la guía y de probar-final.luau")
    if script.count('local inicio = "pradera"') != 1:
        raise ValueError("Revisa la línea de selección de probar-final.luau")
    options = []
    for index, (key, (_, hint)) in enumerate(zip(keys, rows)):
        name = key.capitalize() if key else "Dormitorio"
        tip = escape(hint.replace("**", ""))
        options.append(f'<option value="{key}" data-tip="{tip}">{index:02d} · {name}</option>')
    hidden = source.split("<details>", 1)[1].split("</details>", 1)[0]
    steps = []
    for text in re.findall(r"^\d+\. (.+)$", hidden, re.M):
        line = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", escape(text))
        steps.append(f"<li>{line}</li>")
    if not steps:
        raise ValueError("La guía no contiene las pistas del recorrido")
    data = {
        "@@OPTIONS@@": "\n".join(options),
        "@@STEPS@@": "\n".join(steps),
        "@@SCRIPT@@": json.dumps(script, ensure_ascii=False).replace("<", r"\u003c"),
    }
    for token in data:
        if html.count(token) != 1:
            raise ValueError(f"Falta el marcador único {token} de la guía")
    return re.sub(r"@@[A-Z]+@@", lambda match: data[match[0]], html)


def main():
    script = (ROOT / "tools/probar-final.luau").read_text(encoding="utf-8")
    contents = {
        "Guia.html": guide(script).encode("utf-8"),
        "game.rbxlx": (ROOT / "game.rbxlx").read_bytes(),
        "probar-final.luau": script.encode("utf-8"),
    }
    hashes = "".join(f"{sha256(data).hexdigest()}  {name}\n" for name, data in contents.items())
    contents["SHA256SUMS.txt"] = hashes.encode("ascii")
    TARGET.parent.mkdir(exist_ok=True)
    # No reemplazar la entrega anterior si falta espacio o falla la lectura.
    with TemporaryDirectory(dir=TARGET.parent) as folder:
        archive = Path(folder) / TARGET.name
        with ZipFile(archive, "w", compression=ZIP_DEFLATED) as output:
            for name, data in contents.items():
                output.writestr(name, data)
        with ZipFile(archive) as written:
            for name, data in contents.items():
                if written.read(name) != data:
                    raise ValueError(f"Contenido distinto al original en {name}")
        archive.replace(TARGET)
    print(f"Capítulo 1 · {TARGET.relative_to(ROOT)} · extrae el ZIP y abre Guia.html")


if __name__ == "__main__":
    main()
