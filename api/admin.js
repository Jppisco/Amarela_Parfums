import { put, del } from "@vercel/blob";
import { readCatalog, writeCatalog, authed } from "./_lib.js";

export default async function handler(req, res) {
  if (req.method !== "POST")
    return res.status(405).json({ error: "Método no permitido" });
  if (!authed(req))
    return res.status(401).json({ error: "Usuario o contraseña incorrectos" });
  const b = req.body || {};
  try {
    if (b.action === "login") return res.json({ ok: true });

    const cat = await readCatalog();
    cat.products = cat.products || [];

    if (b.action === "add") {
      const name = String(b.name || "")
        .trim()
        .slice(0, 120);
      if (!name) return res.status(400).json({ error: "Falta el nombre" });
      if (!["hombre", "mujer", "unisex"].includes(b.category))
        return res.status(400).json({ error: "Categoría inválida" });
      const id = Date.now().toString(36);
      const images = [];
      for (const [i, d] of (Array.isArray(b.images) ? b.images : [])
        .slice(0, 5)
        .entries()) {
        const m = /^data:image\/jpeg;base64,(.+)$/.exec(d || "");
        if (!m) continue;
        const buf = Buffer.from(m[1], "base64");
        if (buf.length > 1300000) continue;
        const r = await put(`img/${id}-${i}.jpg`, buf, {
          access: "public",
          contentType: "image/jpeg",
          addRandomSuffix: true,
        });
        images.push(r.url);
      }
      cat.products.unshift({
        id,
        category: b.category,
        name,
        price: String(b.price || "")
          .trim()
          .slice(0, 40),
        desc: String(b.desc || "")
          .trim()
          .slice(0, 800),
        images,
      });
      await writeCatalog(cat);
      return res.json({ ok: true, products: cat.products });
    }

    if (b.action === "delete") {
      const p = cat.products.find((x) => x.id === b.id);
      if (p) {
        cat.products = cat.products.filter((x) => x.id !== b.id);
        await writeCatalog(cat);
        if (p.images && p.images.length) {
          try {
            await del(p.images);
          } catch (_) {}
        }
      }
      return res.json({ ok: true, products: cat.products });
    }
    res.status(400).json({ error: "Acción inválida" });
  } catch (e) {
    res.status(500).json({ error: "Error del servidor: " + e.message });
  }
}
