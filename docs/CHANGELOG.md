# Cambios

## Las estrategias ya no se bloquean con torres nuevas

- Antes, si construías torres después de guardar una estrategia y ocupaban casillas que esa estrategia necesitaba, al aplicarla el cambio se cancelaba («destino bloqueado») hasta que la actualizaras. Era el caso típico: guardar «Terrestre», comprar arpones, guardar «Aérea» y no poder volver a «Terrestre».
- Ahora **las torres que la estrategia no conoce se apartan solas**: pasan a la primera casilla libre de la reserva (o, con la reserva llena, a una casilla libre del tablero) y el cambio se hace completo. El mensaje dice cuántas se apartaron.
- Las torres nuevas que no estorban siguen quedándose donde están. No hace falta actualizar las estrategias anteriores al comprar torres.

## Reserva de torres

- Bajo el mapa hay una **Reserva** de 8 casillas. Las torres guardadas ahí no disparan, pero conservan nivel, especialización, apuntado e inversión, y se pueden mejorar o vender desde su menú.
- Sirve para tener más torres de las que caben: por ejemplo, cinco arpones para las oleadas aéreas que en la distribución terrestre esperan fuera del mapa mientras cinco calderos ocupan su sitio.
- **Las estrategias guardan también la reserva:** al aplicar una, las torres entran y salen del tablero a la vez y gratis, con el tablero lleno incluido.
- A mano: arrastra una torre a una casilla libre de la reserva, o sobre otra torre para intercambiarlas; con una torre elegida en la tienda, pulsa una casilla libre de la reserva para construirla ahí directamente.
- Las torres de la reserva cuentan para el precio de la siguiente copia de su tipo y para el coste del nivel 4. El aviso previo a la oleada dice cuántas de las torres que recomienda tienes en la reserva.
- Solo se puede usar entre oleadas y se guarda con la partida de cada mapa; las partidas anteriores abren con la reserva vacía.

## Tres estrategias, bendiciones reforzadas y Torre de Mordor

- **Estrategias: ahora son tres** y sus botones están siempre a la vista debajo de la vista previa de la oleada: «1 · Terrestre», «2 · Aérea» y «3 · Jefes» (nombres editables). Pulsar uno aplica esa distribución; guardar, actualizar y renombrar se hacen aparte, en «Guardar o editar estrategias». Un espacio vacío no se guarda solo al pulsarlo. Las partidas con dos estrategias las conservan y ganan un tercer espacio vacío.
- **Bendiciones del Rey más potentes:** catapultas +30 % de daño (antes +15 %), todas las torres +10 % de daño (antes +6 %, y ahora también sube la quemadura), +8 % de ataques por segundo (antes −4 % de intervalo), +30 % de oro por baja (antes +20 %), campanarios +0,5 de alcance (antes +0,4) y +3 de integridad (antes +2).
- **Topes para partidas largas:** el oro cuenta hasta 5 veces (+150 %), la cadencia hasta 6 (+48 %) y el alcance de campanarios hasta 4 (+2). Al llegar al tope la tarjeta se desactiva.
- Los valores de las bendiciones salen de una sola tabla: la pantalla de elección, la nueva pestaña **Bendiciones** de la guía y el efecto real no pueden decir cosas distintas.
- **Torre de Mordor:** desde la preparación de la oleada 55 y cada 5 oleadas eliges un poder temporal que dura 5 oleadas: **Furia** (+15 % de daño, quemadura incluida), **Cadencia** (+15 % de ataques por segundo) o **Riqueza** (+50 % de oro por baja). Cada uno solo puede usarse una vez por ciclo de tres elecciones; las usadas se ven marcadas «Usada en este ciclo». El panel muestra el poder activo y hasta qué oleada dura, y se conserva al recargar o reintentar.
- Detalle, tabla de antes y después y mediciones en `docs/BALANCE.md`.

## Estrategias: dos distribuciones de torres con un clic

