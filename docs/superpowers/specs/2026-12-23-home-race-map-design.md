# Home con mapa de carreras

**Para qué:** elegir carrera por dónde está, no solo por fecha, y que la home comparta lenguaje con el planificador.

**Qué es:** mapa de España a pantalla completa con las carreras; panel flotante izquierdo con las estrategias y derecho con el listado.

- Pines con la inclinación del logo (~32°) y la distancia dentro. Los que se pisan se agrupan con el número de carreras.
- Mapa y lista conectados: pasar por una fila resalta su pin; pulsarla acerca el mapa y abre la ficha. Los filtros afectan a ambos.
- Al elegir una carrera se dibuja su recorrido completo y el mapa lo encuadra. La ficha se apoya en su punto más al norte para no taparlo; en móvil no hay ficha, los datos están en la lista.
- Al pulsar un pin se abre una ficha en el mapa; no se sale de la home hasta pulsar "Cargar en el planificador".
- Un grupo separable acerca el mapa; si las salidas coinciden, la ficha lista todas.
- Botones Península / Canarias (este último solo si hay carreras allí).
- Móvil (<1024px): mapa arriba y panel inferior con pestañas.

**Ubicación, enfoques:**
1. Columnas lat/lng en la tabla: exige SQL a mano y tocar el importador.
2. Leer cada GPX entero: 1,3 MB hoy, y crece.
3. **Elegido:** leer solo los primeros 8 KB de cada GPX (Range) y guardar el punto en localStorage. Sin cambios en la base de datos.

**Fuera:** cambios en el planificador, en los datos y en el importador.
