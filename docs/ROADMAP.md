# Plan de desarrollo de Bastión

> Nota: la campaña de cinco mapas se eliminó. El juego es solo la Guardia infinita. Las secciones sobre campaña, estrellas y mapas son registro histórico.

Las pruebas actuales se realizan automáticamente mediante Vitest y Edge headless. Las referencias a partidas manuales en Chrome que siguen son registros históricos de iteraciones anteriores.

Bastión será una campaña de defensa medieval que se juega localmente en Windows 11. Cada fase deja una versión que se puede abrir desde `index.html` y jugar de principio a fin. La meta de la versión 1.0 es una campaña de cinco mapas con dificultad creciente, torres con papeles distintos, progresión local y un final que permita volver a jugar para mejorar el resultado.

## Guardia infinita · estado jugable

Ya se pueden combinar ocho torres, prioridades, especializaciones, nivel 4 y bendiciones contra oleadas temáticas. La comparación de cañones, defensa mixta y compras por precio está en `BALANCE.md`. Queda por observar qué ramas y bendiciones prefiere el jugador en partidas largas.

## Cómo iteramos

1. **Elegir una pregunta de juego.** Por ejemplo, ¿encuentra el jugador cómo corregir la ubicación de una torre antes de comprometerse con la primera oleada?
2. **Reproducir en una partida nueva.** Ejecutar las estrategias automáticas de Vitest y Playwright en Edge headless. Registrar la colocación, el oro y la integridad al comparar variantes de balance.
3. **Decidir según el resultado.** Si la acción funciona pero cuesta descubrirla, aclarar el control. Si falla una regla, corregirla y probar tanto la acción válida como el caso que debe impedirse. Si casi todas las partidas se resuelven con la misma torre o posición, comprobar qué decisión perdió valor y ajustar ese dato primero.
4. **Repetir y comprobar interacciones.** Volver a probar el caso original y jugar una partida completa. Anotar qué quedó comprobado y qué sigue pendiente. Cuando una regresión rompe una fase anterior, corregirla antes de dar por cerrada la fase actual.

## Fases y pruebas de cierre

| Fase | Qué construiremos | Evidencia para darla por cerrada |
|---|---|---|
| **1. Jugabilidad del primer mapa** | Colocación y reubicación clara, dos torres con funciones distintas, tres oleadas y decisiones de gasto. | Una partida nueva permite construir, mover, cancelar un movimiento e iniciar con la defensa elegida. Dos estrategias de colocación distintas pueden ganar y los escapes explican la derrota. |
| **2. Estética y claridad** | Dirección visual medieval propia para mapa, torres, enemigos y controles. Indicadores de alcance, casilla, impacto y estado de la partida. Audio y volumen cuando haya sonidos. | Las pruebas automáticas verifican el tablero, el HUD y las acciones en las resoluciones previstas. |
| **3. Recompensas y progresión** | Estrellas, resultado de partida, desbloqueos y progreso local. | Victoria y derrota explican el resultado. Cerrar y reabrir conserva el progreso, una partida nueva puede empezar desde cero y repetir un nivel solo mejora el registro cuando corresponde. |
| **4. Torres, mejoras y enemigos** | Incorporar variedad por grupos pequeños. Introducir mejoras y un jefe con señales claras. | Cada torre nueva se prueba en una situación que favorece su papel y otra que favorece una alternativa. El jefe tiene una respuesta viable con las torres desbloqueadas en ese momento. |
| **5. Campaña y pulido** | Armar los cinco mapas, ajustar dificultad y enseñar mecánicas a medida que aparecen. Documentar controles y recursos. | Desde un perfil limpio es posible completar la campaña local y ver el desenlace. Se revisan los desbloqueos, el guardado, los controles y el rendimiento en la computadora objetivo. |

## Iteraciones · Defensa del Paso y Bosque Sombrío

El primer mapa tiene tres oleadas, dos enemigos y dos torres. Durante la preparación de cualquier oleada, arrastra una torre o selecciónala y haz clic en una casilla libre. `Esc` cancela la selección. Antes de la primera oleada, retirar una torre devuelve el coste completo. En las intermedias, la venta devuelve el 70 % redondeado. Durante el combate todavía puedes construir, pero las torres existentes conservan su posición.