- Botón **Estrategias** bajo «Enviar siguiente oleada». Al abrirlo hay dos espacios: **Guardar distribución actual** recuerda en qué casilla está cada torre. Una vez guardadas, sus nombres (por ejemplo «1 · Antiaérea» y «2 · Terrestre») quedan como botones: pulsar uno recoloca todas las torres implicadas a la vez y gratis, igual que al arrastrarlas, también con el tablero lleno.
- Se guarda **qué torre** va en cada casilla, no el tipo: si mejoras o especializas una torre o le cambias el apuntado después de guardar, esa misma torre ocupa su sitio en las dos distribuciones tal como esté ahora.
- **Renombrar** y **Actualizar** (con confirmación) son acciones aparte dentro del panel. Si mueves una torre a mano aparece «Distribución modificada» y las dos estrategias se conservan hasta que actualices una.
- Las torres vendidas se omiten y las construidas después se quedan donde están. Si una torre nueva ocupa un destino, no se mueve nada: la casilla se señala en rojo y el aviso dice cuál es.
- Solo se pueden guardar y aplicar entre oleadas. Se guardan con la partida de cada mapa; las partidas anteriores abren con los dos espacios vacíos.
- Escribir en un campo de texto ya no dispara los atajos del juego (teclas 1–8, F).

## Arietes y jefes reequilibrados

- **Los jefes quitan 3 de integridad** si alcanzan el portón (antes 2). El aviso previo a la oleada lo dice, nombra al jefe y explica cómo prepararse; la guía (tecla G) también.
- **Los jefes llegan a amenazar el portón.** Su vida crece ahora al ritmo de la tropa (antes en línea recta: caían a mitad de camino desde la oleada 10), el dragón joven pasa de 880 a 1900 de vida base y el empuje del cañón solo mueve la mitad al gigante y al Señor de la Guerra.
- **Dragón joven: batida.** Al 40 % del vuelo se queda casi quieto batiendo las alas 1,5 s (anillo azul y tres aletazos) y después vuela al doble de velocidad 2 s. Los arpones rinden si cubren ese punto.
- **Gigante: embestida.** A mitad de camino se afianza 1,5 s (anillo de polvo y dos pisotones) y después avanza 4 s sin que lo frenen campanas ni cañones.
- **Arietes más llevaderos:** vida 620 → 540, armadura 35 % → 25 % y como máximo 6 por oleada (antes 10). Siguen siendo lentos, inmunes al empuje y a la lentitud, y quitan 1.
- Mediciones, tabla de valores y casos concretos en `docs/BALANCE.md`, sección «Arietes y jefes».

## El Señor de la Guerra alza el estandarte

- El jefe ya no acelera a quien tenga cerca todo el tiempo. Ahora, unos 4 s después de entrar y luego cada 8 s, **se detiene y alza el estandarte** durante 1,6 s: un anillo dorado marca su alcance y otro se cierra sobre él como cuenta atrás, con un toque de cuerno. Al terminar, **la escolta que esté dentro del anillo carga un 60 % más rápido durante 4 s** (brillo dorado y galones de velocidad).
- El aviso da tiempo a reaccionar: frenar la escolta con un campanario, eliminarla o empujarla fuera del anillo. Si no queda nadie a su alcance, no alza el estandarte.
- Ahora trae **escolta propia**: de 4 a 10 soldados con escudo que salen justo tras él. Antes su tropa se le adelantaba y casi nunca aprovechaba el efecto.
- El panel avisa del estandarte y de la carga, y la guía (tecla G) explica cómo responder.
## Cobertura al construir o mover

La vista previa recorta los caminos terrestres y las rutas de vuelo al alcance efectivo de cada torre. Al mover una torre conserva su nivel, especialización y bonificaciones, incluso si se arrastra sobre otra para intercambiarlas.

## Resumen de fugas

Al cerrar cada oleada se muestran las fugas por entrada y tipo de enemigo, o «Defensa intacta». Las rutas afectadas se resaltan dos segundos, con línea discontinua para los voladores. El resumen también aparece en la derrota y se guarda entre oleadas.

## Dirección de sonido «guardia de frontera»

Se rehízo el audio siguiendo un encargo de diseño de sonido (resumen y estado en `docs/AUDIO.md`).

