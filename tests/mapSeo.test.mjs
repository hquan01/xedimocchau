import test from 'node:test';
import assert from 'node:assert/strict';
import {isPublicMapPlace,isIndexableMapPlace,mapPlaceSeoPath,vietnamMapDate} from '../src/lib/mapSeo.ts';
const p={id:'place-123',name:'Đồi chè Mộc Châu',category:'tea',lat:20.85,lng:104.8,active:true,partner:false,description:'Đây là thông tin mô tả địa điểm đã công bố cho khách du lịch.'};
const day='2026-12-14';
test('published map content gets a stable SEO path',()=>{assert.equal(isIndexableMapPlace(p,day),true);assert.equal(mapPlaceSeoPath(p),'/dia-diem-ban-do/doi-che-moc-chau--place-123');});
test('hidden, unapproved, out-of-season and invalid map places stay private',()=>{for(const patch of [{active:false},{category:'food'},{start:'2026-12-15'},{end:'2026-12-13'},{lat:0},{category:'unknown'}]){assert.equal(isPublicMapPlace({...p,...patch},day),false);assert.equal(isIndexableMapPlace({...p,...patch},day),false);}assert.equal(isPublicMapPlace({...p,category:'food',partner:true},day),true);});
test('thin content and unsafe IDs are not indexed',()=>{assert.equal(isIndexableMapPlace({...p,description:'Ngắn'},day),false);assert.equal(isIndexableMapPlace({...p,id:'../test'},day),false);});
test('Vietnam day is used for seasonal visibility',()=>{assert.equal(vietnamMapDate(new Date('2026-12-13T18:00:00Z')),day);});
