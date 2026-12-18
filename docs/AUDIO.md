# Audio

Todo el sonido se sintetiza en `audio.js` con Web Audio. No hay archivos de audio ni material de terceros.

## Dirección

Una guardia medieval de frontera: madera, cuerda, cuero y bronce, a la escala de un castillo pequeño. La sensación de tamaño se reserva para los gigantes, el dragón y la Ira del Rey. Entre oleadas la música deja pensar; durante el ataque los efectos cuentan qué pasa: qué torre dispara, qué enemigo entra y cuándo golpean el portón.

## Música

Suite de 32 compases en re dórico, 4/4, 88 BPM (`SCORE`, `CHORD`). Motivo del castillo: re–la–sol–mi (laúd pregunta en el compás 1, la flauta responde tarde en el 2; la flauta lo toca entero en el 17). En los compases 25–32 calla la flauta y el laúd conversa en dos registros. El tempo no depende de la velocidad del juego.

| Capa | Cuándo | Instrumentos |
| --- | --- | --- |
| Preparación | Siempre | Laúd, flauta y viola grave sostenida |
| Oleada | Fase de combate | Tambor de marco, aro y una figura que pasa de las cuerdas al laúd; hueco al final de cada frase |
| Presión alta | 4 enemigos pasado el 60 % del camino o uno pasado el 85 % | Pulso subdividido, viola grave y segunda cuerda a contratiempo |
| Jefe | Jefe vivo, tras un compás despejado | Pulso pesado; tambor marcial (señor de la guerra), aire y cuerda ascendente (dragón) o maza (gigante) |
| Familia | Según la oleada | Lobos: subdivisiones de cuero; escudos: dos golpes apagados; aérea: figura ascendente; asedio: acento grave y silencio |

## Efectos

- **Torres** (`SHOTS`, `IMPACTS`): lanzamiento e impacto separados, tres variantes, paneo según la columna. Variantes de especialización: bombarda, culebrina, racimo y las dos del campanario.
- **Tropas** (`field`): señal de grupo cada tercio de segundo según los enemigos presentes; voces al caer en `DEATHS`.
- **Señales tácticas** (`CUES`): `heal`, `disable`, `recover`, `escape`, `flock`, `wrath`, `rally` (estandarte en alto), `charge` (la escolta carga), `gust` y `dash` (el dragón bate las alas y se lanza), `brace` y `stampede` (el gigante se afianza y embiste), y la entrada de jefes en `BOSS_ENTER`.
- **Mezcla:** seis buses por prioridad (alerta, habilidad, confirmación, arma, tropa, ambiente) con límite de voces propio. `escape` y `wrath` abren un hueco en música y armas (`duck`). El volumen relativo de cada sonido está en `TRIM`; se ajustó midiendo la salida.

`game.js` informa con `gameAudio.play(señal, opciones)` y `gameAudio.scene({ phase, boss, pressure, family, counts, water })`.

## Límites conocidos

- Son instrumentos sintetizados, no grabados: laúd, flauta y viola son aproximaciones.
- Las capas no existen como archivos de 32 compases ni hay entradas y finales separados; se generan en el momento.
- El nivel de la torre solo añade un cierre más firme desde el nivel 3. El resto de especializaciones no cambia el sonido.
- Los niveles y el orden de las señales se midieron con un analizador; nadie ha hecho aún la prueba de escucha con oído humano en mono y en altavoces de portátil.
