import { build } from "esbuild";
import { mkdir, writeFile, readdir, unlink } from "node:fs/promises";
import path from "node:path";
import {travelBudgetWidget,travelBudgetCss} from "./travel-budget-widget.mjs";
import {travelTodayPath,travelTodayWidget,travelTodayCss} from "./travel-today-widget.mjs";
import {smartTravelPath,smartTravelWidget,smartTravelCss} from "./smart-travel-widget.mjs";

const root = process.cwd();
const base = "https://xedimocchau.com";
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[ch]));
const safeJson = value => JSON.stringify(value).replace(/</g, "\\u003c");
const loadTs = async file => {
  const result = await build({
    entryPoints: [path.join(root, file)],
    bundle: true,
    write: false,
    platform: "node",
    format: "esm",
    logLevel: "silent"
  });
  return import("data:text/javascript;base64," + Buffer.from(result.outputFiles[0].text).toString("base64"));
};
const [articleData, guideData, slugData, serviceData] = await Promise.all([
  loadTs("src/data/articles.ts"),
  loadTs("src/data/travelGuides.ts"),
  loadTs("src/lib/articleSeo.ts"),
  loadTs("src/data/seoPages.ts")
]);
const articles = [...new Map([...articleData.INITIAL_ARTICLES, ...guideData.NEW_TRAVEL_GUIDES].map(item => [item.id, item])).values()]
  .filter(item => !item.isDeleted && item.isPublished !== false && Array.isArray(item.content));
const slugs = slugData.SEO_ARTICLE_SLUGS;
const services = serviceData.SEO_SERVICE_PAGES;
const extraPages = serviceData.SEO_EXTRA_PAGES;
const photos = {
  "guide-1": "/mocchau-hero-v5.jpg",
  "guide-2": "/mocchau-tea-v5.jpg",
  "guide-3": "/mocchau-stay-v5.jpg",
  "guide-4": "/mocchau-flower-v5.jpg"
};
const nav = '<a href="/">Trang chủ</a><a href="/dich-vu">Dịch vụ xe</a><a href="/cam-nang">Cẩm nang</a><a href="/tap-chi-du-lich">Tạp chí du lịch</a><a href="/moc-chau-hom-nay">Mộc Châu hôm nay</a><a href="/dia-diem-du-lich">Địa điểm</a><a href="/luu-tru">Lưu trú</a><a href="/an-uong">Ăn uống</a><a href="/ban-do-du-lich/">Bản đồ</a><a href="/lap-lich-trinh-moc-chau">Lập lịch trình</a><a href="/gioi-thieu">Giới thiệu</a>';
const css = [
  ":root{color-scheme:light}*{box-sizing:border-box}body{margin:0;background:#f7faf7;color:#17382b;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;line-height:1.7}a{color:#146c49}a:hover{text-decoration:underline}",
  "header{background:#fff;border-bottom:1px solid #dfeee6}header .inner{max-width:1100px;margin:auto;padding:12px 20px;display:flex;align-items:center;justify-content:space-between;gap:18px;flex-wrap:wrap}header img{width:200px;max-width:44vw;height:auto}nav{display:flex;flex-wrap:wrap;gap:14px}nav a{font-weight:650;text-decoration:none;font-size:13px}",
  "main{max-width:960px;margin:24px auto 70px;padding:0 18px}article,.hub{background:#fff;border:1px solid #dfede3;border-radius:22px;padding:clamp(20px,4vw,46px);box-shadow:0 12px 25px #163e2910}.eyebrow{font-weight:800;font-size:12px;letter-spacing:.08em;color:#22714c;text-transform:uppercase}.breadcrumbs{font-size:13px;color:#60756a;margin:0 0 18px}.breadcrumbs a{color:#386b50}h1{font-size:clamp(26px,5vw,39px);line-height:1.25;margin:10px 0 18px}h2{font-size:22px;line-height:1.35;margin-top:30px}.lead{font-size:17px;color:#41574d}figure{margin:24px 0}figure img{display:block;width:100%;max-height:380px;object-fit:cover;border-radius:18px}figure figcaption{font-size:12px;color:#66776d;margin-top:7px}p{margin:16px 0;overflow-wrap:break-word;white-space:pre-line}.note{background:#fff8e8;border-left:4px solid #d6a444;padding:14px 18px;border-radius:10px;font-size:13px}",
  ".cta{display:flex;gap:10px;flex-wrap:wrap;margin:30px 0;padding:22px;border-radius:18px;background:#e4f5eb;align-items:center}.cta a{border-radius:12px;background:#1b4332;color:#fff;padding:12px 20px;text-decoration:none;font-weight:800}.cta a.secondary{background:#fff;color:#1b4332;border:1px solid #1b4332}.cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:22px}.card{display:block;border:1px solid #dfede3;border-radius:16px;padding:18px;text-decoration:none;background:#fff}.card h2,.card h3{margin:0 0 8px;font-size:18px;line-height:1.4}.card p{margin:0;color:#566960;font-size:14px}.meta{font-size:12px;color:#64776b;margin:0 0 8px}.faq{border-top:1px solid #e4eee7;padding:14px 0}.faq summary{font-weight:750;cursor:pointer}.faq p{margin:10px 0 0}footer{text-align:center;padding:32px 18px;color:#566960;background:#eef5f0;font-size:13px}",
  "@media(max-width:640px){header .inner{padding:10px 14px}nav{gap:10px}nav a{font-size:12px}.cards{grid-template-columns:1fr}main{margin-top:14px}}"
].join("");
const orgRef = { "@id": base + "/#business" };
const dateIso = value => {
  if (!value) return "";
  const text = String(value).trim();
  const dmy = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  const date = dmy ? new Date(Date.UTC(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]))) : new Date(text);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
};
const breadcrumb = (items, currentUrl) => ({
  "@type": "BreadcrumbList",
  "@id": currentUrl + "#breadcrumb",
  itemListElement: items.map((item, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: item.name,
    item: item.url
  }))
});
const breadcrumbHtml = items => '<nav class="breadcrumbs" aria-label="Đường dẫn">' +
  items.map((item, index) => (index ? " › " : "") + (item.url ? '<a href="' + escapeHtml(item.url.replace(base, "") || "/") + '">' + escapeHtml(item.name) + "</a>" : "<span>" + escapeHtml(item.name) + "</span>")).join("") +
  "</nav>";
