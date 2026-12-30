"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fluid } from "@/lib/fluid";
import {
  FaChevronLeft,
  FaChevronDown,
  FaLightbulb,
  FaMapMarkerAlt,
  FaStore,
  FaPalette,
  FaTruck,
  FaCreditCard,
  FaClock,
  FaComments,
  FaTrash,
  FaPlus,
  FaCheck,
  FaSearch,
  FaTimes,
} from "react-icons/fa";
import { HexColorPicker, HexColorInput } from "react-colorful";
import { COLOR_PALETTES } from "@/consts/colorPallets";
import { CURRENCIES } from "@/consts/currencies";
import { getCurrencySymbol } from "@/lib/formatCurrency";
import useMenu from "@/hooks/useMenu";
import { SkeletonPage } from "@/components/Skeleton";
import { useAlert } from "@/providers/AlertProvider";
import { useConfirm } from "@/providers/ConfirmProvider";
import useUser from "@/hooks/useUser";
import { supabase } from "@/lib/supabaseClient";
import { updateMenuById } from "@/lib/queries/menus";
import { LANDING_ROLES } from "@/lib/landing";
import { LINKTREE_ROLES, hasVisibleLinks } from "@/lib/linktree";
import Select from "@/components/Select";
import { SCHEDULE_ROLES } from "@/lib/schedule";
import DiscoverOpenSelect from "./components/menu/DiscoverOpenSelect";
import OnlinePayment from "./components/OnlinePayment";
import AddressFields, { formatAddress, mapsUrl } from "@/components/AddressFields";
import { currentPosition, geocodeAddress } from "@/lib/deliveryRadius";
import { nowInZone, shiftTime, splitRanges } from "@/utils/storeHours";

const DEFAULT_HOURS = {
  mon: "09:00-18:00",
  tue: "09:00-18:00",
  wed: "09:00-18:00",
  thu: "09:00-18:00",
  fri: "09:00-18:00",
  sat: "09:00-18:00",
  sun: "09:00-18:00",
};

function normalizeHours(data) {
  if (!data) return { ...DEFAULT_HOURS };

  if (data?.hours && typeof data.hours === "string" && Array.isArray(data.days)) {
    const obj = {};
    data.days.forEach((day) => {
      obj[day] = data.hours;
    });
    return { ...DEFAULT_HOURS, ...obj };
  }

  return { ...DEFAULT_HOURS, ...data };
}

function createZoneId(index = 0) {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `zone-${Date.now()}-${index}-${Math.random().toString(36).slice(2)}`;
}

function normalizeDeliveryZones(zones = []) {
  if (!Array.isArray(zones)) return [];

  return zones.map((zone, index) => ({
    id: zone?.id || createZoneId(index),
    name: zone?.name || "",
    shipping_fee: zone?.shipping_fee !== undefined && zone?.shipping_fee !== null ? String(zone.shipping_fee) : "",
  }));
}

function createEmptyZone() {
  return {
    id: createZoneId(),
    name: "",
    shipping_fee: "",
  };
}

function slugify(value) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-/, ""); // hífen final fica enquanto digita; sai no blur e ao salvar
}

const serviceOptions = [
  { id: "delivery", label: "Entrega" },
  { id: "pickup", label: "Retirada" },
  { id: "dinein", label: "Comer no local" },
  { id: "faceToFace", label: "Atendimento presencial" },
];

const paymentOptions = [
  { id: "cash", label: "Dinheiro" },
  { id: "debit", label: "Cartão de débito" },
  { id: "credit", label: "Cartão de crédito" },
  { id: "pix", label: "PIX" },
];

// O que cada seção tem, pra busca achar pelo nome do campo e por palavras que o dono usaria
const SECTION_SEARCH = {
  basico: "informações básicas nome do estabelecimento descrição endereço cep localização mapa link do cardápio url endereço do site moeda aparecer em descobrir busca de restaurantes no descobrir",
  servicos: `serviços agendamento agendar agenda antecedência entrega delivery frete taxa fixa bairro raio km distância valor mínimo de pedido ${serviceOptions.map((o) => o.label).join(" ")}`,
  atendimento: "atendimento ao cliente chat conversa mensagens exigir conta login cadastro do cliente para finalizar pedido",
  pagamentos: `pagamentos formas de pagamento chave pix cartão ${paymentOptions.map((o) => o.label).join(" ")}`,
  aparencia: "aparência cores cor do fundo cor do título cor dos detalhes paleta estilo do menu layout padrão lista grade visual",
  horarios: "horários horário de funcionamento abertura fechamento abrir fechar dias da semana fuso horário",
};

// só para quem tem a landing (LANDING_ROLES), igual ao campo "No Descobrir, abrir primeiro"
const LANDING_SEARCH = " abrir primeiro landing page página inicial site cardápio links linktree";

const normalizeSearch = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const dayLabels = {
  mon: "Seg",
  tue: "Ter",
  wed: "Qua",
  thu: "Qui",
  fri: "Sex",
  sat: "Sáb",
  sun: "Dom",
};

const dayOrder = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

function cx(...classes) {
  return classes.filter(Boolean).join(" ");
}

/* --- Blocos visuais padronizados (mesma borda, mesmo raio, mesma altura) --- */

const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-[var(--translucid)] bg-translucid px-3 text-[15px] outline-none transition focus:border-brand-select/70";

function SectionCard({ id, icon, title, summary, open, onToggle, sectionRef, hidden, children }) {
  return (
    <section
      ref={sectionRef}
      id={id}
      className={cx("overflow-hidden rounded-2xl border border-[var(--translucid)] bg-translucid", hidden && "hidden")}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center gap-3 px-4 py-4 text-left transition hover-bg-translucid"
      >
        <span
          className={cx(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition",
            open ? "border-brand-select/50 bg-brand-select/15 text-brand-eyebrow" : "border-[var(--translucid)] bg-translucid",
          )}
        >
          {icon}
        </span>

        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{title}</span>
          <span className="mt-0.5 block truncate text-xs opacity-60">{summary}</span>
        </span>

        <FaChevronDown className={cx("shrink-0 text-xs opacity-60 transition-transform", open && "rotate-180")} />
      </button>

      <div
        className="grid transition-[grid-template-rows] duration-300 ease-in-out"
        style={{ gridTemplateRows: open ? "1fr" : "0fr" }}
      >
        <div className="overflow-hidden">
          <div className="border-t border-[var(--translucid)] px-4 py-5">{children}</div>
        </div>
      </div>
    </section>
  );
}

function Field({ label, hint, children }) {
  return (
    <div className="space-y-2">
      {label ? (
        <div>
          <div className="text-sm font-semibold">{label}</div>
          {hint ? <p className="mt-0.5 text-xs opacity-60">{hint}</p> : null}
        </div>
      ) : null}
      {children}
    </div>
  );
}

const BR_TIMEZONES = [
  ["America/Sao_Paulo", "Brasília (UTC-3)"],
  ["America/Manaus", "Amazonas, MT, MS, RO, RR (UTC-4)"],
  ["America/Rio_Branco", "Acre (UTC-5)"],
  ["America/Noronha", "Fernando de Noronha (UTC-2)"],
];

// lista do navegador lida no cliente pra não divergir do SSR
function TimezoneSelect({ value, onChange }) {
  const [browserTz, setBrowserTz] = useState(null);
  const [allZones, setAllZones] = useState([]);

  useEffect(() => {
    setBrowserTz(Intl.DateTimeFormat().resolvedOptions().timeZone);
    setAllZones(Intl.supportedValuesOf?.("timeZone") ?? []);
  }, []);

  const brCodes = BR_TIMEZONES.map(([code]) => code);
  const others = (allZones.includes(value) ? allZones : [value, ...allZones]).filter((z) => !brCodes.includes(z));
  const label = (code, text) => (code === browserTz ? `${text} (seu fuso atual)` : text);

  const options = [
    ...BR_TIMEZONES.map(([code, text]) => ({ value: code, label: label(code, text), group: "Brasil" })),
    ...others.map((code) => ({ value: code, label: label(code, code.replaceAll("_", " ")), group: "Outros" })),
  ];
  const selected = options.find((o) => o.value === value);

  return (
    <SearchSelect
      value={value}
      onChange={onChange}
      options={options}
      display={selected?.label ?? value}
      placeholder="Buscar fuso horário..."
      emptyText="Nenhum fuso encontrado"
    />
  );
}

// contador só aparece perto do limite, pra não poluir
function Counter({ value = "", max }) {
  if (value.length < max * 0.75) return null;
  return <div className="text-right text-xs opacity-60">{`${value.length}/${max}`}</div>;
}

function Notice({ children }) {
  return <div className="rounded-xl border border-st-wait/30 bg-st-wait/15 p-3 text-xs">{children}</div>;
}

function TextInput({ className = "", ...props }) {
  return <input {...props} className={cx(INPUT_CLASS, className)} />;
}

