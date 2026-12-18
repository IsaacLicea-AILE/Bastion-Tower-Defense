# Balance de Bastión

## Comparación en infinito

Cada cifra indica la oleada de derrota. En la 60 se han defendido 59 completas. Los tres planes empiezan con 245 de oro y 5 de integridad. Actúan durante la preparación, con las mismas oleadas para cada semilla.

| Estrategia | Semilla 42 | Semilla 17 |
|---|---:|---:|
| Solo cañones desde su desbloqueo | 13 | 11 |
| Mixta con mejoras | 60 | 54 |
| Gasta todo, acción más barata primero | 6 | 4 |

Una prueba aislada llena las 56 casillas con cañones de nivel 4, alternando bombarda y culebrina. También cae en el ataque aéreo de la oleada 13 con semilla 42.

La defensa de cañones comparte la apertura mixta hasta la 9. Al preparar la 10 vende toda la apertura al precio normal y solo construye y mejora cañones. Así se evalúa una defensa que sí ha podido comprar su torre. La mixta abre con vigías y catapultas, añade ballestas, campanario y arpón, y después reparte construcciones y mejoras. «Gasta todo» elige la construcción o mejora asequible más barata en cada compra, incluso si ya tiene muchas torres de ese tipo. Las tres eligen botín tras los jefes y refuerzan si queda oro.

La mixta llegó 47 y 43 oleadas más lejos que los cañones. Terminó con 56 torres y 38 534 o 14 803 de oro (el bot ya no tiene en qué gastarlo salvo en reforzar la base). Al elegir bendición toma «Botín de guerra» hasta su tope y después «Acero templado»; desde la 55 elige los poderes de Mordor en orden Furia, Cadencia, Riqueza. Las mediciones se hicieron hasta la derrota con límite de 80. La prueba de regresión usa 35 para comprobar la derrota de los cañones antes de la 20, la defensa completa de la 30 y una ventaja de al menos 10. Las referencias están en `tests/endless-plan.cjs`. Para reproducir una medición larga:

```powershell
node -e "console.log(require('./tests/endless-plan.cjs')('mixed',42,80).at(-1))"
```

## Economía y torres

La tienda muestra el precio de la siguiente copia, redondeado hacia arriba a partir de `precio base × 1,12 ^ copias en el tablero`. Las primeras tres vigías cuestan 35, 40 y 44. Mover es gratis. Vender recupera el 70 % redondeado del importe real de compra y mejoras. Al vender baja el precio de la siguiente copia.

| Torre | Oleada de apertura en infinito | Precio base | Especializaciones de nivel 3 |
|---|---:|---:|---|
| Vigía | 1 | 35 | +0,8 alcance o −25 % intervalo |
| Catapulta | 1 | 55 | Área de radio 1,8 o +45 % daño |
| Ballesta | 3 | 65 | +45 % daño o −25 % intervalo |
| Campanario | 6 | 60 | +1 alcance o +14 puntos de ralentización |
| Arpón antiaéreo | 8 | 85 | +55 % daño o −30 % intervalo |
| Cañón | 10 | 90 | Bombarda de área 0,95 o culebrina con −30 % intervalo |
| Caldero | 14 | 75 | Quemadura de 6 segundos o área 1,25 |
| Trabuquete | 18 | 170 | +50 % daño o área 1,9 |

El arpón causa 100 de daño cada 1,15 s a 4,4 casillas y solo alcanza voladores. El trabuquete causa 275 cada 4,5 s con alcance 7 y área 1,15 sobre tierra. Vigía y ballesta alcanzan ambos tipos de enemigo. El campanario ralentiza en área y añade cuatro puntos porcentuales de lentitud a su objetivo prioritario. «Más fuerte» y «Más débil» comparan la vida actual. «Primero» y «Último» comparan la distancia restante hasta la base.

Cada nivel añade 32 % del daño base, 0,16 casillas de alcance y reduce el intervalo en 8 % del original. El campanario gana cuatro puntos de lentitud por nivel. La especialización es gratuita y permanente para esa torre. El nivel 4 exige elegirla primero. Las mejoras cuestan el precio base multiplicado por `0,65 + 0,25 × nivel actual`, redondeado hacia arriba. En infinito la cuarta cuesta tres veces el precio base más 65 por cada torre de nivel 4 presente. Reforzar durante la preparación cuesta 80 la primera vez y 60 más cada vez, y restaura un punto hasta 7.

