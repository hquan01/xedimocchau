export const SEO_ARTICLE_SLUGS:Record<string,string>={
  'guide-1':'kinh-nghiem-du-lich-moc-chau-tu-tuc',
  'guide-2':'dia-diem-check-in-moc-chau',
  'guide-3':'an-gi-o-moc-chau-dac-san',
  'guide-4':'mua-hoa-man-moc-chau',
  'guide-cloud-weather':'san-may-pa-phach-mu-nau',
  'guide-map-planning':'lap-lich-trinh-du-lich-moc-chau',
  'guide-stay-location':'chon-homestay-moc-chau-theo-vi-tri',
  'guide-rain-safety':'du-lich-moc-chau-khi-troi-mua',
  'guide-flower-check':'kiem-tra-mua-hoa-moc-chau-truoc-chuyen-di',
  'guide-booking-checklist':'checklist-dat-xe-ha-noi-moc-chau',
  'guide-food-checklist':'an-uong-o-moc-chau-cho-gia-dinh',
  'guide-family-trip':'du-lich-moc-chau-cung-tre-nho',
};
export function articlePublicUrl(id:string,customSlug?:string){
  const slug=customSlug&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(customSlug)?customSlug:SEO_ARTICLE_SLUGS[id];
  return slug?'/cam-nang/'+slug:'/cam-nang/'+encodeURIComponent(id);
}
