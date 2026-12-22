# Mis Aperturas

Aprende tus aperturas de ajedrez en lecciones cortas: primero la idea y los planes, luego las
jugadas con su porqué, después de memoria, y la app te las vuelve a preguntar justo antes de que
las olvides.

**Úsala aquí: https://danestivoapps.github.io/mis-aperturas/**

En el móvil puedes instalarla: en Android (Chrome), menú ⋮ → «Instalar app»; en iPhone
(Safari), Compartir → «Añadir a pantalla de inicio».

**Sincronizar móvil y ordenador:** en Ajustes → «Sincronizar entre dispositivos», pega un token
de GitHub con permiso `gist` (el enlace ya lo deja preparado) en cada dispositivo. Los
repertorios y el progreso se guardan en un gist privado y se fusionan sin perder nada: gana la
versión más reciente de cada repertorio y el repaso más reciente de cada posición.

## Publicación

Cada vez que se suben cambios a la rama `main`, GitHub Actions pasa los tests, genera la web
y la publica en GitHub Pages (ver `.github/workflows/deploy.yml`).

## Arrancar

```bash
npm install
npm run dev
```

Abre http://localhost:5173.

Para generar la versión publicable (carpeta `dist/`, sirve en cualquier hosting estático):

```bash
npm run build
```

Tests automáticos (lógica del repertorio, PGN, repaso, partidas, revisión con motor…):

```bash
npm test
```

La versión publicada se puede **instalar** en el móvil o el ordenador ("Añadir a pantalla
de inicio") y funciona **sin conexión** después de la primera visita (las consultas a
Lichess y Chess.com sí necesitan internet).

## Qué hace

### Cómo enseña
Cada curso se divide en **lecciones de 5 jugadas nuevas como mucho**, ordenadas por importancia:
la línea principal, lo que más te jugarán y, al final, lo raro. Cada lección tiene estas etapas:

1. **Entender**: a dónde quieres llegar y los planes de la apertura, dibujados en el tablero; o la
   respuesta del rival que vas a aprender a contestar.
2. **Aprender**: juegas cada jugada nueva siguiendo la flecha, con su explicación.
3. **Recordar**: las mismas jugadas sin ayuda. Si fallas alguna, repites la línea.
4. **El plan** (al acabar la línea principal): dónde va cada pieza cuando se acaba la teoría.

Los **38 cursos tienen su idea, sus planes y un aviso** del error más típico (`src/plans.js`), revisados con
Stockfish. Al fallar, la app te da el motivo de la jugada buena y, con «¿Por qué no…?», Stockfish te
enseña qué pasa si juegas la tuya.

### Pantallas
- **Hoy**: tu sesión en un solo botón, que te lleva paso a paso por el repaso, una lección nueva y tres
  problemas de táctica. Debajo, tus aperturas con las lecciones que llevas.
- **Página de cada apertura**: la idea, los planes, todas sus lecciones y las formas de practicarla.
- **Biblioteca, Partidas, Progreso y Ajustes.** En el móvil, la navegación es una barra fija abajo y las
  pantallas de tablero ocupan toda la pantalla.

### Diseño: cristal líquido
Los tableros son lo único sólido; todo lo demás son piezas de vidrio que flotan encima. En Chrome, Edge y
Android el borde de cada pieza **refracta de verdad** lo que tiene detrás: `src/glass.js` calcula para cada
forma cuánto se desvía la luz (ley de Snell) y lo aplica con un filtro SVG en `backdrop-filter`. El mapa de la
lente son solo las esquinas y unas tiras de un píxel: el navegador lo reenvía en cada fotograma y su tamaño es lo
que decide si va fluido. Safari y Firefox no permiten filtros SVG ahí, así que muestran el cristal esmerilado con
sus brillos, sin refracción.
Si la pantalla va a tirones, se aligera solo, primero sin refracción y luego sin esmerilado (también se puede
elegir en Ajustes).

