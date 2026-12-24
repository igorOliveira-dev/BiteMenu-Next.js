// Confere o carrinho (salvo no aparelho, com o preço do dia em que o item foi adicionado) com o cardápio atual.
// fresh: resposta de /api/orders/prices: { canPromo, items: { [id]: item do banco, ou null se não existe mais } }
// Teste: node scripts/cart-prices-check.mjs

const cents = (v) => Math.round(Number(v || 0) * 100);
export const unitPrice = (line) =>
  Number(line.price || 0) + (line.additionals || []).reduce((s, a) => s + Number(a.price || 0), 0);

// Linha com nome e preços atuais, ou null se o item, a variação ou uma opção não está mais disponível.
export function refreshLine(line, item, canPromo) {
  if (!item?.visible) return null;

  let name = item.name;
  let price = Number(item.promo_price && canPromo ? item.promo_price : item.price || 0);
  const variations = item.variations?.options || [];
  if (variations.length) {
    // a variação só existe no nome da linha: "Pizza (Grande)". O endsWith cobre item renomeado
    const chosen =
      variations.find((o) => line.name === `${item.name} (${o.name})`) ||
      variations.find((o) => line.name.endsWith(` (${o.name})`));
    if (!chosen) return null;
    name = `${item.name} (${chosen.name})`;
    price = Number(chosen.price);
  }

  const additionals = [];
  for (const a of line.additionals || []) {
    const group = (item.option_groups || []).find((g) => (g.option_choices || []).some((c) => c.id === a.id));
    const choice = group?.option_choices.find((c) => c.id === a.id);
    if (!choice || choice.hidden) return null;
    // price = total da opção (unit × qty), como no handleAddToCart
    additionals.push({ ...a, group: group.name, name: choice.name, price: Number(choice.price || 0) * (a.qty || 1) });
  }

  return { ...line, name, price, additionals };
}

// Linhas atualizadas e o que mudou para o cliente. Linha fora da consulta (adicionada enquanto ela rodava) fica igual.
export function refreshCart(lines, fresh) {
  const items = [];
  const changes = [];
  for (const line of lines) {
    if (!(line.id in fresh.items)) {
      items.push(line);
      continue;
    }
    const next = refreshLine(line, fresh.items[line.id], fresh.canPromo);
    if (!next) {
      changes.push({ name: line.name, removed: true });
      continue;
    }
    items.push(next);
    if (cents(unitPrice(next)) !== cents(unitPrice(line))) {
      changes.push({ name: next.name, from: unitPrice(line), to: unitPrice(next) });
    }
  }
  return { items, changes };
}
