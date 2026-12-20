# Launcher 74

Plantilla base de un launcher de Minecraft (Electron) para servidores y eventos:
instala Java, Forge/Fabric y los mods solo, muestra noticias y entra con un clic.

Basado en [Helios Launcher](https://github.com/dscalzi/HeliosLauncher) (MIT). Ver `LICENSE.txt`.

## Crear un launcher nuevo

1. Copiá esta carpeta (o hacé *Use this template* en GitHub).
2. Editá **`branding.json`** (es lo único que cambia entre un cliente y otro):

   | Campo | Para qué sirve |
   | --- | --- |
   | `name` | Nombre visible (ventana, instalador, textos) |
   | `id` | Identificador interno sin espacios (`appId`, nombre del paquete) |
   | `author` | Autor / empresa (copyright del instalador) |
   | `dataFolder` | Carpeta de datos en `%APPDATA%` (instancias, descargas, skins) |
   | `backgroundVideo` | Video de fondo en bucle (ruta desde `app/`). Vacío = solo imagen de fondo |
   | `repository` | `usuario/repo` de GitHub con el código: enlaces e issues |
   | `downloadsRepository` | `usuario/repo` público con los instaladores: de ahí se actualiza. **Uno distinto por cliente** |
   | `distributionUrl` | URL del `distribution.json` (instancias y mods) |
   | `newsUrl` | URL de las noticias (`news.json`) |
   | `links` | Redes (X, Instagram, YouTube, Discord). Vacío = el ícono no hace nada |
   | `microsoftClientId` | Client ID de tu app de Azure para el login premium (`docs/MicrosoftAuth.md`) |
   | `features` | `microsoftAccounts` (premium) y `offlineAccounts` (no premium) |

3. Aplicá los cambios a `package.json`, `electron-builder.yml` y `dev-app-update.yml`:

   ```
   npm run brand
   ```

4. Cambiá las imágenes (mismos nombres de archivo):
   - `app/assets/images/SealCircle.png` y `SealCircle.ico`: logo
   - `app/assets/images/LoadingSeal.png` y `LoadingText.png`: pantalla de carga
   - `app/assets/images/backgrounds/`: fondos (se elige uno al azar al abrir)
   - `app/assets/images/instances/`: imágenes por defecto de las instancias
   - `build/icon.ico`: ícono del instalador
5. (Opcional) Textos propios en `app/assets/lang/_custom.toml`.
6. En tu `distribution.json` poné tu propio **Client ID de Discord** (`discord.clientId`)
   y subí las imágenes del Rich Presence a esa aplicación.

## Comandos

```
npm install        instalar dependencias
npm start          abrir el launcher en modo desarrollo
npm run brand      aplicar branding.json
npm run dist:win   generar el instalador de Windows (release/)
npm run lint       revisar el código
```

## Estructura

```
branding.json         identidad del launcher (lo único que se edita por cliente)
scripts/              utilidades (apply-branding.js)
index.js              proceso principal de Electron
app/*.ejs             pantallas (landing, login, settings, ...)
app/assets/css/       estilos
app/assets/lang/      textos (es_ES, en_US, _custom)
app/assets/js/        lógica (auth, config, skins, descarga y arranque del juego)
app/assets/js/scripts/ lógica de cada pantalla
docs/                 guías (distribución, login con Microsoft)
```

## Cuentas

- **Microsoft (premium):** necesita un Client ID de Azure. Ver `docs/MicrosoftAuth.md`
  y ponelo en `microsoftClientId` de `branding.json`. El login con cuentas de Mojang ya no existe.
- **No premium:** nombre de usuario + skin opcional (PNG 64x64). La skin se aplica con un
  resource pack generado al abrir el juego, y solo la ve el propio jugador.

## Distribución y noticias

- `distribution.json` define las instancias, versiones de Minecraft y mods. Formato en
  `docs/distro.md`, ejemplo en `docs/sample_distribution.json`.
- Las noticias se leen de `newsUrl` (`news.json`).

## Licencia

MIT. Mantené el aviso de copyright original de `LICENSE.txt` en cualquier copia o derivado.