## Oleadas, enemigos y bendiciones

Las dos primeras oleadas presentan lobos y escudos. Después, cada bloque de cuatro reparte lobos, escudos, vuelo y asedio según la semilla. La entrada principal alterna. Las dos rutas y la escolta tienen conteos visibles. Con `i = oleada − 1`, los enemigos comunes multiplican su vida por `1 + 0,11 × i + 0,025 × max(0, i − 19)²`. La presión aumenta después de la 20.

- Los cuervos vuelan directamente a la puerta. Catapultas, cañones, calderos y trabuquetes solo alcanzan tierra, también en sus impactos de área.
- El monje cura 14 de vida por segundo a cada aliado vivo a 1,8 casillas. El objetivo «Más débil» puede ayudar a eliminarlo cuando marcha junto a escudos o arietes.
- Al morir, el zapador detiene cinco segundos la torre más cercana, incluida el aura de un campanario. El ariete tiene 540 de vida base y 25 % de armadura, resiste empuje y ralentización, quita 1 de integridad y llega en grupos de 6 como máximo (ver «Arietes y jefes»).
- Cada cinco oleadas rota el jefe entre señor de la guerra, dragón joven y gigante. El señor acelera su escolta, el dragón vuela y resiste todo el fuego, y el gigante tiene 2250 de vida base. El primer jefe usa 80 % de vida y la escala crece cada vez más deprisa (ver «Arietes y jefes»). Un jefe que escapa quita tres puntos.
- Derrotar al jefe concede 75 de oro además de su recompensa. Al acabar la oleada se elige una bendición del Rey (ver «Bendiciones del Rey»). Los bonos se suman entre elecciones y se reinician con la partida. El premio fijo de 75 queda fuera del multiplicador de botín.

## Bendiciones del Rey y oro tardío

Cada jefe derrotado da una bendición para el resto de la partida. Sus valores están en una sola tabla, `BLESSINGS` en `game.js`: de ella salen el efecto real (`blessingBonus`, `damageFactor`, `burnFactor`, `attackRate`, `goldFactor`), el texto de la pantalla de elección y la pestaña «Bendiciones» de la guía.

| Bendición | Antes | Ahora | En una partida larga (14 jefes eligiendo siempre la misma) |
|---|---|---|---|
| Fuerza de asedio (catapultas) | +15 % de daño | **+30 %** de daño, sin tope | ×3,1 → ×5,2 de daño de catapulta |
| Acero templado (todas las torres) | +6 % de daño; no afectaba a la quemadura | **+10 %** de daño, también la quemadura, sin tope | ×1,84 → ×2,4 |
| Manos diestras (todas las torres) | −4 % de intervalo, multiplicativo y sin tope | **+8 % de ataques por segundo**, aditivo, cuenta hasta 6 veces | ×1,77 → ×1,48 (tope) |
| Botín de guerra | +20 % de oro por baja, sin tope | **+30 %**, cuenta hasta 5 veces | ×3,8 → ×2,5 (tope) |
| Campanas lejanas (campanarios) | +0,4 de alcance, sin tope | **+0,5**, cuenta hasta 4 veces | +5,6 → +2,0 casillas (tope) |
| Albañiles del rey | +2 de integridad | **+3** de integridad (lo que quita un jefe) | Sin acumulación |

Criterios: cada elección rinde más que antes en las primeras tomas, la mejora especializada (catapultas +30 %) da el triple a su torre que la general (+10 %), y lo que se disparaba en partidas largas tiene tope. El oro sin tope acababa en ×3,8 además del oro tardío, y el bot lo convertía en integridad cada oleada; la cadencia multiplicativa crecía cada vez más deprisa; el alcance de los campanarios llegaba a cubrir el mapa. Una partida guardada con más elecciones de las que ahora cuentan conserva su contador, pero el efecto se queda en el tope. Al llegar al tope, la tarjeta se muestra desactivada con «máximo».