| Prueba | Hallazgo y decisión |
|---|---|
| Reubicar y volver a colocar durante la preparación | Chrome tenía abierta la preparación de la segunda oleada. El juego anterior solo permitía reubicar antes de la primera. Se amplió la regla a todas las preparaciones y se añadieron el arrastre y los controles de edición visibles. |
| Comparar vigías, catapultas y una defensa mixta | Con un radio de impacto de 1.05 casillas, la apertura mixta probada superaba la primera oleada con 1 de integridad. Al subirlo a 1.28, mantuvo los 5 puntos. La apertura probada con una catapulta sola siguió perdiendo y la de tres vigías siguió siendo viable. |
| Jugar en Chrome | Dos defensas ganaron las tres oleadas con 5 de integridad, una mixta de seis torres y otra de ocho vigías. El nuevo tablero, el alcance y los dos tipos de torre se comprobaron en una ventana de escritorio reducida. |
| Recargar después de una victoria y luego perder | Chrome mostró las tres estrellas después de recargar. La derrota posterior mostró cinco enemigos que llegaron a la base y conservó el récord anterior. |

La partida ya concede estrellas. Una victoria con 1–2 puntos de integridad da una, con 3–4 da dos y con 5 da tres. El mejor resultado se conserva localmente si Chrome permite el almacenamiento. Reiniciar la partida devuelve el oro y limpia el mapa, a la vez que conserva el mejor resultado.

Ganar Defensa del Paso con cualquier cantidad de estrellas abre Bosque Sombrío. El selector de campaña permite volver a ambos mapas y muestra el mejor resultado de cada uno. El mapa del bosque tiene dos senderos simultáneos que comparten el último tramo. Su vista previa separa los enemigos del norte y del sur.

| Prueba de Bosque Sombrío | Hallazgo y decisión |
|---|---|
| Ajustar el comienzo | Con 125 de oro, las aperturas repartidas que probé en simulación perdían o llegaban a la segunda ronda con poca integridad. Subí a 145 para permitir dos catapultas y una vigía desde el inicio. |
| Comparar la cobertura en Chrome | Concentrar las torres en el norte hizo perder en la primera oleada. Una apertura con dos catapultas entre los senderos y una vigía cerca de la unión ganó las tres oleadas con 5 de integridad al añadir refuerzos entre rondas. |
| Pasar de mapa y recargar | Chrome abrió el Bosque desde el botón de victoria del Paso y conservó las marcas de ambos mapas después de recargar. Reiniciar el Bosque dejó el tablero vacío, devolvió el oro inicial y conservó su récord. |

## Validación de Bastión 1.0

| Prueba | Resultado en Chrome |
|---|---|
| Defensa del Paso y Bosque Sombrío | Tres oleadas completadas en cada mapa con 5 de integridad. Se comprobó la pausa y el cambio de velocidad. |
| Puente del Río | 5 de integridad. Se usaron la ballesta contra los escudos y las mejoras durante la preparación. En simulación, una apertura con cinco vigías perdió ante los escudos. |
| Paso de Montaña | 5 de integridad con un campanario para cubrir un tramo compartido por el alcance de otras torres. En simulación, sustituir demasiado pronto una torre ofensiva por el campanario hizo perder la primera oleada. |
| Asedio al Castillo | El señor de la guerra cayó y el castillo terminó con 2 de integridad. La prueba automatizada perdió en la segunda ola al quedarse con la defensa inicial. Se ajustaron el oro inicial, la cadencia de la primera oleada y los ingresos de los dos últimos mapas. |
| Rendimiento y progreso | La ronda final mostró 60 FPS en cinco muestras consecutivas a velocidad ×1. Al reabrir la pestaña en la sesión de prueba reaparecieron las 13 de 15 estrellas. En el perfil normal, el Bosque empezó bloqueado, se desbloqueó al ganar el Paso y siguió disponible junto a las tres estrellas después de cerrar y reabrir la ventana del perfil. |

La prueba automática recorre los cinco mapas y también cubre bloqueo desde un progreso limpio, compras y reembolso, pausa, armadura, daño al escapar el jefe y conservación del récord tras perder. La guía de controles está en `README.md`.

## Tecnología y entrega

Seguimos con HTML, CSS, JavaScript y Canvas mientras permitan ejecutar y verificar las iteraciones localmente. Separar datos de oleadas y torres de su presentación puede hacerse con el stack actual. Solo se plantea instalar herramientas o migrar cuando una necesidad concreta lo justifique, por ejemplo, un volumen de recursos que haga inviable el trabajo manual. Antes de instalar se revisan las herramientas disponibles, el coste de migración y los permisos necesarios.

El juego usa archivos locales y guarda el progreso en el almacenamiento del perfil de Chrome. Para conservar el avance entre sesiones se necesita un perfil con almacenamiento persistente. El objetivo de rendimiento es 60 FPS.
