# Bastión — Tower Defense medieval

## 1. Propósito y forma de trabajar

Desarrolla un juego Tower Defense 2D de estética medieval para jugar en el navegador, sin instalación, en cualquier sistema (se desarrolla en Windows 11). El usuario quiere aprender cómo se crea, experimentar y conseguir un juego divertido. El proyecto es un repositorio público en GitHub: no incluyas nombres, rutas personales, correos, claves ni otros datos privados en el código ni en la documentación, y mantén `README.md` útil para quien llegue de fuera. Evita agregar cuentas, anuncios, monetización, telemetría o servicios en la nube. El juego debe funcionar sin conexión al jugar.

Trabaja en iteraciones pequeñas y jugables. Conserva los sistemas existentes cuando funcionen y adapta las siguientes ideas al ritmo del proyecto. El contenido y los hitos de este documento son objetivos de diseño que pueden evolucionar con el usuario, no requisitos que deban implementarse todos en una sola tarea.

Responde y documenta en español con lenguaje accesible. Usa identificadores de código en inglés. Cuando cambies una mecánica, explica qué hace, dónde está en el código y cómo probarla. Comprueba los cambios según su alcance, incluyendo una partida cuando sea posible, e informa cualquier verificación pendiente.

## 2. Documentación

### 2.1 Documentos del proyecto

Mantén actualizados `docs/GAME_DESIGN.md`, `docs/BALANCE.md`, `docs/ARCHITECTURE.md`, `docs/CHANGELOG.md`, `docs/ROADMAP.md` y `docs/DECISIONS.md` cuando corresponda.

## 3. Estado y tecnología

El juego usa HTML, CSS, JavaScript y Canvas. Se abre directamente desde `index.html`, sin servidor ni compilación. Los datos de mapas están en `levels.js`, las reglas en `game.js`, los efectos visuales en `effects.js`, la galería de arte en `gallery.js` (`?gallery=1`), el dibujo en `battlefield.js` y el sonido en `audio.js`. Node.js y las dependencias de `package.json` se usan para las pruebas automáticas.

Mantén la ejecución local sencilla. Phaser, TypeScript y Vite son opciones para una evolución futura. Evalúa sus ventajas y el costo de migración cuando exista una necesidad concreta y conversa con el usuario antes de cambiar el stack. Usa herramientas y dependencias cuando aporten valor claro.

Comprueba qué herramientas están disponibles antes de instalar. En Windows usa PowerShell y fuentes oficiales. Evita cambiar la configuración general de Windows o Git cuando una configuración local al proyecto resuelva la necesidad. Si se requiere Git, configura su identidad en el repositorio y respeta la configuración existente. No se requiere un commit automático por tarea.

Mantén la documentación breve y actualizada cuando ayude a jugar, desarrollar o entender el proyecto. Añade documentos cuando sean útiles y evita mantener registros duplicados por obligación.
## 4. Visión de diseño

1. **Decisiones significativas constantes:** dónde construir, qué mejorar, cuándo ahorrar. Ninguna torre es la mejor en todo.
2. **Feedback jugoso:** screen shake leve en explosiones, números de daño flotantes, destellos al recibir golpe, partículas y sonido en cada acción importante.
3. **Curva de tensión:** oleadas con picos (jefes) y valles (respiro para reconstruir).
4. **Claridad:** rango visible al colocar, barras de vida, iconos de estado, preview de la siguiente oleada. El jugador siempre entiende por qué ganó o perdió.
5. **Ritmo controlable:** pausa, velocidad x1/x2/x3 y "llamar siguiente oleada" con bonus de oro.
6. **Progresión que engancha:** 1–3 estrellas por nivel, desbloqueos y mejoras permanentes.

Si una feature no sirve a ninguno de estos pilares, no la hagas.

---

## Ideas de contenido y objetivos

### Torres (mínimo 6)
Cada torre tiene **3 niveles de mejora** con cambio visual y, en el nivel 3, **una especialización a elegir entre 2**.

| Torre | Rol | Mecánica | Fuerte contra | Débil contra |
|---|---|---|---|---|
| **Torre de Arqueros** | DPS básico, barata | Disparo rápido a un objetivo | Ligeros, voladores | Blindados |
| **Ballesta pesada** | Perforante | Virote que atraviesa enemigos en línea | Filas, blindados | Enjambres dispersos |
| **Catapulta** | Área | Proyectil parabólico con área; no ataca voladores | Grupos | Rápidos, voladores |
| **Cañón** | Burst / anti-blindaje | Daño alto + empuje leve | Blindados, jefes | Enjambres |
| **Caldero de aceite** | Control de zona | Aceite hirviendo en área corta, quemadura en el tiempo | Grupos lentos | Voladores |
| **Torre de Campanario** | Soporte | No ataca; mejora cadencia/daño de torres cercanas y ralentiza enemigos | — | Depende de la posición |
| *(Desbloqueable)* **Trabuquete** | Artillería global | Alcance enorme, recarga muy lenta, daño masivo | Jefes | Lo rápido |

Especializaciones de ejemplo: Arqueros → *Flechas de fuego* o *Tiradores de élite*; Cañón → *Bombarda* o *Culebrina*; Catapulta → *Fuego griego* o *Piedras de racimo*.

Atributos posibles: `cost, damage, fireRate, range, projectileSpeed, splashRadius, targetsAir, targetsGround, armorPierce, statusEffect, upgradeCosts[], sellRefundRatio (0.7)`.
Modos de apuntado por torre: Primero, Último, Más fuerte, Más débil, Más cercano.

