import { Router } from "express";
import { ObjectId } from "mongodb";
import type { Filter } from "mongodb";
import { listingsCollection, offersCollection, usersCollection } from "../db";
import type { Listing } from "../types";

const router = Router();

// Lo que se enseña de cada anuncio en un listado
const LIST_FIELDS = { title: 1, price: 1, category: 1, city: 1, status: 1 };

// ---------- GET /api/listings (listado con filtros) ----------
router.get("/", async (req, res) => {
  const filter: Filter<Listing> = {};

  if (typeof req.query.category === "string") {
    filter.category = req.query.category;
  }

  if (typeof req.query.city === "string") {
    filter.city = req.query.city;
  }

  if (req.query.maxPrice !== undefined) {
    // Todo lo que llega en la URL es texto: hay que convertirlo
    const maxPrice = Number(req.query.maxPrice);
    if (typeof req.query.maxPrice !== "string" || req.query.maxPrice.trim() === "" || Number.isNaN(maxPrice)) {
      res.status(400).json({ error: "maxPrice tiene que ser un número" });
      return;
    }
    filter.price = { $lte: maxPrice };
  }

  const listings = await listingsCollection()
    .find(filter)
    .project(LIST_FIELDS)
    .sort({ publishedAt: -1 })
    .toArray();

  res.json(listings);
});

// ---------- GET /api/listings/:id (ficha: suma una visita) ----------
router.get("/:id", async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    res.status(400).json({ error: "El id no tiene un formato válido" });
    return;
  }

  const listing = await listingsCollection().findOneAndUpdate(
    { _id: new ObjectId(req.params.id) },
    { $inc: { views: 1 } },
    { returnDocument: "after" },
  );

  if (!listing) {
    res.status(404).json({ error: "No existe ningún anuncio con ese id" });
    return;
  }

  res.json(listing);
});

// ---------- GET /api/listings/:id/offers (ofertas de un anuncio) ----------
router.get("/:id/offers", async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    res.status(400).json({ error: "El id no tiene un formato válido" });
    return;
  }

  const listingId = new ObjectId(req.params.id);
  const exists = await listingsCollection().countDocuments({ _id: listingId }, { limit: 1 });
  if (!exists) {
    res.status(404).json({ error: "No existe ningún anuncio con ese id" });
    return;
  }

  const offers = await offersCollection().find({ "listing.id": listingId }).sort({ createdAt: -1 }).toArray();
  res.json(offers);
});

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

// ---------- POST /api/listings (publicar) ----------
router.post("/", async (req, res) => {
  const body = req.body ?? {};

  for (const field of ["title", "description", "category", "city"]) {
    if (!isNonEmptyString(body[field])) {
      res.status(400).json({ error: `${field} es obligatorio y tiene que ser un texto` });
      return;
    }
  }

  if (typeof body.price !== "number" || !Number.isFinite(body.price) || body.price < 0) {
    res.status(400).json({ error: "price tiene que ser un número mayor o igual que 0" });
    return;
  }

  if (body.attributes !== undefined && (typeof body.attributes !== "object" || body.attributes === null || Array.isArray(body.attributes))) {
    res.status(400).json({ error: "attributes tiene que ser un objeto" });
    return;
  }

  if (typeof body.sellerId !== "string" || !ObjectId.isValid(body.sellerId)) {
    res.status(400).json({ error: "sellerId no tiene un formato válido" });
    return;
  }

  // MongoDB no comprueba las referencias: lo hacemos nosotros
  const seller = await usersCollection().findOne({ _id: new ObjectId(body.sellerId) });
  if (!seller) {
    res.status(400).json({ error: "No existe ningún usuario con ese sellerId" });
    return;
  }

  // Campo a campo: nunca guardamos req.body tal cual
  const listing: Listing = {
    title: body.title.trim(),
    description: body.description.trim(),
    price: body.price,
    category: body.category.trim(),
    status: "AVAILABLE",
    city: body.city.trim(),
    publishedAt: new Date(),
    views: 0,
    seller: { id: seller._id, name: seller.name },
    photos: [],
    attributes: body.attributes ?? {},
  };

  const result = await listingsCollection().insertOne(listing);
  res.status(201).json({ _id: result.insertedId, ...listing });
});

// ---------- PATCH /api/listings/:id (cambiar el precio) ----------
router.patch("/:id", async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    res.status(400).json({ error: "El id no tiene un formato válido" });
    return;
  }

  const price = req.body?.price;
  if (typeof price !== "number" || !Number.isFinite(price) || price < 0) {
    res.status(400).json({ error: "price tiene que ser un número mayor o igual que 0" });
    return;
  }

  // Solo se cambia el precio: cualquier otro campo del body se ignora
  const listing = await listingsCollection().findOneAndUpdate(
    { _id: new ObjectId(req.params.id) },
    { $set: { price } },
    { returnDocument: "after" },
  );

  if (!listing) {
    res.status(404).json({ error: "No existe ningún anuncio con ese id" });
    return;
  }

  res.json(listing);
});

// ---------- DELETE /api/listings/:id ----------
router.delete("/:id", async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    res.status(400).json({ error: "El id no tiene un formato válido" });
    return;
  }

  const result = await listingsCollection().deleteOne({ _id: new ObjectId(req.params.id) });

  if (result.deletedCount === 0) {
    res.status(404).json({ error: "No existe ningún anuncio con ese id" });
    return;
  }

  res.status(204).end();
});

export default router;
