"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "@/lib/supabaseClient";
import useMenu from "@/hooks/useMenu";
import Dashboard from "./Dashboard";
import DashboardSkeleton from "./components/DashboardSkeleton";
import { useAlert } from "@/providers/AlertProvider";
import GenericModal from "@/components/GenericModal";
import { FaChevronLeft } from "react-icons/fa";
import { useConfirm } from "@/providers/ConfirmProvider";
import useModalBackHandler from "@/hooks/useModalBackHandler";
import { getContrastTextColor } from "@/utils/color";
import { removeUnusedImages } from "@/lib/uploadImage";
import { formatAddress } from "@/components/AddressFields";
import { geocodeAddress } from "@/lib/deliveryRadius";
import useUser from "@/hooks/useUser";
import UpdatePlanModal from "./tabs/components/UpdatePlanModal";
import AiAssistant from "./components/AiAssistant";
import { AI_PLAN_ROLES } from "@/lib/assistant";

/**
 * StatesManager (versão com checagem de auth e tratamento RLS/storage)
 *
 * Estratégia aplicada: gera nomes únicos para cada upload (timestamp) **e**
 * remove explicitamente o arquivo antigo no bucket depois do upload bem-sucedido.
 * Isso evita acumular lixo no storage enquanto mantém baixa chance de colisão.
 *
 * Ajuste BUCKET_NAME se necessário (use env NEXT_PUBLIC_SUPABASE_BUCKET).
 */
const BUCKET_NAME = process.env.NEXT_PUBLIC_SUPABASE_BUCKET || "menus";
const TABLE_NAME = "menus";

