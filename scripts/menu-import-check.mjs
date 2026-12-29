// Self-check das regras do cardápio por foto/PDF (tasks/cardapio-ia/): node scripts/menu-import-check.mjs
import assert from "node:assert/strict";
import { countItems, fitCategories, normalizeDraft, planForItems } from "../src/lib/menuImport.js";

assert.equal(planForItems(20, "free"), "free");
assert.equal(planForItems(21, "free"), "plus");
assert.equal(planForItems(51, "free"), "pro");
assert.equal(planForItems(201, "plus"), "business");
assert.equal(planForItems(501, "business"), null);
assert.equal(planForItems(900, "admin"), "admin");

const draft = normalizeDraft({
  categories: [
    {
      name: "Pizzas",
      items: [
        { name: "Calabresa", description: "", price: null, variations: { name: "", options: [{ name: "P", price: 30 }, { name: "G", price: 50 }] } },
        { name: "calabresa", description: "", price: 10, variations: null },
        { name: "Sem preço", description: "", price: null, variations: null },
      ],
    },
    { name: "pizzas", items: [{ name: "Mussarela", description: "", price: 39.999, variations: null }] },
    { name: "Vazia", items: [] },
  ],
});
assert.equal(draft.length, 1);
assert.deepEqual(draft[0].items.map((i) => [i.name, i.price, i.visible]), [["Calabresa", 30, true], ["Sem preço", 0, false], ["Mussarela", 40, true]]);
assert.equal(draft[0].items[0].variations.name, "Tamanho");
assert.deepEqual(normalizeDraft(null), []);
const many = { categories: [{ name: "A", items: Array.from({ length: 700 }, (_, i) => ({ name: `i${i}`, price: 1 })) }] };
assert.equal(countItems(normalizeDraft(many)), 499);

const cats = (n) => Array.from({ length: n }, (_, i) => ({ name: `C${i}`, items: [{ name: `x${i}` }] }));
const isNew = (list) => list.filter((c) => !c.id).length;
let out = fitCategories(cats(6), [], "free");
assert.equal(out.length, 4);
assert.equal(out.at(-1).name, "Outros");
assert.equal(countItems(out), 6);
out = fitCategories(cats(4), [{ id: "1", name: "c0" }], "free"); // reaproveita a existente
assert.equal(isNew(out), 3);
out = fitCategories(cats(6), ["a", "b", "c", "d"].map((id) => ({ id, name: id })), "free"); // sem vaga
assert.deepEqual([isNew(out), out.length, out[0].id, countItems(out)], [0, 1, "d", 6]);
out = fitCategories(cats(6), [{ id: "o", name: "Outros" }], "free");
assert.ok(isNew(out) <= 3 && countItems(out) === 6);
console.log("ok");