function shell({ title, description, pathname, image, body, graph, type = "website" }) {
  const url = base + pathname;
  const imageUrl = image && image.startsWith("http") ? image : base + (image || "/og-mocchau-1200x630.jpg");
  const json = safeJson(graph || {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: title,
    description,
    url,
    inLanguage: "vi-VN"
  });
  return '<!doctype html><html lang="vi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + escapeHtml(title) + '</title><meta name="description" content="' + escapeHtml(description) + '">' +
    '<meta name="robots" content="index,follow,max-image-preview:large"><link rel="canonical" href="' + escapeHtml(url) + '">' +
    '<meta property="og:type" content="' + escapeHtml(type) + '"><meta property="og:locale" content="vi_VN"><meta property="og:site_name" content="Xe Đi Mộc Châu – QT Limousine">' +
    '<meta property="og:url" content="' + escapeHtml(url) + '"><meta property="og:title" content="' + escapeHtml(title) + '">' +
    '<meta property="og:description" content="' + escapeHtml(description) + '"><meta property="og:image" content="' + escapeHtml(imageUrl) + '">' +
    '<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="' + escapeHtml(title) + '">' +
    '<meta name="twitter:description" content="' + escapeHtml(description) + '"><meta name="twitter:image" content="' + escapeHtml(imageUrl) + '">' +
    '<link rel="icon" href="/brand-xedimocchau-favicon.ico"><script type="application/ld+json">' + json + '</script><style>' + css + (travelBudgetWidget(pathname)?travelBudgetCss:'') + (pathname===travelTodayPath?travelTodayCss:'') + (pathname===smartTravelPath?smartTravelCss:'') +
    '</style><script defer src="/seo-traffic.js"></script></head><body><header><div class="inner"><a href="/" aria-label="Trang chủ Xe Đi Mộc Châu"><img src="/brand-xedimocchau-header.png" width="520" height="114" alt="Xe Đi Mộc Châu – QT Limousine"></a><nav aria-label="Điều hướng chính">' + nav +
    '</nav></div></header><main>' + body + '</main><footer>Xe Đi Mộc Châu – QT Limousine · Tư vấn chuyến xe Hà Nội – Mộc Châu · <a href="tel:0971050324">0971 050 324</a> · <a href="https://zalo.me/0971050324" rel="noopener">Zalo</a></footer></body></html>';
}
function articleBody(content) {
  return (content || []).filter(item => typeof item === "string").map(item => {
    if (item.startsWith("### ")) return "<h3>" + escapeHtml(item.slice(4)) + "</h3>";
    if (item.startsWith("## ")) return "<h2>" + escapeHtml(item.slice(3)) + "</h2>";
    return "<p>" + escapeHtml(item) + "</p>";
  }).join("");
}
const coreServiceLinks = [
  '<li><a href="/dich-vu/xe-limousine-ha-noi-moc-chau">Xe Limousine Hà Nội – Mộc Châu</a></li>',
  '<li><a href="/dich-vu/xe-limousine-moc-chau-ha-noi">Xe Limousine Mộc Châu – Hà Nội</a></li>',
  '<li><a href="/dich-vu/xe-ghep-ha-noi-moc-chau">Xe ghép Hà Nội – Mộc Châu</a></li>',
  '<li><a href="/dich-vu/bao-xe-rieng-ha-noi-moc-chau">Bao xe riêng Hà Nội – Mộc Châu</a></li>'
].join("");
const guideDir=path.join(root,"public","cam-nang");
await mkdir(guideDir,{recursive:true});
for(const name of await readdir(guideDir))if(name.endsWith(".html"))await unlink(path.join(guideDir,name));
const articlePaths = [];
for (const article of articles) {
  const slug = article.slug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(article.slug) ? article.slug : slugs[article.id] || article.id;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) continue;
  const pathname = "/cam-nang/" + slug;
  const url = base + pathname;
  const title = article.seoTitle || article.title;
  const description = article.metaDescription || article.excerpt || "";
  const image = photos[article.id] || article.imageUrl || "/og-mocchau-1200x630.jpg";
  const imageAlt = article.imageAlt || article.title;
  const published = dateIso(article.date);
  const modified = dateIso(article.updatedAt);
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": url + "#article",
        headline: article.title,
        name: title,
        description,
        image: [image.startsWith("http") ? image : base + image],
        mainEntityOfPage: url,
        inLanguage: "vi-VN",
        author: { "@type": "Organization", name: "Xe Đi Mộc Châu" },
        publisher: { "@type": "Organization", name: "Xe Đi Mộc Châu – QT Limousine", url: base },
        ...(published ? { datePublished: published } : {}),
        ...(modified ? { dateModified: modified } : {})
      },
      breadcrumb([
        { name: "Trang chủ", url: base + "/" },
        { name: "Cẩm nang du lịch", url: base + "/cam-nang" },
        { name: article.title, url }
      ], url)
    ]
  };
  const crumbs = breadcrumbHtml([
    { name: "Trang chủ", url: base + "/" },
    { name: "Cẩm nang du lịch", url: base + "/cam-nang" },
    { name: article.title }
  ]);
  const body = '<article>' + crumbs + '<p class="eyebrow">Cẩm nang du lịch Mộc Châu · ' + escapeHtml(article.categoryLabel || "Kinh nghiệm") +
    '</p><h1>' + escapeHtml(article.title) + '</h1><p class="lead">' + escapeHtml(article.excerpt) + '</p>' +
    '<figure><img src="' + escapeHtml(image) + '" width="1200" height="630" alt="' + escapeHtml(imageAlt) + '" fetchpriority="high"><figcaption>' + escapeHtml(imageAlt) + '</figcaption></figure>' +
    '<div class="note">Thông tin về mùa hoa, giờ mở cửa, giá vé, đường đi và tình trạng điểm tham quan có thể thay đổi. Hãy kiểm tra với đơn vị cung cấp hoặc người quản lý điểm đến trước khi khởi hành.</div>' +
    '<div class="article-body">' + articleBody(article.content) + '</div>' +
    '<div class="cta"><div><strong>Đang lên kế hoạch đi Mộc Châu?</strong><p>Tra cứu phương tiện, ngày đi và điểm đón trả trước khi chốt chuyến.</p></div><a href="/dich-vu/xe-limousine-ha-noi-moc-chau">Xem dịch vụ xe</a><a class="secondary" href="/dich-vu">Tất cả dịch vụ</a></div>' +
    '<h2>Dịch vụ di chuyển liên quan</h2><ul>' + coreServiceLinks + '</ul>' +
    '<p><a href="/cam-nang">Xem toàn bộ cẩm nang du lịch Mộc Châu</a></p></article>';
  const html = shell({ title, description, pathname, image, body, graph, type: "article" });
  const file = path.join(root, "public", "cam-nang", slug + ".html");
  await mkdir(path.dirname(file), { recursive: true });
  // Public article HTML is served dynamically by the CMS renderer.
  articlePaths.push({ path: pathname, lastmod: modified ? modified.slice(0, 10) : "" });
}
const servicePaths = [];
for (const service of services) {
  const pathname = "/dich-vu/" + service.slug;
  const url = base + pathname;
  const image = "/og-mocchau-1200x630.jpg";
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": url + "#webpage",
        name: service.title,
        description: service.description,
        url,
        inLanguage: "vi-VN",
        mainEntity: { "@id": url + "#service" },
        breadcrumb: { "@id": url + "#breadcrumb" }
      },
      {
        "@type": "Service",
        "@id": url + "#service",
        name: service.name,
        serviceType: service.serviceType,
        description: service.description,
        url,
        provider: orgRef,
        areaServed: service.areaServed.map(name => ({ "@type": "Place", name }))
      },
      breadcrumb([
        { name: "Trang chủ", url: base + "/" },
        { name: "Dịch vụ xe", url: base + "/dich-vu" },
        { name: service.name, url }
      ], url)
    ]
  };
  const crumbs = breadcrumbHtml([
    { name: "Trang chủ", url: base + "/" },
    { name: "Dịch vụ xe", url: base + "/dich-vu" },
    { name: service.name }
  ]);
  const sections = service.sections.map(section => "<section><h2>" + escapeHtml(section.heading) + "</h2>" +
    section.paragraphs.map(text => "<p>" + escapeHtml(text) + "</p>").join("") + "</section>").join("");
  const faqs = service.faqs.map(faq => '<details class="faq"><summary>' + escapeHtml(faq.question) + '</summary><p>' + escapeHtml(faq.answer) + "</p></details>").join("");
  const isReverse = service.slug === "xe-limousine-moc-chau-ha-noi";
  const isShared = service.slug === "xe-ghep-ha-noi-moc-chau";
  const isRoute = service.slug === "xe-limousine-ha-noi-moc-chau" || isReverse || isShared;
  const bookingHref = isRoute ? "/?service="+(isShared?"shared":"limousine")+"&direction="+(isReverse?"MC_HN":"HN_MC")+"#booking" : service.slug.includes("bao-xe") ? "/?service=charter#booking" : "https://zalo.me/0971050324";
  const availability = isRoute ? '<section><h2>Giá vé và giờ chạy theo ngày</h2><p>Tra cứu giá vé cơ bản một chiều từ hệ thống đặt xe. Phụ thu, khuyến mại, ngày lễ và số chỗ được xác nhận ở bước đặt vé.</p><label for="seo-date">Ngày đi</label> <input id="seo-date" type="date"> <button id="seo-search" type="button">Tra cứu</button><p id="seo-result" aria-live="polite">Chọn ngày đi để kiểm tra lịch.</p><script>(function(){var d=document.getElementById("seo-date"),r=document.getElementById("seo-result"),b=document.getElementById("seo-search");d.value=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Ho_Chi_Minh",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());d.min=d.value;async function run(){if(!d.value)return;b.disabled=true;r.textContent="Đang tra cứu…";try{var q=new URLSearchParams({date:d.value,route:'+JSON.stringify(isReverse?"MC_HN":"HN_MC")+',service:'+JSON.stringify(isShared?"shared":"limousine")+'});var response=await fetch("/api/trips/availability?"+q);if(!response.ok)throw Error();var data=await response.json();var fare=Number(data.unitFare);var times=(Array.isArray(data.trips)?data.trips:[]).filter(function(t){return t.tripStatus==="open"&&t.remainingSeats>0&&/^\\d{2}:\\d{2}$/.test(t.departureTime)}).map(function(t){return t.departureTime});r.textContent=(Number.isFinite(fare)&&fare>0?"Giá cơ bản: "+fare.toLocaleString("vi-VN")+" đ/chỗ. ":"")+"Khung giờ còn chỗ theo hệ thống: "+(times.length?times.join(", "):"Chưa có khung giờ phù hợp. Hãy liên hệ nhà xe.");}catch(e){r.textContent="Chưa tải được lịch và giá. Vui lòng mở trang đặt vé hoặc liên hệ nhà xe.";}finally{b.disabled=false;}}function syncBookingDate(){document.querySelectorAll(' + JSON.stringify('a[href*="#booking"][href*="direction="]') + ').forEach(function(a){var u=new URL(a.href);if(d.value&&d.value>=d.min)u.searchParams.set("date",d.value);else u.searchParams.delete("date");a.href=u.pathname+u.search+u.hash;});}d.addEventListener("change",syncBookingDate);document.addEventListener("DOMContentLoaded",syncBookingDate);b.addEventListener("click",run);run();})();</script></section>' : "";
  const bookingLabel = bookingHref.startsWith("https:") ? "Nhắn Zalo để được tư vấn" : "Tra cứu chuyến & đặt vé";
  const body = '<article>' + crumbs + '<p class="eyebrow">Dịch vụ di chuyển · Hà Nội và Mộc Châu</p><h1>' + escapeHtml(service.name) +
    '</h1><p class="lead">' + escapeHtml(service.intro) + '</p>' + availability + sections +
    '<div class="cta"><div><strong>Cần tư vấn cho chuyến đi?</strong><p>Liên hệ QT Limousine để kiểm tra lịch, điểm đón trả và phương án phù hợp.</p></div><a href="' + bookingHref + '" rel="noopener">' + bookingLabel + '</a><a class="secondary" href="tel:0971050324">Gọi 0971 050 324</a></div>' +
    '<section><h2>Câu hỏi thường gặp</h2>' + faqs + '</section><h2>Khám phá thêm</h2><ul>' + coreServiceLinks +
    '<li><a href="/cam-nang/kinh-nghiem-du-lich-moc-chau-tu-tuc">Kinh nghiệm du lịch Mộc Châu tự túc</a></li><li><a href="/cam-nang">Tất cả cẩm nang du lịch</a></li></ul></article>';
  const html = shell({ title: service.title, description: service.description, pathname, image, body, graph });
  const file = path.join(root, "public", "dich-vu", service.slug + ".html");
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, html, "utf8");
  servicePaths.push({ path: pathname, lastmod: "" });
}
function hubGraph(pathname, title, description, items) {
  const url = base + pathname;
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "CollectionPage", "@id": url + "#page", name: title, description, url, inLanguage: "vi-VN", mainEntity: { "@type": "ItemList", itemListElement: items.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, url: base + item.path })) } },
      breadcrumb([{ name: "Trang chủ", url: base + "/" }, { name: title, url }], url)
    ]
  };
}
const guideItems = articles.map(article => ({
  name: article.title,
  path: "/cam-nang/" + (article.slug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(article.slug) ? article.slug : slugs[article.id] || article.id),
  description: article.metaDescription || article.excerpt || "",
  category: article.categoryLabel || "Cẩm nang"
}));
const guideDescription = "Cẩm nang du lịch Mộc Châu: kinh nghiệm tự túc, địa điểm check-in, mùa hoa, săn mây, ẩm thực, lưu trú và cách lên lịch trình.";
const guideBody = '<section class="hub">' + breadcrumbHtml([{ name: "Trang chủ", url: base + "/" }, { name: "Cẩm nang du lịch" }]) +
  '<p class="eyebrow">Kinh nghiệm và thông tin điểm đến</p><h1>Cẩm nang du lịch Mộc Châu</h1><p class="lead">' + escapeHtml(guideDescription) +
  '</p><p>Chọn bài viết theo nhu cầu: chuẩn bị chuyến đi, tìm địa điểm tham quan, xem mùa hoa, chọn chỗ ở, ăn uống hoặc di chuyển an toàn. Thông tin có thể thay đổi theo mùa và thời tiết; hãy kiểm tra lại trước ngày đi.</p><div class="cards">' +
  guideItems.map(item => '<a class="card" href="' + escapeHtml(item.path) + '"><p class="meta">' + escapeHtml(item.category) + '</p><h2>' + escapeHtml(item.name) + '</h2><p>' + escapeHtml(item.description) + '</p></a>').join("") +
  '</div><div class="cta"><div><strong>Đã có ngày đi Mộc Châu?</strong><p>Kiểm tra phương tiện và điểm đón trả trước khi lên lịch trình.</p></div><a href="/dich-vu">Xem dịch vụ xe</a></div></section>';