- **Música:** suite de 32 compases en re dórico, 4/4 y 88 BPM, con el motivo del castillo re–la–sol–mi. Laúd de cuerdas de tripa, flauta en registro medio y viola grave. Las capas de oleada, presión alta y jefe entran y salen sin cortar la melodía; cada familia de oleada (lobos, escudos, aérea, asedio) y cada jefe añade su variación. El tempo no cambia con la velocidad del juego. Al perder: silencio, la viola retoma el motivo, responde el laúd y todo se apaga.
- **Torres:** cada una tiene su firma, con lanzamiento e impacto separados y tres variantes. Suenan distinto la bombarda y la culebrina, el racimo de la catapulta, el virote que perfora un escudo, el proyectil que un escudo detiene y el golpe contra un ariete.
- **Enemigos:** señales de grupo (pisadas, patas, galope, alas, rueda del ariete) según quién esté en el campo, ráfaga de alas al entrar una bandada y voces tácticas: el monje al curar, la torre que un zapador deja muda y su recuperación, y la entrada de cada jefe.
- **Decisiones:** sonidos propios para seleccionar, construir, mover, mejorar, vender, reforzar y enviar la oleada (el cuerno recibe la respuesta de un graznido o de la manada).
- **Mezcla por prioridad:** el golpe en el portón abre un hueco breve en la música y la artillería; la Ira del Rey tiene cetro, vacío, onda de bronce e impacto colectivo. Ambiente de viento, bandera y agua durante la preparación.
- **Corregido:** un fallo que colaba chasquidos fuertes al azar en sonidos programados con retraso, y clics de volumen errático.
- El botón de música vuelve a ser «Música: sí/no».

## Efectos sin «sonido de liga» y segundo estilo de música

- Los disparos, impactos y voces de enemigos ya no usan tonos que bajan de afinación (sonaban a elástico): ahora son chasquidos, golpes y silbidos hechos con ruido filtrado.
- **Dos estilos de música**, que se cambian con el botón «Música»: **balada** (nueva, por defecto: compás de 3/4, arpa, salterio a octavas y coro suave) y **trovador** (la anterior: laúd, flauta y cuerdas). La tercera pulsación la apaga. La elección se recuerda.

## Música y sonidos mejorados

- **Música:** el laúd ahora suena a cuerda pulsada de verdad (síntesis Karplus-Strong), con bajo en el primer tiempo y arpegios que varían. Se suman cuerdas suaves que sostienen el acorde, la flauta entra con soplo y toca frases de pregunta y respuesta que terminan en notas del acorde, y en combate hay pandero además del tambor. Reverberación de sala de piedra más natural e instrumentos repartidos en estéreo.
- **Armas:** cada disparo tiene varias capas y cambia un poco de tono cada vez, para que no suene repetido.
- **Impactos:** cada proyectil suena al llegar, del lado donde está el enemigo: golpe seco de flecha, choque de piedra con escombros, virote contra metal, explosión de cañón, cristal roto y llamarada del caldero, gran impacto del trabuquete y choque metálico del arpón.
- **Enemigos:** cada tipo tiene su sonido al caer (quejido, aullido de lobo, relincho, graznido, madera que se parte en el ariete, petardo del zapador…). Los jefes anuncian su llegada: rugido del dragón, pisadas del gigante y cuerno de guerra del señor de la guerra. Si la oleada trae muchos lobos, se oye un aullido al empezar.
- Sonidos nuevos para enemigos que alcanzan el portón (golpe y campana de alarma) y para la derrota.

## Tres mapas e intercambio de torres

- **Tres mapas a elegir** al abrir el juego, con miniatura, dificultad, récord y aviso de partida guardada:
  - **Valle del molino (fácil):** los dos senderos se juntan pronto en un camino largo y sinuoso.
  - **Paso del castillo (normal):** el mapa original.
  - **Tres pasos de la cumbre (difícil):** tres entradas y caminos cortos; por el tercer paso entra un grupo extra de enemigos. Se empieza con 300 de oro.
