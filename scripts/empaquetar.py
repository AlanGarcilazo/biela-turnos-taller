from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
output = root / "artifacts" / "release"
output.mkdir(parents=True, exist_ok=True)
if not (root / "web/out/index.html").is_file() or not (root / "web/out/reservar/index.html").is_file():
    raise SystemExit("Falta la compilación de la agenda o de la página de reservas.")
if not (root / "web/out/taller.jpg").is_file():
    raise SystemExit("Falta la foto del taller.")
plugin = sorted((root / "plugin/biela-turnos").glob("*.php"))
if len(plugin) < 4:
    raise SystemExit("Faltan componentes del plugin.")
with ZipFile(output / "Biela-WordPress.zip", "w", ZIP_DEFLATED) as archive:
    for p in plugin:
        archive.write(p, "biela-turnos/" + p.name)
local = ["compose.yaml", "infra/nginx.conf", "scripts/local-env.mjs", "Iniciar Biela.cmd", "Detener Biela.cmd", "README.md", ".env.example"]
files = [root / name for name in local] + plugin + sorted(p for p in (root / "web/out").rglob("*") if p.is_file())
with ZipFile(output / "Biela-Taller.zip", "w", ZIP_DEFLATED) as archive:
    for p in files:
        archive.write(p, p.relative_to(root))
for name in ("agenda-escritorio.png", "agenda-movil.png"):
    (output / name).write_bytes((root / "artifacts" / name).read_bytes())
for archive in output.glob("*.zip"):
    with ZipFile(archive) as z:
        if z.testzip() or any(Path(n).name == ".env" for n in z.namelist()):
            raise SystemExit("Paquete inválido: " + archive.name)
print("Paquetes de WordPress y Docker verificados.")