// Antecedência do agendamento: guardada em minutos, editada na unidade que o dono pensa (min, h, dias)
const LEAD_UNITS = [
  { value: "1440", label: "dias" },
  { value: "60", label: "horas" },
  { value: "1", label: "minutos" },
];
function ScheduleLeadInput({ minutes, onChange }) {
  const total = Math.max(0, Number(minutes) || 0);
  const [unit, setUnit] = useState(() => LEAD_UNITS.find((u) => total && total % Number(u.value) === 0)?.value ?? "60");
  const [amount, setAmount] = useState(() => (total ? String(total / Number(unit)) : ""));
  // valor mudou por fora (ex.: desfazer alteração): volta o campo para o valor salvo
  useEffect(() => {
    if (Math.round((Number(String(amount).replace(",", ".")) || 0) * Number(unit)) === total) return;
    const u = LEAD_UNITS.find((x) => total && total % Number(x.value) === 0)?.value ?? "60";
    setUnit(u);
    setAmount(total ? String(total / Number(u)) : "");
  }, [total]);
  const update = (a, u) => {
    setAmount(a);
    setUnit(u);
    onChange(Math.round((Number(String(a).replace(",", ".")) || 0) * Number(u)));
  };
  const first = new Date(Date.now() + total * 60000);
  const sameDay = first.toDateString() === new Date().toDateString();
  const when = first.toLocaleString("pt-BR", sameDay ? { hour: "2-digit", minute: "2-digit" } : { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

  return (
    <div className="space-y-1.5">
      <div className="flex max-w-xs gap-2">
        <TextInput type="number" min="0" step="1" inputMode="numeric" value={amount} placeholder="0" onChange={(e) => update(e.target.value, unit)} className="w-24" />
        <Select value={unit} onChange={(u) => update(amount, u)} options={LEAD_UNITS} className={cx(INPUT_CLASS, "flex-1")} aria-label="Unidade da antecedência" />
      </div>
      <p className="text-xs opacity-60">
        {total ? `Se o cliente pedir agora, o primeiro horário disponível é ${sameDay ? "hoje às " : ""}${when}.` : "Sem antecedência: o cliente pode agendar para qualquer horário a partir de agora."}
      </p>
    </div>
  );
}

// endereço antigo (texto livre) continua valendo até o dono preencher o formato estruturado
function AddressEditor({ legacyAddress, details, onChange }) {
  const formatted = details ? formatAddress(details) : legacyAddress;

  return (
    <div className="space-y-2">
      {!details && legacyAddress ? (
        <Notice>
          Endereço atual: <strong>{legacyAddress}</strong>
          <br />
          Preencha os campos abaixo para padronizar e facilitar a localização no mapa.
        </Notice>
      ) : null}

      <AddressFields
        value={details}
        onChange={onChange}
        inputClassName={INPUT_CLASS}
        canClear={!details && !!legacyAddress}
      />

      {formatted ? (
        <div className="space-y-2">
          <p className="text-xs opacity-70">
            Como aparece no cardápio: <strong>{formatted}</strong>
          </p>
          <iframe
            title="Localização no mapa"
            src={`https://maps.google.com/maps?q=${encodeURIComponent(formatted)}&output=embed`}
            className="h-48 w-full rounded-xl border border-[var(--translucid)]"
            loading="lazy"
          />
          <a
            href={mapsUrl(formatted)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs underline opacity-70"
          >
            <FaMapMarkerAlt /> Abrir no Google Maps
          </a>
        </div>
      ) : details ? (
        <p className="text-xs opacity-60">Preencha ao menos a rua para o endereço aparecer no cardápio.</p>
      ) : null}
    </div>
  );
}

// taxa por raio: localização da loja + faixas "até X km → valor"
function RadiusEditor({ value, onChange, addressDetails, currency }) {
  const r = value ?? { lat: null, lng: null, tiers: [] };
  const [status, setStatus] = useState("");
  const hasLocation = r.lat != null && r.lng != null;

  const locate = async (fromAddress) => {
    setStatus("loading");
    const pos = fromAddress ? await geocodeAddress(addressDetails) : await currentPosition();
    if (!pos) return setStatus(fromAddress ? "notFound" : "denied");
    setStatus("");
    onChange({ ...r, ...pos });
  };

  const setTier = (id, field, v) =>
    onChange({
      ...r,
      tiers: r.tiers.map((t) => (t.id === id ? { ...t, [field]: String(v).replace(",", ".").replace("-", "") } : t)),
    });

  return (
    <div className="space-y-3 pt-1">
      <div className="space-y-2">
        <p className="text-xs opacity-70">Localização da loja (ponto de partida das entregas)</p>
        <div className="flex flex-wrap gap-2">
          <GhostButton onClick={() => locate(true)} disabled={!formatAddress(addressDetails)}>
            <FaMapMarkerAlt className="text-xs" /> Usar o endereço da loja
          </GhostButton>
          <GhostButton onClick={() => locate(false)}>Usar minha localização atual</GhostButton>
        </div>
        {status === "loading" && <p className="text-xs opacity-60">Localizando...</p>}
        {status === "notFound" && (
          <p className="text-xs text-brand-red">
            Não achamos o endereço no mapa. Confira o endereço ou use sua localização atual (estando na loja).
          </p>
        )}
        {status === "denied" && <p className="text-xs text-brand-red">Não foi possível obter sua localização.</p>}
        {hasLocation ? (
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs underline opacity-70"
          >
            <FaMapMarkerAlt /> Conferir localização no mapa
          </a>
        ) : (
          <p className="text-xs opacity-60">Localização ainda não definida.</p>
        )}
      </div>

      <div className="space-y-2">
        <p className="text-xs opacity-70">
          Faixas de distância (em linha reta). Vale a menor faixa que cobre o cliente; acima da maior, não entrega.
        </p>
        {r.tiers.map((t) => (
          <div key={t.id} className="grid grid-cols-[1fr_1fr_44px] gap-2">
            <TextInput
              type="number"
              min="0"
              step="0.1"
              value={t.km}
              onChange={(e) => setTier(t.id, "km", e.target.value)}
              placeholder="Até (km)"
            />
            <TextInput
              type="number"
              min="0"
              step="0.01"
              value={t.fee}
              onChange={(e) => setTier(t.id, "fee", e.target.value)}
              placeholder={getCurrencySymbol(currency)}
            />
            <button
              type="button"
              onClick={() => onChange({ ...r, tiers: r.tiers.filter((x) => x.id !== t.id) })}
              aria-label="Remover faixa"
              className="flex h-11 cursor-pointer items-center justify-center rounded-xl border border-translucid color-gray transition hover:text-brand-red hover:border-bite/30 hover:bg-bite/10"
            >
              <FaTrash className="text-xs" />
            </button>
          </div>
        ))}
        <button type="button" onClick={() => onChange({ ...r, tiers: [...r.tiers, { id: createZoneId(), km: "", fee: "" }] })} className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-info/40 px-4 text-sm font-semibold text-info transition hover:bg-info/10">
          <FaPlus className="text-xs" />
          Adicionar faixa
        </button>
      </div>
    </div>
  );
}

function TextArea({ className = "", ...props }) {
  return <textarea {...props} className={cx(INPUT_CLASS, "h-auto py-3", className)} />;
}

function GhostButton({ className = "", children, ...props }) {
  return (
    <button
      type="button"
      {...props}
      className={cx(
        "inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-[var(--translucid)] bg-translucid px-4 text-sm font-semibold transition hover:border-brand-select/40",
        className,
      )}
    >
      {children}
    </button>
  );
}

function OptionCard({ selected, multi, title, description, onClick, locked }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "flex w-full cursor-pointer items-start gap-3 rounded-xl border p-3 text-left transition",
        locked && "cursor-not-allowed opacity-50",
        selected
          ? "border-brand-select/60 bg-brand-select/10"
          : "border-[var(--translucid)] bg-translucid hover:border-brand-select/30",
      )}
    >
      <span
        className={cx(
          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border transition",
          multi ? "rounded-md" : "rounded-full",
          selected ? "border-brand-select bg-brand-select text-white" : "border-[var(--high-translucid)] text-transparent",
        )}
      >
        <FaCheck className="text-[9px]" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{title}</span>
        {description ? <span className="mt-0.5 block text-xs opacity-60">{description}</span> : null}
      </span>
    </button>
  );
}