const guideHub = shell({
  title: "Cẩm Nang Du Lịch Mộc Châu | Kinh Nghiệm, Địa Điểm & Mùa Hoa",
  description: guideDescription,
  pathname: "/cam-nang",
  image: "/mocchau-hero-v5.jpg",
  body: guideBody,
  graph: hubGraph("/cam-nang", "Cẩm nang du lịch Mộc Châu", guideDescription, guideItems)
});
await mkdir(path.join(root, "public", "cam-nang"), { recursive: true });
// Guide hub is also dynamic so published content is immediately discoverable.
const serviceItems = services.map(service => ({
  name: service.name,
  path: "/dich-vu/" + service.slug,
  description: service.description
}));
const serviceDescription = "Các lựa chọn di chuyển của Xe Đi Mộc Châu: Limousine, xe ghép, bao xe riêng, thuê xe máy và xe du lịch có lái.";
const serviceBody = '<section class="hub">' + breadcrumbHtml([{ name: "Trang chủ", url: base + "/" }, { name: "Dịch vụ xe" }]) +
  '<p class="eyebrow">Dịch vụ di chuyển</p><h1>Dịch vụ xe đi Mộc Châu</h1><p class="lead">' + escapeHtml(serviceDescription) +
  '</p><p>Chọn loại phương tiện theo số người, hành lý, điểm đón trả và lịch trình. Với dịch vụ cần báo giá hoặc kiểm tra phương tiện, hãy chờ QT Limousine xác nhận trước khi chốt.</p><div class="cards">' +
  serviceItems.map(item => '<a class="card" href="' + escapeHtml(item.path) + '"><h2>' + escapeHtml(item.name) + '</h2><p>' + escapeHtml(item.description) + '</p></a>').join("") +
  '</div><div class="cta"><div><strong>Chưa biết chọn phương án nào?</strong><p>Gửi lịch trình, số người và điểm đón trả để được tư vấn.</p></div><a href="https://zalo.me/0971050324" rel="noopener">Nhắn Zalo</a><a class="secondary" href="tel:0971050324">Gọi nhà xe</a></div></section>';
