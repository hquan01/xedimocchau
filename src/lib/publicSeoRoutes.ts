// Some Vercel rewrite paths arrive at Express with the ORIGINAL request URL.
// Route both original public URLs and internal /api URLs to one renderer.
export function publicSeoApiPath(path:string):string|null{
 if(path==="/sitemap.xml"||path==="/sitemap-content.xml")return "/api/map/seo-sitemap";
 // Retired WordPress theme directory observed in Search Console; no replacement asset exists.
 if(path==="/wp-content/themes/blocksy/static/bundle"||path==="/wp-content/themes/blocksy/static/bundle/")return "/api/map/seo-not-found";
 if(path==="/cam-nang"||path==="/cam-nang/")return "/api/map/seo-category/guides";
 if(path==="/tap-chi-du-lich"||path==="/tap-chi-du-lich/")return "/api/map/seo-magazine";
 if(path==="/dich-vu"||path==="/dich-vu/")return "/api/map/seo-category/services";
 if(path==="/dia-diem-ban-do"||path==="/dia-diem-ban-do/")return "/api/map/seo-places";
 const guide=/^\/cam-nang\/([^/?#]+)\/?$/.exec(path);
 if(guide)return "/api/map/seo-article/"+guide[1];
 const place=/^\/dia-diem-ban-do\/([^/?#]+)\/?$/.exec(path);
 if(place)return "/api/map/seo-places/"+place[1];
 const category=/^\/kham-pha\/(an-gi|choi-gi|o-dau|di-bang-gi|combo-du-lich|mua-gi)\/?$/.exec(path);
 if(category)return "/api/map/seo-explore/"+category[1];
 const content=/^\/kham-pha\/(destinations|explore)(?:\/([^/?#]+))?\/?$/.exec(path);
 if(content)return "/api/map/seo-content/"+content[1]+(content[2]?"/"+content[2]:"");
 return null;
}
