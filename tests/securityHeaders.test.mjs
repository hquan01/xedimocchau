import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const cfg=JSON.parse(fs.readFileSync("vercel.json","utf8"));
const headers=path=>Object.fromEntries(cfg.headers.find(h=>h.source===path).headers.map(h=>[h.key.toLowerCase(),h.value]));
test("global security policy is non-blocking for existing integrations",()=>{const h=headers("/:path*");assert.equal(h["x-content-type-options"],"nosniff");assert.equal(h["x-frame-options"],"SAMEORIGIN");assert.equal(h["strict-transport-security"],"max-age=31536000");assert.ok(h["content-security-policy-report-only"].includes("object-src 'none'"));assert.equal(h["content-security-policy"],undefined);assert.ok(h["permissions-policy"].includes("geolocation=(self)"));});
test("private pages remain noindex and no-store",()=>{for(const p of ["/admin","/admin/:path*","/member","/member/:path*"]){const h=headers(p);assert.equal(h["x-robots-tag"],"noindex, nofollow");assert.equal(h["cache-control"],"private, no-store");}});
test("only hashed build asset directory has immutable cache; SW revalidates",()=>{assert.match(headers("/assets/:path*")["cache-control"],/immutable/);assert.match(headers("/sw.js")["cache-control"],/no-cache/);assert.equal(headers("/:path*")["cache-control"],undefined);assert.equal(cfg.git.deploymentEnabled["mocchau-v6-combined-ci-20261216"],false);});
test("SEO routes and daily optimization preserved",()=>{for(const p of ["/sitemap.xml","/sitemap-content.xml","/cam-nang/:slug","/kham-pha/explore/:slug"])assert.ok(cfg.rewrites.some(r=>r.source===p));assert.ok(cfg.crons.some(r=>r.path==="/api/cron/auto-seo"));});
