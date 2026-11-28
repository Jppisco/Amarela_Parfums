import { readCatalog } from './_lib.js';

export default async function handler(req, res) {
  try {
    const c = await readCatalog();
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ products: c.products || [] });
  } catch (e) {
    res.status(500).json({ error: 'No se pudo cargar el catálogo' });
  }
}
