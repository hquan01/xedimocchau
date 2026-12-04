const LOCATIONS = {
  "moc-chau-center": { latitude: 20.8444, longitude: 104.6467 },
  "nong-truong": { latitude: 20.8528, longitude: 104.7083 },
  "van-ho": { latitude: 20.7578, longitude: 104.7833 }
};
export default async function handler(req, res) {
  const id = String(req.query?.location || "moc-chau-center");
  const loc = LOCATIONS[id];
  if (!loc) return res.status(400).json({ error: "Vị trí dự báo không hợp lệ." });
  const params = new URLSearchParams({
    latitude: String(loc.latitude), longitude: String(loc.longitude), timezone: "Asia/Ho_Chi_Minh", forecast_days: "7",
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m",
    hourly: "temperature_2m,precipitation_probability,weather_code",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,sunrise,sunset"
  });
  try {
    const upstream = await fetch("https://api.open-meteo.com/v1/forecast?" + params.toString(), { cache: "no-store" });
    if (!upstream.ok) return res.status(502).json({ error: "Nguồn Open-Meteo chưa trả dữ liệu dự báo.", upstreamStatus: upstream.status });
    const data = await upstream.json();
    if (!data?.current || !Array.isArray(data?.hourly?.time) || !Array.isArray(data?.daily?.time)) return res.status(502).json({ error: "Dữ liệu thời tiết chưa đầy đủ." });
    res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    return res.status(200).json(data);
  } catch {
    res.setHeader("Cache-Control", "no-store");
    return res.status(502).json({ error: "Không kết nối được nguồn dự báo Open-Meteo." });
  }
}