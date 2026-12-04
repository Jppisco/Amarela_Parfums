import { put, del } from "@vercel/blob";
import { readCatalog, writeCatalog, authed } from "./_lib.js";

const CATS = ["hombre", "mujer", "unisex"];

function fields(b) {
  const t = (v, n) =>
    String(v || "")
      .trim()
      .slice(0, n);
  const py = b.pyramid || {};
  return {
    category: b.category,
    name: t(b.name, 120),
    price: t(b.price, 40),
    desc: t(b.desc, 800),
    pyramid: {
      salida: t(py.salida, 300),
      corazon: t(py.corazon, 300),
      fondo: t(py.fondo, 300),
    },
  };
}

async function upload(id, imgs) {
  const urls = [];
  for (const [i, d] of (Array.isArray(imgs) ? imgs : [])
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
    urls.push(r.url);
  }
  return urls;
}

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

    if (b.action === "add" || b.action === "edit") {
      const f = fields(b);
      if (!f.name) return res.status(400).json({ error: "Falta el nombre" });
      if (!CATS.includes(f.category))
        return res.status(400).json({ error: "Categoría inválida" });

      if (b.action === "add") {
        const id = Date.now().toString(36);
        cat.products.unshift({ id, ...f, images: await upload(id, b.images) });
      } else {
        const p = cat.products.find((x) => x.id === b.id);
        if (!p)
          return res.status(404).json({ error: "Producto no encontrado" });
        Object.assign(p, f);
        if (Array.isArray(b.images) && b.images.length) {
          const old = p.images || [];
          const fresh = await upload(p.id, b.images);
          if (fresh.length) {
            p.images = fresh;
            if (old.length) {
              try {
                await del(old);
              } catch (_) {}
            }
          }
        }
      }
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