### Enemigos (mínimo 8 + jefes)
| Enemigo | Rasgo |
|---|---|
| Campesino saqueador | Básico y numeroso |
| Lobo | Muy rápido, poca vida |
| Soldado con escudo | Armadura alta |
| Caballero montado | Rápido y resistente |
| Ariete de asedio | Lento, vida enorme, inmune a ralentización |
| Cuervos / grifo | **Volador**: solo lo atacan torres con `targetsAir` |
| Monje oscuro | Cura a enemigos cercanos |
| Zapador | Al morir desactiva temporalmente la torre más cercana |
| **Jefes** (cada ~5 oleadas) | *Señor de la Guerra* (invoca tropas), *Dragón joven* (volador, resiste fuego) |

Atributos posibles: `hp, speed, armor, fireResist, reward, livesCost, flying, abilities[]`. Una fórmula posible es `dañoFinal = max(1, daño × (1 − max(0, armadura − armorPierce)))`.

### Oleadas
- Definidas como datos de configuración: grupos `{ enemy, count, interval, delay, path? }`.
- HUD con la composición de la próxima oleada.
- "Siguiente oleada ya" da oro extra según el tiempo ahorrado.
- Escalado de vida por oleada configurable (p. ej. +8 %).
- Modo **Infinito** al completar la campaña.

### Niveles (campaña mínima de 5)
1. **Prado del Valle**: tutorial, camino único. 2. **Bosque Sombrío**: camino serpenteante, primeros voladores. 3. **Puente del Río**: dos entradas que se unen. 4. **Paso de Montaña**: caminos bifurcados, poco espacio. 5. **Asedio al Castillo**: dos rutas y jefe final.

Mapas en cuadrícula de 64 px como datos (`path, buildable, blocked, decoration, spawn, goal`). Enemigos siguen waypoints precalculados. Celdas válidas resaltadas, inválidas en rojo.

### Economía
Oro inicial por nivel, oro por muerte, bonus por oleada, interés opcional (p. ej. 5 % con tope). Vender devuelve 85 %. Vidas: 0 = derrota.

### Progresión
Estrellas por vidas restantes → árbol de mejoras permanentes. Desbloqueo gradual de torres. Dificultades: Escudero, Caballero, Rey.

---

## Controles y experiencia de juego
- **Ratón:** clic en celda → panel de torres con costo; clic en torre → mejora, especialización, modo de apuntado, venta.
- **Teclado:** `1–7` torres, `Espacio` pausa, `F` velocidad, `N` siguiente oleada, `U` mejorar, `S` vender, `Esc` cancelar/menú.
- Tooltips con estadísticas y comparación "antes → después".
- Botones atenuados si falta oro, mostrando cuánto falta.
- Info de enemigo al pasar el cursor.
- Opciones: volúmenes, intensidad/apagado de screen shake, números de daño, pantalla completa.
- Tutorial contextual no bloqueante en el nivel 1.
- Documenta los controles disponibles en el juego.

---

## Arte, audio y violencia

Busca una estética medieval estilizada con siluetas claras y animaciones que faciliten entender el combate. Se permiten referencias e inspiración en estilos medievales y juegos del género, manteniendo una identidad propia.

Pueden usarse imágenes, sprites, fuentes, música y efectos propios o de terceros con una licencia o permiso adecuado. Registra la fuente, licencia y atribución requerida de los recursos incorporados. Guarda localmente los recursos necesarios para jugar sin conexión.

El combate puede incluir violencia y sangre. Decide el nivel de detalle visual y sonoro durante las iteraciones junto con el usuario. La música y los efectos pueden ser archivos incorporados o generados por código. Añade controles de volumen y silencio cuando se implemente audio.

## Calidad y evolución

Las pruebas del navegador se realizan automáticamente en Edge headless. No hagas pruebas manuales en el navegador salvo petición del usuario.

Ejecuta `npm run test:balance` y `npm run test:e2e` cuando cambies reglas, niveles o sistemas de juego. Conserva la API de pruebas limitada al modo `?dev=1` y revisa el informe `docs/qa/QA_REPORT.md`, con un máximo de 30 líneas y tres capturas solo ante fallos. Documenta cambios en la infraestructura de pruebas en `docs/ARCHITECTURE.md`.

Mide el rendimiento en la computadora del usuario cuando el contenido lo justifique. Toma 60 FPS como objetivo, sin darlo por verificado sin medirlo. Evalúa simulación determinista, pooling y otras optimizaciones cuando exista una necesidad concreta. Mantén las reglas de balance fáciles de encontrar y ajustar.

Posible secuencia de trabajo: ampliar el prototipo con más torres y enemigos, mejorar el feedback visual y sonoro, incorporar niveles y progresión, y después pulir el balance. Ajusta el orden según lo que el usuario quiera explorar.

## 15. Reporte de entrega

Resume cambios, pruebas ejecutadas, resultados y pendientes verificables al entregar cada iteración.

## 16. Estado actual

La campaña se eliminó por decisión del usuario: el juego es solo el modo infinito (Guardia infinita). Ofrece ocho torres por etapas, oleadas con semilla, jefes rotativos, bendiciones, refuerzos y la Ira del Rey (desde la oleada 20, aniquila a quien tenga la mitad de vida o menos y quita la mitad al resto), una guía de enemigos y torres (`guide.js`) y música y sonidos sintetizados (`audio.js`). Las torres tienen prioridades y dos especializaciones al nivel 3, con un cuarto nivel de mejora. Vitest compara tres estrategias de infinito y Playwright verifica el juego en Edge headless. Consulta `docs/BALANCE.md` para las referencias medidas.