const serviceHub = shell({
  title: "Dịch Vụ Xe Đi Mộc Châu | Limousine, Xe Ghép & Bao Xe Riêng",
  description: serviceDescription,
  pathname: "/dich-vu",
  image: "/og-mocchau-1200x630.jpg",
  body: serviceBody,
  graph: hubGraph("/dich-vu", "Dịch vụ xe đi Mộc Châu", serviceDescription, serviceItems)
});
await mkdir(path.join(root, "public", "dich-vu"), { recursive: true });
await writeFile(path.join(root, "public", "dich-vu", "index.html"), serviceHub, "utf8");
const labelByPath = new Map([...extraPages.map(p=>[p.path,p.name]),...serviceItems.map(p=>[p.path,p.name]),...guideItems.map(p=>[p.path,p.name]),["/ban-do-du-lich/","Bản đồ du lịch Mộc Châu – Vân Hồ"],["/dich-vu","Dịch vụ xe"]]);
for (const page of extraPages) {
  const url=base+page.path;
  const parent=page.path.startsWith("/dia-diem-du-lich/")?[{name:"Địa điểm du lịch",url:base+"/dia-diem-du-lich"}]:[];
  const crumbItems=[{name:"Trang chủ",url:base+"/"},...parent,{name:page.name,url}];
  const plannerCta = page.path === '/lap-lich-trinh-moc-chau' || page.path.startsWith('/lich-trinh-moc-chau-') ? '<div class="cta"><a href="/#travel_plan">Mở Travel Plan</a></div>' : '';
  const body='<article>'+breadcrumbHtml(crumbItems)+'<h1>'+escapeHtml(page.name)+'</h1><p class="lead">'+escapeHtml(page.description)+'</p>'+page.sections.map(s=>'<section><h2>'+escapeHtml(s.heading)+'</h2>'+s.paragraphs.map(p=>'<p>'+escapeHtml(p)+'</p>').join("")+'</section>').join("")+(page.source?'<p class="meta">Tham khảo: <a href="'+escapeHtml(page.source)+'" rel="noopener">Thông tin du lịch tỉnh Sơn La</a>. Kiểm tra trực tiếp trước chuyến đi.</p>':"") +travelTodayWidget(page.path)+travelBudgetWidget(page.path)+smartTravelWidget(page.path)+plannerCta+'<h2>Thông tin liên quan</h2><ul>'+page.links.map(u=>'<li><a href="'+escapeHtml(u)+'">'+escapeHtml(labelByPath.get(u)||u)+'</a></li>').join("")+'</ul><div class="cta"><a href="/#booking">Tra cứu chuyến & đặt vé</a><a class="secondary" href="tel:0971050324">Liên hệ QT Limousine</a></div></article>';
  const graph={"@context":"https://schema.org","@graph":[{"@type":"WebPage","@id":url+"#page",name:page.name,description:page.description,url,inLanguage:"vi-VN",publisher:orgRef},breadcrumb(crumbItems,url)]};
  const target=path.join(root,"public","seo-info",page.path.slice(1).replaceAll("/","--")+".html");
  await mkdir(path.dirname(target),{recursive:true});
  await writeFile(target,shell({title:page.title,description:page.description,pathname:page.path,body,graph}),"utf8");
}
const sitemapEntries = [
  { path: "/", lastmod: "" },
  { path: "/cam-nang", lastmod: "" },
  { path: "/dich-vu", lastmod: "" },
  { path: "/ban-do-du-lich/", lastmod: "" },
  ...servicePaths,
  ...extraPages.map(p=>({path:p.path,lastmod:""})),
  ...articlePaths
];
if (new Set(sitemapEntries.map(p=>p.path)).size!==sitemapEntries.length) throw new Error("Duplicate canonical paths in sitemap");
const xmlEscape = value => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const sitemap = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<sitemapindex xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\"><sitemap><loc>https://xedimocchau.com/sitemap-content.xml</loc></sitemap></sitemapindex>\n";
await writeFile(path.join(root, "public", "sitemap.xml"), sitemap, "utf8");
console.log("Generated " + articlePaths.length + " editorial routes, " + servicePaths.length + " service pages, service hub and dynamic sitemap index.");
