const SOURCE = "https://xedimocchau.com/api/map/places";
const PARTNER_CATEGORIES = new Set(["stay", "hotel", "farm", "food", "cafe", "resort", "camp"]);
function vietnamToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
}
export default async function handler(_req, res) {
  try {
    const upstream = await fetch(SOURCE, { headers: { Accept: "application/json" }, cache: "no-store" });
    if (!upstream.ok) {
      res.setHeader("Cache-Control", "no-store");
      return res.status(502).json({ error: "Không lấy được dữ liệu bản đồ công khai từ website chính.", upstreamStatus: upstream.status });
    }
    const payload = await upstream.json();
    if (!Array.isArray(payload)) {
      res.setHeader("Cache-Control", "no-store");
      return res.status(502).json({ error: "Dữ liệu bản đồ trả về không đúng định dạng." });
    }
    const today = vietnamToday();
    const places = payload
      .filter((p) => p && p.active === true)
      .filter((p) => !PARTNER_CATEGORIES.has(p.category) || p.partner === true)
      .filter((p) => !p.start || p.start <= today)
      .filter((p) => !p.end || p.end >= today)
      .filter((p) => typeof p.id === "string" && typeof p.name === "string" && typeof p.category === "string" && Number.isFinite(p.lat) && Number.isFinite(p.lng))
      .map((p) => ({
        id: p.id, name: p.name, category: p.category,
        icon: typeof p.icon === "string" ? p.icon : "",
        lat: p.lat, lng: p.lng, active: p.active === true, partner: p.partner === true,
        start: typeof p.start === "string" ? p.start : "",
        end: typeof p.end === "string" ? p.end : "",
        description: typeof p.description === "string" ? p.description : "",
        highlights: typeof p.highlights === "string" ? p.highlights : "",
        price: (typeof p.price === "string" || typeof p.price === "number") ? String(p.price) : "",
        hours: (typeof p.hours === "string" || typeof p.hours === "number") ? String(p.hours) : "",
        condition: typeof p.condition === "string" ? p.condition : "",
        contact: typeof p.contact === "string" ? p.contact : "",
        source: typeof p.source === "string" && /^https:\/\//i.test(p.source) ? p.source : "",
        photos: Array.isArray(p.photos) ? p.photos.filter((photo) => photo && typeof photo.url === "string" && /^https:\/\//i.test(photo.url)).slice(0, 4).map((photo) => ({
          url: photo.url,
          caption: typeof photo.caption === "string" ? photo.caption : "",
          credit: typeof photo.credit === "string" ? photo.credit : "",
          source: typeof photo.source === "string" && /^https:\/\//i.test(photo.source) ? photo.source : "",
          license: typeof photo.license === "string" ? photo.license : "",
          date: typeof photo.date === "string" ? photo.date : ""
        })) : []
      }));
    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    return res.status(200).json(places);
  } catch {
    res.setHeader("Cache-Control", "no-store");
    return res.status(502).json({ error: "Không kết nối được tới dữ liệu bản đồ của website chính." });
  }
}