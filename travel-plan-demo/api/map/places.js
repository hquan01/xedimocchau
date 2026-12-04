const SOURCE = "https://xedimocchau.com/api/map/places";

export default async function handler(_req, res) {
  try {
    const upstream = await fetch(SOURCE, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!upstream.ok) {
      res.setHeader("Cache-Control", "no-store");
      return res.status(502).json({
        error: "Không lấy được dữ liệu bản đồ công khai từ website chính.",
        upstreamStatus: upstream.status,
      });
    }

    const payload = await upstream.json();
    if (!Array.isArray(payload)) {
      res.setHeader("Cache-Control", "no-store");
      return res.status(502).json({ error: "Dữ liệu bản đồ trả về không đúng định dạng." });
    }

    // Keep only public map fields needed by Travel Plan. Exclude embedded data URLs
    // so a large admin photo upload cannot make the demo feed excessively heavy.
    const places = payload
      .filter((p) =>
        p &&
        typeof p.id === "string" &&
        typeof p.name === "string" &&
        typeof p.category === "string" &&
        Number.isFinite(p.lat) &&
        Number.isFinite(p.lng)
      )
      .map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        lat: p.lat,
        lng: p.lng,
        description: typeof p.description === "string" ? p.description : "",
        highlights: typeof p.highlights === "string" ? p.highlights : "",
        price: typeof p.price === "string" ? p.price : "",
        hours: typeof p.hours === "string" ? p.hours : "",
        condition: typeof p.condition === "string" ? p.condition : "",
        source: typeof p.source === "string" ? p.source : "",
        photos: Array.isArray(p.photos)
          ? p.photos
              .filter((photo) => photo && typeof photo.url === "string" && /^https:\/\//i.test(photo.url))
              .slice(0, 4)
              .map((photo) => ({
                url: photo.url,
                caption: typeof photo.caption === "string" ? photo.caption : "",
              }))
          : [],
      }));

    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    return res.status(200).json(places);
  } catch {
    res.setHeader("Cache-Control", "no-store");
    return res.status(502).json({ error: "Không kết nối được tới dữ liệu bản đồ của website chính." });
  }
}