- Cada mapa tiene su propia partida guardada y su propio récord. El botón **Cambiar de mapa** vuelve al selector sin perder el progreso. La partida y el récord anteriores siguen en Paso del castillo.
- **Castillo nuevo:** el portón ahora es un castillo con dos torreones de tejado rojo, muralla almenada, torre del homenaje con estandarte y portón con rastrillo.
- **El rey:** está de pie frente al castillo, respira, parpadea y mueve la capa. Durante la oleada levanta el cetro; al ganar cada oleada salta con los brazos en alto entre confeti y suena una fanfarria corta; si la base cae, baja los brazos.
- **Agua animada:** las ondas se desplazan y los destellos parpadean. Con «Efectos: reducidos» el agua y el rey quedan quietos.
- **Agua nueva:** las casillas de agua vecinas se funden en estanques azules con orilla de arena, ondas, destellos, nenúfares y juncos.
- **Intercambiar torres:** durante la preparación, arrastra una torre sobre otra para intercambiarlas sin coste. Antes solo se podía mover a una casilla libre.

## Cambiar de estrategia cuesta menos

- **Aviso de preparación:** antes de cada oleada, el panel avisa si viene una oleada aérea y tienes pocos arpones, o muchos enemigos con armadura y pocas ballestas o cañones, con el número que conviene tener.
- **Vender devuelve el 85 %** de lo invertido (antes 70 %).
- **El nivel 4 se encarece menos:** 3 × precio base + 25 de oro por cada torre que ya está en nivel 4 (antes + 65). Parámetros `SELL_REFUND` y `ELITE_STEP` en `game.js`.

## Más bendiciones y oro creciente

- Tres bendiciones nuevas, además de las tres que había: **Acero templado** (todas las torres +6 % de daño), **Manos diestras** (todas las torres disparan 4 % más rápido) y **Albañiles del rey** (recupera 2 de integridad). Todas se acumulan sin límite.
- Desde la oleada 31, cada oleada da un 5 % más de oro por enemigo derrotado, acumulable (+5 % en la 31, +50 % en la 40, +100 % en la 50). El panel muestra el porcentaje actual. Parámetros en `LATE_GOLD` y `BLESSING` (`game.js`).

## Reintentar la oleada perdida y repositorio público

- Perder ya no borra la partida. La pantalla de derrota ofrece **Reintentar la oleada N**, que vuelve al inicio de esa oleada con las mismas torres, oro, integridad y bendiciones, o **Nueva partida**. Si cierras el juego tras perder, al volver puedes continuar desde esa misma oleada.
- Los enemigos se dibujan por encima de charcos de fuego, ondas de impacto y partículas; los proyectiles, rayos y números de daño van sobre ellos y las barras de vida al final.
- Proyecto preparado para publicarse: `README.md` para visitantes, licencia MIT, `.gitignore` y captura del juego.

## Guía, Ira del Rey renovada y ajustes

- **Guía del bastión** (botón 📖 Guía o tecla G): fichas de cada enemigo con sus rasgos, las torres que mejor le funcionan y las poco eficaces, y fichas de cada torre con sus números, contra quién es fuerte o débil y sus especializaciones. Si hay una oleada en curso, se pausa mientras lees.
- **Ira del Rey**: ahora aniquila a todo enemigo que tenga la mitad de su vida o menos, y al resto le quita la mitad de la vida que le queda. Los que aún no han salido aparecen con la mitad. Los monjes no pueden curar por encima de lo que dejó el rayo.
- La Ira se ve mucho más: rayos dorados sobre cada enemigo, estallido en los aniquilados, destello, temblor del tablero y el rótulo «IRA DEL REY» con el número de enemigos aniquilados.
- Los rombos de nivel de las torres son más grandes y brillantes, con borde oscuro.
- Las barras de vida se dibujan al final, por encima de proyectiles, explosiones y rayos, con borde más grueso, fondo rojo para la vida perdida y color según lo que queda (amarillo, naranja con la mitad o menos, rojo con un cuarto o menos).
- La campana del campanario suena mucho más bajo, más corta y con más espacio entre toques.
- El lobo y el jinete se redibujaron de perfil (antes, vistos desde arriba, parecían ratones): el lobo con hocico largo, orejas en punta y cola espesa; el jinete con caballo al galope, yelmo, escudo y lanza con banderín. Se voltean según caminen a la izquierda o a la derecha.

