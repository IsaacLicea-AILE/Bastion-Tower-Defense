# Balance de Bastión

## Comparación en infinito

Cada cifra indica la oleada de derrota. En la 42 se han defendido 41 completas. Los tres planes empiezan con 245 de oro y 5 de integridad. Actúan durante la preparación, con las mismas oleadas para cada semilla.

| Estrategia | Semilla 42 | Semilla 17 |
|---|---:|---:|
| Solo cañones desde su desbloqueo | 13 | 11 |
| Mixta con mejoras | 42 | 40 |
| Gasta todo, acción más barata primero | 6 | 4 |

Una prueba aislada llena las 56 casillas con cañones de nivel 4, alternando bombarda y culebrina. También cae en el ataque aéreo de la oleada 13 con semilla 42.

La defensa de cañones comparte la apertura mixta hasta la 9. Al preparar la 10 vende toda la apertura al precio normal y solo construye y mejora cañones. Así se evalúa una defensa que sí ha podido comprar su torre. La mixta abre con vigías y catapultas, añade ballestas, campanario y arpón, y después reparte construcciones y mejoras. «Gasta todo» elige la construcción o mejora asequible más barata en cada compra, incluso si ya tiene muchas torres de ese tipo. Las tres eligen botín tras los jefes y refuerzan si queda oro.

En las dos semillas la mixta llegó 29 oleadas más lejos que los cañones. Terminó con 56 torres y 1830 o 1962 de oro. Las mediciones se hicieron hasta la derrota con límite de 80. La prueba de regresión usa 35 para comprobar la derrota de los cañones antes de la 20, la defensa completa de la 30 y una ventaja de al menos 10. Las referencias están en `tests/endless-plan.cjs`. Para reproducir una medición larga:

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
- Al morir, el zapador detiene cinco segundos la torre más cercana, incluida el aura de un campanario. El ariete tiene 620 de vida base, resiste empuje y ralentización.
- Cada cinco oleadas rota el jefe entre señor de la guerra, dragón joven y gigante. El señor acelera su escolta, el dragón vuela y resiste todo el fuego, y el gigante tiene 2250 de vida base. El primer jefe usa 80 % de vida, con 40 puntos porcentuales más por aparición. Un jefe que escapa quita dos puntos.
- Derrotar al jefe concede 75 de oro además de su recompensa. Al acabar la oleada se elige una bendición entre daño de catapultas (+15 %), oro por baja (+20 %) y alcance de campanarios (+0,4). Los bonos se suman entre elecciones y se reinician con la partida. El premio fijo de 75 queda fuera del multiplicador de botín.

## Bendiciones y oro tardío

Cada jefe derrotado da una bendición acumulable (`BLESSING` en `game.js`): catapultas +15 % de daño, +20 % de oro por baja, campanarios +0,4 de alcance, todas las torres +6 % de daño, todas las torres −4 % de intervalo (multiplicativo) o +2 de integridad (hasta el máximo).

Desde la oleada 31 el oro por baja se multiplica por `1 + 0,05 × (oleada − 30)` (`LATE_GOLD`). Se añadió a petición del usuario porque el oro no escalaba mientras la vida enemiga sí. Con el mapa lleno de torres de nivel 4 la defensa caía entre las oleadas 45 y 90 según la mezcla y el uso de la Ira (medido antes de este cambio); falta medir el efecto con partidas reales.

## Estandarte del Señor de la Guerra

Parámetros en `ENEMIES.commander.rally`: alcance 2,2 casillas, +60 % de velocidad, 1,6 s de aviso (el jefe no avanza), 4 s de carga, primer estandarte a los 4 s de entrar y 8 s entre el fin de una carga y el siguiente aviso. Sustituye al aura fija de +23 %. La carga se aplica a los enemigos que no son jefes dentro del alcance en el instante en que termina el aviso, y se multiplica con la lentitud de los campanarios. La escolta son `4 + min(6, ⌊índice / 10⌋)` soldados con escudo. Con el bot mixto el resultado no cambia de forma apreciable (oleadas 42 y 44 con las semillas 42 y 17; antes 44 y 40).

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