function SearchSelect({ value, onChange, options, display, placeholder, emptyText }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [rect, setRect] = useState(null);
  const btnRef = useRef(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q));
  }, [query, options]);

  const closeMenu = () => {
    setOpen(false);
    setQuery("");
  };

  const openMenu = () => {
    if (btnRef.current) setRect(btnRef.current.getBoundingClientRect());
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const reposition = () => {
      if (btnRef.current) setRect(btnRef.current.getBoundingClientRect());
    };
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={() => (open ? closeMenu() : openMenu())}
        aria-haspopup="listbox"
        className={cx(INPUT_CLASS, "flex cursor-pointer items-center justify-between")}
      >
        <span className="truncate">{display}</span>
        <FaChevronDown className="text-xs opacity-60" />
      </button>

      {open &&
        rect &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[998]" onMouseDown={closeMenu} />
            <div
              ref={fluid}
              className="fluid-pop fixed z-[999] overflow-hidden rounded-xl border border-[var(--low-gray)] bg-[var(--background)] text-[var(--foreground)] shadow-xl"
              style={{ left: rect.left, top: rect.bottom + 6, width: rect.width }}
            >
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={placeholder}
                className="h-11 w-full border-b border-[var(--low-gray)] bg-[var(--background)] px-4 text-[15px] text-[var(--foreground)] outline-none"
              />
              <ul className="max-h-60 overflow-y-auto">
                {filtered.length === 0 ? (
                  <li className="px-4 py-3 text-sm opacity-60">{emptyText}</li>
                ) : (
                  filtered.map((o, i) => (
                    <li key={o.value}>
                      {o.group && o.group !== filtered[i - 1]?.group ? (
                        <div className="px-4 pt-3 pb-1 text-xs font-semibold uppercase opacity-50">{o.group}</div>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => {
                          onChange(o.value);
                          closeMenu();
                        }}
                        className={cx(
                          "flex w-full cursor-pointer items-center gap-2 px-4 py-3 text-left text-[15px] transition hover:bg-[var(--translucid)]",
                          o.value === value ? "bg-[var(--translucid)] font-semibold" : "",
                        )}
                      >
                        {o.prefix ? <span className="w-12 shrink-0">{o.prefix}</span> : null}
                        <span>{o.label}</span>
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </div>
          </>,
          document.body,
        )}
    </>
  );
}

function CurrencySelect({ value, onChange }) {
  const selected = CURRENCIES.find((c) => c.code === value) || CURRENCIES[0];
  const options = useMemo(() => CURRENCIES.map((c) => ({ value: c.code, label: c.label, prefix: c.symbol })), []);

  return (
    <SearchSelect
      value={value}
      onChange={onChange}
      options={options}
      display={`${selected.symbol} — ${selected.label}`}
      placeholder="Buscar moeda..."
      emptyText="Nenhuma moeda encontrada"
    />
  );
}

function timeToMinutes(time) {
  if (!time) return null;
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

// fechamento antes da abertura = turno vira a noite e fecha no dia seguinte
function isOvernight(openTime, closeTime) {
  const open = timeToMinutes(openTime);
  const close = timeToMinutes(closeTime);
  if (open === null || close === null) return false;
  return close > 0 && close < open;
}

const ConfigMenu = (props) => {
  const {
    setSelectedTab,
    title: propTitle,
    setTitle: propSetTitle,
    description: propDescription,
    setDescription: propSetDescription,
    address: propAddress,
    setAddress: propSetAddress,
    backgroundColor: propBg,
    setBackgroundColor: propSetBg,
    titleColor: propTitleColor,
    setTitleColor: propSetTitleColor,
    detailsColor: propDetailsColor,
    setDetailsColor: propSetDetailsColor,
    menuState,
  } = props;

  const confirm = useConfirm();
  const customAlert = useAlert();
  const { profile } = useUser();
  const { menu, loading } = useMenu();

  const [userRole, setUserRole] = useState(null);
  const [paletteIndex, setPaletteIndex] = useState(0);
  // seletor de cor aberto (só um por vez; o nativo do Firefox/Linux não dá pra fechar via JS)
  const [openColorIdx, setOpenColorIdx] = useState(null);
  const openColorRef = useRef(null);
  const [layoutPreview, setLayoutPreview] = useState(null);
  const [layout, setLayout] = useState("default");
  const [previewScale, setPreviewScale] = useState(1);
  const previewScrollRef = useRef(null);

  const usingExternal = Array.isArray(menuState) && menuState.length === 2;
  const [externalState, externalSetState] = usingExternal ? menuState : [null, null];

  const [slugLocal, setSlugLocal] = useState(menu?.slug ?? "");
  const [selectedServicesLocal, setSelectedServicesLocal] = useState(menu?.services ?? []);
  const [selectedPaymentsLocal, setSelectedPaymentsLocal] = useState(menu?.payments ?? []);
  const [deliveryFeeLocal, setDeliveryFeeLocal] = useState(
    menu?.delivery_fee !== undefined && menu?.delivery_fee !== null ? String(menu.delivery_fee) : "",
  );
  const [deliveryZonesLocal, setDeliveryZonesLocal] = useState(normalizeDeliveryZones(menu?.delivery_zones));
  const [deliveryFeeModeLocal, setDeliveryFeeModeLocal] = useState(menu?.delivery_fee_mode ?? null);
  const [pixKeyLocal, setPixKeyLocal] = useState(menu?.pix_key ?? "");
  const [currencyLocal, setCurrencyLocal] = useState(menu?.currency ?? "BRL");
  const [timezoneLocal, setTimezoneLocal] = useState(menu?.timezone ?? "America/Sao_Paulo");
  const [hoursLocal, setHoursLocal] = useState(() => normalizeHours(menu?.hours));
  const [minimumOrderValueLocal, setMinimumOrderValueLocal] = useState(
    menu?.minimum_order_value !== undefined && menu?.minimum_order_value !== null
      ? String(menu.minimum_order_value)
      : "",
  );

  // ---- Estado de UI: uma seção aberta por vez ----
  const [openSection, setOpenSection] = useState(null);

  const sectionRefs = {
    basico: useRef(null),
    servicos: useRef(null),
    atendimento: useRef(null),
    pagamentos: useRef(null),
    aparencia: useRef(null),
    horarios: useRef(null),
  };

  // ---- Busca: mostra só as seções que têm o que foi digitado; se sobrar uma, ela abre ----
  const [search, setSearch] = useState("");
  const searchWords = normalizeSearch(search).split(/\s+/).filter(Boolean);
  const matchingSections = Object.keys(SECTION_SEARCH).filter((key) =>
    searchWords.every((w) =>
      normalizeSearch(SECTION_SEARCH[key] + (key === "basico" && (LANDING_ROLES.includes(userRole) || LINKTREE_ROLES.includes(userRole)) ? LANDING_SEARCH : "")).includes(w),
    ),
  );
  const isHidden = (key) => searchWords.length > 0 && !matchingSections.includes(key);

  useEffect(() => {
    if (searchWords.length && matchingSections.length === 1) setOpenSection(matchingSections[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const toggleSection = (key) => {
    setOpenSection((prev) => {
      const next = prev === key ? null : key;
      if (next) {
        requestAnimationFrame(() => {
          sectionRefs[next]?.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
      return next;
    });
  };

  // aberto a partir do indicador de status no banner (aba Menu); configMenuField = id do campo a destacar
  useEffect(() => {
    let section = null;
    let field = null;
    try {
      section = sessionStorage.getItem("configMenuSection");
      field = sessionStorage.getItem("configMenuField");
      sessionStorage.removeItem("configMenuSection");
      sessionStorage.removeItem("configMenuField");
    } catch {}
    if (section) toggleSection(section);
    // espera a seção terminar de abrir (anima) antes de rolar até o campo
    if (field)
      setTimeout(() => {
        const el = document.getElementById(field);
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        el?.focus({ preventScroll: true });
      }, 500);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const slug = usingExternal ? externalState?.slug : slugLocal;
  const setSlug = usingExternal ? (value) => externalSetState((p) => ({ ...p, slug: value })) : setSlugLocal;

  const selectedServices = usingExternal ? (externalState?.selectedServices ?? []) : (selectedServicesLocal ?? []);
  const setSelectedServices = usingExternal
    ? (arr) => externalSetState((p) => ({ ...p, selectedServices: arr }))
    : setSelectedServicesLocal;

  const selectedPayments = usingExternal ? (externalState?.selectedPayments ?? []) : (selectedPaymentsLocal ?? []);
  const setSelectedPayments = usingExternal
    ? (arr) => externalSetState((p) => ({ ...p, selectedPayments: arr }))
    : setSelectedPaymentsLocal;

  const deliveryFee = usingExternal ? (externalState?.deliveryFee ?? "") : deliveryFeeLocal;
  const setDeliveryFee = usingExternal
    ? (value) => externalSetState((p) => ({ ...p, deliveryFee: value }))
    : setDeliveryFeeLocal;

  const deliveryZones = usingExternal
    ? normalizeDeliveryZones(externalState?.deliveryZones)
    : normalizeDeliveryZones(deliveryZonesLocal);

  const setDeliveryZones = usingExternal
    ? (arrOrUpdater) =>
        externalSetState((prev) => {
          const current = normalizeDeliveryZones(prev?.deliveryZones);
          const next = typeof arrOrUpdater === "function" ? arrOrUpdater(current) : arrOrUpdater;
          return { ...prev, deliveryZones: normalizeDeliveryZones(next) };
        })
    : (arrOrUpdater) =>
        setDeliveryZonesLocal((prev) => {
          const current = normalizeDeliveryZones(prev);
          const next = typeof arrOrUpdater === "function" ? arrOrUpdater(current) : arrOrUpdater;
          return normalizeDeliveryZones(next);
        });

  const deliveryFeeMode = usingExternal ? (externalState?.deliveryFeeMode ?? null) : deliveryFeeModeLocal;
  const setDeliveryFeeMode = usingExternal
    ? (value) => externalSetState((p) => ({ ...p, deliveryFeeMode: value }))
    : setDeliveryFeeModeLocal;

  const pixKey = usingExternal ? (externalState?.pixKey ?? "") : pixKeyLocal;
  const setPixKey = usingExternal ? (value) => externalSetState((p) => ({ ...p, pixKey: value })) : setPixKeyLocal;

  const currency = usingExternal ? (externalState?.currency ?? "BRL") : currencyLocal;
  const setCurrency = usingExternal
    ? (value) => externalSetState((p) => ({ ...p, currency: value }))
    : setCurrencyLocal;

  const timezone = usingExternal ? (externalState?.timezone ?? "America/Sao_Paulo") : timezoneLocal;
  const setTimezone = usingExternal
    ? (value) => externalSetState((p) => ({ ...p, timezone: value }))
    : setTimezoneLocal;

  const minimumOrderValue = usingExternal ? (externalState?.minimumOrderValue ?? "") : minimumOrderValueLocal;
  const setMinimumOrderValue = usingExternal
    ? (value) => externalSetState((p) => ({ ...p, minimumOrderValue: value }))
    : setMinimumOrderValueLocal;

  const hours = normalizeHours(usingExternal ? externalState?.hours : hoursLocal);

  const safeSetHours = (updaterOrValue) => {
    if (usingExternal) {
      if (typeof updaterOrValue === "function") {
        externalSetState((prev) => {
          const prevHours = normalizeHours(prev?.hours);
          const nextRaw = updaterOrValue(prevHours);
          return { ...prev, hours: normalizeHours(nextRaw) };
        });
      } else {
        externalSetState((prev) => ({ ...prev, hours: normalizeHours(updaterOrValue) }));
      }
    } else {
      setHoursLocal((prevRaw) => {
        const prevHours = normalizeHours(prevRaw);
        if (typeof updaterOrValue === "function") {
          return normalizeHours(updaterOrValue(prevHours));
        }
        return normalizeHours(updaterOrValue);
      });
    }
  };

  const setDefaultLayout = async () => {
    await updateLayout("default");
  };

  useEffect(() => {
    if (!menu) return;

    if (menu.title && !usingExternal && typeof propSetTitle === "function") propSetTitle(menu.title);
    if (menu.description && !usingExternal && typeof propSetDescription === "function")
      propSetDescription(menu.description);
    if (menu.address && !usingExternal && typeof propSetAddress === "function") propSetAddress(menu.address);

    if (menu.slug) {
      if (!usingExternal) setSlugLocal(menu.slug);
    }

    if (menu.services && !usingExternal) setSelectedServicesLocal(menu.services);
    if (menu.payments && !usingExternal) setSelectedPaymentsLocal(menu.payments);

    if (!usingExternal) {
      setDeliveryFeeLocal(
        menu?.delivery_fee !== undefined && menu?.delivery_fee !== null ? String(menu.delivery_fee) : "",
      );
      setDeliveryZonesLocal(normalizeDeliveryZones(menu?.delivery_zones));
      setDeliveryFeeModeLocal(menu?.delivery_fee_mode ?? null);
      setMinimumOrderValueLocal(
        menu?.minimum_order_value !== undefined && menu?.minimum_order_value !== null
          ? String(menu.minimum_order_value)
          : "",
      );
      setPixKeyLocal(menu?.pix_key ?? "");
      setCurrencyLocal(menu?.currency ?? "BRL");
      setTimezoneLocal(menu?.timezone ?? "America/Sao_Paulo");
      safeSetHours(menu?.hours);
    }

    if (menu.background_color && !usingExternal && typeof propSetBg === "function") propSetBg(menu.background_color);
    if (menu.title_color && !usingExternal && typeof propSetTitleColor === "function")
      propSetTitleColor(menu.title_color);
    if (menu.details_color && !usingExternal && typeof propSetDetailsColor === "function")
      propSetDetailsColor(menu.details_color);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menu?.id]);

  useEffect(() => {
    if (!loading && profile) {
      setUserRole(profile.role);
    }
  }, [loading, profile]);

  useEffect(() => {
    if (profile?.role === "free" && menu?.layout && menu.layout !== "default") {
      setLayout("default");
      setDefaultLayout();
    }
  }, [profile?.role, menu?.layout]);

  useEffect(() => {
    if (menu?.layout && profile?.role !== "free") {
      setLayout(menu.layout);
    }
  }, [menu?.layout, profile?.role]);

  useEffect(() => {
    if (!layoutPreview) return;

    const iframe = previewScrollRef.current;
    if (!iframe) return;

    let rafId = null;
    let t1 = null;
    let t2 = null;
    let userTookControl = false;

    const cancelAll = () => {
      if (rafId) cancelAnimationFrame(rafId);
      clearTimeout(t1);
      clearTimeout(t2);
    };

    const linearScroll = (win, from, to, duration, onDone) => {
      const startTime = performance.now();
      const delta = to - from;

      const step = (now) => {
        if (userTookControl) return;
        const progress = Math.min((now - startTime) / duration, 1);
        win.scrollTo(0, from + delta * progress);
        if (progress < 1) {
          rafId = requestAnimationFrame(step);
        } else if (onDone) {
          onDone();
        }
      };

      rafId = requestAnimationFrame(step);
    };

    const handleLoad = () => {
      const win = iframe.contentWindow;
      const doc = iframe.contentDocument;
      if (!win || !doc) return;

      const blockInteraction = (e) => {
        e.preventDefault();
        e.stopPropagation();
      };
      doc.addEventListener("click", blockInteraction, true);
      doc.addEventListener("mousedown", blockInteraction, true);
      doc.addEventListener("keydown", blockInteraction, true);
      doc.addEventListener("submit", blockInteraction, true);

      const onUserScroll = () => {
        userTookControl = true;
        cancelAll();
      };
      win.addEventListener("wheel", onUserScroll, { passive: true });
      win.addEventListener("touchstart", onUserScroll, { passive: true });

      win.scrollTo(0, 0);

      t1 = setTimeout(() => {
        linearScroll(win, 0, 550, 4500, () => {
          t2 = setTimeout(() => {
            linearScroll(win, 550, 0, 3500, null);
          }, 600);
        });
      }, 900);
    };

    iframe.addEventListener("load", handleLoad);

    return () => {
      iframe.removeEventListener("load", handleLoad);
      cancelAll();
    };
  }, [layoutPreview]);

  useEffect(() => {
    if (!layoutPreview) return;

    const FRAME_W = 375;
    const FRAME_H = 620;
    const BUTTONS_H = 110;

    const compute = () => {
      const scaleW = Math.min(1, (window.innerWidth - 32) / FRAME_W);
      const scaleH = Math.min(1, (window.innerHeight - BUTTONS_H) / FRAME_H);
      setPreviewScale(Math.min(scaleW, scaleH));
    };

    compute();
    window.addEventListener("resize", compute);
    return () => window.removeEventListener("resize", compute);
  }, [layoutPreview]);

  // fecha o seletor de cor ao clicar fora dele
  useEffect(() => {
    if (openColorIdx === null) return;
    const onPointerDown = (e) => {
      if (!openColorRef.current?.contains(e.target)) setOpenColorIdx(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [openColorIdx]);


  const suggestRandomPalette = () => {
    let next = Math.floor(Math.random() * COLOR_PALETTES.length);
    while (next === paletteIndex && COLOR_PALETTES.length > 1) {
      next = Math.floor(Math.random() * COLOR_PALETTES.length);
    }
    setPaletteIndex(next);

    const { bg, title, details } = COLOR_PALETTES[next];

    if (usingExternal) {
      externalSetState((p) => ({
        ...p,
        backgroundColor: bg,
        titleColor: title,
        detailsColor: details,
      }));
      return;
    }

    if (typeof propSetBg === "function") propSetBg(bg);
    if (typeof propSetTitleColor === "function") propSetTitleColor(title);
    if (typeof propSetDetailsColor === "function") propSetDetailsColor(details);
  };

  const updateLayout = async (layout) => {
    const { error } = await updateMenuById(supabase, menu.id, { layout });
    if (error) {
      console.error(error);
    }
  };

  const handleLayoutClick = (selectedLayout) => {
    if (selectedLayout === layout) return;
    setLayoutPreview(selectedLayout);
  };

  const handleApplyLayout = async () => {
    setLayout(layoutPreview);
    await updateLayout(layoutPreview);
    setLayoutPreview(null);
  };

  const toggleService = (id) => {
    const prev = selectedServices || [];

    if (prev.length === 1 && prev.includes(id)) {
      customAlert("Mantenha ao menos 1 serviço.");
      return;
    }

    let next;
    if (prev.includes(id)) next = prev.filter((s) => s !== id);
    else next = [...prev, id];

    setSelectedServices(next);

    if (id === "delivery" && prev.includes("delivery")) {
      setDeliveryFeeMode(null);
    }
  };

  const togglePayment = (id) => {
    const prev = selectedPayments || [];
    let next = prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id];
    // PIX com chave e Pix online são exclusivos: marcar um desmarca o outro
    const otherPix = { pix: "pix_online", pix_online: "pix" }[id];
    if (otherPix && next.includes(id)) next = next.filter((p) => p !== otherPix);

    if (next.length === 0) {
      customAlert("Mantenha ao menos 1 forma de pagamento.");
      return;
    }

    setSelectedPayments(next);
  };

  const toggleDeliveryMode = (mode) => {
    if (deliveryFeeMode === mode) {
      setDeliveryFeeMode("fixed");
      return;
    }

    setDeliveryFeeMode(mode);
  };

  const addDeliveryZone = () => {
    setDeliveryZones((prev) => [...prev, createEmptyZone()]);
  };

  const updateDeliveryZone = (id, field, value) => {
    setDeliveryZones((prev) =>
      prev.map((zone) => {
        if (zone.id !== id) return zone;

        if (field === "shipping_fee") {
          let nextValue = String(value ?? "").replace(",", ".");
          if (nextValue.includes("-")) nextValue = nextValue.replace("-", "");
          return { ...zone, [field]: nextValue };
        }

        return { ...zone, [field]: value };
      }),
    );
  };

  const removeDeliveryZone = async (id) => {
    const ok = await confirm("Tem certeza que deseja remover este bairro?");
    if (!ok) return;
    setDeliveryZones((prev) => prev.filter((zone) => zone.id !== id));
  };

  // cada dia: "HH:MM-HH:MM" ou vários turnos "HH:MM-HH:MM,HH:MM-HH:MM"
  const setDayRanges = (day, ranges) => {
    safeSetHours((prev) => ({
      ...prev,
      [day]: ranges.map(([open, close]) => `${open}-${close}`).join(","),
    }));
  };

  const updateDayHour = (day, index, field, value) => {
    const ranges = splitRanges(hours?.[day]);
    if (!ranges[index] || !value) return;

    const [currentOpen, currentClose] = ranges[index];
    const openTime = field === "open" ? value : currentOpen;
    const closeTime = field === "close" ? value : currentClose;
    if (openTime === currentOpen && closeTime === currentClose) return;

    if (openTime === closeTime) {
      customAlert("A abertura e o fechamento não podem ser no mesmo horário.", "error");
      return;
    }

    ranges[index] = [openTime, closeTime];
    setDayRanges(day, ranges);
  };

  const addDayRange = (day) => {
    const ranges = splitRanges(hours?.[day]);
    if (ranges.length >= 2) return; // no máximo 2 horários por dia
    const last = ranges[ranges.length - 1];
    const open = last ? shiftTime(last[1], 60) : "18:00";
    setDayRanges(day, [...ranges, [open, shiftTime(open, 240)]]);
  };

  const removeDayRange = (day, index) => {
    const ranges = splitRanges(hours?.[day]);
    if (ranges.length <= 1) return;
    setDayRanges(
      day,
      ranges.filter((_, i) => i !== index),
    );
  };

  // horários especiais: hours.special = [{ date, hours: "HH:MM-HH:MM" | null, message }]
  const specials = Array.isArray(hours?.special) ? hours.special : [];
  const todayInStore = nowInZone(timezone).date;
  const setSpecials = (fn) => safeSetHours((prev) => ({ ...prev, special: fn(Array.isArray(prev?.special) ? prev.special : []) }));
  const updateSpecial = (index, patch) => setSpecials((list) => list.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  const addSpecial = () =>
    // datas que já passaram saem da lista ao adicionar uma nova
    setSpecials((list) => [...list.filter((s) => s.date >= todayInStore), { date: "", hours: "09:00-18:00", message: "" }]);
  const removeSpecial = (index) => setSpecials((list) => list.filter((_, i) => i !== index));

  if (loading) return <SkeletonPage />;

  // ---- Resumo de cada seção (mostra o estado atual, sem texto decorativo) ----
  const basicoSummary = [propTitle || "Sem nome", slug ? `/${slug}` : null].filter(Boolean).join(" · ");

  const servicosSummary = (() => {
    const count = selectedServices?.length || 0;
    const parts = [`${count} serviço${count === 1 ? "" : "s"}`];
    if (selectedServices?.includes("delivery")) {
      parts.push(
        deliveryFeeMode === "zones" ? "frete por bairro" : deliveryFeeMode === "radius" ? "frete por raio" : "frete fixo",
      );
    }
    const scheduleMode = usingExternal && SCHEDULE_ROLES.includes(userRole) ? externalState?.scheduleMode : null;
    if (scheduleMode === "optional") parts.push("agendamento opcional");
    if (scheduleMode === "required") parts.push("só agendamento");
    return parts.join(" · ");
  })();

  const chatEnabled = externalState?.chatEnabled === true;
  const requireAccount = externalState?.requireAccount === true;
  const atendimentoSummary = `${chatEnabled ? "Chat ativado" : "Chat desativado"} · ${requireAccount ? "conta obrigatória" : "conta opcional"}`;

  const pagamentosSummary = (() => {
    const count = selectedPayments?.length || 0;
    return `${count} forma${count === 1 ? "" : "s"} de pagamento`;
  })();

  const aparenciaSummary = `Estilo ${
    layout === "default" ? "padrão" : layout === "list" ? "lista" : layout === "custom" ? "personalizado" : "grade"
  }`;

  const horariosSummary = (() => {
    const closedDays = dayOrder.filter((d) => hours?.[d] === null).length;
    const base =
      closedDays === 0 ? "Aberto todos os dias" : closedDays === 7 ? "Fechado todos os dias" : `Fechado em ${closedDays} dia${closedDays === 1 ? "" : "s"}`;
    const upcoming = specials.filter((s) => s.date >= todayInStore).length;
    return upcoming ? `${base} · ${upcoming} data${upcoming === 1 ? "" : "s"} especia${upcoming === 1 ? "l" : "is"}` : base;
  })();

  const colorFields = [
    { label: "Fundo", value: propBg, setter: propSetBg },
    { label: "Título", value: propTitleColor, setter: propSetTitleColor },
    { label: "Detalhes", value: propDetailsColor, setter: propSetDetailsColor },
  ];

  return (
    <div className="w-full max-w-7xl px-2 pb-32 pt-3">
      <div className="flex items-center gap-2 pb-5">
        <button
          type="button"
          className="cursor-pointer rounded-xl p-2 transition hover-bg-translucid"
          onClick={() => setSelectedTab("menu")}
          aria-label="Voltar"
        >
          <FaChevronLeft />
        </button>
        <h2 className="font-semibold">Configurações do cardápio</h2>
      </div>

      <div className="relative mb-4 max-w-[1080px]">
        <FaSearch className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm opacity-50" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Pesquisar configuração (ex.: pix, horário, taxa de entrega)"
          aria-label="Pesquisar configuração"
          className={cx(INPUT_CLASS, "pl-10 pr-10 [&::-webkit-search-cancel-button]:hidden")}
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            aria-label="Limpar pesquisa"
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full opacity-60 transition hover:bg-[var(--translucid)] hover:opacity-100"
          >
            <FaTimes className="text-xs" />
          </button>
        )}
      </div>

      {searchWords.length > 0 && matchingSections.length === 0 && (
        <p className="mb-4 max-w-[1080px] rounded-2xl border border-dashed border-[var(--translucid)] p-6 text-center text-sm color-gray">
          Nenhuma configuração encontrada para "{search.trim()}".
        </p>
      )}

      <div className="max-w-[1080px] space-y-3">
        <SectionCard
          id="basico"
          sectionRef={sectionRefs.basico}
          icon={<FaStore />}
          title="Informações básicas"
          summary={basicoSummary}
          open={openSection === "basico"}
          onToggle={() => toggleSection("basico")}
          hidden={isHidden("basico")}
        >
          <div className="grid gap-5">
            <Field label="Nome do estabelecimento">
              <TextInput
                value={propTitle || ""}
                onChange={(e) => {
                  const value = e.target.value.slice(0, 30);
                  if (usingExternal) externalSetState((p) => ({ ...p, title: value }));
                  else if (typeof propSetTitle === "function") propSetTitle(value);
                }}
                placeholder="Ex.: Bite Menu"
                maxLength={30}
              />
              <Counter value={propTitle || ""} max={30} />
            </Field>

            <Field label="Descrição">
              <TextArea
                rows={3}
                value={propDescription || ""}
                onChange={(e) => {
                  const value = e.target.value.slice(0, 200);
                  if (usingExternal) externalSetState((p) => ({ ...p, description: value }));
                  else if (typeof propSetDescription === "function") propSetDescription(value);
                }}
                placeholder="Ex.: Lanches, porções e bebidas."
                maxLength={200}
              />
              <Counter value={propDescription || ""} max={200} />
            </Field>

            <Field label="Endereço" hint="Digite o CEP para preencher automaticamente.">
              {usingExternal ? (
                <AddressEditor
                  legacyAddress={externalState.address}
                  details={externalState.addressDetails}
                  onChange={(addressDetails) => externalSetState((p) => ({ ...p, addressDetails }))}
                />
              ) : (
                <div className="relative">
                  <FaMapMarkerAlt className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs opacity-60" />
                  <TextInput
                    className="pl-9"
                    value={propAddress || ""}
                    onChange={(e) => {
                      const value = e.target.value.slice(0, 255);
                      if (usingExternal) externalSetState((p) => ({ ...p, address: value }));
                      else if (typeof propSetAddress === "function") propSetAddress(value);
                    }}
                    placeholder="Ex.: Rua das Flores, 120 - Centro"
                    maxLength={255}
                  />
                </div>
              )}
            </Field>

            {usingExternal && (
              <label className="flex cursor-pointer items-start gap-3">
                <span className="switch mt-0.5 shrink-0">
                  <input
                    type="checkbox"
                    className="hidden"
                    checked={externalState.discoverable ?? true}
                    onChange={(e) => {
                      const discoverable = e.target.checked;
                      externalSetState((p) => ({ ...p, discoverable }));
                    }}
                  />
                  <span className="slider"></span>
                </span>
                <span>
                  <span className="block text-sm font-medium">Aparecer em Descobrir</span>
                  <span className="block text-xs opacity-60">
                    Clientes do Bite Menu encontram seu estabelecimento na busca por restaurantes perto deles.
                  </span>
                </span>
              </label>
            )}

            {usingExternal && (LANDING_ROLES.includes(userRole) || LINKTREE_ROLES.includes(userRole)) && (
              <Field label="No Descobrir, abrir primeiro">
                <DiscoverOpenSelect
                  landing={externalState.discoverLanding}
                  links={externalState.discoverLinks}
                  hasLanding={!!menu?.landing_html}
                  hasLinks={hasVisibleLinks(menu?.linktree)}
                  showLanding={LANDING_ROLES.includes(userRole)}
                  showLinks={LINKTREE_ROLES.includes(userRole)}
                  onChange={(patch) => externalSetState((p) => ({ ...p, ...patch }))}
                />
              </Field>
            )}

            <Field label="Link do cardápio">
              <div className="flex h-11 items-center overflow-hidden rounded-xl border border-[var(--translucid)] bg-translucid">
                <span className="hidden h-full shrink-0 items-center border-r border-[var(--translucid)] px-3 text-sm opacity-60 xs:flex">
                  bitemenu.com.br/menu/
                </span>
                <input
                  id="config-slug"
                  type="text"
                  value={slug || ""}
                  onChange={(e) => setSlug(slugify(e.target.value.slice(0, 20)))}
                  onBlur={() => slug?.endsWith("-") && setSlug(slug.replace(/-+$/, ""))}
                  placeholder="seu-slug"
                  maxLength={20}
                  className="h-full w-full bg-transparent px-3 text-[15px] outline-none"
                />
              </div>
              <Counter value={slug || ""} max={20} />
            </Field>

            <Field label="Moeda">
              <CurrencySelect value={currency || "BRL"} onChange={setCurrency} />
            </Field>
          </div>
        </SectionCard>

        <SectionCard
          id="servicos"
          sectionRef={sectionRefs.servicos}
          icon={<FaTruck />}
          title="Serviços e entrega"
          summary={servicosSummary}
          open={openSection === "servicos"}
          onToggle={() => toggleSection("servicos")}
          hidden={isHidden("servicos")}
        >
          <div className="grid gap-5">
            <Field label="Como o cliente recebe o pedido">
              <div className="grid gap-2 sm:grid-cols-2">
                {serviceOptions.map((opt) => (
                  <OptionCard
                    key={opt.id}
                    multi
                    selected={selectedServices?.includes(opt.id)}
                    title={opt.label}
                    onClick={() => toggleService(opt.id)}
                  />
                ))}
              </div>
            </Field>

            {selectedServices?.includes("delivery") && (
              <Field label="Cobrança do frete">
                <div className="grid gap-2 sm:grid-cols-3">
                  <OptionCard
                    selected={deliveryFeeMode === "fixed"}
                    title="Taxa fixa"
                    description="Mesmo valor para qualquer entrega."
                    onClick={() => toggleDeliveryMode("fixed")}
                  />
                  <OptionCard
                    selected={deliveryFeeMode === "zones"}
                    title="Taxa por bairro"
                    description="Um valor para cada bairro."
                    onClick={() => toggleDeliveryMode("zones")}
                  />
                  {usingExternal && (
                    <OptionCard
                      selected={deliveryFeeMode === "radius"}
                      title="Taxa por raio"
                      description="Valor pela distância até o cliente."
                      onClick={() => toggleDeliveryMode("radius")}
                    />
                  )}
                </div>

                {deliveryFeeMode === "fixed" && (
                  <div className="max-w-xs pt-1">
                    <TextInput
                      type="number"
                      min="0"
                      step="0.01"
                      value={deliveryFee || ""}
                      onChange={(e) => setDeliveryFee(String(e.target.value).replace(",", "."))}
                      placeholder={`Taxa em ${getCurrencySymbol(currency)}`}
                    />
                  </div>
                )}

                {deliveryFeeMode === "radius" && usingExternal && (
                  <RadiusEditor
                    value={externalState.deliveryRadius}
                    onChange={(deliveryRadius) => externalSetState((p) => ({ ...p, deliveryRadius }))}
                    addressDetails={externalState.addressDetails}
                    currency={currency}
                  />
                )}

                {deliveryFeeMode === "zones" && (
                  <div className="space-y-2 pt-1">
                    {deliveryZones.length === 0 ? (
                      <p className="text-xs opacity-60">Nenhum bairro cadastrado ainda.</p>
                    ) : (
                      deliveryZones.map((zone) => (
                        <div key={zone.id} className="grid grid-cols-[1fr_110px_44px] gap-2">
                          <TextInput
                            value={zone.name}
                            onChange={(e) => updateDeliveryZone(zone.id, "name", e.target.value)}
                            placeholder="Bairro"
                          />
                          <TextInput
                            type="number"
                            min="0"
                            step="0.01"
                            value={zone.shipping_fee}
                            onChange={(e) => updateDeliveryZone(zone.id, "shipping_fee", e.target.value)}
                            placeholder={getCurrencySymbol(currency)}
                          />
                          <button
                            type="button"
                            onClick={() => removeDeliveryZone(zone.id)}
                            aria-label={`Remover ${zone.name || "bairro"}`}
                            className="flex h-11 cursor-pointer items-center justify-center rounded-xl border border-translucid color-gray transition hover:text-brand-red hover:border-bite/30 hover:bg-bite/10"
                          >
                            <FaTrash className="text-xs" />
                          </button>
                        </div>
                      ))
                    )}

                    <button type="button" onClick={addDeliveryZone} className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-info/40 px-4 text-sm font-semibold text-info transition hover:bg-info/10">
                      <FaPlus className="text-xs" />
                      Adicionar bairro
                    </button>
                  </div>
                )}
              </Field>
            )}

            {selectedServices?.includes("delivery") && usingExternal && (
              <Field label="Tempo médio de entrega">
                <TextInput
                  value={externalState?.deliveryTime || ""}
                  onChange={(e) => externalSetState((p) => ({ ...p, deliveryTime: e.target.value }))}
                  placeholder="Ex.: 30 a 45 min"
                  maxLength={40}
                  className="max-w-xs"
                />
              </Field>
            )}

            {usingExternal && (() => {
              const planOk = SCHEDULE_ROLES.includes(userRole);
              const mode = externalState?.scheduleMode || "off";
              const setMode = (scheduleMode) => {
                if (!planOk) return customAlert("O agendamento de pedidos está disponível no plano Business.");
                externalSetState((p) => ({ ...p, scheduleMode }));
              };
              return (
                <Field
                  label="Agendamento de pedidos"
                  hint={
                    planOk
                      ? "O cliente escolhe dia e horário da entrega ou retirada. Os pedidos agendados aparecem na aba Agenda."
                      : "Disponível no plano Business."
                  }
                >
                  <div className="grid gap-2 sm:grid-cols-3">
                    <OptionCard locked={!planOk} selected={mode === "off"} title="Desativado" description="Pedidos só para agora." onClick={() => setMode("off")} />
                    <OptionCard locked={!planOk} selected={mode === "optional"} title="Opcional" description="Pede para agora ou agenda, o cliente escolhe." onClick={() => setMode("optional")} />
                    <OptionCard locked={!planOk} selected={mode === "required"} title="Só agendamento" description="Todo pedido precisa de dia e horário." onClick={() => setMode("required")} />
                  </div>

                  {!planOk && (
                    <a href="/dashboard/pricing?plan=business" className="inline-block text-xs font-semibold underline">
                      Ver plano Business
                    </a>
                  )}

                  {planOk && mode !== "off" && (
                    <div className="space-y-2 pt-2">
                      <div>
                        <div className="text-sm font-semibold">Antecedência mínima</div>
                        <p className="mt-0.5 text-xs opacity-60">Tempo que você precisa para preparar um pedido agendado.</p>
                      </div>
                      <ScheduleLeadInput
                        minutes={externalState?.scheduleMinMinutes ?? 0}
                        onChange={(scheduleMinMinutes) => externalSetState((p) => ({ ...p, scheduleMinMinutes }))}
                      />
                    </div>
                  )}

                  {planOk && mode !== "off" && selectedPayments?.includes("pix_online") && !selectedPayments?.includes("pix") && !pixKey && (
                    <Notice>
                      Pedidos agendados são pagos com <strong>PIX com chave</strong>, não com o Pix online (a cobrança expira antes do
                      horário). Cadastre a sua chave em <strong>Pagamentos</strong> para o cliente ver para onde enviar o PIX.
                    </Notice>
                  )}
                </Field>
              );
            })()}

            <Field label={`Valor mínimo de pedido (${getCurrencySymbol(currency)})`}>
              <TextInput
                type="number"
                min="0"
                step="0.01"
                value={minimumOrderValue || ""}
                onChange={(e) => setMinimumOrderValue(String(e.target.value).replace(",", "."))}
                placeholder="Ex.: 15.00"
                className="max-w-xs"
              />
            </Field>
          </div>
        </SectionCard>

        {usingExternal && (
          <SectionCard
            id="atendimento"
            sectionRef={sectionRefs.atendimento}
            icon={<FaComments />}
            title="Atendimento ao cliente"
            summary={atendimentoSummary}
            open={openSection === "atendimento"}
            onToggle={() => toggleSection("atendimento")}
            hidden={isHidden("atendimento")}
          >
            <div className="grid gap-5">
              <Field label="Chat do Bite Menu" hint="Você e o cliente conversam sobre cada pedido: ele em Meus pedidos, você na aba Pedidos ou Chat. Só para pedidos feitos com conta.">
                <div className="grid gap-2 sm:grid-cols-2">
                  <OptionCard selected={!chatEnabled} title="Desativado" description="Os pedidos não têm conversa." onClick={() => externalSetState((p) => ({ ...p, chatEnabled: false }))} />
                  <OptionCard selected={chatEnabled} title="Ativado" description="Cada conversa é apagada após 7 dias sem mensagens." onClick={() => externalSetState((p) => ({ ...p, chatEnabled: true }))} />
                </div>
              </Field>

              <Field label="Conta do cliente para finalizar o pedido" hint="Não vale para pedidos de balcão nem com comanda.">
                <div className="grid gap-2 sm:grid-cols-2">
                  <OptionCard selected={!requireAccount} title="Opcional" description="Qualquer pessoa finaliza o pedido." onClick={() => externalSetState((p) => ({ ...p, requireAccount: false }))} />
                  <OptionCard selected={requireAccount} title="Obrigatória" description="Quem não entrou vai para o login e volta ao pedido." onClick={() => externalSetState((p) => ({ ...p, requireAccount: true }))} />
                </div>
              </Field>
            </div>
          </SectionCard>
        )}

        <SectionCard
          id="pagamentos"
          sectionRef={sectionRefs.pagamentos}
          icon={<FaCreditCard />}
          title="Pagamentos"
          summary={pagamentosSummary}
          open={openSection === "pagamentos"}
          onToggle={() => toggleSection("pagamentos")}
          hidden={isHidden("pagamentos")}
        >
          <div className="grid gap-5">
            <div className="grid gap-2 sm:grid-cols-2">
              {paymentOptions.map((opt) => (
                <OptionCard
                  key={opt.id}
                  multi
                  selected={selectedPayments?.includes(opt.id)}
                  title={opt.label}
                  onClick={() => togglePayment(opt.id)}
                />
              ))}
              {/* Pix online: visível para todos; só Pro/Business/admin com subconta aprovada conseguem marcar */}
              {(() => {
                const selected = selectedPayments?.includes("pix_online");
                const planOk = ["pro", "business", "enterprise", "admin"].includes(userRole); // ONLINE_PAYMENT_ROLES
                const ready = planOk && !!menu?.online_payment_account;
                return (
                  <OptionCard
                    multi
                    locked={!ready && !selected}
                    selected={selected}
                    title="Pix online"
                    description={
                      !planOk
                        ? "Disponível nos planos Pro e Business."
                        : !ready
                          ? "Cadastre o pagamento online abaixo para ativar."
                          : "Cliente paga no cardápio e o pedido chega pago (taxa de 5%)."
                    }
                    onClick={() => {
                      // desmarcar sempre pode; marcar só com plano e subconta prontos
                      if (selected || ready) return togglePayment("pix_online");
                      customAlert(
                        planOk
                          ? "Cadastre o pagamento online logo abaixo para ativar o Pix online."
                          : "O Pix online está disponível nos planos Pro e Business.",
                      );
                    }}
                  />
                );
              })()}
            </div>

            {/* Pix online marcado num plano que não inclui o recurso (ex.: depois de um rebaixamento) */}
            {selectedPayments?.includes("pix_online") &&
              userRole &&
              !["pro", "business", "enterprise", "admin"].includes(userRole) && (
                <Notice>
                  O <strong>Pix online</strong> está marcado, mas o seu plano atual não inclui esse recurso, então ele não
                  aparece para os seus clientes. Ele volta a funcionar se você voltar ao plano Pro ou superior. Enquanto
                  isso, para aceitar Pix, marque a opção <strong>PIX</strong> com a sua chave.{" "}
                  <a href="/dashboard/pricing?plan=pro" className="font-semibold underline">
                    Ver planos
                  </a>
                </Notice>
              )}

            {selectedPayments?.includes("pix") && (
              <Field label="Chave PIX">
                <TextInput
                  value={pixKey || ""}
                  onChange={(e) => setPixKey(e.target.value)}
                  placeholder="Telefone, e-mail, CPF ou chave aleatória"
                />
              </Field>
            )}

            <OnlinePayment role={userRole} />
          </div>
        </SectionCard>

        <SectionCard
          id="aparencia"
          sectionRef={sectionRefs.aparencia}
          icon={<FaPalette />}
          title="Aparência"
          summary={aparenciaSummary}
          open={openSection === "aparencia"}
          onToggle={() => toggleSection("aparencia")}
          hidden={isHidden("aparencia")}
        >
          <div className="grid gap-5">
            <Field label="Cores">
              <div className="grid gap-3 sm:grid-cols-3">
                {colorFields.map((item, idx) => (
                  <div key={item.label} ref={openColorIdx === idx ? openColorRef : null}>
                    <div className="mb-2 text-xs opacity-60">{item.label}</div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setOpenColorIdx(openColorIdx === idx ? null : idx)}
                        className="h-11 w-11 shrink-0 cursor-pointer rounded-xl border border-[var(--high-translucid)]"
                        style={{ backgroundColor: item.value }}
                        aria-label={`Escolher cor: ${item.label}`}
                        aria-expanded={openColorIdx === idx}
                      />
                      <HexColorInput
                        prefixed
                        color={item.value}
                        onChange={(c) => item.setter?.(c)}
                        aria-label={`Hexadecimal: ${item.label}`}
                        className={cx(INPUT_CLASS, "uppercase")}
                      />
                    </div>
                    {openColorIdx === idx && (
                      <HexColorPicker
                        color={item.value}
                        onChange={(c) => item.setter?.(c)}
                        style={{ width: "100%", height: 150, marginTop: 8 }}
                      />
                    )}
                  </div>
                ))}
              </div>
              <GhostButton onClick={suggestRandomPalette}>
                <FaLightbulb />
                Sugerir cores
              </GhostButton>
            </Field>

            <Field label="Estilo do menu">
              <div className="grid gap-2 sm:grid-cols-3">
                <OptionCard
                  selected={layout === "default"}
                  title="Padrão"
                  description="Simples, foco no cardápio."
                  onClick={() => handleLayoutClick("default")}
                />
                <OptionCard
                  selected={layout === "list"}
                  title="Lista"
                  description="Fotos menores, itens em lista."
                  onClick={() => handleLayoutClick("list")}
                />
                <OptionCard
                  selected={layout === "grid"}
                  title="Grade"
                  description="Fotos maiores em grade."
                  onClick={() => handleLayoutClick("grid")}
                />
                {/* Enterprise: editado na aba Layout personalizado; aqui só aparece quando está em uso */}
                {layout === "custom" && (
                  <OptionCard selected title="Personalizado" description="Editado na aba Layout personalizado." onClick={() => {}} />
                )}
              </div>
            </Field>
          </div>
        </SectionCard>

        <SectionCard
          id="horarios"
          sectionRef={sectionRefs.horarios}
          icon={<FaClock />}
          title="Horários"
          summary={horariosSummary}
          open={openSection === "horarios"}
          onToggle={() => toggleSection("horarios")}
          hidden={isHidden("horarios")}
        >
          <div className="mb-4">
            <Field label="Fuso horário" hint="A loja abre e fecha neste fuso, independente de onde o cliente esteja.">
              <TimezoneSelect value={timezone || "America/Sao_Paulo"} onChange={setTimezone} />
            </Field>
          </div>
          <div className="space-y-2">
            {dayOrder.map((day) => {
              const value = hours?.[day];
              const isClosed = value === null;
              const ranges = isClosed ? [["", ""]] : splitRanges(value);

              return (
                <div key={day} className="mb-4 grid grid-cols-[44px_1fr] items-start gap-3 rounded-xl border border-[var(--translucid)] border-l-[var(--foreground)]/50 p-3 sm:grid-cols-[44px_1fr_auto]">
                  <div className="pt-3 text-sm font-semibold">{dayLabels[day]}</div>

                  <div className="space-y-2">
                    {ranges.map(([openTime, closeTime], index) => (
                      <div key={index}>
                        <div className="grid grid-cols-[1fr_auto_1fr_44px] items-center gap-2">
                          <input
                            type="time"
                            value={openTime || ""}
                            disabled={isClosed}
                            onChange={(e) => updateDayHour(day, index, "open", e.target.value)}
                            onBlur={(e) => updateDayHour(day, index, "open", e.target.value)}
                            className={cx(INPUT_CLASS, "disabled:cursor-not-allowed disabled:opacity-40")}
                          />
                          <span className="text-xs opacity-60">até</span>
                          <input
                            type="time"
                            value={closeTime || ""}
                            disabled={isClosed}
                            onChange={(e) => updateDayHour(day, index, "close", e.target.value)}
                            onBlur={(e) => updateDayHour(day, index, "close", e.target.value)}
                            className={cx(INPUT_CLASS, "disabled:cursor-not-allowed disabled:opacity-40")}
                          />
                          {ranges.length > 1 ? (
                            <button
                              type="button"
                              onClick={() => removeDayRange(day, index)}
                              aria-label="Remover horário"
                              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-translucid color-gray transition hover:text-brand-red hover:border-bite/30 hover:bg-bite/10"
                            >
                              <FaTrash className="text-xs" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => addDayRange(day)}
                              disabled={isClosed}
                              aria-label="Adicionar horário"
                              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-[var(--translucid)] transition hover:bg-[var(--translucid)] disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <FaPlus className="text-xs text-info" />
                            </button>
                          )}
                        </div>
                        {/* linha sempre reservada: os blocos não mudam de tamanho com ou sem o aviso */}
                        <p className="mt-1 h-4 truncate text-xs leading-4 opacity-60">
                          {!isClosed && isOvernight(openTime, closeTime) ? `Fecha às ${closeTime} do dia seguinte` : ""}
                        </p>
                      </div>
                    ))}
                  </div>

                  <label className="col-start-2 inline-flex cursor-pointer items-center gap-2 text-xs opacity-70 sm:col-start-3 sm:pt-3">
                    <span className="switch">
                      <input
                        type="checkbox"
                        className="hidden"
                        checked={isClosed}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          safeSetHours((prev) => {
                            const base = { ...prev };
                            base[day] = checked ? null : typeof base[day] === "string" ? base[day] : DEFAULT_HOURS[day];
                            return base;
                          });
                        }}
                      />
                      <span className="slider"></span>
                    </span>
                    Fechado
                  </label>
                </div>
              );
            })}
          </div>

          <p className="mt-3 text-xs opacity-60">
            Use o + para ter um segundo horário no dia (ex.: almoço e jantar). Para virar a
            noite, coloque o fechamento antes da abertura (ex.: 20:00 até 02:00).
          </p>

          <GhostButton
            className="mt-4"
            onClick={() => {
              safeSetHours((prev) => {
                const next = { ...prev };
                dayOrder.forEach((day) => {
                  next[day] = "00:00-23:59";
                });
                return next;
              });
            }}
          >
            Abrir 24h todos os dias
          </GhostButton>

          <div className="mt-6 border-t border-[var(--translucid)] pt-4">
            <p className="text-sm font-semibold">Horários especiais</p>
            <p className="mb-3 text-xs opacity-60">
              Feriados e datas comemorativas: o horário da data substitui o do dia da semana. O aviso aparece no
              cardápio até 6 dias antes.
            </p>
            {menu?.manual_control && (
              <p className="mb-3 rounded-xl border border-bite/30 bg-bite/10 p-3 text-xs">
                O controle manual da loja está ligado: enquanto ele estiver ativo, a loja abre e fecha só pelo botão,
                e os horários (inclusive os especiais) não valem. Desligue no botão de status da loja, na aba Cardápio (Abertura da loja).
              </p>
            )}
            <div className="space-y-2">
              {specials.map((s, index) => {
                const isClosed = s.hours === null;
                const [openTime, closeTime] = isClosed ? ["", ""] : splitRanges(s.hours)[0] || ["09:00", "18:00"];
                const setTime = (field, value) => {
                  if (!value) return;
                  const o = field === "open" ? value : openTime;
                  const c = field === "close" ? value : closeTime;
                  if (o === c) return customAlert("A abertura e o fechamento não podem ser no mesmo horário.", "error");
                  updateSpecial(index, { hours: `${o}-${c}` });
                };
                const past = s.date && s.date < todayInStore;
                return (
                  <div
                    key={index}
                    className={cx("space-y-2 rounded-xl border border-[var(--translucid)] p-3", past && "opacity-50")}
                  >
                    <div className="grid grid-cols-[1fr_auto_44px] items-center gap-2">
                      <input
                        type="date"
                        value={s.date || ""}
                        min={todayInStore}
                        onChange={(e) => updateSpecial(index, { date: e.target.value })}
                        className={INPUT_CLASS}
                        aria-label="Data"
                      />
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs opacity-70">
                        <span className="switch">
                          <input
                            type="checkbox"
                            className="hidden"
                            checked={isClosed}
                            onChange={(e) => updateSpecial(index, { hours: e.target.checked ? null : "09:00-18:00" })}
                          />
                          <span className="slider"></span>
                        </span>
                        Fechado
                      </label>
                      <button
                        type="button"
                        onClick={() => removeSpecial(index)}
                        aria-label="Remover data especial"
                        className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-translucid color-gray transition hover:text-brand-red hover:border-bite/30 hover:bg-bite/10"
                      >
                        <FaTrash className="text-xs" />
                      </button>
                    </div>
                    {!isClosed && (
                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                        <input
                          type="time"
                          value={openTime}
                          onChange={(e) => setTime("open", e.target.value)}
                          className={INPUT_CLASS}
                          aria-label="Abre às"
                        />
                        <span className="text-xs opacity-60">até</span>
                        <input
                          type="time"
                          value={closeTime}
                          onChange={(e) => setTime("close", e.target.value)}
                          className={INPUT_CLASS}
                          aria-label="Fecha às"
                        />
                      </div>
                    )}
                    <input
                      type="text"
                      value={s.message || ""}
                      maxLength={140}
                      onChange={(e) => updateSpecial(index, { message: e.target.value })}
                      placeholder="Mensagem para o cliente (ex.: Feliz Natal! Abrimos só no almoço.)"
                      className={INPUT_CLASS}
                    />
                    {past && <p className="text-xs">Esta data já passou.</p>}
                    {!s.date && <p className="text-xs text-brand-red">Escolha a data.</p>}
                  </div>
                );
              })}
            </div>
            <GhostButton className="mt-3" onClick={addSpecial}>
              <FaPlus className="text-xs" /> Adicionar data especial
            </GhostButton>
          </div>
        </SectionCard>
      </div>

      {layoutPreview !== null && (
        <div
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center"
          style={{ backgroundColor: "rgba(0,0,0,0.75)", backdropFilter: "blur(12px)" }}
          onClick={() => setLayoutPreview(null)}
        >
          <div
            style={{
              width: 375 * previewScale,
              height: 620 * previewScale,
              position: "relative",
              borderRadius: 32,
              overflow: "hidden",
              boxShadow: "0 25px 50px -12px rgba(0,0,0,0.9)",
              border: "4px solid rgba(255,255,255,0.15)",
              flexShrink: 0,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ transform: `scale(${previewScale})`, transformOrigin: "top left", width: 375, height: 620 }}>
              <iframe
                ref={previewScrollRef}
                src={`/menu/${menu?.slug}/preview?preview_layout=${layoutPreview}`}
                style={{ width: "375px", height: "620px", border: "none" }}
                title="Preview do cardápio"
              />
            </div>
          </div>

          <div className="mt-4 flex gap-3" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLayoutPreview(null)}
              className="h-11 cursor-pointer rounded-xl border border-white/20 bg-white/10 px-5 text-sm font-semibold text-white transition hover:opacity-80"
            >
              Cancelar
            </button>

            {userRole === "free" && layoutPreview !== "default" ? (
              <button
                type="button"
                onClick={() => {
                  window.location.href = "/dashboard/pricing?plan=plus";
                }}
                className="h-11 cursor-pointer rounded-full bg-bite px-5 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Assinar Plus para liberar
              </button>
            ) : (
              <button
                type="button"
                onClick={handleApplyLayout}
                className="h-11 cursor-pointer rounded-full bg-verde px-5 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Aplicar estilo
              </button>
            )}
          </div>
        </div>
      )}

    </div>
  );
};

export default ConfigMenu;