## Música y efectos de sonido

- Música de fondo medieval tranquila, generada en el momento (nunca se repite igual): bordón grave, laúd en arpegios y flauta con motivos en re dórico, con eco de sala de piedra.
- La música cambia con la partida: calma entre oleadas, laúd más activo y tambor suave durante la oleada, y un golpe grave extra mientras hay un jefe. Al perder se apaga.
- Cada torre tiene su sonido: cuerda de arco (vigía), crujido y golpe (catapulta), cuerda tensa (ballesta), campana (campanario), estampido (cañón), siseo (caldero), zumbido y golpe profundo (trebuchet) y cadena metálica (arpón). Se oyen a la izquierda o a la derecha según la columna.
- Sonidos nuevos para construir (martillo), mejorar, vender (monedas), reforzar, bendición (arpa), Ira del Rey (trueno y coro), llegada y caída de jefes (cuerno y tambores) y enemigos derrotados.
- Botón **Música: sí/no**. Volumen, silencio y música se recuerdan entre partidas (`bastion.audio`). El audio se pausa al cambiar de pestaña.
- Límite de 28 voces simultáneas y espaciado por tipo de torre, para que con muchas torres no se sature.

## Ira del Rey más accesible

- La Ira del Rey cuesta ahora 200 de oro en la oleada 20 y sube un 4 % por oleada (296 en la 30, 360 en la 35, 438 en la 40). Antes costaba 400 y subía un 10 % por oleada, unos 1670 en la 35.

## Pruebas reales y ajustes de interfaz

- El tablero vuelve a resolución 2×. Solo baja a 1,5× si durante una oleada la media cae de 45 FPS dos tramos seguidos de 3 s, y lo avisa.
- Las torres aún bloqueadas se ven en gris en la tienda con "Oleada N".
- Al pasar el ratón por el tablero se marcan las casillas donde se puede construir.
- Con integridad 2 o menos, el marcador se pone rojo y "Reforzar la base" parpadea si alcanza el oro.
- Los comandos de desarrollo explican por qué no se puede construir (camino, casilla ocupada, oleada de desbloqueo, oro).

## Menú de torre y bendiciones

- Al hacer clic o clic derecho en una torre aparece un menú flotante junto a ella con su dibujo, nivel, mejorar, especialización, objetivo y venta (con el oro que recuperas). Se cierra con clic fuera, ✕ o `Esc`.
- Las bendiciones son ahora un panel sobre el tablero con tres tarjetas ilustradas (Fuerza de asedio, Botín de guerra, Campanas lejanas) y un contador de cuántas veces elegiste cada una.

## Arte nuevo de torres y enemigos