Efecto medido con el bot mixto (semillas 42 y 17): cae en las oleadas 60 y 54 (antes 45 y 40). Unas diez oleadas de esa diferencia se deben a que el bot ahora reparte sus elecciones (cinco de oro y después daño) en lugar de tomar siempre oro; con los valores anteriores y ese mismo reparto llegaba a la 56 y la 50. Antes de la 55 el objetivo de balance se mantiene: solo cañones cae en la 13 y la 11, y la mixta supera la 30 con más de 10 oleadas de ventaja.

## Reserva

Ocho casillas fuera del mapa (`RESERVE_SLOTS` en `game.js`). Una torre en la reserva no dispara, no frena y no puede ser inutilizada por zapadores; conserva nivel, especialización, apuntado e inversión.

- Cuenta para el precio de la siguiente copia de su tipo (+12 %) y para el recargo del nivel 4: es oro inmovilizado, no una ventaja gratuita.
- Solo se puede mover, construir, mejorar o vender en la reserva durante la preparación. Mover entre tablero y reserva es gratis.
- Las estrategias guardan la casilla de cada torre, sea del tablero o de la reserva, y las alternan a la vez.
- Al aplicar una estrategia, las torres que no conoce (construidas después de guardarla) se quedan donde están, salvo que ocupen la casilla de una torre guardada: entonces pasan a la primera casilla libre de la reserva o, si está llena, del tablero. Siempre hay hueco, porque la torre que entra deja libre su casilla anterior, así que aplicar una estrategia no puede fallar por falta de sitio.
- El tope de 8 impide guardar un segundo ejército completo: el tablero tiene 53 o 56 casillas según el mapa.
- No está medido con el bot, que no usa la reserva: sus cifras (cañones 13 y 11, mixta 60 y 54) no cambian. El efecto real de poder adaptar la defensa a cada oleada depende de partidas reales.

## Torre de Mordor

Bendición temporal de la fortaleza (`MORDOR` en `game.js`), adicional a las del Rey. En la preparación de la oleada 55 y después cada 5 oleadas se elige un poder que dura esas 5 oleadas; no se puede enviar la oleada sin elegir.

| Poder | Efecto | Cómo se aplica |
|---|---|---|
| Furia | +15 % de daño | Multiplica una vez el daño vigente de impacto y área (`damageFactor`) y el de quemadura (`burnFactor`) |
| Cadencia | +15 % de ataques por segundo | El intervalo vigente se divide entre 1,15 (`attackRate`); no afecta a los campanarios, que no disparan |
| Riqueza | +50 % de oro por baja | Multiplica una vez la recompensa vigente (`goldFactor`), también la del jefe; su premio fijo de 75 no cambia |

- Cada poder solo puede elegirse una vez por ciclo de tres elecciones (`state.mordor.used`); en la tercera queda uno y la pantalla lo explica; en la cuarta empieza un ciclo nuevo. El orden lo decide el jugador.
- El estado (`power`, `until`, `used`, `chosenAt`) se guarda con la partida: recargar, reintentar una oleada, mover torres o cambiar de estrategia no lo altera. Al terminar la última oleada cubierta solo desaparece el multiplicador temporal.
- Las partidas anteriores empiezan sin poder ni elecciones: si ya pasaron la 55, la primera elección llega en la siguiente preparación múltiplo de cinco, sin efecto retroactivo.
- No se midió con el bot más allá de la oleada 60, donde cae: el efecto en las oleadas 60–90 está pendiente de partidas reales.

Desde la oleada 31 el oro por baja se multiplica por `1 + 0,05 × (oleada − 30)` (`LATE_GOLD`). Se añadió a petición del usuario porque el oro no escalaba mientras la vida enemiga sí. Con el mapa lleno de torres de nivel 4 la defensa caía entre las oleadas 45 y 90 según la mezcla y el uso de la Ira (medido antes de este cambio); falta medir el efecto con partidas reales.

## Estandarte del Señor de la Guerra

