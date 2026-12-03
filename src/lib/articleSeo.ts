export const SEO_ARTICLE_SLUGS:Record<string,string>={
  'guide-1':'kinh-nghiem-du-lich-moc-chau-tu-tuc',
  'guide-2':'dia-diem-check-in-moc-chau',
  'guide-3':'an-gi-o-moc-chau-dac-san',
  'guide-4':'mua-hoa-man-moc-chau',
};
export function articlePublicUrl(id:string,customSlug?:string){
  const slug=customSlug&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(customSlug)?customSlug:SEO_ARTICLE_SLUGS[id];
  return slug?`/cam-nang/${slug}`:`/cam-nang/${encodeURIComponent(id)}`;
}
