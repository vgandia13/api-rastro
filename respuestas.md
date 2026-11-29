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
