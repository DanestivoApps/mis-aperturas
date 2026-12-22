// La idea de cada curso: de qué va, qué haces cuando se acaban las jugadas aprendidas y qué error evitar.
//
// plans: [título, camino, por qué, pregunta]
//   camino: casillas por las que pasa la pieza en la posición clave ('b1 d2 f1 g3').
//   pregunta: se hace al terminar la línea principal; se responde pulsando la última casilla del camino.
// Posición clave: el final de la línea principal del nivel Esencial, o la de `at` si se indica.
// tests/lessons.test.js comprueba que cada camino se puede jugar en su posición.
import { Chess } from 'chess.js';

const plan = (title, path, why, ask) => ({ title, path: path.split(' '), why, ask });

export const PLANS = {
  italiana: {
    idea: 'Desarrollas rápido, montas un centro que no se cae (c3 y d3) y atacas despacio, con todas las piezas.',
    plans: [
      plan('El caballo, a g3', 'b1 d2 f1 g3', 'Desde g3 defiende e4 y mira a f5 y h5, las casillas del ataque al rey.', '¿Hasta qué casilla quieres llevar el caballo de b1?'),
      plan('La ruptura d4', 'd3 d4', 'Con las piezas listas, abres el centro cuando a ti te conviene.', '¿A qué casilla va el peón de d3 cuando estás bien desarrollado?'),
      plan('Cambiar su mejor alfil', 'c1 e3', 'El alfil de a7 es la pieza negra más activa: ofrécele el cambio.', '¿Desde qué casilla se enfrenta tu alfil de c1 al de a7?'),
    ],
    watch: 'No juegues d4 antes de tiempo: con el rey en el centro o el caballo en b1, tus peones se quedan sin apoyo.',
  },
  londres: {
    idea: 'Montas siempre la misma pirámide (c3, d4 y e3) con el alfil fuera, y desde ahí atacas el enroque.',
    plans: [
      plan('Caballo en e5', 'f3 e5', 'Es tu mejor casilla: desde ahí apunta al enroque y luego lo sujetas con f4.', '¿Cuál es la gran casilla de tu caballo de f3?'),
      plan('La ruptura e4', 'e3 e4', 'Abre el juego para tus alfiles; el caballo de d2 la apoya.', '¿Con qué avance del peón de e3 abres el centro?'),
      plan('La dama apoya', 'd1 e2', 'Refuerza e4 y conecta las torres en cuanto enroques.', '¿Desde qué casilla apoya tu dama el avance e4?'),
    ],
    watch: 'Cuando ataquen b2 con ...Db6, responde Db3. Si lo olvidas, pierdes un peón o te descolocas.',
  },
  alapin: {
    idea: 'Preparas d4 con c3 para tener un centro de peones, y juegas a tener las piezas más activas.',
    plans: [
      plan('Torre a la columna c', 'a1 c1', 'Es la columna que se ha abierto: ocúpala antes que ellos.', '¿A qué casilla va la torre de a1?'),
      plan('Caballo en e5', 'f3 e5', 'Presiona c6 y destapa tu alfil de e2 contra el de h5.', '¿Dónde quieres poner el caballo de f3?'),
      plan('Dama a b3', 'd1 b3', 'Ataca b7, que se quedó sin defensa al salir el alfil de c8.', '¿Desde qué casilla ataca tu dama el peón de b7?'),
    ],
    watch: 'Tu peón de d4 está aislado. Vale mientras tus piezas mandan; si las cambias todas, será una debilidad.',
  },
  'francesa-avance': {
    idea: 'Ganas espacio con e5 y encierras el alfil de c8. Tú juegas en el flanco de rey; ellos, en el de dama.',
    plans: [
      plan('Abrir con b3', 'b2 b3', 'Tras ...c4, este golpe abre líneas para la torre que ya tienes en b1.', '¿Con qué avance del peón de b2 atacas el de c4?'),
      plan('Espacio con h4', 'h2 h4', 'El flanco de rey es tuyo: con e5 bien sujeto, puedes avanzar.', '¿Hasta dónde avanza el peón de h2 para ganar espacio?'),
      plan('Alfil a e2 y enroque', 'f1 e2', 'Desarrollo sencillo: el centro está cerrado y no hay prisa.', '¿A qué casilla sale el alfil de f1 para poder enrocar?'),
    ],
    watch: 'La cadena se cae por la base. Antes de atacar, mira siempre si d4 está bien defendido.',
  },
  'caro-avance': {
    idea: 'Te quedas con más espacio y desarrollas antes: aprovéchalo mientras las negras aún sacan piezas.',
    plans: [
      plan('El golpe c4', 'c2 c4', 'Abre el centro cuando su rey todavía no ha enrocado.', '¿Con qué avance atacas el peón de d5?'),
      plan('Sujetar e5 con f4', 'f2 f4', 'El peón de e5 les quita la casilla f6: no lo pierdas.', '¿Qué casilla ocupa el peón de f2 para defender e5?'),
      plan('El caballo de b1, a f3', 'b1 d2 f3', 'Por d2 llega a f3, donde defiende d4 y e5 a la vez.', '¿A qué casilla llevas el caballo de b1 pasando por d2?'),
    ],
    watch: 'Si juegas despacio, tu ventaja desaparece: en cuanto las negras se desarrollan, e5 pasa a ser un objetivo.',
  },
  'escandinava-contra': {
    idea: 'La dama negra sale demasiado pronto: ganas jugadas atacándola y te desarrollas primero.',
    plans: [
      plan('Enroque largo', 'e1 c1', 'Pones el rey a salvo y la torre en la columna d de una vez.', '¿A qué casilla va tu rey al enrocar en largo?'),
      plan('La ruptura d5', 'd4 d5', 'Con el rey negro sin enrocar, abrir el centro es muy fuerte.', '¿Con qué avance del peón de d4 abres el centro?'),
      plan('Caballo en e5', 'f3 e5', 'Se instala en el centro y mira a f7 y c6.', '¿Qué casilla central ocupa el caballo de f3?'),
    ],
    watch: 'No persigas la dama por perseguirla: atácala solo con jugadas que también desarrollan una pieza.',
  },
  'pirc-alekhine': {
    idea: 'Ellos ceden el centro; tú lo ocupas, cambias el alfil de g7 y atacas con el peón de h.',
    plans: [
      plan('Cambiar el alfil de g7', 'h6 g7', 'Es el único defensor de las casillas negras alrededor de su rey.', '¿En qué casilla cambias tu alfil por el defensor de su rey?'),
      plan('Frenar ...b4', 'a2 a3', 'El caballo de c3 sostiene todo tu centro: que no lo echen.', '¿Con qué avance evitas ...b4?'),
      plan('h4 y h5', 'h2 h4 h5', 'Abre la columna h para tu torre, justo donde enrocan.', '¿Hasta qué casilla empujas el peón de h2?'),
    ],
    watch: 'Enroca en largo solo cuando ...b4 ya no moleste: si llega con tu rey en c1, el ataque es suyo.',
  },
  'caro-kann': {
    idea: 'Un centro firme en d5 y el alfil de c8 fuera de la cadena: primero solidez, después ruptura con ...c5.',
    plans: [
      plan('Caballo a c6', 'b8 c6', 'Ataca d4 y e5, los dos puntos que sujetan a las blancas.', '¿Desde qué casilla ataca tu caballo de b8 el centro blanco?'),
      plan('Alfil a g6', 'f5 g6', 'Lo pones a salvo y dejas f5 libre para el caballo de e7.', '¿A qué casilla se retira el alfil para ceder f5 al caballo?'),
      plan('Frenar con ...a6', 'a7 a6', 'Impide Ab5 y Cb5, las dos jugadas molestas de esta posición.', '¿Qué avance del peón de a7 evita Ab5 y Cb5?'),
    ],
    watch: 'Tu rey sigue en el centro: termina el desarrollo antes de ganar peones.',
  },
  'dragon-acelerado': {
    idea: 'El alfil de g7 manda en la gran diagonal y tus peones avanzan en el flanco de dama contra el rey blanco.',
    plans: [
      plan('Echar al caballo', 'b5 b4', 'El caballo de c3 defiende e4 y d5: sin él, tu alfil respira.', '¿Con qué avance echas al caballo de c3?'),
      plan('Atrapar el alfil de b3', 'a7 a5 a4', 'Con ...a4, el alfil de b3 se queda casi sin casillas.', '¿Hasta qué casilla empujas el peón de a7?'),
      plan('Alfil a c6', 'd7 c6', 'Presiona e4 y deja sitio en d7 para la dama.', '¿Desde qué casilla presiona e4 el alfil de d7?'),
    ],
    watch: 'El alfil de g7 defiende a tu rey y ataca a la vez. No lo cambies sin una buena razón.',
  },
  eslava: {
    idea: 'Defiendes d5 con ...c6 y sacas el alfil de c8 antes de cerrar con ...e6. Después golpeas el centro.',
    plans: [
      plan('Dama a a5', 'd8 a5', 'Presiona c3 y a4, y apoya la ruptura ...c5.', '¿Desde qué casilla presiona c3 tu dama?'),
      plan('La ruptura ...c5', 'c6 c5', 'Es tu forma de atacar d4 cuando las piezas ya están fuera.', '¿Con qué avance del peón de c6 atacas d4?'),
      plan('Quitar el defensor de e4', 'b4 c3', 'Sin el caballo de c3, tu caballo y tu alfil caen sobre e4.', '¿En qué casilla cambias el alfil para dejar e4 sin defensa?'),
    ],
    watch: 'Si dejas que avancen e5 cómodamente, te quedas sin espacio. Rompe antes.',
  },
  'india-de-rey': {
    idea: 'Cedes el centro, lo cierras y atacas al rey con los peones mientras ellos atacan en el otro lado.',
    plans: [
      plan('Caballo a g6', 'e7 g6', 'Se acerca al rey y mira a h4.', '¿A qué casilla llevas el caballo de e7 para atacar?'),
      plan('El peón de h', 'h7 h5', 'Prepara ...g4, la ruptura que abre su enroque.', '¿Hasta dónde avanza el peón de h7 para preparar ...g4?'),
      plan('Torre a f7', 'f8 f7', 'Desde ahí pasa a g7 y se une al ataque; el alfil se va a f8.', '¿A qué casilla va la torre de f8 camino de la columna g?'),
    ],
    watch: 'No cambies el alfil de c8: es el que se sacrifica en h3 para abrir su enroque.',
  },
  espanola: {
    idea: 'Presionas e5 sin prisa, preparas d4 con c3 y maniobras mejor que el rival.',
    plans: [
      plan('El caballo, a g3', 'b1 d2 f1 g3', 'El viaje clásico: desde g3 mira a f5 y defiende e4.', '¿Hasta qué casilla viaja el caballo de b1?'),
      plan('Cerrar con d5', 'd4 d5', 'Ganas espacio y el caballo de a5 se queda lejos del juego.', '¿Con qué avance cierras el centro y ganas espacio?'),
      plan('Golpear con a4', 'a2 a4', 'Los peones de a6 y b5 avanzaron mucho: atácalos.', '¿Con qué avance del peón de a2 atacas b5?'),
    ],
    watch: 'No resuelvas la tensión del centro por comodidad: mientras d4 y e5 se miran, tú tienes más opciones.',
  },
  'gambito-dama': {
    idea: 'Cambias en d5 y tienes un plan clarísimo: dos peones contra tres en el flanco de dama, para dejarles una debilidad.',
    plans: [
      plan('Ataque de minorías', 'b2 b4 b5', 'Al cambiar en c6 les queda un peón débil para toda la partida.', '¿Hasta qué casilla avanza el peón de b2?'),
      plan('Caballo en e5', 'f3 e5', 'Una casilla central muy buena, fácil de sostener con f4.', '¿Qué casilla central quieres para el caballo de f3?'),
      plan('Cambiar en f6', 'g5 f6', 'Eliminas un defensor de d5 y ganas tiempo para b4.', '¿En qué casilla cambias tu alfil para debilitar d5?'),
    ],
    watch: 'Mientras atacas a la izquierda, mira tu enroque: ellos buscan ...Ce4 y ...Ad6.',
  },
  petrov: {
    idea: 'En vez de defender e5, atacas e4. La partida se simplifica y tus piezas salen con facilidad.',
    plans: [
      plan('Torre en e8', 'f8 e8', 'La columna e está abierta: ocúpala.', '¿Qué casilla ocupa tu torre de f8 en la columna abierta?'),
      plan('Presión sobre d4', 'e7 f6', 'El alfil apunta a d4 y sujeta el centro blanco.', '¿Desde qué casilla presiona d4 el alfil de e7?'),
      plan('Atacar c4', 'c6 a5', 'El peón de c4 no puede ser defendido por otro peón.', '¿Desde qué casilla ataca tu caballo el peón de c4?'),
    ],
    watch: 'Nunca tomes en e4 antes de jugar ...d6: tras 3.Cxe5 Cxe4? 4.De2 pierdes material.',
  },
  escandinava: {
    idea: 'La misma estructura casi siempre (...c6 o ...e6 con el alfil fuera): pocas jugadas que recordar y sin puntos débiles.',
    plans: [
      plan('Torre en e8', 'h8 e8', 'Prepara la ruptura ...e5 y completa el desarrollo.', '¿Dónde es más útil la torre de h8?'),
      plan('Caballo en d5', 'f6 d5', 'Bloquea el peón de d4 y ataca el alfil de c3.', '¿Desde qué casilla central bloquea tu caballo el peón de d4?'),
      plan('Clavar el caballo de f3', 'f5 g4', 'El caballo defiende d4: si se queda clavado, d4 se debilita.', '¿Desde qué casilla clava tu alfil al caballo de f3?'),
    ],
    watch: 'La ruptura d5 de las blancas es su gran idea: mantén siempre esa casilla vigilada.',
  },
  gda: {
    idea: 'Tomas en c4 para desarrollarte con libertad, no para quedarte el peón, y golpeas con ...c5.',
    plans: [
      plan('Ganar tiempo con ...b5', 'b7 b5', 'Atacas el alfil de c4 y abres la diagonal para el tuyo en b7.', '¿Con qué avance ganas un tiempo contra el alfil de c4?'),
      plan('El rey, a e7', 'e8 e7', 'Sin damas, el rey está mejor en el centro que enrocado.', '¿A qué casilla va tu rey ahora que no hay damas?'),
      plan('Caballo a c6', 'b8 c6', 'Desarrollo natural hacia el centro; deja sitio a las torres.', '¿Por qué casilla sale el caballo de b8 mirando al centro?'),
    ],
    watch: 'No te aferres al peón de c4: si lo defiendes con ...b5 demasiado pronto, a4 te rompe la estructura.',
  },
  'contra-inglesa-reti': {
    idea: 'Contra todo lo raro, la misma estructura: ...c6, ...d5, el alfil fuera y ...e6.',
    plans: [
      plan('Enroque', 'e8 g8', 'Tu posición ya está completa: pon el rey a salvo.', '¿A qué casilla va tu rey?'),
      plan('Casa para el alfil', 'h7 h6', 'Con h7 libre, si juegan Ch4 no pierdes el alfil de f5.', '¿Qué avance le da una retirada al alfil de f5?'),
      plan('Espacio con ...a5', 'a7 a5', 'Prepara ...a4 contra el peón de b3.', '¿Con qué avance preparas atacar b3?'),
    ],
    watch: 'No tomes en c4 sin motivo: al recapturar con el peón de b, su centro mejora.',
  },
  vienesa: {
    idea: 'Entregas el flanco para abrir la columna f y atacar: tu torre de f1 trabaja desde la primera jugada.',
    plans: [
      plan('Caballo en e5', 'f3 e5', 'Se planta en el centro y abre la columna f para tu torre.', '¿Dónde quieres el caballo de f3?'),
      plan('Alfil a e3', 'c1 e3', 'Defiende d4, el punto que atacan la dama y el alfil de f6.', '¿Desde qué casilla defiende d4 el alfil de c1?'),
      plan('Alfil a f4', 'c1 f4', 'Sale atacando c7 y vigila e5.', '¿Desde qué casilla ataca c7 el alfil de c1?'),
    ],
    watch: 'd4 es tu punto delicado: cuenta sus atacantes antes de lanzarte.',
  },
  escocesa: {
    idea: 'Abres el centro en la tercera jugada. Las negras se quedan con peones doblados y tú con una mayoría útil.',
    plans: [
      plan('Ofrecer el cambio de damas', 'd2 f4', 'En el final, tu mayoría del flanco de rey vale más que sus peones doblados.', '¿Desde qué casilla ofrece tu dama el cambio?'),
      plan('Atacar el alfil', 'c3 a4', 'Ganas tiempo contra el alfil de c5 o lo cambias.', '¿Desde qué casilla ataca tu caballo el alfil de c5?'),
      plan('La mayoría en marcha', 'f2 f4', 'Con f4 y e5 ganas espacio y restringes sus piezas.', '¿Con qué avance pones en marcha tu mayoría?'),
    ],
    watch: 'No temas los finales: aquí te favorecen. Lo que no puedes es quedarte con el rey en el centro.',
  },
  francesa: {
    idea: 'Cambias en e4, sacas las piezas sin problemas y liberas el alfil de c8 por b7.',
    plans: [
      plan('Dar salida al alfil', 'b7 b6', 'Desde b7, el alfil malo de la Francesa pasa a ser una pieza buena.', '¿Con qué avance preparas la salida del alfil de c8?'),
      plan('Enroque', 'e8 g8', 'La posición está abierta: el rey no puede quedarse en el centro.', '¿A qué casilla va tu rey?'),
      plan('Dama a c7', 'd8 c7', 'Mira a h2 y deja la columna d para una torre.', '¿Dónde colocas la dama para mirar a h2?'),
    ],
    watch: 'El alfil de c8 es el problema de toda Francesa: resuélvelo pronto o jugarás con una pieza menos.',
  },
  gdr: {
    idea: 'Defiendes d5 con un peón y aguantas. Tras los cambios, liberas tu juego con ...c5.',
    plans: [
      plan('La ruptura ...c5', 'c7 c5', 'Es tu jugada: sin ella te quedas sin espacio.', '¿Con qué avance liberas tu juego?'),
      plan('Alfil a e6', 'c8 e6', 'Defiende d5 y deja paso a las torres.', '¿Desde qué casilla defiende d5 el alfil de c8?'),
      plan('Caballo a d7', 'b8 d7', 'Apoya ...c5 y completa el desarrollo.', '¿Desde qué casilla apoya ...c5 el caballo de b8?'),
    ],
    watch: 'Los peones de c5 y d5 juntos son fuertes con piezas activas y débiles si te quedas pasivo.',
  },
  kan: {
    idea: 'No enseñas tus cartas: peones en a6, e6 y d6, y rompes cuando las blancas se han comprometido.',
    plans: [
      plan('El segundo alfil', 'b7 b6', 'Con ...b6 y ...Ab7 presionas e4.', '¿Con qué avance preparas el alfil en b7?'),
      plan('Caballo a d7', 'b8 d7', 'Desde d7 mira a c5 y e5 sin tapar la columna c.', '¿A qué casilla sale el caballo de b8 en el erizo?'),
      plan('Enroque', 'e8 g8', 'Con el rey seguro ya puedes pensar en ...b5 o ...d5.', '¿A qué casilla va tu rey antes de romper?'),
    ],
    watch: 'El erizo espera. No abras la posición hasta tener el rey enrocado y las torres en su sitio.',
  },
  inglesa: {
    idea: 'Controlas d5 desde el flanco y avanzas en el lado de dama con tu alfil de g2 apoyando desde lejos.',
    plans: [
      plan('b4 y b5', 'b2 b4 b5', 'Echas al caballo de c6 y el alfil de g2 se despierta.', '¿Hasta qué casilla avanza el peón de b2?'),
      plan('Alfil a e3', 'c1 e3', 'Mira al caballo de b6 y vigila d4.', '¿Desde qué casilla vigila d4 el alfil de c1?'),
      plan('Torre a b1', 'a1 b1', 'Apoya b4 y b5 y se aparta de la diagonal de un alfil en f6.', '¿Desde qué casilla apoya b4 la torre de a1?'),
    ],
    watch: 'No regales la casilla d4 al caballo negro: contrólala antes de avanzar.',
  },
  najdorf: {
    idea: 'Cedes un poco de espacio a cambio de la columna c y de un ataque rápido con los peones del flanco de dama.',
    plans: [
      plan('Echar al caballo', 'b5 b4', 'Sin el caballo de c3, las blancas pierden el control de d5.', '¿Con qué avance echas al caballo de c3?'),
      plan('Caballo a c4', 'd7 b6 c4', 'Ataca la dama, el alfil de e3 y b2 a la vez.', '¿Hasta qué casilla quieres llevar el caballo de d7?'),
      plan('Torre en c8', 'a8 c8', 'La columna c es la vía de ataque de toda Siciliana.', '¿Qué casilla ocupa la torre de a8?'),
    ],
    watch: 'Es una carrera de ataques: cada jugada pasiva tuya es una jugada gratis para su g5 y h4.',
  },
  nimzoindia: {
    idea: 'Clavas el caballo de c3 para controlar e4 y te desarrollas más rápido; ellos se quedan los alfiles.',
    plans: [
      plan('La ruptura ...c5', 'c7 c5', 'Abre el juego mientras el rey blanco sigue en el centro.', '¿Con qué avance atacas d4?'),
      plan('Caballo a d7', 'b8 d7', 'Apoya ...c5 y ...e5 y termina el desarrollo.', '¿Desde qué casilla apoya las rupturas el caballo de b8?'),
      plan('Torre a e8', 'f8 e8', 'Prepara ...e5 y mira al rey blanco.', '¿Qué casilla ocupa la torre de f8?'),
    ],
    watch: 'Con el tiempo, sus dos alfiles pesan más. Abre la partida ahora, que vas por delante en desarrollo.',
  },
  holandesa: {
    idea: 'Controlas e4 con el peón de f y preparas ...e5 para atacar en el flanco de rey.',
    plans: [
      plan('Caballo a c5', 'b8 a6 c5', 'Por a6 llega a c5, donde mira a e4 y nadie lo echa: ...a5 frena b4.', '¿Hasta qué casilla viaja el caballo de b8?'),
      plan('La ruptura ...e5', 'e7 e5', 'Es la razón de toda tu colocación; la dama de e8 la apoya.', '¿Con qué avance rompes en el centro?'),
      plan('Alfil a d7', 'c8 d7', 'Completa el desarrollo y conecta las torres.', '¿A qué casilla sale el alfil de c8?'),
    ],
    watch: 'Si tras ...e5 toman al paso, recaptura con el alfil. Y recuerda: ...f5 debilita la diagonal de tu rey.',
  },
  'dos-caballos': {
    idea: 'Entregas un peón por tiempo: tus piezas salen atacando mientras las blancas retroceden.',
    plans: [
      plan('Enroque', 'e8 g8', 'Después, la torre pasa a e8 y presiona la columna e.', '¿A qué casilla va tu rey?'),
      plan('Atacar el caballo de e5', 'd8 c7', 'La dama y el alfil juntos obligan a decidirse al caballo.', '¿Desde qué casilla ataca e5 tu dama?'),
      plan('Recuperar el caballo de a5', 'a5 b7 c5', 'Está en el borde: por b7 vuelve al centro.', '¿Hasta qué casilla vuelve el caballo de a5?'),
    ],
    watch: 'Tienes un peón menos: no cambies piezas sin conseguir nada, tu compensación es la actividad.',
  },
  pirc: {
    idea: 'Dejas que ocupen el centro y, cuando se han comprometido, lo atacas con ...c5 y las piezas.',
    plans: [
      plan('Caballo a d4', 'b8 c6 d4', 'Por c6 llega a una casilla dominante y ataca la dama.', '¿Hasta qué casilla quieres llevar el caballo de b8?'),
      plan('Cambiar alfiles', 'f5 d3', 'Quitas su mejor pieza y tu dama se queda mandando en el centro.', '¿En qué casilla cambias el alfil de f5?'),
    ],
    watch: 'Si no golpeas el centro a tiempo, te ahogan. ...c5 o ...e5 tiene que llegar pronto.',
  },
  grunfeld: {
    idea: 'Les regalas un centro enorme para atacarlo con todo: el alfil de g7, ...c5 y las torres.',
    plans: [
      plan('Romper con ...e6', 'e7 e6', 'Atacas la punta de la cadena antes de que avance.', '¿Con qué avance atacas el peón de d5?'),
      plan('Sostener c5', 'b7 b6', 'Tu peón de c5 frena el centro blanco: defiéndelo.', '¿Con qué avance defiendes el peón de c5?'),
      plan('El alfil, de vuelta a g7', 'e5 g7', 'Cuando te ataquen con f4, regresa y sigue mirando a c3.', '¿A qué casilla se retira tu alfil sin perder la diagonal?'),
    ],
    watch: 'Un centro blanco sin atacar gana solo. Si te limitas a esperar, estás perdido.',
  },
  catalana: {
    idea: 'El alfil de g2 presiona toda la partida. Recuperas el peón de c4 sin prisa y aprietas en el flanco de dama.',
    plans: [
      plan('Caballo a c3', 'b1 c3', 'Desarrollo natural que controla e4 y d5.', '¿A qué casilla sale el caballo de b1?'),
      plan('Fijar con a5', 'a4 a5', 'Impide ...b6 y ...b5: el flanco de dama negro se queda quieto.', '¿Con qué avance dejas quietos sus peones de a6 y b7?'),
      plan('Torre a c1', 'f1 c1', 'Presiona c7 por la columna que abriste al recuperar el peón.', '¿Qué casilla ocupa la torre de f1 en la columna c?'),
    ],
    watch: 'Su jugada liberadora es ...c5. Tenla siempre vigilada con la dama y una torre.',
  },
  'ataque-indio-rey': {
    idea: 'Una sola colocación contra casi todo; cierras con e5 y atacas al rey con piezas y peones.',
    plans: [
      plan('Caballo a g4', 'f1 h2 g4', 'Por h2 llega a g4, desde donde mira a f6 y h6.', '¿Hasta qué casilla viaja el caballo de f1?'),
      plan('Alfil a f4', 'c1 f4', 'Sujeta e5, el peón que sostiene todo el ataque.', '¿Desde qué casilla defiende e5 el alfil de c1?'),
      plan('h5 y h6', 'h4 h5 h6', 'Debilita las casillas negras alrededor de su rey.', '¿Hasta qué casilla empujas el peón de h4?'),
    ],
    watch: 'No te entretengas en el flanco de dama: allí mandan ellos. Tu partida está en el otro lado.',
  },
  'alien-gambit': {
    idea: 'Das un caballo para que el rey negro no pueda enrocar. En una partida rápida, defender eso es muy difícil.',
    plans: [
      plan('El rey, a b1', 'c1 b1', 'Sal de la columna c antes de atacar: evitas jaques molestos.', '¿A qué casilla apartas tu rey antes de atacar?'),
      plan('El peón de h', 'h2 h4', 'Junto a g4, abre líneas contra el rey sin enroque.', '¿Hasta dónde avanza el peón de h2?'),
      plan('Espacio con g4', 'g2 g4', 'Amenaza g5, que abre líneas contra el rey.', '¿Con qué avance del peón de g2 te unes al ataque?'),
    ],
    watch: 'Tienes una pieza menos. Si pasan cinco jugadas sin amenazas, la partida está perdida.',
  },
  stafford: {
    idea: 'Das un peón para que tus piezas apunten a f2. Las jugadas naturales de las blancas pierden.',
    plans: [
      plan('Caballo a g4', 'f6 g4', 'Ataca f2; si lo capturan, se abre la columna h para tu torre.', '¿Desde qué casilla ataca f2 el caballo de f6?'),
      plan('Enroque largo', 'e8 c8', 'La torre entra en la columna d con ataque.', '¿A qué casilla va tu rey?'),
      plan('El peón de h', 'h5 h4', 'Prepara ...h3 para abrir el enroque.', '¿Con qué avance sigues el ataque en la columna h?'),
    ],
    watch: 'Si las blancas se colocan bien, solo tienes un peón menos. Amenaza algo en cada jugada.',
  },
  englund: {
    at: ['d4', 'e5', 'dxe5', 'Nc6', 'Nf3', 'Qe7', 'Bf4', 'Qb4+', 'Bd2', 'Qxb2'],
    idea: 'Todo gira en torno a ...Db4+: atacas b2 y el alfil a la vez, y si se equivocan hay mate en c1.',
    plans: [
      plan('La clavada en b4', 'f8 b4', 'Clava lo que pongan en c3: de ahí sale el mate de la trampa.', '¿Desde qué casilla clava tu alfil lo que aparezca en c3?'),
      plan('Recuperar e5', 'g8 e7 g6', 'Por e7 llega a g6 y ataca el peón de e5.', '¿Hasta qué casilla viaja el caballo de g8?'),
    ],
    watch: 'Si el blanco conoce 6.Cc3, tras 6...Ab4 7.Tb1 tu dama tiene una sola salida buena: a3.',
  },
  'fried-liver': {
    idea: 'Atacas f7 desde la tercera jugada. Si las negras se despistan, su rey sale al centro y no vuelve.',
    plans: [
      plan('Entrar en la columna e', 'e1 e5', 'La torre captura con jaque: el rey no tiene dónde esconderse.', '¿En qué casilla captura tu torre con jaque?'),
      plan('Echar al caballo de b4', 'a2 a3', 'Es un defensor de d5: si se va, el centro negro se derrumba.', '¿Con qué avance echas al caballo de b4?'),
      plan('Cambiar en d5', 'c3 d5', 'Quitas la pieza que tapa la columna d y la diagonal de tu alfil.', '¿Qué casilla atacan tu caballo y tu alfil?'),
    ],
    watch: 'Vas con una pieza menos: no cambies damas mientras el rey negro siga en el centro.',
  },
  'smith-morra': {
    idea: 'Un peón a cambio de columnas abiertas y desarrollo: tus dos torres entran por c y d.',
    plans: [
      plan('Espacio con b4', 'b2 b4', 'Amenaza b5, que echa al caballo de c6 y destapa la torre.', '¿Con qué avance preparas b5?'),
      plan('Evitar la clavada', 'h2 h3', 'Sin ...Ag4, tu caballo de f3 sigue controlando el centro.', '¿Con qué avance evitas ...Ag4?'),
      plan('Proteger con a3', 'a2 a3', 'Quita la casilla b4 al caballo y sujeta tus avances.', '¿Qué avance le quita la casilla b4 al caballo?'),
    ],
    watch: 'Un cambio de damas sin nada a cambio te deja con un peón menos y sin ataque.',
  },
  danes: {
    idea: 'Dos peones por dos alfiles que apuntan al enroque. Si las negras aciertan, llegas a un final igualado.',
    plans: [
      plan('La mayoría del flanco de rey', 'f2 f4', 'Tienes cuatro peones contra dos: con f4 y e5 ganan espacio y tiempo.', '¿Con qué avance pones en marcha tu mayoría?'),
      plan('Caballo a f3', 'g1 f3', 'Desarrolla mirando a e5 y g5.', '¿Por dónde sale el caballo de g1?'),
      plan('Enroque largo', 'e1 c1', 'La torre entra en la columna d abierta.', '¿A qué casilla va tu rey para activar la torre?'),
    ],
    watch: 'Sin damas ya no hay ataque: juega el final con calma en vez de buscar un mate que no está.',
  },
  'blackmar-diemer': {
    idea: 'Das un peón por la columna f y por tiempo: dama a h4, alfiles fuera y todo contra el enroque.',
    plans: [
      plan('Caballo en e5', 'f3 e5', 'Ataca el alfil de g4 y el caballo de c6, y abre la columna f.', '¿Desde qué casilla central ataca tu caballo dos piezas?'),
      plan('Caballo a g5', 'f3 g5', 'Ataca h7 junto a la dama y abre la columna f.', '¿Desde qué casilla ataca h7 el caballo de f3?'),
      plan('Torre a d1', 'a1 d1', 'La última pieza que falta: sujeta d4 y entra en juego.', '¿Qué casilla ocupa la torre de a1?'),
    ],
    watch: 'Evita los cambios, sobre todo el de damas: tu ventaja es el ataque, no el material.',
  },
};

const cache = new Map();

// Jugadas (SAN) hasta la posición clave: la línea principal del curso o la indicada en `at`.
function keyMoves(course) {
  const own = PLANS[course.id]?.at;
  if (own) return own;
  return course.levels[0].split('\n\n')[0].replace(/\{[^}]*\}/g, ' ').split(/\s+/)
    .map((tok) => tok.replace(/^\d+\.+/, '')).filter((san) => san && san !== '*');
}

// { idea, plans, watch, fen } de un curso, o null si no tiene.
export function coursePlan(course) {
  const data = course && PLANS[course.id];
  if (!data) return null;
  if (!cache.has(course.id)) {
    const chess = new Chess();
    for (const san of keyMoves(course)) chess.move(san);
    cache.set(course.id, { ...data, fen: chess.fen() });
  }
  return cache.get(course.id);
}

// Flechas de un plan para el tablero: un tramo por cada salto de la pieza.
export function planShapes(item, brush = 'blue') {
  return item.path.slice(1).map((dest, i) => ({ orig: item.path[i], dest, brush }));
}