- Todas las torres y enemigos se redibujaron con siluetas propias, contorno oscuro y una paleta común (piedra, madera, hierro, oro). Las torres giran hacia su objetivo y muestran el nivel con rombos dorados y un anillo dorado en el nivel 4.
- Los enemigos miran hacia donde caminan y se animan: pies que alternan, patas del lobo y del caballo, alas del cuervo y del dragón, orbe del monje y mecha del zapador. Los jefes son más grandes y tienen barra de vida roja.
- El ariete ahora es un ariete cubierto con cabeza de hierro y soldados empujando, en vez de parecer una carreta.
- Los iconos de la tienda usan el mismo dibujo que la torre en el mapa.
- El tablero se dibuja a 1,5× de resolución (1296 × 864, 1,5×) para que se vea nítido en pantallas grandes. La base fija de cada torre se guarda como imagen para no perder rendimiento.
- Nueva galería: `index.html?gallery=1`.
- `servidor.bat` / `servidor.ps1`: servidor local sin instalar nada (http://localhost:8000).

## Disparos e impactos visibles

- Nuevo `effects.js`. Cada torre dispara un proyectil propio con su color: flecha con pluma roja (vigía), piedra en arco con sombra (catapulta), virote cian (ballesta), bala con humo y explosión naranja (cañón), frasco en llamas que deja un charco de fuego (caldero), roca grande (trabuquete) y arpón con cuerda (antiaéreo). El campanario emite un pulso violeta.
- Impactos con anillo y partículas, destello blanco en el enemigo golpeado, números de daño, brillo naranja mientras arde y estallido al morir.
- Botón **Efectos: completos / reducidos**.
- Los efectos no tocan la simulación: las referencias de `BALANCE.md` siguen siendo 42 y 40.
- Nueva prueba `tests/e2e/performance.spec.cjs`: 56 torres, oleada 30, ×3, percentil 1 ≥ 30 FPS.

## Guardar y continuar · barra de torres

- Autoguardado en `localStorage` (`bastion.partida.v<BALANCE_VERSION>`) durante cada preparación: oro, semilla, oleada, integridad, refuerzos, bendiciones y torres con nivel, rama, objetivo e inversión. Al abrir aparece **Continuar / Nueva partida**. Guardados corruptos o de otra versión se ignoran. Perder borra el guardado.
- **Reiniciar partida** pide confirmación con un segundo clic si hay progreso.
- Las torres pasaron a una barra horizontal bajo el mapa, y el mapa es más grande. Sin scroll a 1366×768, 1536×740 y 1920×1080.
- API de desarrollo: `setGold(n)` y `getSave()`.

## Solo modo infinito e Ira del Rey

- Se eliminó la campaña: mapas, estrellas, desbloqueos y selector. `levels.js` contiene solo la Guardia infinita.
- Nuevo poder **Ira del Rey**: desde la oleada 20 reduce a la mitad la vida de todos los enemigos de la oleada, jefes incluidos. Una vez por oleada. Cuesta 400 en la 20 y un 10 % más por oleada. Parámetros en `WRATH` (`game.js`).
- El récord se guarda con la versión de balance (`BALANCE_VERSION`), así que el récord antiguo de 60 oleadas ya no cuenta.
- **Reforzar la base** muestra «Integridad máxima» al llegar a 7.
- Pruebas reescritas para un solo modo. `tests/campaign.test.cjs` conserva el nombre pero ya no prueba la campaña.

## Guardia infinita · variedad de defensas

- Ocho torres por etapas, cuatro prioridades de objetivo, especializaciones en nivel 3 y nivel 4.
- Cuatro temas con semilla y vista previa por entrada. Cuervos, monjes, zapadores, arietes y rotación de tres jefes.
- Precio creciente por copia, venta al 70 %, bendiciones por jefe y refuerzo de integridad hasta siete en infinito.
- Se ajustó el oro inicial de la campaña y se sustituyó el plan fijo del infinito por tres estrategias con compras durante toda la partida. Los resultados por semilla están en `BALANCE.md`.

## HUD y medición de rendimiento

- Barra compacta y fija con recursos y oleada, mapas ocultos durante la partida y torres en dos columnas con saldo previsto.
- La derrota del infinito muestra las oleadas defendidas y el récord.
- QA comprueba visibilidad a 1366 × 768 y 1920 × 1080, descarta 30 fotogramas iniciales y exige un percentil 1 de al menos 30 FPS.

## Iteración de pruebas y balance

- Se alinearon las instrucciones con la estructura real y se creó la documentación de diseño, balance y decisiones. El plan se trasladó a `docs/ROADMAP.md`.
- La API de desarrollo permite cargar infinito, y las pruebas headless cubren también ese modo y el panel de resultado. La simulación rechaza compras y mejoras que no se puedan realizar.
- El jefe resta hasta dos puntos de integridad y el resultado muestra opciones para reintentar o volver a los mapas.
- El infinito incorpora oleadas de respiro, escalado gradual y recompensa adicional por jefe. Se incorporó una estrategia fija a las pruebas automáticas.
- Se añadieron cañón y caldero de aceite con mejoras, empuje y quemadura.

## Estado inicial de esta iteración

- Campaña de cinco mapas, progreso y estrellas locales, y modo infinito desbloqueable.
- Pruebas automatizadas de campaña en Edge headless y simulación con Vitest.
- Documentación reorganizada bajo `docs/` y decisión de conservar el arranque local sin servidor.
