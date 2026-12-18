# Bastión

Juego de defensa de torres (tower defense) medieval que se juega en el navegador. Defiende la base en la **Guardia infinita**: tres mapas, ocho torres, once tipos de enemigos, jefes cada cinco oleadas, bendiciones y la Ira del Rey.

Está hecho con HTML, CSS y JavaScript sobre Canvas, sin dependencias ni compilación. Todo el arte, la música y los sonidos se generan por código: no hay imágenes ni audio de terceros.

![Captura del juego](docs/captura.png)

## Cómo jugar

1. Descarga el proyecto: botón verde **Code → Download ZIP** en GitHub y descomprímelo, o `git clone` si usas Git.
2. Abre `index.html` con doble clic en Chrome, Edge o Firefox.

No hace falta instalar nada. Funciona en Windows, macOS y Linux.

### Servidor local (opcional)

Solo es necesario si tu navegador restringe los archivos locales:

- **Windows:** doble clic en `servidor.bat` y abre <http://localhost:8000/index.html>. No requiere instalar nada.
- **Con Python:** `python3 -m http.server 8000`
- **Con Node.js:** `npx serve -l 8000`

## Controles

| Control | Acción |
|---|---|
| Ratón sobre una casilla libre | Ilumina los tramos al alcance desde esa casilla. La línea continua marca tierra y la discontinua, vuelo. El campanario muestra en violeta dónde ralentiza a los enemigos, salvo a los arietes. Haz clic para construir. |
| `1` a `8` | Elige una torre disponible según la oleada. |
| Clic o clic derecho en una torre | Abre su menú: mejorar, elegir especialización, cambiar objetivo o vender. Clic fuera o `Esc` lo cierra. |
| Arrastrar una torre | La reubica gratis durante la preparación. Si la sueltas sobre otra torre, se intercambian. |
| **1 · Terrestre**, **2 · Aérea**, **3 · Jefes** | Tres distribuciones guardadas de tus torres, bajo la vista previa de la oleada. Pulsar un nombre recoloca gratis todas las torres implicadas, también con el tablero lleno. Solo entre oleadas. |
| **Reserva** (bajo el mapa) | Ocho casillas fuera del mapa. Las torres guardadas ahí no disparan, pero conservan nivel, especialización y apuntado, y se pueden mejorar o vender desde su menú. Arrastra torres entre el tablero y la reserva (sobre otra torre, se intercambian) o, con una torre elegida en la tienda, pulsa una casilla libre de la reserva para construirla ahí. Las estrategias también guardan qué torres van a la reserva, y al aplicar una, las torres que no forman parte de ella y estorban se apartan solas a la reserva. Solo entre oleadas. |
| **Guardar o editar estrategias** | Abre los tres espacios: **Guardar distribución actual**, **Actualizar** (pide confirmación) y **Renombrar**. Si mueves una torre a mano verás «Distribución modificada»; nada se sobrescribe hasta que actualices. Se guardan con la partida de cada mapa. |
| **Cambiar de mapa** | Vuelve al selector de mapas. Cada mapa guarda su partida y su récord. |
| **Enviar oleada** | Inicia la siguiente oleada cuando decidas. |
| **Pausar** o `Espacio` | Detiene o reanuda el combate. |
| **Velocidad** o `F` | Cambia entre ×1, ×2 y ×3. |
| **📖 Guía** o `G` | Qué hace cada enemigo y qué torres conviene usar contra él. |
| **Ira del Rey** | Desde la oleada 20, una vez por oleada: aniquila a los enemigos con la mitad de vida o menos y quita la mitad de la vida al resto, jefes incluidos. Cuesta 200 de oro en la 20 y un 4 % más en cada oleada. |
| **Volumen**, **Silenciar** | Ajustan el sonido. Se recuerdan entre partidas. |
| **Música: sí/no** | Activa o apaga la música (los efectos siguen sonando). |
| **Efectos** | Alterna entre efectos completos y reducidos si el juego va lento. |
| `F3` | Muestra u oculta los FPS. |

## Reglas

- Vender recupera el 85 % de lo invertido, mejoras incluidas. Cada copia del mismo tipo de torre cuesta un 12 % más.
- Al nivel 3, cada torre elige una de dos especializaciones para poder subir al nivel 4.
- Cada quinta oleada llega un jefe con una maniobra propia que se anuncia antes de ocurrir. Si alcanza el portón quita 3 de integridad; al derrotarlo eliges una de seis bendiciones del Rey.
- Desde la oleada 55, cada cinco oleadas eliges un poder temporal de la **Torre de Mordor** (Furia, Cadencia o Riqueza) que dura cinco oleadas. La pestaña «Bendiciones» de la guía (`G`) lista todos los valores.
- Desde la oleada 31, cada oleada da un 5 % más de oro por enemigo derrotado.
- **Reforzar la base** recupera integridad durante la preparación.
- La partida se guarda sola en el navegador entre oleadas. Al volver puedes **Continuar** o empezar una **Nueva partida**.
- Si pierdes, puedes **reintentar la oleada**: vuelves a su inicio con las mismas torres, oro e integridad, para reorganizar la defensa. También puedes empezar de cero.
- El récord cuenta las oleadas defendidas y se guarda en el navegador.

## Desarrollo

Para jugar basta `index.html`. Node.js solo se usa para las pruebas:

```
npm ci
npm run test:balance   # simulación y balance (Vitest)
npm run test:e2e       # pruebas en navegador (Playwright)
```

Las pruebas de navegador usan Microsoft Edge por defecto. Para usar otro navegador instalado, define `PW_CHANNEL`, por ejemplo `PW_CHANNEL=chrome npm run test:e2e`. El informe queda en `docs/qa/QA_REPORT.md`.

| Archivo | Contenido |
|---|---|
| `game.js` | Combate, construcción, oleadas (`endlessWave`), guardado y controles. |
| `levels.js` | Mapa, rutas y oro inicial. |
| `battlefield.js` | Dibujo del terreno, torres y enemigos. |
| `effects.js` | Proyectiles, impactos, partículas y números de daño (solo visual). |
| `audio.js` | Música generativa y efectos de sonido con Web Audio. |
| `guide.js` | Guía de enemigos y torres dentro del juego. |
| `gallery.js` | Galería de arte: abre `index.html?gallery=1`. |
| `docs/` | Diseño, arquitectura, balance e historial de cambios. |
| `AGENTS.md` | Instrucciones para agentes de IA que colaboran en el proyecto. |

Añadir `?dev=1` a la dirección activa `window.__bastion`, una interfaz para pruebas (colocar torres, saltar de oleada, etc.).

## Licencia

[MIT](LICENSE). Puedes usar, modificar y compartir el código libremente.