Cuatro fondos (Laguna, Nogal, Ciruela y Grafito), cada uno en claro y oscuro. El verde y el rojo se reservan
para acierto y fallo. Tipografía SN Pro, incluida en la app (funciona sin conexión).

### Tus partidas, tu plan y tus trampas
- **Tus partidas de Chess.com en el inicio**: con tu usuario, la app analiza sola tus últimas 60 partidas cada
  pocas horas y te da una lista de **qué hacer ahora**, por orden de importancia: aperturas que juegas (o te
  juegan) sin ningún repertorio, con los cursos que las cubren y un botón para añadirlos; jugadas del rival a las
  que no sabes responder, con un botón que te lleva a esa posición; y sitios donde jugaste algo distinto a tu
  repertorio, para repasarlos. En el repaso, las posiciones que te salen en tus partidas van primero.
- **Cómo seguir en el editor**: en una posición sin jugada, el editor te enseña lo que juegan los cursos de la
  biblioteca (con su explicación) y las tres mejores de Stockfish. Con un clic usas esa jugada o copias toda la
  línea del curso desde ahí, con sus comentarios.
- **Revisar la partida contra el motor**: cada jugada valorada (la mejor, buena, imprecisión, error, error grave),
  tu precisión y qué había que jugar en cada caso. Los errores se miden como en Lichess: por lo que baja tu
  probabilidad de ganar (perder 2 peones yendo +8 no es un error; con la partida igualada, sí). También puedes
  revisar así tus partidas de Chess.com, Lichess o PGN desde Partidas, con barra de evaluación.
- **Tácticas de tus aperturas**: unos 220 problemas por curso sacados de partidas reales jugadas con esa
  apertura (base de datos de problemas de Lichess), de todas las dificultades. La app lleva tu nivel (tipo Elo)
  y te da problemas cercanos a él; los que fallas vuelven a salir. Están en la página de cada apertura y en la sesión de hoy.
- **Plan de repertorio** (`#/plan`): eliges con qué abres y si te gusta jugar sólido o al ataque, y te propone
  los cursos justos para no tener huecos. El inicio avisa de las salidas que aún no tienes preparadas.
- **Castigar errores**: ejercicios que empiezan en un error del rival; tienes que encontrar cómo castigarlo.
- **Jugar contra el motor** desde cualquier posición del entrenamiento (Stockfish 19 en el navegador, tres niveles).
- **Idea y planes de la apertura** a mano mientras entrenas.

### Biblioteca de aperturas
Cursos listos para aprender, con la idea de cada jugada explicada y
las respuestas habituales del rival. Cada curso tiene niveles (**Esencial**, **Avanzado**,
**Completo**) y puedes ampliarlo cuando quieras sin perder tus cambios. Todas tus jugadas, en
todos los niveles, tienen su explicación (un test lo comprueba). La biblioteca agrupa los cursos
por lo que decides antes de jugar: con blancas, tu primera jugada; con negras, la del rival.

| Con blancas | Con negras |
| --- | --- |
| Partida Italiana (contra 1...e5) | Defensa Caro-Kann (contra 1.e4) |
| Apertura Española (contra 1...e5) | Defensa Francesa: Rubinstein (contra 1.e4) |
| Partida Escocesa (contra 1...e5) | Siciliana: Dragón Acelerado (contra 1.e4) |
| Gambito Vienés (contra 1...e5) | Siciliana: Variante Kan (contra 1.e4) |
| Sistema Londres (1.d4) | Defensa Petrov (contra 1.e4 e5, y todo lo demás tras 1...e5) |
| Gambito de Dama (contra 1...d5) | Defensa Escandinava (contra 1.e4) |
| Contra la Siciliana: Alapin | Defensa Eslava (contra 1.d4) |
| Contra la Francesa: Avance | Gambito de Dama Rehusado (contra 1.d4) |
| Contra la Caro-Kann: Avance | Gambito de Dama Aceptado (contra 1.d4) |
| Contra la Escandinava | India de Rey (contra 1.d4) |
| Contra Pirc, Moderna y Alekhine | Contra la Inglesa y la Réti (encaja con Caro-Kann y Eslava) |
| Apertura Inglesa (1.c4, contra todo) | Siciliana Najdorf (contra 1.e4) |
| Apertura Catalana (contra 1...Cf6 y 1...d5) | Defensa Nimzoindia y Bogoindia (contra 1.d4) |
| Ataque Indio de Rey (contra 1...e6, 1...c5 y 1...c6) | Defensa Holandesa: Leningrado (contra 1.d4, 1.c4 y 1.Cf3) |
| Alien Gambit y Martian (contra 1...c6) | 1...e5: Dos Caballos y Berlinesa (contra 1.e4) |
| Fried Liver y Gambito Evans (contra 1...e5) | Gambito Stafford (contra 1.e4) |
| Gambito Smith-Morra (contra 1...c5) | Gambito Englund (contra 1.d4) |
| Gambito Danés (contra 1...e5) | |
| Gambito Blackmar-Diemer (contra 1...d5) | |
| | Defensa Pirc (contra 1.e4) |
| | Defensa Grünfeld (contra 1.d4) |

