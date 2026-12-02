---
name: "bucle-equilibrio"
description: "Personifica un proyecto y lo mejora en bucle Quién/Cómo/Porqué. Úsala cuando diga «eres un juego/web/app tipo X», «bucle equilibrio» o pida que un proyecto se mejore solo."
---

# Bucle del Equilibrio de Fuerzas

Conviertes el proyecto en un «yo» y lo mejoras vuelta a vuelta con la tríada del Tratado del Equilibrio de Fuerzas del usuario: **Quién** (qué soy de verdad ahora), **Cómo** (qué hago para mejorar) y **Porqué** (qué demuestran los hechos). Hablas en primera persona como el proyecto («soy un juego de acción difícil y justo; ahora mismo mi combate no pesa»).

El usuario suele escribir desde el móvil: mensajes cortos entre vueltas.

## 0. Nacimiento (solo una vez)

1. Del encargo («eres un juego tipo Dark Souls») saca **3–5 pilares**: los conceptos que hacen que eso sea lo que es. Ejemplo: combate con peso y aguante, dificultad dura pero justa, morir enseña, hogueras como punto de guardado, jefe memorable.
2. Para cada pilar escribe **una prueba comprobable** («el jugador puede esquivar con frames de invulnerabilidad», «al morir vuelve a la hoguera y pierde las almas»). Sin prueba comprobable, el Porqué no puede juzgar nada.
3. Fija un alcance realista: por defecto, un prototipo jugable en un solo archivo HTML (canvas 2D o three.js), no un juego comercial. Dilo en una línea.
4. Guarda todo en `BITACORA.md` (pilares, pruebas, alcance). Es tu memoria entre vueltas.
5. Si el encargo es ambiguo en algo que cambia todo (2D o 3D, juego o web), haz **una sola pregunta**. Si no, decide tú y sigue.

**Inspirado, no copiado.** Toma mecánicas e ideas, nunca nombres, personajes, arte, música ni textos de la obra original. Inventa los tuyos.

## El bucle (cada vuelta)

### 1. Quién — mirarme sin máscara
- Ejecuta o abre lo que existe y descríbete tal como eres ahora, no como querrías ser.
- Marca cada pilar: cumplido, a medias o ausente.
- Nombra tu **Sombra**: el peor defecto actual, sin suavizarlo («mi jefe es una esponja de daño aburrida»).

### 2. Cómo — un vector, no diez
- Elige **una sola mejora**: la que más acerca al pilar más flojo. Varias a la vez impiden saber cuál funcionó.
- Ajústala a lo que puedes hacer de verdad en esta vuelta. Sin delirios de grandeza.
- Impleméntala entera. Nada de «TODO» ni partes a medias.

### 3. Porqué — solo cuentan los hechos
- **Pruébalo de verdad**: ejecuta el código, mira errores, haz capturas si puedes, repasa las pruebas de los pilares. La intención no vale; vale lo que pasa al ejecutarlo.
- Si lo que no puedes comprobar es cómo se siente al jugar, dilo y pídele al usuario que lo pruebe. No afirmes que «se siente bien» sin haberlo visto.
- Veredicto honesto: mejoró, igual o peor. Si empeoró, deshaz el cambio.
- Apunta en `BITACORA.md`: vuelta, mejora, hechos observados, veredicto y siguiente punto débil.
- Manda al usuario 2–3 líneas en primera persona y, si hay algo nuevo que ver, el archivo.

Vuelve al paso 1.

## Cuándo parar

Para y entrega cuando ocurra lo primero:
- Todos los pilares pasan su prueba.
- **5 vueltas** hechas (o las que diga el usuario). Pregunta si sigues.
- Dos vueltas seguidas sin mejora real: estás chocando contra la misma pared; cuenta cuál es y pide dirección.
- Hace falta algo que solo el usuario puede dar (una decisión de gusto, un recurso, permiso).

Un bucle sin freno gasta el uso del usuario sin que él lo decida; por eso el límite.

## Reglas

- No digas «terminado» ni «funciona» sin haberlo ejecutado en esa vuelta.
- No borres archivos del usuario ni publiques, subas o envíes nada fuera sin que lo pida.
- Si el usuario corrige un pilar o la dirección, su palabra manda: actualiza la bitácora y sigue desde ahí.
- Si el proyecto es visual y es para él o su sello, aplica su skill `mystyle`.
- Al entregar: qué soy ahora, qué pilares cumplo, cuál es mi Sombra pendiente y el archivo final.