"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  FaArrowLeft,
  FaCheck,
  FaExclamationTriangle,
  FaExternalLinkAlt,
  FaEye,
  FaEyeSlash,
  FaHistory,
  FaImage,
  FaPen,
  FaPlus,
  FaSearch,
  FaStickyNote,
  FaUndo,
} from "react-icons/fa";
import { supabase } from "@/lib/supabaseClient";
import { useAlert } from "@/providers/AlertProvider";
import { useConfirm } from "@/providers/ConfirmProvider";
import Select from "@/components/Select";
import Loading from "@/components/Loading";
import Markdown from "@/app/docs/Markdown";
import { mergeDoc, sortDocs } from "@/lib/docs";
import { changedSources, imagesOf, slugify } from "@/lib/docsMarkdown";
import { DOC_CATEGORIES, DOC_AUDIENCES, DOC_PLANS } from "@/content/docs/categories";

const REPO = "https://github.com/igorOliveira-dev/BiteMenu-Next.js";
const fmt = (d) => (d ? new Date(d).toLocaleDateString("pt-BR") : "—");

async function api(method, body, query = "") {
  const { data } = await supabase.auth.getSession();
  const isForm = body instanceof FormData;
  const res = await fetch(`/api/admin/docs${query}`, {
    method,
    headers: { Authorization: `Bearer ${data.session?.access_token}`, ...(body && !isForm ? { "Content-Type": "application/json" } : {}) },
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Erro");
  return json;
}

// Situação de cada guia: o que mudou no código desde a revisão, pendência anotada, padrão atualizado e imagens
function statusOf(doc, row, base, { baseline, current, images }) {
  const ref = row?.reviewed_hashes || (base ? baseline : null);
  const { changed, missing } = ref ? changedSources(doc.sources, ref, current) : { changed: [], missing: [] };
  const defaultChanged = !!(base && doc.edited && row?.base_hash && row.base_hash !== base.bodyHash);
  const noImages = imagesOf(doc.body).filter((src) => src.startsWith("/docs-img/") && !images.includes(src));
  const reasons = [
    !ref && "Nunca revisado",
    changed.length && `${changed.length} arquivo(s) do código mudaram`,
    missing.length && `${missing.length} arquivo(s) não existem mais`,
    row?.review_note && "Pendência anotada",
    defaultChanged && "Texto padrão do código foi atualizado depois da edição",
    noImages.length && `${noImages.length} imagem(ns) não encontrada(s)`,
  ].filter(Boolean);
  return { changed, missing, defaultChanged, noImages, reasons, needsReview: reasons.length > 0, reviewedAt: row?.reviewed_at };
}

const EMPTY = { slug: "", title: "", summary: "", category: "cardapio", audience: "estabelecimento", plan: null, keywords: "", sources: [], position: 0, body: "", published: true };

function Editor({ doc, isNew, base, onClose, onSaved }) {
  const alert = useAlert();
  const confirm = useConfirm();
  const [form, setForm] = useState({ ...doc, sourcesText: (doc.sources || []).join("\n") });
  const [tab, setTab] = useState("editar");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const bodyRef = useRef(null);
  const fileRef = useRef(null);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v?.target ? v.target.value : v }));

  // insere marcação no cursor do texto (ou em volta do trecho selecionado)
  const insert = (before, after = "", placeholder = "") => {
    const el = bodyRef.current;
    const { selectionStart: s, selectionEnd: e, value } = el;
    const sel = value.slice(s, e) || placeholder;
    const next = value.slice(0, s) + before + sel + after + value.slice(e);
    setForm((f) => ({ ...f, body: next }));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + before.length, s + before.length + sel.length);
    });
  };
  const block = (text) => insert(`\n\n${text}`, "\n\n");

  const upload = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { url } = await api("POST", fd);
      block(`![Legenda da imagem](${url})`);
    } catch (e) {
      alert(e.message, "error");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const save = async () => {
    const slug = isNew ? slugify(form.slug || form.title) : form.slug;
    setSaving(true);
    try {
      const fields = {
        title: form.title.trim(),
        summary: form.summary.trim(),
        category: form.category,
        audience: form.audience,
        plan: form.plan || null,
        keywords: form.keywords.trim(),
        sources: form.sourcesText.split("\n").map((s) => s.trim()).filter(Boolean),
        position: Number(form.position) || 0,
        body: form.body.trim(),
      };
      await api("PUT", { slug, action: "save", fields, published: form.published });
      alert("Guia salvo e publicado!", "success");
      onSaved();
    } catch (e) {
      alert(e.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const restore = async () => {
    if (!(await confirm(base ? "Descartar as edições do painel e voltar ao texto padrão do código?" : "Apagar este guia de vez?"))) return;
    try {
      await api("DELETE", null, `?slug=${form.slug}`);
      alert(base ? "Texto padrão restaurado." : "Guia apagado.", "success");
      onSaved();
    } catch (e) {
      alert(e.message, "error");
    }
  };

  const tools = [
    ["Seção", () => block("## Título da seção")],
    ["Subtítulo", () => block("### Subtítulo")],
    ["Passo", () => block("1. Primeiro passo\n2. Segundo passo")],
    ["Lista", () => block("- Item\n- Item")],
    ["Negrito", () => insert("**", "**", "texto")],
    ["Botão da tela", () => insert("[[", "]]", "Salvar")],
    ["Link", () => insert("[", "](/docs/criar-item)", "texto do link")],
    ["Dica", () => block("> [!dica] Texto da dica")],
    ["Atenção", () => block("> [!atencao] Texto do aviso")],
    ["Plano", () => block("> [!plano] Disponível no plano Pro ou superior.")],
  ];

  const input = "w-full rounded-xl border border-brand-line bg-brand-bg px-3 py-2 outline-none focus:border-brand-select";
  const label = "mb-1 block text-xs font-semibold text-brand-muted";

  return (
    <div className="brand-scope fixed inset-0 z-50 flex flex-col">
      <div className="flex items-center gap-3 border-b border-brand-line px-4 py-3">
        <button onClick={onClose} className="cursor-pointer rounded-full p-2 hover:bg-brand-line" aria-label="Fechar editor">
          <FaArrowLeft />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{isNew ? "Novo guia" : form.title || "Sem título"}</p>
          {!isNew && <p className="truncate text-xs text-brand-muted">/docs/{form.slug}</p>}
        </div>
        <div className="flex rounded-full border border-brand-line p-1 text-sm lg:hidden">
          {["editar", "prévia"].map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`cursor-pointer rounded-full px-3 py-1 capitalize ${tab === t ? "bg-brand-select text-white" : ""}`}>
              {t}
            </button>
          ))}
        </div>
        {!isNew && (doc.edited || !base) && (
          <button onClick={restore} className="brand-line-button hidden text-sm sm:flex">
            <FaUndo size={12} /> {base ? "Restaurar padrão" : "Apagar guia"}
          </button>
        )}
        <button onClick={save} disabled={saving} className="flex cursor-pointer items-center gap-2 rounded-full bg-verde px-5 py-2.5 font-semibold text-white disabled:opacity-60">
          <FaCheck size={12} /> {saving ? "Salvando..." : "Salvar e publicar"}
        </button>
      </div>

      <div className="grid min-h-0 flex-1 lg:grid-cols-2">
        <div className={`min-h-0 overflow-y-auto border-brand-line p-4 lg:border-r ${tab === "editar" ? "" : "hidden lg:block"}`}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={label}>Título</label>
              <input className={input} value={form.title} onChange={set("title")} placeholder="Ex.: Criar um item no cardápio" />
            </div>
            {isNew && (
              <div className="sm:col-span-2">
                <label className={label}>Endereço (bitemenu.com.br/docs/...)</label>
                <input className={input} value={form.slug} onChange={set("slug")} placeholder={slugify(form.title) || "criar-item"} />
              </div>
            )}
            <div className="sm:col-span-2">
              <label className={label}>Resumo (aparece no topo e no Google)</label>
              <input className={input} value={form.summary} onChange={set("summary")} />
            </div>
            <div>
              <label className={label}>Categoria</label>
              <Select value={form.category} onChange={set("category")} className={input} options={DOC_CATEGORIES.map((c) => ({ value: c.key, label: c.label, hint: DOC_AUDIENCES[c.audience] }))} />
            </div>
            <div>
              <label className={label}>Público</label>
              <Select value={form.audience} onChange={set("audience")} className={input} options={Object.entries(DOC_AUDIENCES).map(([value, l]) => ({ value, label: l }))} />
            </div>
            <div>
              <label className={label}>Plano necessário</label>
              <Select
                value={form.plan || ""}
                onChange={(v) => set("plan")(v || null)}
                className={input}
                options={[{ value: "", label: "Nenhum (todos os planos)" }, ...Object.entries(DOC_PLANS).filter(([k]) => k !== "free").map(([value, l]) => ({ value, label: l }))]}
              />
            </div>
            <div>
              <label className={label}>Ordem na categoria</label>
              <input type="number" className={input} value={form.position} onChange={set("position")} />
            </div>
            <div className="sm:col-span-2">
              <label className={label}>Palavras que as pessoas usam para buscar (separadas por vírgula)</label>
              <input className={input} value={form.keywords} onChange={set("keywords")} placeholder="produto, cadastrar, novo item" />
            </div>
            <div className="sm:col-span-2">
              <label className={label}>Arquivos do código que este guia descreve (um por linha). O painel avisa quando mudarem.</label>
              <textarea className={`${input} font-mono text-xs`} rows={3} value={form.sourcesText} onChange={set("sourcesText")} placeholder="src/app/dashboard/tabs/Orders.jsx" />
            </div>
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" checked={form.published !== false} onChange={(e) => set("published")(e.target.checked)} />
              Publicado (desmarcado, o guia some do /docs)
            </label>
          </div>

          <div className="mt-5">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {tools.map(([t, fn]) => (
                <button key={t} type="button" onClick={fn} className="cursor-pointer rounded-full border border-brand-line px-2.5 py-1 text-xs font-semibold hover:border-brand-select">
                  {t}
                </button>
              ))}
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="flex cursor-pointer items-center gap-1 rounded-full border border-azul px-2.5 py-1 text-xs font-semibold text-azul disabled:opacity-60"
              >
                <FaImage /> {uploading ? "Enviando..." : "Imagem"}
              </button>
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => upload(e.target.files?.[0])} />
            </div>
            <textarea
              ref={bodyRef}
              value={form.body}
              onChange={set("body")}
              rows={24}
              spellCheck
              className={`${input} font-mono text-[13px] leading-relaxed`}
              placeholder="Escreva o guia. Use os botões acima para seções, passos, destaques e imagens."
            />
            <p className="mt-2 text-xs text-brand-muted">
              Imagem de celular: termine a legenda com “|celular”, ex.: ![Carrinho|celular](url). Prints do sistema ficam em /docs-img/ (npm run docs:screenshots).
            </p>
          </div>
        </div>

        <div className={`min-h-0 overflow-y-auto p-6 ${tab === "prévia" ? "" : "hidden lg:block"}`}>
          <p className="brand-eyebrow mb-3">Prévia</p>
          <h1 className="brand-title">{form.title || "Sem título"}</h1>
          {form.summary && <p className="mt-3 text-lg text-brand-muted">{form.summary}</p>}
          <div className="mt-6 border-t border-brand-line pt-6">
            <Markdown body={form.body} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminDocs({ defaults, baseline, current, images, builtAt }) {
  const alert = useAlert();
  const [rows, setRows] = useState(null);
  const [warning, setWarning] = useState("");
  const [filter, setFilter] = useState("revisar");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(null);
  const [editing, setEditing] = useState(null);

  const load = () =>
    api("GET")
      .then(({ rows, warning }) => {
        setRows(rows);
        setWarning(warning || "");
      })
      .catch((e) => setWarning(e.message));
  useEffect(() => {
    load();
  }, []);

  const docs = useMemo(() => {
    if (!rows) return [];
    const bySlug = new Map(rows.map((r) => [r.slug, r]));
    const list = defaults.map((base) => ({ base, row: bySlug.get(base.slug), doc: mergeDoc(base, bySlug.get(base.slug)) }));
    for (const r of rows) if (!defaults.some((d) => d.slug === r.slug)) list.push({ base: null, row: r, doc: mergeDoc(null, r) });
    const valid = list.filter((x) => x.doc);
    const order = sortDocs(valid.map((x) => x.doc)).map((d) => d.slug);
    return valid
      .map((x) => ({ ...x, status: statusOf(x.doc, x.row, x.base, { baseline, current, images }) }))
      .sort((a, b) => order.indexOf(a.doc.slug) - order.indexOf(b.doc.slug));
  }, [rows, defaults, baseline, current, images]);

  if (!rows && !warning) return <Loading />;

  const counts = {
    revisar: docs.filter((d) => d.status.needsReview).length,
    editados: docs.filter((d) => d.doc.edited).length,
    ocultos: docs.filter((d) => d.doc.published === false).length,
    todos: docs.length,
  };
  const s = slugify(search);
  const visible = docs
    .filter((d) => (filter === "revisar" ? d.status.needsReview : filter === "editados" ? d.doc.edited : filter === "ocultos" ? d.doc.published === false : true))
    .filter((d) => !s || slugify(`${d.doc.title} ${d.doc.slug} ${(d.doc.sources || []).join(" ")}`).includes(s));

  const act = async (body, msg) => {
    try {
      await api("PUT", body);
      alert(msg, "success");
      load();
    } catch (e) {
      alert(e.message, "error");
    }
  };
  const markReviewed = (d) =>
    act({ slug: d.doc.slug, action: "review", hashes: Object.fromEntries((d.doc.sources || []).filter((f) => current[f]).map((f) => [f, current[f]])) }, "Marcado como revisado.");
  const saveNote = (d) => {
    const note = window.prompt("O que precisa mudar neste guia? (deixe vazio para apagar a anotação)", d.row?.review_note || "");
    if (note !== null) act({ slug: d.doc.slug, action: "note", note }, "Anotação salva.");
  };

  const chip = (k, label) => (
    <button
      key={k}
      onClick={() => setFilter(k)}
      className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm font-semibold transition ${filter === k ? "border-brand-select bg-brand-select text-white" : "border-brand-line"}`}
    >
      {label} <span className="opacity-70">{counts[k]}</span>
    </button>
  );

  return (
    <div className="brand-scope min-h-dvh">
      <div className="mx-auto max-w-5xl px-4 py-8">
        <Link href="/admin" className="mb-4 inline-flex items-center gap-2 text-sm text-brand-muted hover:text-brand-fg">
          <FaArrowLeft size={11} /> Admin
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="brand-eyebrow">Documentação</p>
            <h1 className="brand-title mt-1 text-[2rem]">Guias do /docs</h1>
            <p className="mt-2 max-w-2xl text-sm text-brand-muted">
              Cada guia lista os arquivos do código da tela que ele descreve. Quando um deles muda num deploy, o guia entra em{" "}
              <strong>Precisam de revisão</strong> com os arquivos alterados. Confira o guia, edite se preciso e clique em{" "}
              <strong>Marcar como revisado</strong>. Versão do código: {new Date(builtAt).toLocaleString("pt-BR")}.
            </p>
          </div>
          <button onClick={() => setEditing({ doc: { ...EMPTY }, isNew: true, base: null })} className="flex cursor-pointer items-center gap-2 rounded-full bg-azul px-4 py-2.5 font-semibold text-white">
            <FaPlus size={12} /> Novo guia
          </button>
        </div>

        {warning && (
          <p className="mt-5 flex items-start gap-2 rounded-2xl border border-st-wait/40 bg-st-wait/10 p-4 text-sm">
            <FaExclamationTriangle className="mt-0.5 shrink-0 text-st-wait" />
            {warning === "missing-table"
              ? "A tabela docs ainda não existe no Supabase: rode tasks/docs/docs.sql. Até lá, o /docs mostra o texto padrão e o painel não salva edições."
              : warning}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-2">
          {chip("revisar", "Precisam de revisão")}
          {chip("editados", "Editados no painel")}
          {chip("ocultos", "Ocultos")}
          {chip("todos", "Todos")}
          <label className="ml-auto flex items-center gap-2 rounded-full border border-brand-line px-3 py-1.5 text-sm">
            <FaSearch className="text-brand-muted" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Título ou arquivo do código" className="w-48 bg-transparent outline-none" />
          </label>
        </div>

        <ul className="mt-5 space-y-2">
          {visible.length === 0 && <li className="brand-card p-6 text-center text-brand-muted">{filter === "revisar" ? "Tudo em dia. Nenhum guia precisa de revisão." : "Nenhum guia aqui."}</li>}
          {visible.map((d) => {
            const { doc, status, row, base } = d;
            const expanded = open === doc.slug;
            return (
              <li key={doc.slug} className={`brand-card overflow-hidden ${doc.published === false ? "opacity-60" : ""}`}>
                <div className="flex flex-wrap items-center gap-3 p-4">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${status.needsReview ? "bg-st-wait" : "bg-st-done"}`} title={status.needsReview ? "Precisa de revisão" : "Em dia"} />
                  <button onClick={() => setOpen(expanded ? null : doc.slug)} className="min-w-0 flex-1 cursor-pointer text-left">
                    <p className="font-bold">{doc.title}</p>
                    <p className="text-xs text-brand-muted">
                      {DOC_CATEGORIES.find((c) => c.key === doc.category)?.label || doc.category} · /docs/{doc.slug} · {status.reviewedAt ? `revisado ${fmt(status.reviewedAt)}` : "comparado com a linha de base do código"}
                      {doc.edited && " · editado no painel"}
                      {!base && " · criado no painel"}
                    </p>
                    {status.reasons.length > 0 && (
                      <p className="mt-1 flex flex-wrap gap-1">
                        {status.reasons.map((r) => (
                          <span key={r} className="rounded-full bg-st-wait/12 px-2 py-0.5 text-[11px] font-semibold text-st-wait">
                            {r}
                          </span>
                        ))}
                      </p>
                    )}
                  </button>
                  <div className="flex items-center gap-1">
                    <a href={`/docs/${doc.slug}`} target="_blank" rel="noopener noreferrer" title="Ver no site" className="rounded-full p-2 hover:bg-brand-line">
                      <FaExternalLinkAlt size={13} />
                    </a>
                    <button onClick={() => setEditing({ doc, isNew: false, base })} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-brand-line px-3 py-1.5 text-sm font-semibold hover:border-brand-select">
                      <FaPen size={11} /> Editar
                    </button>
                    {status.needsReview && (
                      <button onClick={() => markReviewed(d)} className="flex cursor-pointer items-center gap-1.5 rounded-full bg-verde px-3 py-1.5 text-sm font-semibold text-white">
                        <FaCheck size={11} /> Marcar como revisado
                      </button>
                    )}
                  </div>
                </div>

                {expanded && (
                  <div className="space-y-3 border-t border-brand-line bg-brand-bg/60 p-4 text-sm">
                    {row?.review_note && (
                      <p className="rounded-xl border border-st-wait/40 p-3">
                        <strong>Pendência:</strong> {row.review_note}
                      </p>
                    )}
                    {status.defaultChanged && <p>O texto padrão deste guia foi atualizado no código depois da edição no painel. Compare e, se fizer sentido, use “Restaurar padrão” no editor.</p>}
                    <div>
                      <p className="mb-1 font-semibold">Arquivos do código que este guia descreve</p>
                      {(doc.sources || []).length === 0 && <p className="text-brand-muted">Nenhum. Adicione no editor para o painel avisar quando a tela mudar.</p>}
                      <ul className="space-y-1">
                        {(doc.sources || []).map((f) => {
                          const changed = status.changed.includes(f);
                          const missing = status.missing.includes(f);
                          return (
                            <li key={f} className="flex flex-wrap items-center gap-2 font-mono text-xs">
                              <span className={changed || missing ? "font-bold text-st-wait" : "text-brand-muted"}>{f}</span>
                              {changed && <span className="font-sans text-st-wait">mudou desde a revisão</span>}
                              {missing && <span className="font-sans text-st-wait">não existe mais (renomeado ou removido)</span>}
                              {!missing && (
                                <a href={`${REPO}/commits/main/${f}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 font-sans text-azul hover:underline">
                                  <FaHistory size={10} /> ver mudanças
                                </a>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                    {status.noImages.length > 0 && (
                      <p>
                        <strong>Imagens não encontradas:</strong> {status.noImages.join(", ")}. Rode <code>npm run docs:screenshots</code> ou troque no editor.
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button onClick={() => saveNote(d)} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-brand-line px-3 py-1.5 font-semibold">
                        <FaStickyNote size={11} /> {row?.review_note ? "Editar pendência" : "Anotar pendência"}
                      </button>
                      <button
                        onClick={() => act({ slug: doc.slug, action: "publish", published: doc.published === false }, doc.published === false ? "Guia publicado." : "Guia ocultado.")}
                        className="flex cursor-pointer items-center gap-1.5 rounded-full border border-brand-line px-3 py-1.5 font-semibold"
                      >
                        {doc.published === false ? <FaEye size={11} /> : <FaEyeSlash size={11} />} {doc.published === false ? "Publicar" : "Ocultar do site"}
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {editing && (
        <Editor
          key={editing.doc.slug || "novo"}
          {...editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}

    </div>
  );
}