Si se mejora un curso que ya tienes, la app avisa y lo actualiza conservando tu progreso, las
jugadas que añadiste tú y las que borraste a propósito. La biblioteca tiene buscador (sin
importar tildes ni mayúsculas). Puedes ver la idea, los planes y las lecciones de un curso antes de
empezarlo; al empezar su primera lección se añade a tus aperturas.

### Volver a aprender
- **Repetir una lección**: pulsa cualquiera en la página de la apertura, aunque ya la tengas aprendida.
- **Volver a aprender desde cero** (menú ⋯ de cada repertorio): todas las lecciones quedan
  por hacer. Se puede deshacer.
- **Volver a aprender desde aquí** (editor): solo las jugadas que cuelgan de esa posición.
- **Restaurar curso original** (menú ⋯ de los cursos): quita tus cambios y recupera el curso tal
  cual, conservando tu progreso.
- **↺ Repetir línea** al entrenar (atajo `R`) y «Repasar todas las líneas otra vez» al terminar.

Los reinicios también se respetan al sincronizar con tus otros dispositivos.

Calidad: los tests comprueban que todas las jugadas son legales, que no hay posiciones sin
respuesta ni dos jugadas tuyas en la misma posición. Además, todas las jugadas de los 38 cursos
(las tuyas y las del rival) se revisaron con Stockfish 19 a profundidad 18, y 20–22 en los casos
dudosos, y se corrigieron las que perdían ventaja. Las jugadas del rival que son errores graves
son trampas a propósito y están explicadas. La excepción a propósito son los gambitos de internet
(Alien, Martian, Stafford, Englund, Danés y Blackmar-Diemer): algunas de sus jugadas clave no son las
mejores según el motor, y cada curso lo avisa en su introducción. Las afirmaciones concretas de los
comentarios
(«si ...Dxb2, Db1», etc.) también se comprobaron con el motor. Solo quedan elecciones de
sistema a menos de medio peón de la mejor jugada (5.d3 contra 3...d6 en la Italiana, 3.c3 y
3.Af4 en el Londres, y la propia 1...d5 de la Escandinava).

### Construir el repertorio (Editor)
- Repertorios de blancas o negras. Añades jugadas **jugándolas en el tablero**,
  **pegando PGN** (con variantes y comentarios) o **trayendo un estudio de Lichess** por su enlace.
- **Nombre de la apertura** de cada posición (base de datos de Lichess, con las familias en español).
- **Evaluación** de la nube de Lichess y su mejor jugada (sin necesidad de cuenta).
- **Explorador de Lichess**: jugadas más populares entre maestros o aficionados, con % de
  victorias/tablas/derrotas. Un clic añade la jugada. Requiere un token personal gratuito
  (ver Ajustes).
- **Transposiciones**: el repertorio es un grafo de posiciones; si dos órdenes de jugadas
  llegan a la misma posición, comparten lo preparado (y el editor te lo indica).
