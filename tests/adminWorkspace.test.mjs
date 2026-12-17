import test from "node:test";import assert from "node:assert/strict";import {matchesAdminModule,recentAdminModules} from "../src/lib/adminWorkspace.ts";
const m={id:"limousine_seatlock",name:"Sơ đồ & Khóa ghế offline",shortName:"Khóa ghế",description:"Giữ chỗ chuyến xe",keywords:["khoa ghe","giu cho"]};
test("admin search matches Vietnamese with and without accents",()=>{for(const q of ["khóa ghế","khoa ghe","GIU CHO","chuyến xe",""])assert.equal(matchesAdminModule(m,q),true);assert.equal(matchesAdminModule(m,"nhà hàng"),false);});
test("recent modules remove unknown IDs, duplicates and cap history",()=>{assert.deepEqual(recentAdminModules(["b","a","b","bad"],["a","b","c"],"c"),["c","b","a"]);assert.deepEqual(recentAdminModules(null,["a"],"bad"),[]);assert.equal(recentAdminModules(["a","b","c","d","e","f","g"],["a","b","c","d","e","f","g"]).length,6);});

import {ALL_ADMIN_MODULES} from "../src/components/operator/AdminNavStructure.ts";
test("article management is explicitly named and discoverable by import search",()=>{const a=ALL_ADMIN_MODULES.find(x=>x.id==="articles_guide");assert.equal(a.shortName,"Quản lý bài viết");for(const q of ["quản lý bài viết","nhập bài nháp","smart content","json"])assert.equal(matchesAdminModule(a,q),true);});
