# Respuestas — API de Rastro con Express y MongoDB

## Ejercicio 0 — Push directo a `main`

```text
remote: error: GH013: Repository rule violations found for refs/heads/main.
remote: - Changes must be made through a pull request.
remote: - 2 of 2 required status checks are expected.
 ! [remote rejected] main -> main (push declined due to repository rule violations)
```

GitHub rechaza el push: `main` está protegida y solo se puede cambiar con una PR que tenga los checks `htmlhint` y `lint` en verde.

## Pregunta 1 — `GET /api/health` con MongoDB parado

Recibo un **`500`** con `{ "error": "Error interno del servidor" }`. `getDb().command({ ping: 1 })` lanza un `MongoServerSelectionError` a los 5 segundos (`serverSelectionTimeoutMS`), Express 5 pasa ese error al **manejador de errores** (el paso 5 de `index.ts`), que lo escribe en la terminal y responde el mensaje genérico.

## Pregunta 2 — `find(req.query)` con `?price=380`

Todo lo que llega en una URL es **texto**: `req.query` vale `{ price: "380" }`. MongoDB compara también el tipo, y en la base de datos el precio es el número `380`, no el texto `"380"`, así que no hay ningún anuncio que coincida. (`?category=Cars` sí funciona porque la categoría ya es un texto.)

## Pregunta 3 — ¿Por qué se ignoran `views` y `status`?

Porque los decide la API, no el cliente: un anuncio nuevo siempre empieza `AVAILABLE` y con 0 visitas. Si no los ignorara, cualquiera podría publicar un anuncio con 9999 visitas falsas para salir como «popular», o crearlo directamente como `SOLD` o `RESERVED` y romper el flujo de ofertas.

## Pregunta 4 — ¿El `PATCH` debe cambiar la copia `listing.price` de la oferta?

No. La copia de la oferta guarda el precio **que tenía el anuncio cuando Sara ofertó** (380 €): es un dato histórico que explica su oferta de 340 €. Si se cambiara, parecería que Sara ofertó sobre 350 €. Las copias que sí habría que actualizar son las que deben estar siempre al día (por ejemplo, el nombre del vendedor si lo cambia).
