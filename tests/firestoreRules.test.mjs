import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const rules = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");

for (const collection of ["taxi_requests", "motorbike_requests"]) {
  test(`${collection} records are not publicly readable`, () => {
    const start = rules.indexOf(`match /${collection}/{requestId} {`);
    assert.notEqual(start, -1, `missing Firestore rule for ${collection}`);
    const end = rules.indexOf("\n    }", start);
    assert.notEqual(end, -1, `unterminated Firestore rule for ${collection}`);
    const block = rules.slice(start, end);
    assert.match(block, /allow get, list: if isAdmin\(\);/);
    assert.doesNotMatch(block, /allow read: if true/);
  });
}