function rgbToHex(rgb) {
  const match = rgb.match(/\d+/g);
  if (!match) return "#ffffff"; // fallback para branco se der erro
  const [r, g, b] = match.map(Number);
  return "#" + [r, g, b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

function stableStringify(value) {
  if (value === null || value === undefined) return String(value);
  if (typeof value !== "object") return String(value);
  if (Array.isArray(value)) return "[" + value.map((v) => stableStringify(v)).join(",") + "]";
  const keys = Object.keys(value).sort();
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + stableStringify(value[k])).join(",") + "}";
}

function detectChanges(local, server, watchKeys = []) {
  if (!local || !server) return [];
  const diffs = [];
  for (const key of watchKeys) {
    const lv = local[key];
    const sv = server[key];

    if (lv instanceof File) {
      if (typeof sv === "string" && sv && sv.includes(lv.name)) {
        // opcional: considerar igual
      } else {
        diffs.push(key);
      }
      continue;
    }

    if (Array.isArray(lv) || Array.isArray(sv) || (lv && typeof lv === "object") || (sv && typeof sv === "object")) {
      if (stableStringify(lv) !== stableStringify(sv)) diffs.push(key);
      continue;
    }

    if (key === "deliveryFee") {
      if (Number(lv ?? 0) !== Number(sv ?? 0)) diffs.push(key);
      continue;
    }

    if (key === "deliveryFeeMode") {
      if ((lv ?? null) !== (sv ?? null)) diffs.push(key);
      continue;
    }

    if ((lv ?? "") !== (sv ?? "")) diffs.push(key);
  }
  return diffs.sort();
}

/* ---------------- path helpers ---------------- */
function normalizeFolderPrefix(prefix, bucketName) {
  if (!prefix) return "";
  let p = String(prefix).replace(/^\/+|\/+$/g, "");
  if (bucketName && p.startsWith(bucketName + "/")) p = p.slice(bucketName.length + 1);
  const parts = p.split("/").filter(Boolean);
  if (bucketName && parts[0] === bucketName) parts.shift();
  return parts.join("/");
}

function buildFilePath(folderPrefix, file) {
  const safePrefix = normalizeFolderPrefix(folderPrefix, BUCKET_NAME);
  const safeName = encodeURIComponent(file.name.replace(/\s+/g, "_"));
  const ts = Date.now();
  return safePrefix ? `${safePrefix}/${ts}_${safeName}` : `${ts}_${safeName}`;
}

/* ---------------- storage helpers (nova estratégia) ---------------- */

// extrai o path interno usado pelo Supabase a partir de uma publicUrl
function getPathFromPublicUrl(publicUrl) {
  if (!publicUrl) return null;
  try {
    const u = new URL(publicUrl);
    // caminho típico: /storage/v1/object/public/<bucket>/<path...>
    const prefix = `/storage/v1/object/public/${BUCKET_NAME}/`;
    const idx = u.pathname.indexOf(prefix);
    if (idx === -1) {
      // fallback: tentar split
      const parts = u.pathname.split(`/storage/v1/object/public/${BUCKET_NAME}/`);
      return parts[1] ? decodeURIComponent(parts[1]) : null;
    }
    return decodeURIComponent(u.pathname.slice(idx + prefix.length));
  } catch (e) {
    console.warn("getPathFromPublicUrl parse error:", e);
    return null;
  }
}

// faz upload com nome único e tenta remover o arquivo antigo (se informado)
async function uploadAndReplace(file, folderPrefix = "", oldPublicUrl = null) {
  if (!file) return null;

  const path = buildFilePath(folderPrefix, file);
  console.info("[StatesManager] uploadAndReplace -> bucket/path:", {
    bucket: BUCKET_NAME,
    path,
    fileName: file.name,
    fileSize: file.size,
  });

  // checar usuário autenticado (importante para buckets privados)
  try {
    const userRes = await supabase.auth.getUser?.();
    const user = userRes?.data?.user ?? null;
    console.info("[StatesManager] auth.getUser:", user?.id ? user.id : user);
    if (!user) {
      const err = new Error("Usuário não autenticado: upload cancelado.");
      err.code = "NOT_AUTHENTICATED";
      throw err;
    }
  } catch (e) {
    console.warn("[StatesManager] falha ao verificar auth antes do upload (continuando):", e);
  }

  // upload
  const { data: uploadData, error: uploadError } = await supabase.storage.from(BUCKET_NAME).upload(path, file, {
    cacheControl: "31536000",
    upsert: true,
    contentType: file.type || undefined,
  });

  if (uploadError) {
    console.error("[StatesManager] supabase.upload error:", uploadError);
    throw uploadError;
  }

  // get public url
  const publicRes = await supabase.storage.from(BUCKET_NAME).getPublicUrl(path);
  if (publicRes.error) {
    console.error("[StatesManager] getPublicUrl error:", publicRes.error);
    throw publicRes.error;
  }
  const newPublicUrl = publicRes.data?.publicUrl ?? publicRes.data?.publicURL ?? null;

  // tentar remover o arquivo antigo (não falhar o fluxo principal se remoção falhar)
  try {
    const oldPath = getPathFromPublicUrl(oldPublicUrl);
    if (oldPath && oldPath !== path) {
      const { data: rmData, error: rmError } = await supabase.storage.from(BUCKET_NAME).remove([oldPath]);
      if (rmError) {
        console.warn("[StatesManager] failed to remove old storage object:", rmError);
      } else {
        console.info("[StatesManager] old storage object removed:", oldPath);
      }
    }
  } catch (e) {
    console.warn("[StatesManager] error while removing old file (ignored):", e);
  }

  return newPublicUrl;
}

// delivery_radius do banco -> estado do formulário (km/fee como string, igual aos bairros)
const normalizeRadius = (r) => ({
  lat: r?.lat ?? null,
  lng: r?.lng ?? null,
  tiers: Array.isArray(r?.tiers)
    ? r.tiers.map((t, index) => ({ id: t?.id || `tier-${index}`, km: String(t?.km ?? ""), fee: String(t?.fee ?? "") }))
    : [],
});

/* ---------------- componente principal ---------------- */
export default function StatesManager({
  keys = [
    "title",
    "description",
    "address",
    "addressDetails",
    "backgroundColor",
    "titleColor",
    "detailsColor",
    "bannerFile",
    "bannerMobileFile",
    "logoFile",
    "slug",
    "selectedServices",
    "selectedPayments",
    "deliveryFee",
    "deliveryZones",
    "deliveryFeeMode",
    "deliveryRadius",
    "minimumOrderValue",
    "deliveryTime",
    "scheduleMode",
    "scheduleMinMinutes",
    "chatEnabled",
    "requireAccount",
    "pixKey",
    "hours",
    "currency",
    "timezone",
    "discoverable",
    "discoverLanding",
    "discoverLinks",
  ],
  onSave,
  defaultFolderPrefix,
}) {
  const { menu: menuFromServer, loading } = useMenu();
  const { profile } = useUser();
  const customAlert = useAlert();
  const confirm = useConfirm();

  const [selectedTab, setSelectedTab] = useState("menu");
  const [tabHistory, setTabHistory] = useState(["menu"]);

  const [showChanges, setShowChanges] = useState(false);

  const [serverState, setServerState] = useState(null);
  const [localState, setLocalState] = useState(0);
  const [changedFields, setChangedFields] = useState([]);
  const [saving, setSaving] = useState(false);
  const [plusUpsell, setPlusUpsell] = useState(null);

  useEffect(() => {
    if (changedFields.length === 0) return;

    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "Você tem alterações não salvas. Tem certeza que deseja sair?";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [changedFields]);

  useEffect(() => {
    if (!menuFromServer) return;
    const normalized = {
      title: menuFromServer.title ?? "",
      description: menuFromServer.description ?? "",
      address: menuFromServer.address ?? "",
      addressDetails: menuFromServer.address_details ?? null,
      backgroundColor: menuFromServer.background_color ?? "#F8F9FA",
      titleColor: menuFromServer.title_color ?? "#007BFF",
      detailsColor: menuFromServer.details_color ?? "#28A745",
      bannerFile: menuFromServer.banner_url ?? null,
      bannerMobileFile: menuFromServer.banner_mobile_url ?? null,
      logoFile: menuFromServer.logo_url ?? null,
      slug: menuFromServer.slug ?? "",
      selectedServices: menuFromServer.services ?? [],
      selectedPayments: menuFromServer.payments ?? [],
      deliveryFee:
        menuFromServer.delivery_fee !== undefined && menuFromServer.delivery_fee !== null
          ? String(menuFromServer.delivery_fee)
          : "",
      deliveryZones: Array.isArray(menuFromServer.delivery_zones)
        ? menuFromServer.delivery_zones.map((z, index) => ({
            id: z?.id || `zone-${index}`,
            name: z?.name || "",
            shipping_fee: z?.shipping_fee !== undefined && z?.shipping_fee !== null ? String(z.shipping_fee) : "",
          }))
        : [],
      deliveryFeeMode: menuFromServer.delivery_fee_mode ?? "fixed",
      deliveryRadius: normalizeRadius(menuFromServer.delivery_radius),
      minimumOrderValue:
        menuFromServer.minimum_order_value !== undefined && menuFromServer.minimum_order_value !== null
          ? String(menuFromServer.minimum_order_value)
          : "",
      deliveryTime: menuFromServer.delivery_time ?? "",
      scheduleMode: menuFromServer.schedule_mode ?? "off",
      scheduleMinMinutes: menuFromServer.schedule_min_minutes ?? 0,
      chatEnabled: menuFromServer.chat_enabled ?? false,
      requireAccount: menuFromServer.require_account ?? false,
      pixKey: menuFromServer.pix_key ?? null,
      hours: menuFromServer.hours ?? null,
      currency: menuFromServer.currency ?? "BRL",
      timezone: menuFromServer.timezone ?? "America/Sao_Paulo",
      discoverable: menuFromServer.discoverable ?? true,
      discoverLanding: menuFromServer.discover_landing ?? false,
      discoverLinks: menuFromServer.discover_links ?? false,
    };
    setServerState(normalized);
    setLocalState(normalized);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuFromServer?.id]);

  const timerRef = useRef(null);

  // Modal de "Alterações não salvas" fecha com botão "Voltar"
  useModalBackHandler(showChanges, () => setShowChanges(false));

  useEffect(() => {
    if (!localState || !serverState) {
      if (changedFields.length !== 0) setChangedFields([]);
      return;
    }
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const diffs = detectChanges(localState, serverState, keys);
      const same = JSON.stringify(diffs) === JSON.stringify(changedFields);
      if (!same) setChangedFields(diffs);
    }, 150);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [localState, serverState, keys, changedFields]);

  const revertField = (key) => {
    if (!serverState) return;
    setLocalState((prev) => ({ ...prev, [key]: serverState[key] }));
    customAlert?.(`${key} revertido.`);
  };

  const revertAll = async () => {
    if (!serverState) return;
    const ok = await confirm("Quer mesmo descartar todas as alterações?", { tone: "confirm" });
    if (!ok) {
      console.log("[submit] usuário cancelou");
      return;
    }
    setLocalState({ ...serverState });
    customAlert?.("Alterações descartadas");
    setShowChanges(false);
  };

  async function isSlugDuplicated(slug) {
    if (!slug) return false;

    const { data, error } = await supabase.from(TABLE_NAME).select("id").eq("slug", slug).limit(1);

    if (error) {
      console.error("[StatesManager] Erro ao checar slug duplicado:", error);
      return false;
    }

    if (!data || data.length === 0) return false;

    // Se existe e não é o mesmo registro atual → duplicado
    return !menuFromServer?.id || data[0].id !== menuFromServer.id;
  }

  // aiState: estado já com as alterações do assistente (o setLocalState ainda não refletiu).
  // Nos botões, o argumento é o evento de clique e vale o localState.
  const saveAll = async (aiState) => {
    const fromAi = !!aiState?.selectedServices;
    const state = fromAi ? aiState : localState;
    if (!state) return false;
    const changed = detectChanges(state, serverState, keys);

    // slug pode terminar em "-" se salvou sem tirar o foco do campo
    const slug = (state.slug || "").replace(/-+$/, "");

    if (await isSlugDuplicated(slug)) {
      customAlert?.("O slug selecionado já foi usado. Escolha outro.", "error");
      return;
    }

    if (state.title === "") {
      customAlert?.("O título não pode ficar vazio.", "error");
      return;
    }

    // taxa por bairro/raio e pedido mínimo: dá pra preencher em qualquer plano, mas só salva com Plus
    if (!["plus", "pro", "business", "enterprise", "admin", "designer"].includes(profile?.role)) {
      const zones =
        state.deliveryFeeMode === "zones" &&
        (changed.includes("deliveryFeeMode") || changed.includes("deliveryZones"));
      const radius =
        state.deliveryFeeMode === "radius" &&
        (changed.includes("deliveryFeeMode") || changed.includes("deliveryRadius"));
      const minimum = changed.includes("minimumOrderValue") && state.minimumOrderValue !== "";
      if (zones || radius || minimum) {
        setPlusUpsell(
          zones
            ? {
                title: "Taxa por bairro",
                text: "Assine o plano Plus para salvar a taxa por bairro. Cobre uma taxa de entrega diferente para cada bairro.",
              }
            : radius
            ? {
                title: "Taxa por raio",
                text: "Assine o plano Plus para salvar a taxa por raio. Cobre a entrega pela distância até o cliente.",
              }
            : {
                title: "Valor mínimo de pedido",
                text: "Assine o plano Plus para salvar o valor mínimo. Defina um valor mínimo para aceitar pedidos.",
              },
        );
        return;
      }
    }

    if (state.deliveryFeeMode === "radius") {
      const r = state.deliveryRadius;
      if (r?.lat == null || r?.lng == null) {
        customAlert?.("Defina a localização da loja para a taxa por raio.", "error");
        return;
      }
      if (!r.tiers.some((t) => Number(t.km) > 0)) {
        customAlert?.("Adicione ao menos uma faixa de distância para a taxa por raio.", "error");
        return;
      }
    }

    // pelo assistente o dono já confirmou no chat
    if (!fromAi) {
      const ok = await confirm("Quer mesmo salvar todas as alterações?", { tone: "confirm" });
      if (!ok) {
        console.log("[submit] usuário cancelou");
        return false;
      }
    }

    try {
      setSaving(true);

      // checar usuário autenticado ANTES de tentar upload/DB
      const userRes = await supabase.auth.getUser?.();
      const user = userRes?.data?.user ?? null;
      if (!user) {
        customAlert?.("Você precisa estar logado para salvar alterações.", "error");
        setSaving(false);
        return;
      }

      // payload
      const cleanedZones = (state.deliveryZones || [])
        .map((z) => ({
          id: z.id,
          name: z.name?.trim(),
          shipping_fee: Number(z.shipping_fee || 0),
        }))
        .filter((z) => z.name);

      const payload = {
        title: state.title,
        description: state.description,
        // formato estruturado substitui o texto livre antigo; sem ele, o texto antigo é mantido
        address: state.addressDetails ? formatAddress(state.addressDetails) : state.address,
        // só envia quando preenchido: não quebra o salvamento se a coluna ainda não existir
        ...(state.addressDetails && { address_details: state.addressDetails }),
        background_color: state.backgroundColor,
        title_color: state.titleColor,
        details_color: state.detailsColor,
        slug,
        services: state.selectedServices,
        payments: state.selectedPayments,

        delivery_fee:
          state.deliveryFee !== "" && state.deliveryFee !== null ? Number(state.deliveryFee) : null,

        delivery_zones: cleanedZones,

        delivery_fee_mode: state.deliveryFeeMode,

        // só envia quando mexido: não quebra o salvamento se a coluna ainda não existir
        ...(changed.includes("deliveryRadius") && {
          delivery_radius: {
            lat: state.deliveryRadius.lat,
            lng: state.deliveryRadius.lng,
            tiers: state.deliveryRadius.tiers
              .filter((t) => Number(t.km) > 0)
              .map((t) => ({ id: t.id, km: Number(t.km), fee: Number(t.fee || 0) })),
          },
        }),

        minimum_order_value:
          state.minimumOrderValue !== "" && state.minimumOrderValue !== null
            ? Number(state.minimumOrderValue)
            : null,

        // só envia quando mexido: não quebra o salvamento se a coluna ainda não existir
        ...(changed.includes("deliveryTime") && { delivery_time: state.deliveryTime.trim() || null }),
        ...(changed.includes("scheduleMode") && { schedule_mode: state.scheduleMode }),
        ...(changed.includes("scheduleMinMinutes") && { schedule_min_minutes: Math.max(0, Math.floor(Number(state.scheduleMinMinutes) || 0)) }),

        ...(changed.includes("chatEnabled") && { chat_enabled: state.chatEnabled }),
        ...(changed.includes("requireAccount") && { require_account: state.requireAccount }),

        pix_key: state.pixKey || null,
        hours: state.hours,
        currency: state.currency || "BRL",
        timezone: state.timezone || "America/Sao_Paulo",

        // só envia quando mexido: não quebra o salvamento se a coluna ainda não existir
        ...(changed.includes("discoverable") && { discoverable: state.discoverable }),
        ...(changed.includes("discoverLanding") && { discover_landing: state.discoverLanding }),
        ...(changed.includes("discoverLinks") && { discover_links: state.discoverLinks }),
      };

      // coordenadas da loja para /descobrir: só geocodifica quando o endereço muda (Nominatim ~1 req/s)
      if (changed.includes("addressDetails") && state.addressDetails) {
        const r = state.deliveryRadius;
        const geo = await geocodeAddress(state.addressDetails);
        const pos = geo ?? (r?.lat != null && r?.lng != null ? r : null);
        payload.lat = pos?.lat ?? null;
        payload.lng = pos?.lng ?? null;
        // loja mudou de endereço: o ponto de partida da taxa por raio vai junto
        if (geo && r?.lat != null && r?.lng != null) {
          payload.delivery_radius = {
            lat: geo.lat,
            lng: geo.lng,
            tiers: (r.tiers || [])
              .filter((t) => Number(t.km) > 0)
              .map((t) => ({ id: t.id, km: Number(t.km), fee: Number(t.fee || 0) })),
          };
        }
      }

      // folderPrefix: use prop defaultFolderPrefix se fornecida, senão userId/menuId
      const folderPrefix = defaultFolderPrefix ?? `${user.id}/${menuFromServer?.id ?? "temp"}`;
      console.info("[StatesManager] saving -> folderPrefix:", folderPrefix);

      // uploads — usando uploadAndReplace que remove o arquivo anterior
      let bannerUrl = null;
      let logoUrl = null;

      if (state.bannerFile instanceof File) {
        bannerUrl = await uploadAndReplace(state.bannerFile, folderPrefix, serverState?.bannerFile || null);
      } else if (typeof state.bannerFile === "string") {
        bannerUrl = state.bannerFile;
      } else {
        bannerUrl = null;
      }

      if (state.logoFile instanceof File) {
        logoUrl = await uploadAndReplace(state.logoFile, folderPrefix, serverState?.logoFile || null);
      } else if (typeof state.logoFile === "string") {
        logoUrl = state.logoFile;
      } else {
        logoUrl = null;
      }

      payload.banner_url = bannerUrl;
      // recorte do celular é enviado já pronto pelo modal do banner (Menu.jsx); sem banner, sem recorte
      payload.banner_mobile_url = bannerUrl && typeof state.bannerMobileFile === "string" ? state.bannerMobileFile : null;
      payload.logo_url = logoUrl;

      // Atualizar DB — RLS pode bloquear se 'user' não for owner ou se token ausente
      if (menuFromServer?.id) {
        const { data, error } = await supabase
          .from(TABLE_NAME)
          .update(payload)
          .eq("id", menuFromServer.id)
          .select()
          .single();

        if (error) {
          console.error("[StatesManager] supabase update error:", error?.code, error?.message, error?.details);
          if (error?.message?.toLowerCase()?.includes("row-level")) {
            customAlert?.(
              "Atualização bloqueada por políticas de segurança do banco (RLS). Verifique se o usuário é o owner do menu.",
              "error",
            );
          } else {
            customAlert?.("Erro ao atualizar menu. Veja o console para detalhes.", "error");
          }
          throw error;
        }

        // banner/logo trocados no modal: o arquivo antigo só sai do bucket depois de salvar
        await removeUnusedImages(
          [
            [serverState?.bannerFile, data.banner_url],
            [serverState?.bannerMobileFile, data.banner_mobile_url],
            [serverState?.logoFile, data.logo_url],
          ]
            .filter(([old, now]) => typeof old === "string" && old !== now)
            .map(([old]) => old),
        );

        const normalized = {
          title: data.title ?? "",
          description: data.description ?? "",
          address: data.address ?? "",
          addressDetails: data.address_details ?? null,
          backgroundColor: data.background_color ?? "#F8F9FA",
          titleColor: data.title_color ?? "#007BFF",
          detailsColor: data.details_color ?? "#28A745",
          bannerFile: data.banner_url ?? null,
          bannerMobileFile: data.banner_mobile_url ?? null,
          logoFile: data.logo_url ?? null,
          slug: data.slug ?? "",
          selectedServices: data.services ?? [],
          selectedPayments: data.payments ?? [],
          deliveryFee: data.delivery_fee !== undefined && data.delivery_fee !== null ? String(data.delivery_fee) : "",
          deliveryZones: Array.isArray(data.delivery_zones)
            ? data.delivery_zones.map((z, index) => ({
                id: z?.id || `zone-${index}`,
                name: z?.name || "",
                shipping_fee: z?.shipping_fee !== undefined && z?.shipping_fee !== null ? String(z.shipping_fee) : "",
              }))
            : [],
          deliveryFeeMode: data.delivery_fee_mode ?? null,
          deliveryRadius: normalizeRadius(data.delivery_radius),
          minimumOrderValue:
            data.minimum_order_value !== undefined && data.minimum_order_value !== null
              ? String(data.minimum_order_value)
              : "",
          deliveryTime: data.delivery_time ?? "",
          scheduleMode: data.schedule_mode ?? "off",
          scheduleMinMinutes: data.schedule_min_minutes ?? 0,
          chatEnabled: data.chat_enabled ?? false,
          requireAccount: data.require_account ?? false,
          pixKey: data.pix_key ?? null,
          hours: data.hours ?? null,
          currency: data.currency ?? "BRL",
          timezone: data.timezone ?? "America/Sao_Paulo",
          discoverable: data.discoverable ?? true,
          discoverLanding: data.discover_landing ?? false,
          discoverLinks: data.discover_links ?? false,
        };

        setServerState(normalized);
        setLocalState(normalized);
        setChangedFields([]);
        customAlert?.("Alterações salvas com sucesso.", "success");
        if (typeof onSave === "function") onSave(normalized);
        return true;
      } else {
        // insert (caso sem menuFromServer.id)
        const { data, error } = await supabase.from(TABLE_NAME).insert(payload).select().single();

        if (error) {
          console.error("[StatesManager] supabase insert error:", error);
          customAlert?.("Erro ao criar menu. Veja o console.", "error");
          throw error;
        }

        const normalized = {
          title: data.title ?? "",
          description: data.description ?? "",
          address: data.address ?? "",
          addressDetails: data.address_details ?? null,
          backgroundColor: data.background_color ?? "#F8F9FA",
          titleColor: data.title_color ?? "#007BFF",
          detailsColor: data.details_color ?? "#28A745",
          bannerFile: data.banner_url ?? null,
          bannerMobileFile: data.banner_mobile_url ?? null,
          logoFile: data.logo_url ?? null,
          slug: data.slug ?? "",
          selectedServices: data.services ?? [],
          selectedPayments: data.payments ?? [],
          deliveryFee: data.delivery_fee ?? 0,
          deliveryTime: data.delivery_time ?? "",
          scheduleMode: data.schedule_mode ?? "off",
          scheduleMinMinutes: data.schedule_min_minutes ?? 0,
          chatEnabled: data.chat_enabled ?? false,
          requireAccount: data.require_account ?? false,
          pixKey: data.pix_key ?? null,
          hours: data.hours ?? null,
          currency: data.currency ?? "BRL",
          timezone: data.timezone ?? "America/Sao_Paulo",
          discoverable: data.discoverable ?? true,
          discoverLanding: data.discover_landing ?? false,
          discoverLinks: data.discover_links ?? false,
          minimumOrderValue:
            data.minimum_order_value !== undefined && data.minimum_order_value !== null
              ? String(data.minimum_order_value)
              : "",
        };

        setServerState(normalized);
        setLocalState(normalized);
        setChangedFields([]);
        customAlert?.("Cardápio criado e salvo com sucesso.", "success");
        if (typeof onSave === "function") onSave(normalized);
        return true;
      }
    } catch (err) {
      console.error("[StatesManager] saveAll error (detailed):", err);
      if (!customAlert) window.alert("Erro ao salvar alterações. Veja o console para detalhes.");
    } finally {
      setSaving(false);
      setShowChanges(false);
    }
  };

  const ChangesPopup = () => {
    if (!changedFields || changedFields.length === 0) return null;

    let backgroundColorToUse = localState.backgroundColor;
    if (selectedTab !== "menu") {
      const bodyBg = getComputedStyle(document.body).backgroundColor;
      backgroundColorToUse = rgbToHex(bodyBg);
    }

    const contrastColor = getContrastTextColor(backgroundColorToUse);

    return createPortal(
      <div
        className={`fixed bottom-20 right-4 lg:bottom-6 xs:w-[340px] z-100
        ${selectedTab === "menu" ? "lg:left-[50%] lg:transform lg:-translate-x-1/2" : ""}
        ${selectedTab === "configMenu" ? "right-4" : ""}
        ${selectedTab === "menu" || selectedTab === "configMenu" ? "" : "hidden"}
        `}
      >
        <div className="fluid-step bg-brand-surface border border-translucid text-[var(--foreground)] p-4 rounded-2xl shadow-lg xs:w-[340px]">
          <div className="flex justify-between items-center">
            <strong>Alterações não salvas</strong>
            <span className="text-sm">{changedFields.length}</span>
          </div>

          <button className="mb-2 underline cursor-pointer color-gray" onClick={() => setShowChanges(true)}>
            Ver alterações
          </button>

          <div className="flex justify-end gap-2">
            <button onClick={revertAll} className="cursor-pointer px-4 py-2 bg-[var(--translucid)] hover:opacity-80 rounded-full">
              Descartar tudo
            </button>
            <button
              onClick={saveAll}
              className="cursor-pointer px-4 py-2 bg-verde hover:opacity-90 text-white rounded-full"
              disabled={saving}
            >
              {saving ? "Salvando..." : "Salvar tudo"}
            </button>
          </div>
        </div>
      </div>,
      document.body,
    );
  };

  // assistente: aplica no painel e já salva (se o save barrar, fica pendente no "Alterações não salvas")
  // estoque e produtos novos o AiAssistant grava direto
  const applyAiChanges = async (changes) => {
    const next = { ...localState, ...changes };
    setLocalState(next);
    return saveAll(next);
  };

  if (loading || !localState) return <DashboardSkeleton />;

  return (
    <>
      <Dashboard
        menuState={[localState, setLocalState]}
        changedFields={changedFields}
        revertField={revertField}
        saveAll={saveAll}
        selectedTab={selectedTab}
        setSelectedTab={setSelectedTab}
      />
      {ChangesPopup()}
      {(selectedTab === "menu" || selectedTab === "configMenu") && (
        <AiAssistant
          localState={localState}
          onApply={applyAiChanges}
          raised={changedFields.length > 0}
          showButton={selectedTab !== "menu"}
          allowed={AI_PLAN_ROLES.includes(profile?.role)}
        />
      )}
      {plusUpsell && (
        <UpdatePlanModal plan="plus" title={plusUpsell.title} text={plusUpsell.text} onClose={() => setPlusUpsell(null)} />
      )}
      {showChanges && (
        <GenericModal title="Alterações não salvas" onClose={() => setShowChanges(false)}>
          <div className="flex flex-col max-h-80 w-full">
            <div className="mb-2">
              <p className="text-sm color-gray">
                Estes campos foram modificados. Você pode revisar e decidir salvar ou reverter cada um.
              </p>
            </div>

            {/* Container scrollável */}
            <div className="flex-1 overflow-y-auto pr-2">
              <ul className="space-y-3">
                {changedFields.map((key) => {
                  const displayNameMap = {
                    title: "Título",
                    description: "Descrição",
                    address: "Endereço",
                    addressDetails: "Endereço",
                    backgroundColor: "Cor de fundo",
                    titleColor: "Cor do título",
                    detailsColor: "Cor dos detalhes",
                    bannerFile: "Banner",
                    bannerMobileFile: "Banner (celular)",
                    logoFile: "Logo",
                    slug: "Identificador",
                    selectedServices: "Serviços selecionados",
                    selectedPayments: "Formas de pagamento",
                    deliveryFee: "Taxa de entrega",
                    deliveryZones: "Bairros de entrega",
                    deliveryFeeMode: "Modo do frete",
                    deliveryRadius: "Taxa por raio",
                    deliveryTime: "Tempo de entrega",
                    scheduleMode: "Agendamento",
                    scheduleMinMinutes: "Antecedência do agendamento",
                    chatEnabled: "Chat com clientes",
                    requireAccount: "Exigir conta para pedir",
                    pixKey: "Chave PIX",
                    hours: "Horário",
                    currency: "Moeda",
                    timezone: "Fuso horário",
                    discoverable: "Aparecer em Descobrir",
                    discoverLanding: "Descobrir abre",
                    discoverLinks: "Descobrir abre os links",
                  };

                  const displayName = displayNameMap[key] || key;

                  return (
                    <li key={key} className="flex justify-between items-center border-b pb-2">
                      <div className="flex-1 mr-3">
                        <div className="font-medium">{displayName}</div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <button
                          onClick={() => revertField(key)}
                          className="cursor-pointer text-xs color-gray underline pr-2"
                        >
                          Reverter
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Botões fixos */}
            <div className="mt-2 flex justify-center gap-2 pt-2">
              <button onClick={revertAll} className="cursor-pointer px-4 py-2 border border-brand-line hover:bg-[var(--translucid)] rounded-full transition">
                Descartar tudo
              </button>
              <button
                onClick={saveAll}
                className="cursor-pointer px-4 py-2 bg-verde text-white rounded-full transition hover:opacity-90"
                disabled={saving}
              >
                {saving ? "Salvando..." : "Salvar tudo"}
              </button>
            </div>
          </div>
        </GenericModal>
      )}
    </>
  );
}