- **Posiciones sin respuesta**: avisa de dónde te toca mover y no tienes nada preparado.
- **Revisar con el motor**: compara cada jugada tuya con la evaluación de la nube de Lichess
  y señala las dudosas (pierden ≥0,6 peones) y los errores (≥1,5).
- **Deshacer** tras borrar una rama o importar un PGN, y **hacer principal** una jugada.
- Lista de **líneas desde aquí**, comentarios por jugada, copiar FEN/línea, exportar PGN.

### Mis partidas
Descarga tus partidas de **Chess.com** (sin cuenta), **Lichess** (puede pedir tu token) o
pega un **PGN**, y las compara con tus repertorios:
- **Tus desviaciones**: dónde jugaste algo distinto a lo preparado (con un botón para mandarlo al repaso).
- **Sorpresas del rival**: jugadas que te hacen y no tienes preparadas (con "Preparar respuesta").
- Posiciones sin respuesta y cuántas jugadas aguantas de media dentro de tu repertorio.

### Entrenar
- **Repaso**: solo las jugadas que estás a punto de olvidar. Las que ya dominas se juegan solas para
  llevarte directo a lo que toca. Acierto → el intervalo crece (1 día, 3 días, luego ×2,5 aprox.).
  Fallo o pista → vuelve en la misma sesión. Lo nuevo se aprende en las lecciones.
- **Repasar todo**: encadena todos los repertorios con algo pendiente.
- **Práctica libre**: todas las líneas (o las que salen de una posición) en orden aleatorio,
  sin tocar el calendario. Las falladas se repiten al final.
- **Errores**: solo las líneas con las posiciones que más fallas, hasta que las consolides.
- **Resumen de fallos** al terminar: qué jugaste, cuál era la buena y un enlace a la posición.
  Con **Repasar mis fallos** vuelves a jugar al momento esas líneas (sin tocar el calendario).
- **Pista en dos pasos**: primero te marca la pieza que hay que mover; si vuelves a pedirla, la jugada.
- **👁 Ver jugada** (junto al tablero o tecla `V`): muestra en cada turno la flecha de la jugada que
  toca, con su explicación. Al **practicar** empieza activado y al **entrenar** desactivado (se puede
  cambiar en Ajustes); el botón lo cambia solo para esa sesión. Las jugadas hechas con la flecha no
  cuentan como aciertos ni cambian tus fechas de repaso.
- **⏮ ◀ ▶ ⏭** bajo el tablero (o las flechas del teclado) para repasar las jugadas de la línea;
  también puedes pulsar cualquier jugada de la lista. Mirar atrás no cambia nada.
- **⏱ Contrarreloj**: posiciones sueltas de tu repertorio, sin orden, en 1, 3 o 5 minutos.
  Cada acierto suma un punto y cada fallo resta 10 segundos. Guarda tu récord (también por
  nivel) y no cambia tus fechas de repaso.
- **Objetivo diario**: jugadas que quieres responder cada día; el inicio muestra cuánto llevas.
- Sonidos, vibración al fallar (Android), animación de acierto/fallo y nombre de la apertura.

### Progreso
Racha de días, precisión, respuestas por día (30 días), previsión de repasos (14 días),
progreso por repertorio (nuevas / aprendiendo / consolidadas) y las posiciones que más fallas.

### Ajustes
Objetivo diario, velocidad del rival, saltar las jugadas que ya
sabes, sonidos, vibración, tema claro u oscuro (o automático), fondo, efecto cristal, colores del tablero,
coordenadas, evaluación y token de Lichess.

### Datos
Todo vive en el `localStorage` del navegador. En Ajustes puedes descargar o restaurar
una copia de seguridad en JSON (la copia no incluye tu token de Lichess).

Atajos: `←` `→` `Inicio` `Fin` `F` (girar) en el editor; al entrenar, `H` (pista), `R` (repetir línea),
`S` (saltar línea), `V` (ver jugada), `←` `→` `Inicio` `Fin` (moverte por la línea), `F` (girar), `Enter` (siguiente
línea) y `?` (lista de atajos).

