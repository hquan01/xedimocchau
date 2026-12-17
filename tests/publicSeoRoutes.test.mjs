import test from "node:test";import assert from "node:assert/strict";import {publicSeoApiPath} from "../src/lib/publicSeoRoutes.ts";
test("original Vercel public URLs map to their live renderer",()=>{for(const [a,b] of [["/sitemap-content.xml","/api/map/seo-sitemap"],["/sitemap.xml","/api/map/seo-sitemap"],["/cam-nang","/api/map/seo-category/guides"],["/cam-nang/abc","/api/map/seo-article/abc"],["/dia-diem-ban-do","/api/map/seo-places"],["/dia-diem-ban-do/abc--1","/api/map/seo-places/abc--1"],["/kham-pha/destinations","/api/map/seo-content/destinations"],["/kham-pha/explore/a","/api/map/seo-content/explore/a"]])assert.equal(publicSeoApiPath(a),b);});
test("route adapter cannot redirect private or unrelated paths",()=>{for(const p of ["/admin","/api/admin","/member","/kham-pha","/cam-nang/a/b","/"])assert.equal(publicSeoApiPath(p),null);});

test("All six 5.5 category URLs survive Vercel original-path rewrites",()=>{for(const slug of ["an-gi","choi-gi","o-dau","di-bang-gi","combo-du-lich","mua-gi"]){assert.equal(publicSeoApiPath("/kham-pha/"+slug),"/api/map/seo-explore/"+slug);assert.equal(publicSeoApiPath("/kham-pha/"+slug+"/"),"/api/map/seo-explore/"+slug);assert.equal(publicSeoApiPath("/kham-pha/"+slug+"/private"),null);}assert.equal(publicSeoApiPath("/kham-pha/unknown"),null);});

test("service hub maps to its real renderer",()=>{for(const p of ["/dich-vu","/dich-vu/"])assert.equal(publicSeoApiPath(p),"/api/map/seo-category/services");assert.equal(publicSeoApiPath("/dich-vu/xe-limousine-ha-noi-moc-chau"),null);});
import "./articleStoryHtml.test.mjs";
import "./relatedArticleSeo.test.mjs";

test("retired WordPress directory returns a real not-found renderer without catching other paths",()=>{assert.equal(publicSeoApiPath("/wp-content/themes/blocksy/static/bundle"),"/api/map/seo-not-found");assert.equal(publicSeoApiPath("/wp-content/themes/blocksy/static/bundle/"),"/api/map/seo-not-found");assert.equal(publicSeoApiPath("/wp-content/uploads/photo.jpg"),null);assert.equal(publicSeoApiPath("/index.php/chuyen-xe/"),null);});
test("legacy Vercel rewrites agree with the Express adapter",async()=>{const {readFile}=await import("node:fs/promises");const cfg=JSON.parse(await readFile(new URL("../vercel.json",import.meta.url),"utf8"));for(const p of ["/wp-content/themes/blocksy/static/bundle","/wp-content/themes/blocksy/static/bundle/"]){assert.equal(cfg.rewrites.find(r=>r.source===p)?.destination,publicSeoApiPath(p));}});

import "./articleMedia.test.mjs";

import "./travelBudget.test.mjs";

import "./travelToday.test.mjs";

import "./articleReferences.test.mjs";

import "./editorialMagazine.test.mjs";
test("magazine canonical hub maps to dynamic renderer",()=>{assert.equal(publicSeoApiPath("/tap-chi-du-lich"),"/api/map/seo-magazine");assert.equal(publicSeoApiPath("/tap-chi-du-lich/"),"/api/map/seo-magazine");assert.equal(publicSeoApiPath("/tap-chi-du-lich/private"),null);});