Parámetros en `ENEMIES.commander.maneuver`: alcance 2,2 casillas, +60 % de velocidad, 1,6 s de aviso (el jefe no avanza), 4 s de carga, primer estandarte a los 4 s de entrar y 8 s entre el fin de una carga y el siguiente aviso. Sustituye al aura fija de +23 %. La carga se aplica a los enemigos que no son jefes dentro del alcance en el instante en que termina el aviso, y se multiplica con la lentitud de los campanarios. La escolta son `4 + min(6, ⌊índice / 10⌋)` soldados con escudo. Con el bot mixto el resultado no cambia de forma apreciable (oleadas 42 y 44 con las semillas 42 y 17; antes 44 y 40).

## Arietes y jefes

Objetivo: que el ariete siga siendo una amenaza de asedio y que la llegada de un jefe sea el momento de mayor tensión de la oleada.

**Diagnóstico (antes del cambio, bot mixto, semillas 42 y 17).** Ningún jefe escapó en ninguna partida: caían entre el 16 % y el 62 % del camino a partir de la oleada 10, porque su vida crecía en línea recta (×4,4 en la oleada 50) mientras la tropa crecía con el cuadrado (×29), y porque el empuje de los cañones retenía en el sitio a los jefes de tierra. Los arietes, en cambio, causaron 8 y 7 de las 9 y 8 fugas: llegaban 10 a la vez con la vida de tropa.

| Valor | Antes | Ahora |
|---|---|---|
| Ariete: vida base / armadura | 620 / 35 % | 540 / 25 % |
| Ariete: máximo por oleada (`ESCORT_MAX.ram`) | 10 | 6 |
| Ariete: integridad que quita, inmune a empuje y lentitud | 1, sí | 1, sí (sin cambios) |
| Jefe: integridad que quita (`BOSS_LIVES`) | 2 | 3 |
| Jefe: escala de vida en las oleadas 5 / 10 / 20 / 30 / 40 / 50 (`BOSS_HEALTH`) | ×0,8 / 1,2 / 2,0 / 2,8 / 3,6 / 4,4 | ×0,8 / 1,8 / 5,0 / 10,8 / 20,2 / 33,2 |
| Dragón joven: vida base | 880 | 1900 |
| Gigante y Señor de la Guerra: empuje del cañón (`pushResist`) | completo | la mitad |

La escala es `0,8 + 0,16·n + 0,008·n² + 0,01·max(0, i − 19)²`, con `i` el índice de oleada y `n = i − 4`.

**Maniobras** (`ENEMIES.*.maneuver`, función `bossManeuvers`): todas tienen un aviso visible y sonoro antes del efecto.

- Señor de la Guerra (`rally`): sin cambios, ver la sección siguiente.
- Dragón joven (`gust`): al 40 % del vuelo bate las alas casi quieto (10 % de velocidad) durante 1,5 s y después vuela a ×2,2 durante 2 s. Respuesta: arpones que cubran ese punto.
- Gigante (`brace`): al 50 % del camino se afianza parado 1,5 s y después avanza 4 s inmune a la lentitud y al empuje. Respuesta: frenarlo y castigarlo antes de la mitad, y daño puro para el tramo de la embestida.

**Misma semilla, mismas torres y mismas posiciones.** Se tomó la defensa del bot justo antes de cada oleada con las reglas anteriores y se jugó esa oleada con ambas versiones (`avance` = punto más lejano que alcanzó el jefe; integridad perdida entre paréntesis).

| Oleada (semilla 42) | Antes | Ahora |
|---|---|---|
| 5 · Señor de la Guerra | 93 %, cae | 93 %, cae |
| 10 · Dragón joven | 56 %, cae | 80 %, cae |
| 15 · Gigante | 57 %, cae | 77 %, cae |
| 20 · Señor de la Guerra | 51 %, cae | 65 %, cae |
| 25 · Dragón joven | 34 %, cae | 80 %, cae |
| 30 · Gigante | 42 %, cae | 70 %, cae |
| 35 · Señor de la Guerra | 20 %, cae | 64 %, cae |
| 40 · Dragón joven | 19 %, cae | escapa (−3) |
| 38 · Asedio | escapan 4 de 10 arietes (−4) | ninguno de 6; llegan al 75 % |
| 42 · Asedio | escapan 7 de 10 (−7) | escapa 1 de 6 (−1) |

