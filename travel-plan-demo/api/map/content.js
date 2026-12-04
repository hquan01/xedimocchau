const BASE = "https://xedimocchau.com/api/map/content";
const ALLOWED = new Set(["articles", "destinations", "explore"]);
export default async function handler(req, res) {
  const kind = String(req.query?.kind || "articles");
  if (!ALLOWED.has(kind)) return res.status(400).json({ error: "Loại nội dung không được hỗ trợ." });
  try {
    const upstream = await fetch(`${BASE}?kind=${encodeURIComponent(kind)}`, { headers: { Accept: "application/json" }, cache: "no-store" });
    if (!upstream.ok) {
      res.setHeader("Cache-Control", "no-store");
      return res.status(502).json({ error: "Không lấy được nội dung công khai từ website chính.", upstreamStatus: upstream.status });
    }
    const payload = await upstream.json();
    if (!payload || !Array.isArray(payload.items)) {
      res.setHeader("Cache-Control", "no-store");
      return res.status(502).json({ error: "Dữ liệu nội dung trả về không đúng định dạng." });
    }
    const items = payload.items.filter((item) => item && !item.isDeleted && item.isPublished !== false);
    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    return res.status(200).json({ items, source: BASE, kind, fetchedAt: new Date().toISOString() });
  } catch {
    res.setHeader("Cache-Control", "no-store");
    return res.status(502).json({ error: "Không kết nối được tới nội dung công khai của website chính." });
  }
}