# Cardápio por foto/PDF com IA — resumo

O dono envia foto(s) ou PDF do cardápio antigo, com uma descrição opcional, e o Claude cria categorias, itens e
preços. Todos os planos, inclusive Free. **Uma vez por usuário.**

## Fluxo

1. **Onde:** passo 3 do `/getstart` (opcional) ou aviso na aba Cardápio, para quem não usou e tem 0 ou 1 item.
2. **Coube no plano** (itens atuais + gerados): cria na hora.
3. **Não coube:** o rascunho fica salvo e o painel sugere o menor plano em que cabe. Depois da assinatura, o painel
   cria sozinho ao abrir (com ele aberto, confere a cada 30s). Se o dono já montou 2+ itens à mão, pergunta antes.
   Sem assinar, nada é criado. O webhook e o checkout da ValidaPay não foram alterados.
4. **Aviso dispensado 2 vezes:** não aparece mais naquele navegador (`localStorage`, `bite_menu_import_*`).

## Regras

- Quem decide o plano é o número de itens. As categorias se ajustam ao limite do plano (a IA junta as parecidas; o que
  ainda sobrar vai para "Outros").
- Item sem preço legível entra oculto. Adicionais e fotos dos produtos não são criados.
- Até 5 arquivos e 9MB no total (o proxy do Next corta em 10MB) e 90 mil tokens de entrada.
- Falhou sem gerar: o direito volta. Arquivo ilegível ou que não é cardápio conta tentativa; na 3ª o direito não volta.
- Modelo: Haiku 5.5 (`MODEL` em `src/lib/menuImportAi.js`). Não gasta o saldo do Bite Menu IA.

## Devolver o direito a um usuário

Tabela `menu_ai_imports`: `can_generate = true` e `attempts = 0`, ou apague a linha (consulta pronta em
`cardapio-ia.sql`). Mande para ele o link `/dashboard?gerar-cardapio=1`: abre a geração direto, mesmo com mais de 1 item
ou com o aviso dispensado. Os itens novos são somados aos que já existem. Se o servidor reiniciar no meio de uma
leitura, o direito fica gasto: devolva por aqui.

## Arquivos

| O quê | Onde |
|---|---|
| Rota (situação, gerar, criar o pendente) | `src/app/api/menu-import/route.js` |
| Prompt e chamada ao Claude | `src/lib/menuImportAi.js` |
| Limites e regras | `src/lib/menuImport.js` (teste: `node scripts/menu-import-check.mjs`) |
| Telas | `src/components/MenuImportFields.jsx`, `src/app/dashboard/components/MenuImportNotice.jsx`, `src/app/getstart/page.jsx` |

## Manual

1. Rodar `cardapio-ia.sql` no SQL Editor do Supabase **antes do deploy**.
2. Refazer os prints `cadastro-passo-1..4.png` (mostram "de 4"; só saem de uma conta nova).