## Token de Lichess (para el explorador)

Lichess exige un token para su explorador de aperturas. Créalo en
https://lichess.org/account/oauth/token/create sin marcar ningún permiso y pégalo en **Ajustes**.
La evaluación y la importación de estudios públicos funcionan sin token.

## Estructura

| Archivo | Para qué |
| --- | --- |
| `src/repertoire.js` | Modelo del repertorio, líneas, huecos, importar/exportar PGN |
| `src/library.js` | Cursos de la biblioteca (PGN con comentarios, por niveles) |
| `src/plans.js` | Idea, planes y aviso de cada curso, con los caminos que se dibujan en el tablero |
| `src/lessons.js` | Divide un repertorio en lecciones y dice cómo vas en cada una |
| `src/today.js` | Los pasos de la sesión de hoy |
| `src/why.js` | Explica con Stockfish por qué tu jugada no es la buena |
| `src/courses.js` | Añadir, ampliar y actualizar cursos conservando tu progreso |
| `src/sync.js` | Sincronización entre dispositivos (gist privado de GitHub) |
| `src/notation.js` | Notación española (C, A, T, D, R) o inglesa |
| `src/srs.js` | Repetición espaciada (variante de SM-2) |
| `src/session.js` | Qué línea toca repasar, posiciones débiles y de la contrarreloj |
| `src/feedback.js` | Al responder: historial, objetivo diario y vibración |
| `src/theme.js` | Tema claro, oscuro o automático, y los fondos |
| `src/glass.js` | Cristal líquido: mapas de refracción y filtros |
| `src/styles/` | Estilos: base (colores y letra), cristal (piezas) y pantallas |
| `src/games.js` | Comparar partidas con el repertorio |
| `src/review.js` | Revisión del repertorio con la evaluación de Lichess |
| `src/chesscom.js` | Descarga de partidas de Chess.com |
| `src/chess-utils.js` | Utilidades de chess.js (UCI, enroques, destinos) |
| `src/store.js` | Guardado, ajustes, historial de respuestas y copias de seguridad |
| `src/board.js` | Tablero (chessground de Lichess), temas de color y utilidades de chess.js |
| `src/lichess.js` | Evaluación en la nube, explorador y estudios de Lichess |
| `src/openings.js` | Nombres de aperturas (`src/data/openings.json`, se carga bajo demanda) |
| `src/sound.js` | Sonidos sintetizados |
| `src/chart.js` | Gráfico de columnas de las estadísticas |
| `src/views/*.js` | Pantallas: hoy, apertura, lección, biblioteca, editor, entrenamiento, contrarreloj, partidas, estadísticas, ajustes |
| `scripts/build-openings.mjs` | Regenera `openings.json` desde los TSV de lichess-org/chess-openings |
| `scripts/build-puzzles.mjs` | Regenera `public/puzzles/*.json` (problemas por curso) desde la base de datos de problemas de Lichess |
| `public/` | Manifiesto e iconos (app instalable) |
| `src/sw.template.js`, `src/pwa.js` | Service worker (sin conexión; `vite.config.js` le añade los archivos de cada publicación) y aviso de versión nueva |
| `tests/` | Tests con Vitest |

Librerías: [chess.js](https://github.com/jhlywa/chess.js) para las reglas y
[chessground](https://github.com/lichess-org/chessground) (el tablero de Lichess, licencia GPL-3.0).
Nombres de aperturas: [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) (CC0).
Problemas de táctica: [base de datos de problemas de Lichess](https://database.lichess.org/#puzzles) (CC0).
Motor: [Stockfish](https://github.com/official-stockfish/Stockfish) (GPL-3.0). Fórmulas de precisión y de probabilidad de ganar: las de [Lichess](https://github.com/lichess-org/lila).

## Licencia

GPL-3.0 (ver `LICENSE`), la misma que el tablero de Lichess (chessground) que usa la app.
