import test from "node:test";import assert from "node:assert/strict";import {MAGAZINE_GROUPS,magazineGroup,magazineCollections} from "../src/lib/editorialMagazine.js";
const row=(id,categoryLabel,extra={})=>({id,title:id,categoryLabel,content:["Nội dung công khai"],...extra});
test("exactly eight requested groups in editorial order",()=>{assert.deepEqual(MAGAZINE_GROUPS.map(g=>g.title),["Ăn gì?","Chơi gì?","Ở đâu?","Đi bằng gì?","Mua gì?","Cẩm nang","Lịch trình","Review"]);});
test("published explicit groups win over old categories",()=>{assert.equal(magazineGroup(row("a","Mua gì?",{category:"food"})),"mua-gi");assert.equal(magazineGroup(row("b","Review",{category:"checkin"})),"review");});
test("legacy editorial labels continue to work",()=>{for(const [label,group] of [["Ẩm thực","an-gi"],["Điểm Check-in","choi-gi"],["Săn hoa & Thời tiết","choi-gi"],["Lưu trú","o-dau"],["Đặt xe","di-bang-gi"],["Lịch trình","lich-trinh"],["Gia đình","cam-nang"]])assert.equal(magazineGroup(row("x",label)),group);});
test("drafts tombstones duplicate and unsafe slugs are excluded",()=>{const groups=magazineCollections([row("a","Review"),row("a","Ăn gì?"),row("b","Review",{isPublished:false}),row("c","Review",{isDeleted:true}),row("../admin","Review"),row("empty","Review",{content:[]})],r=>r.id);assert.deepEqual(groups.flatMap(g=>g.articles).map(a=>a.path),["/cam-nang/a"]);});
test("incomplete CMS yields no article cards and no invented review",()=>{assert.equal(magazineCollections([row("a","Review")],r=>r.id,false).flatMap(g=>g.articles).length,0);assert.equal(magazineCollections([],r=>r.id).find(g=>g.id==="review").articles.length,0);});
test("every visible row belongs to one group and source data stays unchanged",()=>{const rows=[row("a","Ăn gì?"),row("b","Lịch trình"),row("c","unknown")];const before=JSON.stringify(rows);assert.equal(magazineCollections(rows,r=>r.id).flatMap(g=>g.articles).length,3);assert.equal(JSON.stringify(rows),before);});

test("malformed category cannot select inherited object properties",()=>{for(const category of ["constructor","__proto__","toString",null]){assert.equal(magazineGroup(row("a","",{category})),"cam-nang");assert.equal(magazineCollections([row("a","",{category})],r=>r.id).find(g=>g.id==="cam-nang").articles.length,1);}});

import {MAGAZINE_NAV,MAGAZINE_PATH} from "../src/lib/magazineNavigation.js";
import {MAGAZINE_PATH as editorialPath} from "../src/lib/editorialMagazine.js";
test("lightweight home navigation matches canonical editorial groups and order",()=>{assert.deepEqual(MAGAZINE_NAV,MAGAZINE_GROUPS.map(g=>[g.id,g.title]));assert.equal(MAGAZINE_PATH,editorialPath);});