Con la semilla 17 el resultado es equivalente (dragón de la 40: 16 % antes, escapa ahora; arietes de la 40: −5 antes, −1 ahora). En la partida completa del bot las fugas pasan de «arietes 8, jefes 0» a «arietes 3, jefes 2 (−6)» con la semilla 42, y de «arietes 7, jefes 0» a «arietes 1, jefes 1 (−3)» con la 17.

**Preparar la defensa importa.** Mismas torres, solo cambia lo indicado:

| Caso | Defensa tal cual | Defensa preparada |
|---|---|---|
| Dragón, oleada 40 (semilla 42) | Escapa: −3. Tres de los siete arpones están en el sur, lejos de su vuelo | Mover esos tres arpones junto al punto de la batida (intercambiándolos con otras torres): cae al 90 % |
| Gigante, oleada 45 (semilla 42) | Escapa: −3. Todo apunta a «Primero» y no hay campanarios en la entrada sur | Ballestas, cañones y trabuquetes en «Más fuerte»: cae al 88 %. Con dos campanarios movidos a la entrada sur, además: cae al 72 % |
| Señor de la Guerra, oleada 20 (semilla 42) | Con las ballestas y cañones cambiados por vigías (sin perforación): escapa, −3 | Con ballestas y cañones: cae al 65 % |

Balance general: solo cañones sigue cayendo en las oleadas 13 y 11; la mixta llega a la 45 y la 40 (antes 42 y 44).

## Ira del Rey y récord

Desde la oleada 20, y una vez por oleada: aniquila a los enemigos del tablero con la mitad de vida o menos, quita la mitad de la vida actual al resto y hace que los que aún no han salido aparezcan con la mitad, jefes incluidos. La vida máxima no cambia (la barra muestra la pérdida) y los monjes no curan por encima de lo que dejó la Ira. Coste: `200 × 1,04 ^ (oleada − 20)` redondeado (200 en la 20, 208 en la 21, 296 en la 30, 360 en la 35, 438 en la 40). Antes era `400 × 1,1 ^ (oleada − 20)` (unos 1670 en la 35); se abarató a petición del usuario porque resultaba inalcanzable. Los parámetros están en `WRATH` en `game.js`.

Medición con la estrategia mixta, límite 80, reservando oro para la Ira desde la 20 y usándola al empezar cada oleada: semilla 42 cae en la 38 (sin Ira, 42) y semilla 17 llega a la 44 (sin Ira, 40). El bot no decide cuándo conviene usarla, así que solo indica que el poder no domina ni es inútil. Esa medición es del coste anterior. Con el coste nuevo la Ira se puede usar en casi todas las oleadas avanzadas; queda pendiente medir cuánto alarga la partida y ajustarlo con partidas reales.

El récord se guarda en `bastion.infinito.v<BALANCE_VERSION>.oleadas`. Cambia `BALANCE_VERSION` en `game.js` cuando el balance cambie y quieras empezar de cero. La versión 3 ignora el récord antiguo (`bastion.infinito.oleadas`).

## Venta y nivel 4

Vender devuelve el 85 % (`SELL_REFUND`) y el nivel 4 cuesta `3 × base + 25 × torres ya en nivel 4` (`ELITE_STEP`; antes 65). Se cambió tras una partida real en la oleada 68 con las 56 casillas en nivel 4: no quedaba en qué gastar el oro y sustituir torres para una oleada aérea era inasequible. Con estos valores la estrategia mixta del bot llega a la oleada 44 (semilla 42) y 40 (semilla 17).

## Mapas

| Mapa | Dificultad | Oro inicial | Bot mixto (semillas 42 / 17) |
| --- | --- | ---: | --- |
| Valle del molino (`valle`) | Fácil | 245 | oleadas 57 / 58 |
| Paso del castillo (`infinito`) | Normal | 245 | oleadas 44 / 40 |
| Tres pasos de la cumbre (`cumbre`) | Difícil | 300 | oleadas 38 / 36 |

En mapas con una tercera ruta, `endlessWave` añade por ella un grupo igual al de flanco. Fuera del mapa original el bot no usa apertura fija: construye donde más camino queda a su alcance, así que las cifras entre mapas son orientativas. `node -e "require('./tests/endless-plan.cjs')('mixed', 42, 150, 'cumbre')"` repite la medición.
