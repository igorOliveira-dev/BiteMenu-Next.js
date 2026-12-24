// Self-check da conferência de preços do carrinho:  node scripts/cart-prices-check.mjs
import assert from "node:assert/strict";
import { refreshCart } from "../src/lib/cartPrices.js";

const line = (o) => ({ id: "a", name: "Combo", price: 18, qty: 2, additionals: [], note: "sem cebola", ...o });
const item = (o) => ({ id: "a", name: "Combo", price: 20.9, promo_price: null, visible: true, variations: null, option_groups: [], ...o });
const run = (l, i, canPromo = true) => refreshCart([l], { canPromo, items: { a: i } });

// o caso real: 18 no carrinho, 20,90 no cardápio
let r = run(line(), item());
assert.deepEqual(r.items, [line({ price: 20.9 })]); // mantém quantidade e observação
assert.deepEqual(r.changes, [{ name: "Combo", from: 18, to: 20.9 }]);
assert.deepEqual(run(line({ price: 20.9 }), item()).changes, []);

// promoção só no plano que permite
assert.equal(run(line(), item({ promo_price: 15 })).items[0].price, 15);
assert.equal(run(line(), item({ promo_price: 15 }), false).items[0].price, 20.9);

// indisponível: excluído ou oculto
for (const gone of [null, item({ visible: false })]) {
  r = run(line(), gone);
  assert.deepEqual([r.items, r.changes], [[], [{ name: "Combo", removed: true }]]);
}

// variação, inclusive com o item renomeado
const variations = { name: "Tamanho", options: [{ name: "P", price: 30 }, { name: "G", price: 50 }] };
assert.equal(run(line({ name: "Combo (G)" }), item({ variations })).items[0].price, 50);
assert.equal(run(line({ name: "Antigo (G)" }), item({ variations })).items[0].name, "Combo (G)");
assert.equal(run(line({ name: "Combo (M)" }), item({ variations })).items.length, 0);

// opções: total = unitário × quantidade da opção
const option_groups = [{ name: "Extras", option_choices: [{ id: "b", name: "Bacon", price: 4 }, { id: "o", name: "Ovo", price: 2, hidden: true }] }];
r = run(line({ price: 20.9, additionals: [{ id: "b", group: "Extras", name: "Bacon", price: 6, qty: 2 }] }), item({ option_groups }));
assert.equal(r.items[0].additionals[0].price, 8);
assert.equal(r.changes.length, 1);
assert.equal(run(line({ additionals: [{ id: "o", name: "Ovo", price: 2 }] }), item({ option_groups })).items.length, 0);

// linha adicionada durante a consulta não é mexida
const other = line({ id: "z" });
assert.deepEqual(refreshCart([other], { canPromo: true, items: { a: item() } }), { items: [other], changes: [] });

console.log("cart-prices-check ok");
