"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FaBullhorn,
  FaChevronLeft,
  FaCog,
  FaCopy,
  FaEye,
  FaEyeSlash,
  FaMinus,
  FaPlus,
  FaShoppingCart,
  FaStar,
} from "react-icons/fa";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  useDroppable,
  DragOverlay,
  MeasuringStrategy,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { FaGripVertical } from "react-icons/fa";
import Image from "next/image";
import GenericModal from "@/components/GenericModal";
import { fluid } from "@/lib/fluid";
import { useCartContext } from "@/contexts/CartContext";
import { supabase } from "@/lib/supabaseClient";
import useMenu from "@/hooks/useMenu";
import useOwnerRole from "@/hooks/useOwnerRole";
import { MenuItemsSkeleton } from "@/app/dashboard/components/DashboardSkeleton";
import { formatCurrency, getCurrencySymbol } from "@/lib/formatCurrency";
import {
  FaPen,
  FaTrash,
  FaChevronRight,
  FaChevronUp,
  FaChevronDown,
} from "react-icons/fa";
import { useAlert } from "@/providers/AlertProvider";
import { useConfirm } from "@/providers/ConfirmProvider";
import { uploadItemImage, removeUnusedImages } from "@/lib/uploadImage";
import UpdatePlanModal from "../UpdatePlanModal";
import { goToPlan, nextPlan, BUSINESS_LIMIT_TEXT } from "@/app/dashboard/components/PlanLockNotice";
import { fileToThumbnailWebp, fileToWebp } from "@/app/utils/imageToWebp";
import { FaEllipsisVertical } from "react-icons/fa6";
import { createPortal } from "react-dom";
import { useLayoutEffect } from "react";
import { supabaseImg } from "@/lib/imageUtils";
import ActionsMenu from "@/components/ActionMenu";
import CouponsModal from "./CouponsModal";
import LoyaltyModal from "./LoyaltyModal";
import { STOCK_ROLES } from "@/lib/stock";
import { LOYALTY_ROLES } from "@/lib/loyalty";
import { FaBoxes, FaGift, FaLayerGroup, FaLock, FaSort, FaTicketAlt, FaTools } from "react-icons/fa";
import { getContrastTextColor as contrastText } from "@/utils/color";

const getContrastTextColor = (hex) => contrastText(hex, "#000000");

function buildCopyName(originalName, existingNames = []) {
  // remove sufixo "(cópia)" ou "(cópia N)" já existente no final do nome
  const baseName = String(originalName || "")
    .replace(/\s*\(cópia(?:\s+\d+)?\)\s*$/i, "")
    .trim();

  // gera "Nome (cópia)", e se já existir, "Nome (cópia 2)", "Nome (cópia 3)"...
  let candidate = `${baseName} (cópia)`;
  let counter = 2;

  while (existingNames.includes(candidate)) {
    candidate = `${baseName} (cópia ${counter})`;
    counter++;
  }

  return candidate.slice(0, 25); // respeita o maxLength do campo nome
}

const uid = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `tmp-${Date.now()}`;

function findScrollParent(el) {
  let parent = el?.parentElement;
  while (parent) {
    const style = getComputedStyle(parent);
    const overflowY = style.overflowY;
    if (
      (overflowY === "auto" || overflowY === "scroll") &&
      parent.scrollHeight > parent.clientHeight
    ) {
      return parent;
    }
    parent = parent.parentElement;
  }
  return window;
}

function ItemActionsMenu({
  anchorRef,
  onClose,
  children,
  menuBg,
  borderColor,
}) {
  const menuRef = useRef(null);
  const [pos, setPos] = useState(null);
  const [ready, setReady] = useState(false);
  const attach = useCallback((node) => {
    menuRef.current = node;
    return fluid(node);
  }, []);

  useLayoutEffect(() => {
    function updatePosition() {
      if (!anchorRef.current || !menuRef.current) return;

      const margin = 8;
      const gap = 6;

      const anchorRect = anchorRef.current.getBoundingClientRect();
      const menuRect = menuRef.current.getBoundingClientRect();

      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      const spaceBelow = viewportHeight - anchorRect.bottom;
      const spaceAbove = anchorRect.top;

      let top;
      if (spaceBelow >= menuRect.height + gap || spaceBelow >= spaceAbove) {
        top = anchorRect.bottom + gap;
      } else {
        top = anchorRect.top - menuRect.height - gap;
      }
      top = Math.min(
        Math.max(top, margin),
        viewportHeight - menuRect.height - margin,
      );

      const spaceRightAligned = anchorRect.right - menuRect.width;
      const spaceLeftAligned =
        viewportWidth - (anchorRect.left + menuRect.width);

      let left;
      if (spaceRightAligned < margin && spaceLeftAligned >= margin) {
        left = anchorRect.left;
      } else {
        left = anchorRect.right - menuRect.width;
      }
      left = Math.min(
        Math.max(left, margin),
        viewportWidth - menuRect.width - margin,
      );

      setPos({ top, left, up: top < anchorRect.top });
      setReady(true);
    }

    updatePosition();
  }, [anchorRef]);

  useEffect(() => {
    if (!anchorRef.current) return;

    const scrollParent = findScrollParent(anchorRef.current);
    const target = scrollParent === window ? window : scrollParent;

    const initialTop =
      scrollParent === window ? window.scrollY : scrollParent.scrollTop;
    const initialLeft =
      scrollParent === window ? window.scrollX : scrollParent.scrollLeft;

    function handleScroll() {
      const currentTop =
        scrollParent === window ? window.scrollY : scrollParent.scrollTop;
      const currentLeft =
        scrollParent === window ? window.scrollX : scrollParent.scrollLeft;

      const dy = Math.abs(currentTop - initialTop);
      const dx = Math.abs(currentLeft - initialLeft);

      if (dy > 4 || dx > 4) {
        onClose();
      }
    }

    target.addEventListener("scroll", handleScroll);
    return () => target.removeEventListener("scroll", handleScroll);
  }, [anchorRef, onClose]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target) &&
        anchorRef.current &&
        !anchorRef.current.contains(e.target)
      ) {
        onClose();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [anchorRef, onClose]);

  return createPortal(
    <div
      ref={attach}
      // só anima depois de posicionado: a escala mudaria a medida
      className={`rounded-xl ${ready ? "fluid-pop" : ""}`}
      style={{
        position: "fixed",
        top: pos ? pos.top : -9999,
        left: pos ? pos.left : -9999,
        "--fluid-origin": pos?.up ? "bottom right" : "top right",
        visibility: ready ? "visible" : "hidden",
        backgroundColor: menuBg,
        border: `1px solid ${borderColor}`,
        overflow: "hidden",
        boxShadow: "0 8px 24px rgba(0,0,0,0.25)",
        zIndex: 9999,
        minWidth: 170,
      }}
    >
      {children}
    </div>,
    document.body,
  );
}

function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = "Selecione...",
  emptyLabel = "Nenhum resultado",
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const wrapperRef = useRef(null);

  const selectedOption = options.find((opt) => opt.value === value);

  const filteredOptions = useMemo(() => {
    if (!search.trim()) return options;
    const q = search.toLowerCase();
    return options.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [options, search]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
        setSearch("");
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full p-2 rounded-lg border border-translucid bg-translucid text-left flex items-center justify-between gap-2 cursor-pointer"
      >
        <span className={`truncate ${!selectedOption ? "color-gray" : ""}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <FaChevronDown size={11} className="flex-shrink-0 opacity-60" />
      </button>

      {open && (
        <div
          className="fluid-pop absolute z-50 -top-1 mt-1 w-full rounded-xl border border-translucid bg-brand-surface shadow-lg overflow-hidden"
          style={{ maxHeight: 260 }}
        >
          <div className="border-b bg-[var(--translucid)] border-[var(--translucid)]">
            <input
              type="text"
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar..."
              className="py-2.5 w-full p-1.5 text-sm rounded-t border border-[var(--translucid)] outline-none"
            />
          </div>

          <div
            className="overflow-y-auto bg-[var(--translucid)] border border-[var(--translucid)] scrollbar-none"
            style={{ maxHeight: 200 }}
          >
            {filteredOptions.length === 0 ? (
              <div className="p-3 text-sm color-gray text-center">
                {emptyLabel}
              </div>
            ) : (
              filteredOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                    setSearch("");
                  }}
                  className={`w-full text-left px-3 py-2 text-sm cursor-pointer transition ${
                    opt.value === value ? "bg-brand-select/15" : "hover:bg-[var(--translucid)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- drag de itens entre categorias (lista principal e modal de ordenação) ----------
const DROP_CAT = "drop-cat-";
const SORT_CAT = "sortcat-";

const findItemCatId = (cats, id) =>
  cats.find((c) => (c.menu_items || []).some((it) => it.id === id))?.id;

const overCatId = (cats, overId) =>
  String(overId).startsWith(DROP_CAT)
    ? String(overId).slice(DROP_CAT.length)
    : findItemCatId(cats, overId);

// onDragOver: leva o item ativo para a categoria sob o cursor
function moveItemAcrossCats(cats, activeId, overId) {
  const from = findItemCatId(cats, activeId);
  const to = overCatId(cats, overId);
  if (!from || !to || from === to) return cats;
  const item = cats
    .find((c) => c.id === from)
    .menu_items.find((it) => it.id === activeId);
  return cats.map((c) => {
    if (c.id === from)
      return {
        ...c,
        menu_items: c.menu_items.filter((it) => it.id !== activeId),
      };
    if (c.id === to) {
      const items = [...(c.menu_items || [])];
      const idx = items.findIndex((it) => it.id === overId);
      items.splice(idx === -1 ? items.length : idx, 0, {
        ...item,
        category_id: to,
      });
      return { ...c, menu_items: items };
    }
    return c;
  });
}

// onDragEnd: reordena dentro da categoria final e normaliza position
function reorderItemInCat(cats, activeId, overId) {
  const catId = findItemCatId(cats, activeId);
  return cats.map((c) => {
    if (c.id !== catId) return c;
    const oldIdx = c.menu_items.findIndex((it) => it.id === activeId);
    const newIdx = c.menu_items.findIndex((it) => it.id === overId);
    const items =
      newIdx === -1 || newIdx === oldIdx
        ? c.menu_items
        : arrayMove(c.menu_items, oldIdx, newIdx);
    return { ...c, menu_items: items.map((it, i) => ({ ...it, position: i })) };
  });
}

// Área para soltar itens em categoria vazia
function EmptyCatDrop({ catId, children }) {
  const { setNodeRef, isOver } = useDroppable({ id: `${DROP_CAT}${catId}` });
  return (
    <div
      ref={setNodeRef}
      style={{ outline: isOver ? "2px dashed #d42020" : "none" }}
      className="rounded-xl"
    >
      {children}
    </div>
  );
}

// Remede as listas o tempo todo: itens mudam de categoria durante o arraste
const DND_MEASURING = { droppable: { strategy: MeasuringStrategy.Always } };

// Prévia que segue o cursor durante o arraste (portal para não sofrer com transform do modal)
function DragPreview({ children }) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <DragOverlay>{children || null}</DragOverlay>,
    document.body,
  );
}

// Linha arrastável genérica; children recebe as props da alça de arraste
function SortableRow({
  id,
  className,
  children,
  dragStyle = { opacity: 0.75 },
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        ...(isDragging ? dragStyle : null),
      }}
      className={className}
    >
      {children({ ...attributes, ...listeners })}
    </div>
  );
}

function SortableMenuItem({
  item,
  cat,
  openItemModal,
  deleteItem,
  duplicateItem,
  toggleItemVisibility,
  detailsColor,
  backgroundColor,
  foregroundToUse,
  grayToUse,
  canShowPromoPrice,
  showStock,
  getContrastTextColor,
  currency,
  overlay = false,
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    // a cópia exibida no DragOverlay não pode registrar o mesmo id
    id: overlay ? `overlay-${item.id}` : item.id,
    disabled: overlay,
  });

  // item excluído fecha a altura em vez de sumir (a cópia do arraste fica de fora)
  const attach = useCallback(
    (node) => {
      setNodeRef(node);
      const leave = overlay ? undefined : fluid(node);
      return () => {
        setNodeRef(null);
        leave?.();
      };
    },
    [setNodeRef, overlay],
  );

  const [menuOpen, setMenuOpen] = useState(false);
  const menuBtnRef = useRef(null);

  const isLightBg = getContrastTextColor(backgroundColor) === "white";
  const menuBg = isLightBg ? "#2b2b2b" : "#ffffff";
  const menuBorder = isLightBg ? "#ffffff20" : "#00000015";
  const menuHover = isLightBg ? "#ffffff10" : "#00000008";
  const menuText = isLightBg ? "#eaeaea" : "#171717";

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    cursor: overlay ? "grabbing" : undefined,
  };

  const dragHandleProps = {
    ...attributes,
    ...listeners,
  };

  return (
    <div ref={attach} style={style} className={`flex gap-1 items-stretch ${overlay ? "" : "fluid-expand fluid-item"}`}>
      <button
        type="button"
        {...dragHandleProps}
        title="Arrastar item"
        className="flex items-center justify-center px-1 rounded-lg cursor-grab active:cursor-grabbing"
        style={{
          touchAction: "none",
          color: grayToUse,
          backgroundColor: isLightBg ? "#ffffff10" : "#00000010",
        }}
      >
        <FaGripVertical />
      </button>
      <div
        className="flex-1 flex rounded-lg overflow-hidden transition-opacity"
        style={{
          opacity: item.visible === false ? 0.5 : 1,
        }}
      >
        <div
          className="flex-1 min-w-0 p-2 sm:p-3 min-h-[100px] flex flex-col justify-between relative"
          style={{
            backgroundColor: isLightBg ? "#ffffff10" : "#00000010",
          }}
        >
          {/* Botão de ações, flutuante, fora do fluxo do layout */}
          <button
            ref={menuBtnRef}
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setMenuOpen((prev) => !prev)}
            className="cursor-pointer absolute top-2 right-2 p-2 rounded-lg"
            style={{
              backgroundColor:
                getContrastTextColor(backgroundColor) === "white"
                  ? "#ffffff25"
                  : "#00000025",
              color: foregroundToUse,
            }}
          >
            <FaEllipsisVertical />
          </button>

          {menuOpen && (
            <ItemActionsMenu
              anchorRef={menuBtnRef}
              onClose={() => setMenuOpen(false)}
              menuBg={menuBg}
              borderColor={menuBorder}
            >
              <button
                type="button"
                onClick={() => {
                  toggleItemVisibility(item.id, item.visible);
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-3 text-sm text-left cursor-pointer transition"
                style={{ color: menuText }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.backgroundColor = menuHover)
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.backgroundColor = "transparent")
                }
              >
                {item.visible === false ? (
                  <FaEye size={13} />
                ) : (
                  <FaEyeSlash size={13} />
                )}
                {item.visible === false ? "Exibir item" : "Ocultar item"}
              </button>

              <button
                type="button"
                onClick={() => {
                  openItemModal("edit", cat.id, item);
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-3 text-sm text-left cursor-pointer transition"
                style={{ color: menuText }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.backgroundColor = menuHover)
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.backgroundColor = "transparent")
                }
              >
                <FaPen size={13} />
                Editar item
              </button>

              <button
                type="button"
                onClick={() => {
                  duplicateItem(cat.id, item);
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-3 text-sm text-left cursor-pointer transition"
                style={{ color: menuText }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.backgroundColor = menuHover)
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.backgroundColor = "transparent")
                }
              >
                <FaCopy size={13} />
                Duplicar item
              </button>

              <button
                type="button"
                onClick={() => {
                  deleteItem(cat.id, item.id);
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-left cursor-pointer transition text-brand-red"
                onMouseEnter={(e) =>
                  (e.currentTarget.style.backgroundColor = menuHover)
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.backgroundColor = "transparent")
                }
              >
                <FaTrash size={13} />
                Excluir item
              </button>
            </ItemActionsMenu>
          )}

          <div className="flex items-start gap-3 min-w-0 pr-8">
            {item.image_url && (
              <div style={{ flexShrink: 0 }}>
                <img
                  src={
                    item.thumb_url ||
                    supabaseImg(item.image_url, {
                      width: 120,
                      height: 120,
                      quality: 75,
                    })
                  }
                  alt={item.name}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className="w-[54px] h-[54px] object-cover rounded-lg sm:rounded-l-lg"
                />
              </div>
            )}

            <div className="min-w-0">
              <div
                className="text-xl line-clamp-1"
                style={{ color: foregroundToUse }}
              >
                {item.name}
                {showStock && item.stock === 0 && (
                  <span className="ml-2 align-middle text-xs font-semibold text-red-500">
                    Esgotado
                  </span>
                )}
              </div>
              <div
                className="text-sm line-clamp-1"
                style={{ color: grayToUse }}
              >
                {item.description}
              </div>
            </div>
          </div>

          <div className="mt-2">
            {item.promo_price && canShowPromoPrice ? (
              <div className="flex items-baseline gap-2">
                <div
                  className="text-2xl font-bold"
                  style={{ color: foregroundToUse }}
                >
                  {formatCurrency(item.promo_price, currency)}
                </div>
                <span
                  className="text-sm line-through"
                  style={{ color: grayToUse }}
                >
                  {formatCurrency(item.price, currency)}
                </span>
              </div>
            ) : (
              <div
                className="text-2xl font-bold"
                style={{ color: foregroundToUse }}
              >
                {item.variations?.options?.length > 0 && (
                  <span className="block text-xs font-normal">a partir de</span>
                )}
                {item.price ? formatCurrency(item.price, currency) : "-"}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------------

export default function MenuItems({
  backgroundColor,
  detailsColor,
  changedFields,
  onOpenStock,
  onCategoriesChange,
}) {
  const { menu, loading: menuLoading } = useMenu();
  const ownerRole = useOwnerRole(menu?.owner_id);

  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [planModalFeature, setPlanModalFeature] = useState(null);

  const [additionalsCfgOpen, setAdditionalsCfgOpen] = useState(false);
  const [additionalsCfgDraft, setAdditionalsCfgDraft] = useState(null);
  const [cfgGroupIdx, setCfgGroupIdx] = useState(null);
  const [optionGroupsModalOpen, setOptionGroupsModalOpen] = useState(false);
  const [variationsModalOpen, setVariationsModalOpen] = useState(false);

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importableGroups, setImportableGroups] = useState([]);
  const [selectedImportIds, setSelectedImportIds] = useState(new Set());
  const [expandedImportItemId, setExpandedImportItemId] = useState(null);

  const [categoryMenuOpenId, setCategoryMenuOpenId] = useState(null);
  const categoryMenuBtnRefs = useRef({});

  const [starredMenuOpenId, setStarredMenuOpenId] = useState(null);
  const starredMenuBtnRefs = useRef({});

  const [collapsedCategories, setCollapsedCategories] = useState({});
  const toggleCategoryCollapse = (catId) => {
    setCollapsedCategories((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  const menuBg =
    getContrastTextColor(backgroundColor) === "white" ? "#2b2b2b" : "#ffffff";
  const menuBorder =
    getContrastTextColor(backgroundColor) === "white"
      ? "#ffffff20"
      : "#00000015";
  const menuHover =
    getContrastTextColor(backgroundColor) === "white"
      ? "#ffffff10"
      : "#00000008";
  const menuText =
    getContrastTextColor(backgroundColor) === "white" ? "#eaeaea" : "#171717";

  const closingAdditionalsCfgFromPop = useRef(false);
  const closingOptionGroupsFromPop = useRef(false);
  const closingVariationsFromPop = useRef(false);
  const [menuChoicesIndex, setMenuChoicesIndex] = useState([]);
  const [menuChoicesIndexLoading, setMenuChoicesIndexLoading] = useState(false);
  const closingImportFromPop = useRef(false);
  const closingCrudFromPop = useRef(false);
  const closingPlanFromPop = useRef(false);
  const ignoreNextPop = useRef(false);

  const alert = useAlert();
  const confirm = useConfirm();

  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const hasPlusPermissions =
    ["plus", "pro", "business", "enterprise", "admin", "designer"].includes(ownerRole);

  const [showCatIndicator, setShowCatIndicator] = useState(false);

  const [showUpgradePlanModal, setShowUpgradePlanModal] = useState(false);

  const canShowPromoPrice = hasPlusPermissions;
  const canHighlightItems = hasPlusPermissions;

  const [saving, setSaving] = useState(false);

  // modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalPayload, setModalPayload] = useState({
    type: null,
    mode: null,
    categoryId: null,
    itemId: null,
    data: {},
  });

  // upload state
  const [uploadingImage, setUploadingImage] = useState(false);

  // collapse map for sort modal
  const [sortCollapsed, setSortCollapsed] = useState({});
  // item sendo arrastado (prévia do DragOverlay) e estado antes do arraste
  const [draggingItem, setDraggingItem] = useState(null);
  // no arraste o item troca de categoria a toda hora: sem animação de saída (src/lib/fluid.js)
  useLayoutEffect(() => {
    document.body.toggleAttribute("data-dragging", !!draggingItem);
    return () => document.body.removeAttribute("data-dragging");
  }, [draggingItem]);
  const dragBeforeRef = useRef(null);
  // evita loop de onDragOver trocando de categoria várias vezes no mesmo frame
  const crossMoveLockRef = useRef(false);
  const lockCrossMove = () => {
    crossMoveLockRef.current = true;
    requestAnimationFrame(() => {
      crossMoveLockRef.current = false;
    });
  };

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 180,
        tolerance: 8,
      },
    }),
  );

  const [combos, setCombos] = useState(null);
  const [combosModalOpen, setCombosModalOpen] = useState(false);

  // barra "Ferramentas" (ordenar, combos, cupons, estoque) recolhível; lido após o mount (hidratação)
  const [toolsOpen, setToolsOpen] = useState(true);
  useEffect(() => {
    try {
      setToolsOpen(localStorage.getItem("menu-tools-open") !== "0");
    } catch {}
  }, []);
  const toggleTools = () => {
    const next = !toolsOpen;
    setToolsOpen(next);
    try {
      localStorage.setItem("menu-tools-open", next ? "1" : "0");
    } catch {}
  };
  const [couponsModalOpen, setCouponsModalOpen] = useState(false);
  const [loyaltyModalOpen, setLoyaltyModalOpen] = useState(false);
  const [comboFormOpen, setComboFormOpen] = useState(false);
  const [comboDraft, setComboDraft] = useState(null);

  useEffect(() => {
    if (!menu?.id) return;
    let mounted = true;
    (async () => {
      const { data, error } = await supabase
        .from("combos")
        .select("*")
        .eq("menu_id", menu.id)
        .order("position", { ascending: true });
      if (!mounted) return;
      if (error) {
        console.error("fetch combos error:", error);
        setCombos([]);
        return;
      }
      setCombos(data || []);
    })();
    return () => {
      mounted = false;
    };
  }, [menu?.id]);

  const allItemsFlat = useMemo(
    () =>
      (categories || []).flatMap((c) =>
        (c.menu_items || []).map((it) => ({ ...it, categoryName: c.name })),
      ),
    [categories],
  );

  const getItemName = (itemId) =>
    allItemsFlat.find((it) => it.id === itemId)?.name ?? "Item removido";

  const getCategoryName = (categoryId) =>
    (categories || []).find((c) => c.id === categoryId)?.name ??
    "Categoria removida";

  // fetch categories/items
  useEffect(() => {
    if (menuLoading) return;
    if (!menu?.id) {
      setCategories([]);
      return;
    }
    let mounted = true;
    const fetchCats = async () => {
      setLoading(true);
      try {
        const selectStr = `
          id,
          name,
          position,
          menu_items (
            id,
            category_id,
            name,
            price,
            promo_price,
            variations,
            description,
            additionals,
            image_url,
            thumb_url,
            position,
            visible,
            starred,
            stock,
            mandatory_additional,
            additionals_limit
          )
        `;

        const { data, error } = await supabase
          .from("categories")
          .select(selectStr)
          .eq("menu_id", menu.id)
          .order("position", { ascending: true });

        if (error) throw error;

        if (!mounted) return;

        const mapped = (data || []).map((c) => {
          const items = Array.isArray(c.menu_items)
            ? [...c.menu_items].sort(
                (a, b) => Number(a.position ?? 0) - Number(b.position ?? 0),
              )
            : [];
          return { ...c, menu_items: items };
        });

        setCategories(mapped);
      } catch (err) {
        console.error("Erro ao buscar categories/menu_items:", err);
        alert?.("Erro ao carregar categorias (ver console)", "error");
        if (mounted) setCategories([]);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    fetchCats();
    return () => {
      mounted = false;
    };
  }, [menuLoading, menu?.id, reloadKey]);

  // guia inicial (SetupGuide): marca categorias e itens criados na hora
  useEffect(() => {
    onCategoriesChange?.(categories);
  }, [categories, onCategoriesChange]);

  // o assistente de IA criou produtos / mudou estoque: recarrega a lista
  useEffect(() => {
    const reload = () => setReloadKey((k) => k + 1);
    window.addEventListener("menu-items-changed", reload);
    return () => window.removeEventListener("menu-items-changed", reload);
  }, []);

  useEffect(() => {
    console.log("Owner role atualizado:", ownerRole);
  }, [ownerRole]);

  useEffect(() => {
    if (modalOpen) {
      history.pushState({ modal: true }, "");
    }
  }, [modalOpen]);

  useEffect(() => {
    if (planModalOpen) {
      history.pushState({ planModal: true }, "");
    }
  }, [planModalOpen]);

  useEffect(() => {
    if (optionGroupsModalOpen) {
      history.pushState({ optionGroupsModal: true }, "");
    }
  }, [optionGroupsModalOpen]);

  useEffect(() => {
    if (variationsModalOpen) {
      history.pushState({ variationsModal: true }, "");
    }
  }, [variationsModalOpen]);

  useEffect(() => {
    if (importModalOpen) {
      history.pushState({ importModal: true }, "");
    }
  }, [importModalOpen]);

  useEffect(() => {
    if (additionalsCfgOpen) {
      history.pushState({ additionalsCfgModal: true }, "");
    }
  }, [additionalsCfgOpen]);

  // fechar modal com botão voltar do navegador
  useEffect(() => {
    const handlePopState = () => {
      if (ignoreNextPop.current) {
        ignoreNextPop.current = false;
        return;
      }

      if (additionalsCfgOpen) {
        closingAdditionalsCfgFromPop.current = true;
        setAdditionalsCfgOpen(false);
        setAdditionalsCfgDraft(null);
        setCfgGroupIdx(null);
        queueMicrotask(() => (closingAdditionalsCfgFromPop.current = false));
        return;
      }

      if (importModalOpen) {
        closingImportFromPop.current = true;
        setImportModalOpen(false);
        queueMicrotask(() => (closingImportFromPop.current = false));
        return;
      }

      if (variationsModalOpen) {
        closingVariationsFromPop.current = true;
        closeVariationsModal();
        queueMicrotask(() => (closingVariationsFromPop.current = false));
        return;
      }

      if (optionGroupsModalOpen) {
        closingOptionGroupsFromPop.current = true;
        setOptionGroupsModalOpen(false);
        queueMicrotask(() => (closingOptionGroupsFromPop.current = false));
        return;
      }

      if (planModalOpen) {
        closingPlanFromPop.current = true;
        setPlanModalOpen(false);
        setPlanModalFeature(null);
        queueMicrotask(() => (closingPlanFromPop.current = false));
        return;
      }

      if (modalOpen) {
        closingCrudFromPop.current = true;
        setModalOpen(false);
        setModalPayload({
          type: null,
          mode: null,
          categoryId: null,
          itemId: null,
          data: {},
        });
        queueMicrotask(() => (closingCrudFromPop.current = false));
        return;
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [
    modalOpen,
    planModalOpen,
    additionalsCfgOpen,
    additionalsCfgDraft,
    optionGroupsModalOpen,
    variationsModalOpen,
    importModalOpen,
  ]);

  // verifica se existe alguma categoria criada
  useEffect(() => {
    if (!loading && categories?.length === 0) {
      console.log("Sem categorias encontradas");
      alert(
        "Clique no botão '+ categoria' para começar a adicionar seus itens!",
        "slow",
      );
      setShowCatIndicator(true);
    }
  }, [loading]);

  const closePlanModal = () => {
    setPlanModalOpen(false);
    setPlanModalFeature(null);

    if (history.state?.planModal && !closingPlanFromPop.current) {
      ignoreNextPop.current = true; // <- chave do rolê
      history.back();
    }

    closingPlanFromPop.current = false;
  };

  // popula o menuChoicesIndex
  useEffect(() => {
    if (!optionGroupsModalOpen || !categories) {
      setMenuChoicesIndex([]);
      return;
    }

    let mounted = true;

    (async () => {
      const allItemIds = categories
        .flatMap((c) => c.menu_items || [])
        .map((it) => it.id)
        .filter(
          (id) =>
            id !== modalPayload.itemId && // exclui o item atual
            typeof id === "string" &&
            !id.startsWith("tmp-"),
        );

      if (allItemIds.length === 0) {
        setMenuChoicesIndex([]);
        return;
      }

      setMenuChoicesIndexLoading(true);
      try {
        const { data, error } = await supabase
          .from("option_groups")
          .select("id, name, item_id, option_choices ( id, name )")
          .in("item_id", allItemIds);

        if (error) throw error;
        if (!mounted) return;

        const flat = (data || []).flatMap((g) =>
          (g.option_choices || []).map((c) => ({
            groupName: (g.name || "").trim().toLowerCase(),
            choiceName: (c.name || "").trim().toLowerCase(),
          })),
        );

        setMenuChoicesIndex(flat);
      } catch (err) {
        console.error("fetch menuChoicesIndex error:", err);
        if (mounted) setMenuChoicesIndex([]);
      } finally {
        if (mounted) setMenuChoicesIndexLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [optionGroupsModalOpen, modalPayload.itemId, categories]);

  const closeModal = () => {
    setSaving(false);
    setAdditionalsCfgDraft(null);
    setAdditionalsCfgOpen(false);
    setCfgGroupIdx(null);
    setOptionGroupsModalOpen(false);
    setModalOpen(false);
    setModalPayload({
      type: null,
      mode: null,
      categoryId: null,
      itemId: null,
      data: {},
    });

    if (history.state?.modal && !closingCrudFromPop.current) {
      ignoreNextPop.current = true;
      history.back();
    }

    closingCrudFromPop.current = false;
  };

  // Fechar modal de grupos de opções
  const closeOptionGroupsModal = () => {
    setOptionGroupsModalOpen(false);
    if (
      history.state?.optionGroupsModal &&
      !closingOptionGroupsFromPop.current
    ) {
      ignoreNextPop.current = true;
      history.back();
    }
    closingOptionGroupsFromPop.current = false;
  };

  // Fechar modal de variação (descarta linhas vazias)
  const closeVariationsModal = () => {
    setVariationsModalOpen(false);
    updateVariations(dropEmptyVariationRows);
    if (history.state?.variationsModal && !closingVariationsFromPop.current) {
      ignoreNextPop.current = true;
      history.back();
    }
    closingVariationsFromPop.current = false;
  };

  // Fechar modal de importação
  const closeImportModal = () => {
    setImportModalOpen(false);
    if (history.state?.importModal && !closingImportFromPop.current) {
      ignoreNextPop.current = true;
      history.back();
    }
    closingImportFromPop.current = false;
  };

  // fechar modal de configuração de adicionais
  const closeAdditionalsCfgModal = () => {
    setAdditionalsCfgOpen(false);
    setAdditionalsCfgDraft(null);
    setCfgGroupIdx(null);
    if (
      history.state?.additionalsCfgModal &&
      !closingAdditionalsCfgFromPop.current
    ) {
      ignoreNextPop.current = true;
      history.back();
    }
    closingAdditionalsCfgFromPop.current = false;
  };

  // util: encontra o primeiro ancestor rolável (ou retorna window)
  function findScrollParent(el) {
    let parent = el.parentElement;
    while (parent) {
      const style = getComputedStyle(parent);
      const overflowY = style.overflowY;
      if (
        (overflowY === "auto" || overflowY === "scroll") &&
        parent.scrollHeight > parent.clientHeight
      ) {
        return parent;
      }
      parent = parent.parentElement;
    }
    return window;
  }

  // função robusta de scroll com offset
  function scrollToCategoryId(id, offset = 15) {
    const el = document.getElementById(id);
    if (!el) return false;

    const scrollable = findScrollParent(el);

    if (scrollable === window) {
      const elementTop = el.getBoundingClientRect().top + window.scrollY;
      const targetY = Math.max(0, elementTop - offset);
      window.scrollTo({ top: targetY, behavior: "smooth" });
    } else {
      const parentRect = scrollable.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      // calcula posição relativa ao scrollable
      const relativeTop = elRect.top - parentRect.top + scrollable.scrollTop;
      const target = Math.max(0, relativeTop - offset);
      scrollable.scrollTo({ top: target, behavior: "smooth" });
    }

    // atualiza hash sem recarregar a página
    try {
      history.replaceState(null, "", `#${id}`);
    } catch (e) {
      // fallback silencioso
    }

    // foco acessível sem scrollear de novo
    try {
      el.setAttribute("tabindex", "-1");
      el.focus({ preventScroll: true });
    } catch (e) {}

    return true;
  }

  // CRUD helpers
  const describeCombo = (combo) => {
    const target =
      combo.scope === "item"
        ? getItemName(combo.item_id)
        : combo.scope === "category"
          ? `Categoria: ${getCategoryName(combo.category_id)}`
          : "Carrinho inteiro";

    const trigger =
      combo.trigger_type === "quantity"
        ? `${combo.trigger_value}+ unidades`
        : `A partir de ${formatCurrency(combo.trigger_value, menu?.currency)}`;

    const discount =
      combo.discount_type === "percentage"
        ? `${combo.discount_value}% de desconto`
        : `${formatCurrency(combo.discount_value, menu?.currency)} de desconto`;

    return { target, trigger, discount };
  };

  const createCategory = async ({ name = "Nova categoria" } = {}) => {
    const catCount = categories?.length ?? 0;
    const categoryLimit = getCategoryLimitByRole(ownerRole);

    if (catCount >= categoryLimit) {
      openCategoriesLimitModal();
      return null;
    }

    if (!menu?.id) return null;

    const newPos =
      (categories?.reduce((max, c) => Math.max(max, c.position ?? -1), -1) ??
        -1) + 1;

    const tempId = uid();
    const temp = { id: tempId, name, position: newPos, menu_items: [] };

    setCategories((prev = []) => [...prev, temp]);

    try {
      const { data, error } = await supabase
        .from("categories")
        .insert({ menu_id: menu.id, name, position: newPos })
        .select()
        .single();

      if (error) throw error;

      setCategories((prev = []) =>
        prev.map((c) =>
          c.id === tempId
            ? { ...data, menu_items: [], position: data.position ?? newPos }
            : c,
        ),
      );

      alert?.("Categoria criada", "success");
      setShowCatIndicator(false);

      requestAnimationFrame(() => {
        scrollToCategoryId(data.id.slice(0, 5), 50);
      });

      return data;
    } catch (err) {
      console.error("createCategory error:", err);
      setCategories((prev = []) => prev.filter((c) => c.id !== tempId));
      alert?.("Erro ao criar categoria", "error");
      return null;
    }
  };

  const deleteCategory = async (categoryId) => {
    const ok = await confirm(
      "Remover categoria? Essa ação removerá os itens também.",
    );
    if (!ok) return;
    const before = categories;
    setCategories((prev = []) => prev.filter((c) => c.id !== categoryId));
    try {
      const { error } = await supabase
        .from("categories")
        .delete()
        .eq("id", categoryId);
      if (error) throw error;
      alert?.("Categoria removida", "success");
      return true;
    } catch (err) {
      console.error("deleteCategory error:", err);
      setCategories(before);
      alert?.("Erro ao remover categoria", "error");
      return false;
    }
  };

  // -------------------------------------------------------
  // createItem atualizado para suportar image_url
  const createItem = async (
    categoryId,
    {
      name = "Novo item",
      price = "",
      promo_price = null,
      variations = null,
      description = "",
      image_url = "",
      thumb_url = "",
    } = {},
  ) => {
    const safeCategories = Array.isArray(categories) ? categories : [];
    const totalItems = safeCategories.reduce(
      (sum, c) => sum + (c.menu_items?.length || 0),
      0,
    );

    const itemLimit = getItemLimitByRole(ownerRole);

    if (totalItems >= itemLimit) {
      openItemsLimitModal();
      return null;
    }

    const targetCat = safeCategories.find((c) => c.id === categoryId);
    if (!targetCat) {
      alert?.("Categoria não encontrada.", "error");
      return null;
    }

    const newPos =
      (targetCat.menu_items || []).reduce(
        (max, it) => Math.max(max, it.position ?? -1),
        -1,
      ) + 1;

    const tempId = uid();

    const tempItem = {
      id: tempId,
      category_id: categoryId,
      name,
      price,
      promo_price,
      variations,
      description,
      image_url,
      thumb_url,
      position: newPos,
      visible: true,
      starred: false,
    };

    setCategories((prev = []) =>
      (Array.isArray(prev) ? prev : []).map((c) =>
        c.id === categoryId
          ? { ...c, menu_items: [...(c.menu_items || []), tempItem] }
          : c,
      ),
    );

    try {
      const { data, error } = await supabase
        .from("menu_items")
        .insert({
          category_id: categoryId,
          name,
          price,
          promo_price,
          variations,
          description,
          image_url,
          thumb_url,
          position: newPos,
        })
        .select()
        .single();

      if (error) throw error;

      setCategories((prev = []) =>
        (Array.isArray(prev) ? prev : []).map((c) =>
          c.id === categoryId
            ? {
                ...c,
                menu_items: (c.menu_items || []).map((it) =>
                  it.id === tempId
                    ? { ...data, position: data.position ?? newPos }
                    : it,
                ),
              }
            : c,
        ),
      );

      alert?.("Item criado", "success");
      return data;
    } catch (err) {
      console.error("createItem error:", err);

      setCategories((prev = []) =>
        (Array.isArray(prev) ? prev : []).map((c) =>
          c.id === categoryId
            ? {
                ...c,
                menu_items: (c.menu_items || []).filter(
                  (it) => it.id !== tempId,
                ),
              }
            : c,
        ),
      );

      alert?.("Erro ao criar item", "error");
      return null;
    }
  };

  const updateItem = async (itemId, patch) => {
    const safeCategories = Array.isArray(categories) ? categories : [];
    const totalItems = safeCategories.reduce(
      (sum, c) => sum + (c.menu_items?.length || 0),
      0,
    );

    const itemLimit = getItemLimitByRole(ownerRole);

    if (totalItems > itemLimit) {
      openItemsLimitModal();
      return null;
    }

    const before = categories;

    setCategories((prev = []) =>
      prev.map((c) => ({
        ...c,
        menu_items: (c.menu_items || []).map((it) =>
          it.id === itemId ? { ...it, ...patch } : it,
        ),
      })),
    );

    try {
      const { data, error } = await supabase
        .from("menu_items")
        .update(patch)
        .eq("id", itemId)
        .select()
        .single();

      if (error) throw error;

      setCategories((prev = []) =>
        prev.map((c) => ({
          ...c,
          menu_items: (c.menu_items || []).map((it) =>
            it.id === itemId ? { ...it, ...data } : it,
          ),
        })),
      );

      alert?.("Item atualizado", "success");
      return data;
    } catch (err) {
      console.error("updateItem error:", err);
      setCategories(before);
      alert?.("Erro ao atualizar item", "error");
      return null;
    }
  };

  const deleteItem = async (categoryId, itemId) => {
    const ok = await confirm("Remover item?");
    if (!ok) return;
    const before = categories;
    const itemToDelete = categories
      .find((c) => c.id === categoryId)
      ?.menu_items?.find((it) => it.id === itemId);

    setCategories((prev = []) =>
      prev.map((c) =>
        c.id === categoryId
          ? {
              ...c,
              menu_items: (c.menu_items || []).filter((it) => it.id !== itemId),
            }
          : c,
      ),
    );

    try {
      const { error } = await supabase
        .from("menu_items")
        .delete()
        .eq("id", itemId);
      if (error) throw error;

      // só depois do banco: remove a imagem do bucket se nenhum outro item usa
      await removeUnusedImages([itemToDelete?.image_url, itemToDelete?.thumb_url]);

      alert?.("Item removido", "success");
      return true;
    } catch (err) {
      console.error("deleteItem error:", err);
      setCategories(before);
      alert?.("Erro ao remover item", "error");
      return false;
    }
  };

  const duplicateItem = async (categoryId, item) => {
    const safeCategories = Array.isArray(categories) ? categories : [];
    const totalItems = safeCategories.reduce(
      (sum, c) => sum + (c.menu_items?.length || 0),
      0,
    );
    const itemLimit = getItemLimitByRole(ownerRole);

    if (totalItems >= itemLimit) {
      openItemsLimitModal();
      return null;
    }

    const targetCat = safeCategories.find((c) => c.id === categoryId);
    const existingNames = (targetCat?.menu_items || []).map((it) => it.name);

    const newName = buildCopyName(item.name, existingNames);

    const newItem = await createItem(categoryId, {
      name: newName,
      price: item.price,
      promo_price: item.promo_price,
      variations: item.variations ?? null,
      description: item.description,
      image_url: item.image_url,
      thumb_url: item.thumb_url,
    });

    if (!newItem?.id) return null;

    // busca os option_groups do item original e duplica também
    try {
      const { data: groups, error } = await supabase
        .from("option_groups")
        .select(
          `id, name, min_choices, max_choices, allow_qty, position,
               option_choices ( id, name, price, hidden, position )`,
        )
        .eq("item_id", item.id)
        .order("position", { ascending: true });

      if (error) throw error;

      if (groups?.length > 0) {
        const clonedGroups = groups.map((g) => ({
          id: `tmp-${uid()}`,
          name: g.name,
          min_choices: g.min_choices,
          max_choices: g.max_choices,
          allow_qty: !!g.allow_qty,
          option_choices: (g.option_choices || []).map((c) => ({
            id: `tmp-${uid()}`,
            name: c.name,
            price: c.price,
            hidden: c.hidden,
          })),
        }));

        await saveOptionGroups(newItem.id, clonedGroups);

        // atualiza o estado local pra refletir os grupos duplicados sem precisar refetch
        setCategories((prev = []) =>
          prev.map((c) =>
            c.id === categoryId
              ? {
                  ...c,
                  menu_items: (c.menu_items || []).map((it) =>
                    it.id === newItem.id ? { ...it } : it,
                  ),
                }
              : c,
          ),
        );
      }
    } catch (err) {
      console.error("Erro ao duplicar grupos de opções:", err);
    }

    alert?.("Item duplicado", "success");
    return newItem;
  };

  const toggleItemVisibility = async (itemId, currentVisible) => {
    let newVisible = !currentVisible;

    if (currentVisible === null) {
      newVisible = true; // se null, muda pra true
    }

    // Atualiza otimisticamente o estado local
    setCategories((prev = []) =>
      prev.map((c) => ({
        ...c,
        menu_items: (c.menu_items || []).map((it) =>
          it.id === itemId ? { ...it, visible: newVisible } : it,
        ),
      })),
    );

    try {
      const { data, error } = await supabase
        .from("menu_items")
        .update({ visible: newVisible })
        .eq("id", itemId)
        .select()
        .single();

      if (error) throw error;

      // Garante sincronização com o retorno do Supabase
      setCategories((prev = []) =>
        prev.map((c) => ({
          ...c,
          menu_items: (c.menu_items || []).map((it) =>
            it.id === itemId ? { ...it, ...data } : it,
          ),
        })),
      );

      alert?.(newVisible ? "Item visível no menu" : "Item ocultado", "success");
    } catch (err) {
      console.error("toggleItemVisibility error:", err);
      alert?.("Erro ao alterar visibilidade do item", "error");

      // Reverte se deu erro
      setCategories((prev = []) =>
        prev.map((c) => ({
          ...c,
          menu_items: (c.menu_items || []).map((it) =>
            it.id === itemId ? { ...it, visible: currentVisible } : it,
          ),
        })),
      );
    }
  };

  const categoryHasVisibleItems = (cat) =>
    (cat.menu_items || []).some((it) => it.visible !== false);

  const toggleCategoryVisibility = async (categoryId, makeVisible) => {
    const cat = categories.find((c) => c.id === categoryId);
    if (!cat || (cat.menu_items || []).length === 0) return;

    const itemIds = (cat.menu_items || [])
      .map((it) => it.id)
      .filter((id) => typeof id === "string" && !id.startsWith("tmp-"));

    if (itemIds.length === 0) return;

    const before = categories;

    // Atualização otimista
    setCategories((prev = []) =>
      prev.map((c) =>
        c.id === categoryId
          ? {
              ...c,
              menu_items: (c.menu_items || []).map((it) => ({
                ...it,
                visible: makeVisible,
              })),
            }
          : c,
      ),
    );

    try {
      const { error } = await supabase
        .from("menu_items")
        .update({ visible: makeVisible })
        .in("id", itemIds);

      if (error) throw error;

      alert?.(
        makeVisible
          ? "Todos os itens foram exibidos"
          : "Todos os itens foram ocultados",
        "success",
      );
    } catch (err) {
      console.error("toggleCategoryVisibility error:", err);
      setCategories(before);
      alert?.("Erro ao alterar visibilidade dos itens", "error");
    }
  };

  const openCombosModal = () => setCombosModalOpen(true);
  const closeCombosModal = () => setCombosModalOpen(false);

  const openComboForm = (combo = null) => {
    setComboDraft(
      combo
        ? {
            ...combo,
            trigger_value: String(combo.trigger_value),
            discount_value: String(combo.discount_value),
          }
        : {
            id: null,
            scope: "item",
            item_id: "",
            category_id: "",
            trigger_type: "quantity",
            trigger_value: "6",
            discount_type: "percentage",
            discount_value: "",
          },
    );
    setComboFormOpen(true);
  };

  const saveCombo = async () => {
    const { scope, trigger_type } = comboDraft;

    if (scope === "item" && !comboDraft.item_id)
      return alert?.("Selecione um item.", "error");
    if (scope === "category" && !comboDraft.category_id)
      return alert?.("Selecione uma categoria.", "error");

    const triggerVal = parseFloat(
      String(comboDraft.trigger_value).replace(",", "."),
    );
    if (isNaN(triggerVal) || triggerVal <= 0) {
      return alert?.(
        trigger_type === "quantity"
          ? "Informe uma quantidade válida."
          : "Informe um valor mínimo válido.",
        "error",
      );
    }
    if (trigger_type === "quantity" && triggerVal < 2) {
      return alert?.("A quantidade mínima deve ser 2 ou mais.", "error");
    }

    const discountVal = parseFloat(
      String(comboDraft.discount_value).replace(",", "."),
    );
    if (isNaN(discountVal) || discountVal <= 0)
      return alert?.("Informe um valor de desconto válido.", "error");
    if (comboDraft.discount_type === "percentage" && discountVal > 100) {
      return alert?.("Desconto percentual não pode passar de 100%.", "error");
    }

    // fora do Plus dá pra montar o combo, mas só salva assinando
    if (!hasPlusPermissions) {
      setPlanModalFeature("combos");
      setPlanModalOpen(true);
      return;
    }

    const payload = {
      menu_id: menu.id,
      scope,
      item_id: scope === "item" ? comboDraft.item_id : null,
      category_id: scope === "category" ? comboDraft.category_id : null,
      trigger_type,
      trigger_value: triggerVal,
      discount_type: comboDraft.discount_type,
      discount_value: discountVal,
    };

    try {
      if (comboDraft.id) {
        const { data, error } = await supabase
          .from("combos")
          .update(payload)
          .eq("id", comboDraft.id)
          .select()
          .single();
        if (error) throw error;
        setCombos((prev) => prev.map((c) => (c.id === data.id ? data : c)));
      } else {
        const { data, error } = await supabase
          .from("combos")
          .insert(payload)
          .select()
          .single();
        if (error) throw error;
        setCombos((prev) => [...(prev || []), data]);
      }
      alert?.("Combo salvo", "success");
      setComboFormOpen(false);
      setComboDraft(null);
    } catch (err) {
      console.error("saveCombo error:", err);
      alert?.("Erro ao salvar combo", "error");
    }
  };

  const deleteCombo = async (comboId) => {
    const ok = await confirm("Remover este combo?");
    if (!ok) return;
    const before = combos;
    setCombos((prev) => prev.filter((c) => c.id !== comboId));
    try {
      const { error } = await supabase
        .from("combos")
        .delete()
        .eq("id", comboId);
      if (error) throw error;
      alert?.("Combo removido", "success");
    } catch (err) {
      console.error("deleteCombo error:", err);
      setCombos(before);
      alert?.("Erro ao remover combo", "error");
    }
  };

  // ---------- modal helpers ----------
  const openCategoryModal = (mode = "create", category = null) => {
    setModalPayload({
      type: "category",
      mode,
      categoryId: category?.id ?? null,
      itemId: null,
      data: {
        name: category?.name ?? "Nova categoria",
      },
    });
    setModalOpen(true);
  };

  const fetchItemGroups = async (itemId) => {
    const { data: groups, error } = await supabase
      .from("option_groups")
      .select(
        `id, name, min_choices, max_choices, allow_qty, position,
             option_choices ( id, name, price, hidden, position )`,
      )
      .eq("item_id", itemId)
      .order("position", { ascending: true });
    if (error) throw error;
    // garante que choices vêm ordenadas por position
    return (groups || []).map((g) => ({
      ...g,
      option_choices: [...(g.option_choices || [])].sort(
        (a, b) => a.position - b.position,
      ),
    }));
  };

  // valida e normaliza grupos; null (com alerta) se inválido
  const normalizeOptionGroups = (groups) => {
    const out = [];
    for (let gi = 0; gi < groups.length; gi++) {
      const g = groups[gi];
      if (!String(g.name || "").trim()) {
        alert?.(`O nome do grupo #${gi + 1} não pode ficar vazio.`, "error");
        return null;
      }
      const minC = Number(g.min_choices ?? 0);
      const maxC = Number(g.max_choices ?? 0);
      if (minC > 0 && maxC > 0 && minC > maxC) {
        alert?.(
          `No grupo "${g.name}": mínimo não pode ser maior que o máximo.`,
          "error",
        );
        return null;
      }
      const choices = [];
      for (const [ci, c] of (g.option_choices || []).entries()) {
        if (!String(c.name || "").trim()) {
          alert?.(
            `No grupo "${g.name}", opção #${ci + 1}: nome não pode ficar vazio.`,
            "error",
          );
          return null;
        }
        const p = parseFloat(String(c.price).replace(",", "."));
        choices.push({
          ...c,
          name: String(c.name).trim(),
          price: isNaN(p) ? 0 : p,
        });
      }
      out.push({
        ...g,
        min_choices: minC,
        max_choices: maxC,
        option_choices: choices,
      });
    }
    return out;
  };

  // valida variação; null se inválida, { variations: null } se não tem
  const normalizeVariations = (v, quiet = false) => {
    const opts = v?.options || [];
    if (opts.length === 0) return { variations: null };
    if (!String(v.name || "").trim()) {
      if (!quiet) alert?.("Dê um nome para a variação (ex: Tamanho).", "error");
      return null;
    }
    const options = [];
    for (let i = 0; i < opts.length; i++) {
      const name = String(opts[i].name || "").trim();
      const price = parseFloat(String(opts[i].price).replace(",", "."));
      if (!name || isNaN(price)) {
        if (!quiet)
          alert?.(`Variação #${i + 1}: preencha nome e preço.`, "error");
        return null;
      }
      options.push({ name, price });
    }
    return {
      variations: { name: v.name.trim(), options },
      price: Math.min(...options.map((o) => o.price)),
    };
  };

  const dropEmptyVariationRows = (v) => {
    if (!v) return null;
    const options = (v.options || []).filter(
      (o) => String(o.name).trim() || String(o.price).trim(),
    );
    return options.length ? { ...v, options } : null;
  };

  // Item já existente: ações com confirmar/excluir vão direto pro banco.
  // Item novo: fica tudo local até o "Salvar" do item.
  const isPersistedItem = () =>
    modalPayload.mode === "edit" && !!modalPayload.itemId;

  const persistOptionGroups = async (groups) => {
    if (!isPersistedItem()) return true;
    const itemId = modalPayload.itemId;
    const normalized = normalizeOptionGroups(groups);
    if (!normalized) return false;
    try {
      await saveOptionGroups(itemId, normalized);
      const fresh = await fetchItemGroups(itemId);
      setModalPayload((p) =>
        p.itemId === itemId
          ? { ...p, data: { ...p.data, option_groups: fresh } }
          : p,
      );
      alert?.("Grupos de opções salvos", "success");
      return true;
    } catch (err) {
      console.error("persistOptionGroups error:", err);
      alert?.("Erro ao salvar grupos de opções", "error");
      return false;
    }
  };

  const persistVariations = async (v, quiet = false) => {
    if (!isPersistedItem()) return true;
    const itemId = modalPayload.itemId;
    const n = normalizeVariations(v, quiet);
    if (!n) return false;
    const patch = n.variations
      ? { variations: n.variations, price: n.price, promo_price: null }
      : { variations: null };
    if (!(await updateItem(itemId, patch))) return false;
    setModalPayload((p) =>
      p.itemId === itemId
        ? {
            ...p,
            data: {
              ...p.data,
              variations: n.variations,
              ...(n.variations ? { price: n.price, promo_price: "" } : {}),
            },
          }
        : p,
    );
    return true;
  };

  const openItemModal = async (
    mode = "create",
    categoryId = null,
    item = null,
  ) => {
    let optionGroups = [];

    if (mode === "edit" && item?.id) {
      try {
        optionGroups = await fetchItemGroups(item.id);
      } catch (err) {
        console.error("Erro ao buscar option_groups:", err);
        alert?.("Erro ao carregar grupos de opções", "error");
      }
    }

    setModalPayload({
      type: "item",
      mode,
      categoryId,
      itemId: item?.id ?? null,
      data: {
        name: item?.name ?? "Novo item",
        price: item?.price ?? "",
        promo_price: item?.promo_price ?? "",
        variations: item?.variations ?? null,
        description: item?.description ?? "",
        image_url: item?.image_url ?? "",
        thumb_url: item?.thumb_url ?? "",
        option_groups: optionGroups,
      },
    });
    setAdditionalsCfgOpen(false);
    setAdditionalsCfgDraft(null);
    setCfgGroupIdx(null);
    setModalOpen(true);
  };

  const updateVariations = (fn) =>
    setModalPayload((p) => ({
      ...p,
      data: {
        ...p.data,
        variations: fn(p.data.variations || { name: "", options: [] }),
      },
    }));

  const openSortModal = () => {
    const ordering = JSON.parse(JSON.stringify(categories || []));
    const collapsedMap = {};
    ordering.forEach((c) => {
      collapsedMap[c.id] = false;
    });
    setSortCollapsed(collapsedMap);
    setModalPayload({
      type: "sort",
      mode: "sort",
      data: { ordering },
    });
    setModalOpen(true);
    setTimeout(() => setModalPayload((p) => ({ ...p })), 10);
  };

  const persistCategoryItemsOrder = async (categoryId, orderedItems) => {
    const updates = orderedItems.map((it, index) =>
      supabase
        .from("menu_items")
        .update({ position: index, category_id: categoryId })
        .eq("id", it.id),
    );

    const results = await Promise.all(updates);
    const errored = results.find((r) => r?.error);

    if (errored) {
      throw errored.error || new Error("Erro ao salvar ordenação.");
    }
  };

  const findDraggedItem = (cats, id) =>
    (cats || []).flatMap((c) => c.menu_items || []).find((it) => it.id === id) ??
    null;

  const handleItemDragStart = ({ active }) => {
    dragBeforeRef.current = categories;
    setDraggingItem(findDraggedItem(categories, active.id));
  };

  const handleItemDragOver = ({ active, over }) => {
    if (!over || crossMoveLockRef.current) return;
    const next = moveItemAcrossCats(categories, active.id, over.id);
    if (next === categories) return;
    lockCrossMove();
    setCategories(next);
  };

  const handleItemDragCancel = () => {
    setDraggingItem(null);
    if (dragBeforeRef.current) setCategories(dragBeforeRef.current);
  };

  const handleItemsDragEnd = async ({ active, over }) => {
    setDraggingItem(null);
    const before = dragBeforeRef.current;
    if (!before) return;

    const next = reorderItemInCat(categories, active.id, over?.id);
    setCategories(next);

    const fromId = findItemCatId(before, active.id);
    const toId = findItemCatId(next, active.id);
    const ids = (cats, id) =>
      (cats.find((c) => c.id === id)?.menu_items || [])
        .map((it) => it.id)
        .join();
    if (fromId === toId && ids(before, fromId) === ids(next, toId)) return;

    try {
      // salva a categoria de destino e, se mudou, a de origem
      for (const catId of new Set([toId, fromId])) {
        const cat = next.find((c) => c.id === catId);
        if (cat) await persistCategoryItemsOrder(catId, cat.menu_items || []);
      }
    } catch (err) {
      console.error("Erro ao salvar ordem dos itens:", err);
      setCategories(before);
      alert?.("Erro ao salvar a nova ordem dos itens.", "error");
    }
  };

  // ---------- drag no modal de ordenação (categorias e itens) ----------
  const setOrdering = (fn) =>
    setModalPayload((p) => ({
      ...p,
      data: { ...p.data, ordering: fn(p.data?.ordering ?? []) },
    }));

  const isSortCat = (id) => String(id).startsWith(SORT_CAT);

  // categoria só colide com categoria; item só com item/categoria vazia
  const sortCollision = (args) =>
    closestCenter({
      ...args,
      droppableContainers: args.droppableContainers.filter(
        (c) => isSortCat(c.id) === isSortCat(args.active.id),
      ),
    });

  const handleSortDragStart = ({ active }) => {
    if (isSortCat(active.id)) return;
    setDraggingItem(
      findDraggedItem(modalPayload.data?.ordering, active.id),
    );
  };

  const handleSortDragOver = ({ active, over }) => {
    if (!over || isSortCat(active.id) || crossMoveLockRef.current) return;
    const ordering = modalPayload.data?.ordering ?? [];
    const next = moveItemAcrossCats(ordering, active.id, over.id);
    if (next === ordering) return;
    lockCrossMove();
    setOrdering(() => next);
  };

  const handleSortDragEnd = ({ active, over }) => {
    setDraggingItem(null);
    if (!over) return;
    if (isSortCat(active.id)) {
      setOrdering((o) => {
        const from = o.findIndex((c) => SORT_CAT + c.id === active.id);
        const to = o.findIndex((c) => SORT_CAT + c.id === over.id);
        return from === -1 || to === -1 ? o : arrayMove(o, from, to);
      });
      return;
    }
    setOrdering((o) => reorderItemInCat(o, active.id, over.id));
  };

  const toggleCollapse = (catId) => {
    setSortCollapsed((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  // ---------- handleModalSave (reaproveitado para sort) ----------
  const handleModalSave = async () => {
    setSaving(true);

    const type = modalPayload.type;

    // --- Caso: salvar ordenação (sort) ---
    if (type === "sort") {
      const ordering = modalPayload.data?.ordering ?? [];

      // otimistic update local
      setCategories(ordering);

      // monta promessas de update
      const categoryUpdates = ordering.map((cat, idx) => {
        // pula temporários
        if (typeof cat.id === "string" && cat.id.startsWith("tmp-"))
          return Promise.resolve(null);
        // atualiza position
        return supabase
          .from("categories")
          .update({ position: idx })
          .eq("id", cat.id);
      });

      const itemUpdates = [];
      ordering.forEach((cat, catIdx) => {
        (cat.menu_items || []).forEach((it, itemIdx) => {
          if (typeof it.id === "string" && it.id.startsWith("tmp-")) return;
          // atualiza position e category_id (caso o item tenha sido movido entre categorias no futuro)
          itemUpdates.push(
            supabase
              .from("menu_items")
              .update({ position: itemIdx, category_id: cat.id })
              .eq("id", it.id),
          );
        });
      });

      try {
        // executa em paralelo
        const results = await Promise.all([...categoryUpdates, ...itemUpdates]);
        const errored = results.find((r) => r && r.error);
        if (errored) {
          console.error("Erro ao salvar ordenação:", errored);
          alert?.(
            "Algumas posições podem não ter sido salvas. Veja o console.",
            "error",
          );
        } else {
          alert?.("Ordenação salva", "success");
        }
      } catch (err) {
        console.error("save order error:", err);
        alert?.("Erro ao salvar ordenação (ver console)", "error");
      } finally {
        // fecha modal e limpa payload
        closeModal();
      }

      return; // retorna cedo — restante do handler é para category/item
    }

    // --- Caso: criar/editar category/item (fluxo original) ---
    const { type: t, mode, categoryId, itemId, data } = modalPayload;

    if (t === "category") {
      if (!data.name.trim()) {
        alert?.("O nome da categoria não pode estar vazio.", "error");
        setSaving(false);
        return;
      }
    } else if (t === "item") {
      if (!data.name.trim()) {
        alert?.("O nome do item não pode estar vazio.", "error");
        setSaving(false);
        return;
      }

      // variação: preço do item vira o da opção mais barata ("a partir de")
      const v = normalizeVariations(data.variations);
      if (!v) {
        setSaving(false);
        return;
      }
      data.variations = v.variations;
      if (v.variations) {
        data.price = v.price;
        data.promo_price = "";
      }

      const priceNum = parseFloat(String(data.price).replace(",", "."));
      if (isNaN(priceNum)) {
        alert?.("O preço deve ser um número válido.", "error");
        setSaving(false);
        return;
      }
      data.price = priceNum;

      let promoNum = null;
      if (String(data.promo_price ?? "").trim() !== "") {
        promoNum = parseFloat(String(data.promo_price).replace(",", "."));
        if (isNaN(promoNum)) {
          alert?.("O preço promocional deve ser um número válido.", "error");
          return;
        }
        if (promoNum >= priceNum) {
          alert?.(
            "O preço promocional precisa ser menor que o preço normal.",
            "error",
          );
          return;
        }
      }
      // fora do Plus dá pra preencher a promoção, mas só salva assinando (limpar ou manter a antiga pode)
      const savedPromo = categories
        ?.flatMap((c) => c.menu_items || [])
        .find((it) => it.id === itemId)?.promo_price;
      if (
        !canShowPromoPrice &&
        promoNum !== null &&
        promoNum !== (savedPromo != null ? Number(savedPromo) : null)
      ) {
        setPlanModalFeature("promo_price");
        setPlanModalOpen(true);
        setSaving(false);
        return;
      }
      data.promo_price = promoNum;

      const groups = normalizeOptionGroups(data.option_groups || []);
      if (!groups) {
        setSaving(false);
        return;
      }
      data.option_groups = groups;
    }

    const updateCategory = async (categoryId, patch) => {
      const before = categories;
      setCategories((prev = []) =>
        prev.map((c) => (c.id === categoryId ? { ...c, ...patch } : c)),
      );

      try {
        const { data, error } = await supabase
          .from("categories")
          .update(patch)
          .eq("id", categoryId)
          .select()
          .single();
        if (error) throw error;

        setCategories((prev = []) =>
          prev.map((c) => (c.id === categoryId ? { ...c, ...data } : c)),
        );
        alert?.("Categoria atualizada", "success");
        return data;
      } catch (err) {
        console.error("updateCategory error:", err);
        setCategories(before);
        alert?.("Erro ao atualizar categoria", "error");
        return null;
      }
    };

    if (t === "category") {
      if (mode === "create") {
        await createCategory({ name: data.name });
      } else if (mode === "edit" && categoryId) {
        await updateCategory(categoryId, { name: data.name });
      }
    } else if (t === "item") {
      if (mode === "create") {
        const newItem = await createItem(categoryId, {
          name: data.name,
          price: data.price,
          promo_price: data.promo_price,
          variations: data.variations,
          description: data.description,
          image_url: data.image_url ?? "",
          thumb_url: data.thumb_url ?? "",
        });
        if (newItem?.id && data.option_groups?.length > 0) {
          await saveOptionGroups(newItem.id, data.option_groups);
        }
      } else if (mode === "edit" && itemId) {
        const oldItem = categories
          .flatMap((c) => c.menu_items || [])
          .find((it) => it.id === itemId);
        const saved = await updateItem(itemId, {
          name: data.name,
          price: data.price,
          promo_price: data.promo_price,
          variations: data.variations,
          description: data.description,
          image_url: data.image_url ?? "",
          thumb_url: data.thumb_url ?? "",
        });
        if (saved && oldItem?.image_url !== saved.image_url) {
          await removeUnusedImages([oldItem?.image_url, oldItem?.thumb_url]);
        }
        await saveOptionGroups(itemId, data.option_groups ?? []);
      }
    }

    closeModal();
  };

  const highlightItem = () => {
    if (canHighlightItems) {
      if (!modalPayload.itemId) {
        alert("Salve o item antes de destacar", "error");
        return;
      }

      const item = categories
        .flatMap((c) => c.menu_items || [])
        .find((it) => it.id === modalPayload.itemId);

      if (!item.image_url) {
        alert("Você só pode destacar itens com imagem.", "error");
        return;
      }

      toggleItemStarred(item.id, item.starred);
    } else {
      if (!planModalOpen) {
        setPlanModalFeature("highlight_items");
        setPlanModalOpen(true);
      }
    }
  };

  const toggleItemStarred = async (itemId, currentStarred) => {
    const newStarred = !currentStarred;

    // optimistic update
    setCategories((prev) =>
      prev.map((c) => ({
        ...c,
        menu_items: c.menu_items.map((it) =>
          it.id === itemId ? { ...it, starred: newStarred } : it,
        ),
      })),
    );

    try {
      const { data, error } = await supabase
        .from("menu_items")
        .update({ starred: newStarred })
        .eq("id", itemId)
        .select()
        .single();

      if (error) throw error;

      setCategories((prev) =>
        prev.map((c) => ({
          ...c,
          menu_items: c.menu_items.map((it) =>
            it.id === itemId ? { ...it, ...data } : it,
          ),
        })),
      );

      alert?.(
        newStarred ? "Item destacado no seu menu!" : "Destaque removido",
        "success",
      );
    } catch (err) {
      console.error(err);
      alert("Erro ao destacar item", "error");
    }
  };

  // ---------- option groups ----------
  const saveOptionGroups = async (itemId, groups) => {
    // 1. Busca grupos existentes para saber quais deletar
    const { data: existing } = await supabase
      .from("option_groups")
      .select("id")
      .eq("item_id", itemId);

    const existingIds = new Set((existing || []).map((g) => g.id));
    const incomingIds = new Set(
      groups.filter((g) => g.id && !g.id.startsWith("tmp-")).map((g) => g.id),
    );

    // Ids que não vieram mais → deletar (cascade apaga as choices)
    const toDelete = [...existingIds].filter((id) => !incomingIds.has(id));
    if (toDelete.length > 0) {
      await supabase.from("option_groups").delete().in("id", toDelete);
    }

    for (let gi = 0; gi < groups.length; gi++) {
      const g = groups[gi];
      const isNew = !g.id || g.id.startsWith("tmp-");

      let groupId;

      if (isNew) {
        const { data: inserted, error } = await supabase
          .from("option_groups")
          .insert({
            item_id: itemId,
            name: g.name,
            min_choices: g.min_choices ?? 0,
            max_choices: g.max_choices ?? 0,
            allow_qty: !!g.allow_qty,
            position: gi,
          })
          .select("id")
          .single();

        if (error) {
          console.error("Erro ao inserir grupo:", error);
          continue;
        }
        groupId = inserted.id;
      } else {
        await supabase
          .from("option_groups")
          .update({
            name: g.name,
            min_choices: g.min_choices ?? 0,
            max_choices: g.max_choices ?? 0,
            allow_qty: !!g.allow_qty,
            position: gi,
          })
          .eq("id", g.id);
        groupId = g.id;
      }

      // Choices
      const choices = Array.isArray(g.option_choices) ? g.option_choices : [];
      const { data: existingChoices } = await supabase
        .from("option_choices")
        .select("id")
        .eq("group_id", groupId);

      const existingChoiceIds = new Set(
        (existingChoices || []).map((c) => c.id),
      );
      const incomingChoiceIds = new Set(
        choices
          .filter((c) => c.id && !c.id.startsWith("tmp-"))
          .map((c) => c.id),
      );

      const choicesToDelete = [...existingChoiceIds].filter(
        (id) => !incomingChoiceIds.has(id),
      );
      if (choicesToDelete.length > 0) {
        await supabase
          .from("option_choices")
          .delete()
          .in("id", choicesToDelete);
      }

      for (let ci = 0; ci < choices.length; ci++) {
        const c = choices[ci];
        const isNewChoice = !c.id || c.id.startsWith("tmp-");

        if (isNewChoice) {
          await supabase.from("option_choices").insert({
            group_id: groupId,
            name: c.name,
            price: c.price,
            hidden: !!c.hidden,
            position: ci,
          });
        } else {
          await supabase
            .from("option_choices")
            .update({
              name: c.name,
              price: c.price,
              hidden: !!c.hidden,
              position: ci,
            })
            .eq("id", c.id);
        }
      }
    }
  };

  // Reordena grupos (gi undefined) ou opções do grupo gi; a position é salva pelo índice em saveOptionGroups
  const handleOptionDragEnd = (gi, { active, over }) => {
    if (!over || active.id === over.id) return;
    setModalPayload((p) => {
      const groups = [...(p.data.option_groups || [])];
      const list = gi === undefined ? groups : groups[gi].option_choices || [];
      const from = list.findIndex((x) => x.id === active.id);
      const to = list.findIndex((x) => x.id === over.id);
      if (from < 0 || to < 0) return p;
      if (gi === undefined)
        return {
          ...p,
          data: { ...p.data, option_groups: arrayMove(groups, from, to) },
        };
      groups[gi] = { ...groups[gi], option_choices: arrayMove(list, from, to) };
      return { ...p, data: { ...p.data, option_groups: groups } };
    });
  };

  // Oculta/exibe uma opção neste item específico, direto no banco (sem precisar confirmar os modais)
  const toggleChoiceHiddenNow = async (gi, ci) => {
    const group = modalPayload.data.option_groups?.[gi];
    const choice = group?.option_choices?.[ci];
    if (!group || !choice) return;

    const newHidden = !choice.hidden;

    // Atualização otimista local
    setModalPayload((p) => {
      const groups = [...(p.data.option_groups || [])];
      const choices = [...(groups[gi].option_choices || [])];
      choices[ci] = { ...choices[ci], hidden: newHidden };
      groups[gi] = { ...groups[gi], option_choices: choices };
      return { ...p, data: { ...p.data, option_groups: groups } };
    });

    // Se a opção ainda não existe no banco (é temporária), não há o que persistir agora;
    // ela será criada já com o "hidden" correto quando o item for salvo.
    if (!choice.id || choice.id.startsWith("tmp-")) return;

    try {
      const { error } = await supabase
        .from("option_choices")
        .update({ hidden: newHidden })
        .eq("id", choice.id);
      if (error) throw error;
      alert?.(
        newHidden ? "Opção ocultada neste item" : "Opção exibida neste item",
        "success",
      );
    } catch (err) {
      console.error("toggleChoiceHiddenNow error:", err);
      alert?.("Erro ao alterar visibilidade da opção", "error");

      // reverte
      setModalPayload((p) => {
        const groups = [...(p.data.option_groups || [])];
        const choices = [...(groups[gi].option_choices || [])];
        choices[ci] = { ...choices[ci], hidden: choice.hidden };
        groups[gi] = { ...groups[gi], option_choices: choices };
        return { ...p, data: { ...p.data, option_groups: groups } };
      });
    }
  };

  // Função que sincroniza no banco (grupo + opção com mesmo nome, em outros itens)
  const syncChoiceVisibilityAcrossMenu = async (
    groupName,
    choiceName,
    hidden,
  ) => {
    const actionLabel = hidden ? "Ocultar" : "Exibir";
    const ok = await confirm(
      `${actionLabel} a opção "${choiceName}" do grupo "${groupName}" em todos os itens do cardápio que a possuem?`,
      { tone: "confirm" },
    );
    if (!ok) return;

    try {
      const allItemIds = categories
        .flatMap((c) => c.menu_items || [])
        .map((it) => it.id)
        .filter((id) => typeof id === "string" && !id.startsWith("tmp-"));

      if (allItemIds.length === 0) return;

      // compara nomes como o hasMatchElsewhere (trim + minúsculas); ilike não
      // ignorava espaço no fim do nome salvo no banco ("Refri grátis ")
      const gN = groupName.trim().toLowerCase();
      const cN = choiceName.trim().toLowerCase();

      // encontra os grupos com esse nome (em qualquer item, exceto tmp)
      const { data: groups, error: gErr } = await supabase
        .from("option_groups")
        .select("id, name, option_choices ( id, name )")
        .in("item_id", allItemIds);

      if (gErr) throw gErr;

      const choiceIds = (groups || [])
        .filter((g) => (g.name || "").trim().toLowerCase() === gN)
        .flatMap((g) => g.option_choices || [])
        .filter((c) => (c.name || "").trim().toLowerCase() === cN)
        .map((c) => c.id);

      if (choiceIds.length === 0) {
        alert?.("Nenhum outro grupo com esse nome foi encontrado.", "error");
        return;
      }

      const { error } = await supabase
        .from("option_choices")
        .update({ hidden })
        .in("id", choiceIds);

      if (error) throw error;

      // --- atualiza localmente as choices do item atual que batem no nome ---
      // (sem isso, a opacidade só refletiria após reload, já que o banco
      // muda o item aberto também mas o modalPayload não é resincronizado)

      setModalPayload((p) => {
        const groups = (p.data.option_groups || []).map((g) => {
          if ((g.name || "").trim().toLowerCase() !== gN) return g;
          return {
            ...g,
            option_choices: (g.option_choices || []).map((c) =>
              (c.name || "").trim().toLowerCase() === cN ? { ...c, hidden } : c,
            ),
          };
        });
        return { ...p, data: { ...p.data, option_groups: groups } };
      });

      alert?.("Visibilidade sincronizada nos outros itens", "success");
    } catch (err) {
      console.error("syncChoiceVisibilityAcrossMenu error:", err);
      alert?.("Erro ao sincronizar visibilidade", "error");
    }
  };

  // Exclui uma opção deste item diretamente no banco (sem precisar confirmar os modais depois)
  const deleteChoiceNow = async (gi, ci) => {
    const group = modalPayload.data.option_groups?.[gi];
    const choice = group?.option_choices?.[ci];
    if (!group || !choice) return;

    const ok = await confirm("Remover essa opção?");
    if (!ok) return;

    // Atualização otimista local
    setModalPayload((p) => {
      const groups = [...(p.data.option_groups || [])];
      const choices = [...(groups[gi].option_choices || [])];
      choices.splice(ci, 1);
      groups[gi] = { ...groups[gi], option_choices: choices };
      return { ...p, data: { ...p.data, option_groups: groups } };
    });

    // Se a opção ainda não existe no banco (é temporária), não há o que deletar
    if (!choice.id || choice.id.startsWith("tmp-")) return;

    try {
      const { error } = await supabase
        .from("option_choices")
        .delete()
        .eq("id", choice.id);
      if (error) throw error;
      alert?.("Opção removida", "success");
    } catch (err) {
      console.error("deleteChoiceNow error:", err);
      alert?.("Erro ao remover opção", "error");

      // reverte, reinserindo a opção na posição original
      setModalPayload((p) => {
        const groups = [...(p.data.option_groups || [])];
        const choices = [...(groups[gi].option_choices || [])];
        choices.splice(ci, 0, choice);
        groups[gi] = { ...groups[gi], option_choices: choices };
        return { ...p, data: { ...p.data, option_groups: groups } };
      });
    }
  };

  const fetchAllOptionGroups = async () => {
    const allItems = categories
      .flatMap((c) => c.menu_items || [])
      .filter((it) => it.id !== modalPayload.itemId);

    if (allItems.length === 0) return [];

    const allItemIds = allItems.map((it) => it.id);

    const { data } = await supabase
      .from("option_groups")
      .select(
        `id, name, min_choices, max_choices, allow_qty, position, item_id,
       option_choices ( id, name, price, hidden, position )`,
      )
      .in("item_id", allItemIds)
      .order("position", { ascending: true });

    if (!data?.length) return [];

    // agrupa por item, preservando o nome do item
    return allItems
      .map((it) => ({
        itemId: it.id,
        itemName: it.name,
        groups: (data || [])
          .filter((g) => g.item_id === it.id)
          .map((g) => ({
            ...g,
            option_choices: [...(g.option_choices || [])].sort(
              (a, b) => a.position - b.position,
            ),
          })),
      }))
      .filter((entry) => entry.groups.length > 0); // omite itens sem grupos
  };

  // verifica se há a mesma option em outro item
  const hasMatchElsewhere = (groupName, choiceName) => {
    const gN = (groupName || "").trim().toLowerCase();
    const cN = (choiceName || "").trim().toLowerCase();
    if (!gN || !cN) return false;
    return menuChoicesIndex.some(
      (e) => e.groupName === gN && e.choiceName === cN,
    );
  };

  const getItemLimitByRole = (role) => {
    if (role === "free") return 20;
    if (role === "plus") return 50;
    if (role === "pro") return 200;
    if (role === "business" || role === "enterprise") return 500;
    if (role === "admin" || role === "designer") return Infinity;
    return 20;
  };

  const openItemsLimitModal = () => {
    setPlanModalFeature("items_limit");
    setPlanModalOpen(true);
  };

  const getCategoryLimitByRole = (role) => {
    if (role === "free") return 4;
    if (role === "plus") return 10;
    if (role === "pro") return 20;
    if (role === "business" || role === "enterprise") return 100;
    if (role === "admin" || role === "designer") return Infinity;
    return 4;
  };

  const openCategoriesLimitModal = () => {
    setPlanModalFeature("categories_limit");
    setPlanModalOpen(true);
  };

  // verificar se o item do modal é starred
  const modalItem = useMemo(() => {
    if (!modalPayload.itemId || !categories) return null;

    return categories
      .flatMap((c) => c.menu_items || [])
      .find((it) => it.id === modalPayload.itemId);
  }, [modalPayload.itemId, categories]);

  const isStarred = !!modalItem?.starred;
  const variationPrices = (modalPayload.data?.variations?.options || [])
    .map((o) => parseFloat(String(o.price).replace(",", ".")))
    .filter((n) => !isNaN(n));
  const hasVariations = !!modalPayload.data?.variations?.options?.length;

  const starredItems = useMemo(() => {
    if (!categories) return [];
    return categories
      .flatMap((c) => c.menu_items || [])
      .filter((it) => it.starred && it.visible !== false);
  }, [categories]);

  const hasStarred = starredItems.length > 0 && canHighlightItems;

  const translucidToUse =
    getContrastTextColor(backgroundColor) === "white"
      ? "#ffffff15"
      : "#00000015";
  const grayToUse =
    getContrastTextColor(backgroundColor) === "white" ? "#cccccc" : "#333333";
  const foregroundToUse =
    getContrastTextColor(backgroundColor) === "white" ? "#fafafa" : "#171717";

  const commitAdditionalsCfg = () => {
    if (!additionalsCfgDraft) return;

    setModalPayload((p) => ({
      ...p,
      data: {
        ...p.data,
        mandatory_additional: additionalsCfgDraft.mandatory_additional,
        additionals_limit: additionalsCfgDraft.additionals_limit,
      },
    }));
  };

  const toolButtonStyle = {
    backgroundColor: translucidToUse,
    color: foregroundToUse,
    border: "2px solid",
    borderColor: translucidToUse,
  };

  if (menuLoading || loading || categories === null || ownerRole === null)
    return <MenuItemsSkeleton color={translucidToUse} />;
  if (!menu) return <div className="p-4">Você ainda não criou um menu.</div>;

  return (
    <div
      className={`p-4 ${changedFields.length > 0 ? "pb-48 lg:pb-34" : "pb-12 lg:pb-0"}`}
    >
      {categories.length > 0 && (
        <div className="mb-4 panel-font">
          <button
            type="button"
            onClick={toggleTools}
            aria-expanded={toolsOpen}
            className="cursor-pointer flex items-center gap-2 px-3 py-1 hover:opacity-75 rounded-lg font-semibold"
            style={{ ...toolButtonStyle, borderColor: "transparent", backgroundColor: "transparent" }}
          >
            <FaTools /> Ferramentas
            <FaChevronDown className={`text-xs transition-transform ${toolsOpen ? "rotate-180" : ""}`} />
          </button>

          {toolsOpen && (
            <div ref={fluid} className="fluid-expand flex flex-wrap gap-2 mt-2">
              {[
                { label: "Ordenar itens", Icon: FaSort, onClick: openSortModal },
                { label: "Combos", Icon: FaLayerGroup, onClick: () => setCombosModalOpen(true), locked: !hasPlusPermissions },
                {
                  label: "Cupons",
                  Icon: FaTicketAlt,
                  onClick: () => setCouponsModalOpen(true),
                  locked: !["pro", "business", "enterprise", "admin", "designer"].includes(ownerRole),
                },
                { label: "Fidelidade", Icon: FaGift, onClick: () => setLoyaltyModalOpen(true), locked: !LOYALTY_ROLES.includes(ownerRole) },
                { label: "Estoque", Icon: FaBoxes, onClick: onOpenStock, locked: !STOCK_ROLES.includes(ownerRole) },
              ].map(({ label, Icon, onClick, locked }) => (
                <button
                  key={label}
                  type="button"
                  onClick={onClick}
                  className="cursor-pointer flex items-center gap-2 px-3 py-1 hover:opacity-75 rounded-full"
                  style={toolButtonStyle}
                >
                  <Icon className="text-sm opacity-80" /> {label}
                  {locked && <FaLock className="text-xs opacity-60" />}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {categories.length === 0 && (
        <div
          className="mb-6 flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center"
          style={{
            borderColor: translucidToUse,
            backgroundColor: translucidToUse,
          }}
        >
          <div
            className="mb-2 text-lg font-semibold"
            style={{ color: foregroundToUse }}
          >
            Nenhuma categoria criada
          </div>

          <p
            className="mb-5 max-w-md text-sm leading-relaxed"
            style={{ color: grayToUse }}
          >
            Organize seu cardápio criando categorias como{" "}
            <span style={{ color: foregroundToUse }}>Lanches</span>,{" "}
            <span style={{ color: foregroundToUse }}>Bebidas</span> ou{" "}
            <span style={{ color: foregroundToUse }}>Sobremesas</span>.
          </p>

          <button
            onClick={() => openCategoryModal("create")}
            className={`cursor-pointer px-4 py-2 bg-azul hover:opacity-90 text-white rounded-full font-medium transition-all ${
              showCatIndicator ? "pulse-btn" : ""
            }`}
          >
            + Criar primeira categoria
          </button>
        </div>
      )}

      {categories.length > 0 && (
        <div
          className="flex sticky -top-1 border-y-2 overflow-x-auto whitespace-nowrap scrollbar-none z-50 mb-2 items-center"
          style={{
            backgroundColor: backgroundColor,
            borderColor: translucidToUse,
            color: foregroundToUse,
          }}
        >
          <button
            onClick={() => openCategoryModal("create")}
            className={`panel-font shrink-0 cursor-pointer px-3 py-1 bg-azul hover:opacity-90 text-white rounded-full ${showCatIndicator ? "pulse-btn" : ""}`}
          >
            + Categoria
          </button>
          {hasStarred && (
            <button
              className="cursor-pointer p-4 font-semibold"
              onClick={() => {
                scrollToCategoryId("starred-section", 40);
              }}
            >
              Destaques
            </button>
          )}

          {categories.map((cat) => (
            <div key={cat.id}>
              <button
                className="cursor-pointer p-4"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToCategoryId(cat.id.slice(0, 5), 50);
                }}
              >
                {cat.name}
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-4">
        {hasStarred && (
          <div className="rounded-lg py-3" id="starred-section">
            <div className="flex items-center gap-2 mb-2">
              <strong style={{ color: foregroundToUse }}>Destaques</strong>
            </div>

            <div
              className="flex gap-3 overflow-x-auto starred-scroll"
              style={{
                scrollSnapType: "x mandatory",
                "--scrollbar-color": detailsColor,
              }}
            >
              {starredItems.map((it) => (
                <div
                  key={it.id}
                  className="min-w-[55%] max-w-[55%] xxs:min-w-[45%] xxs:max-w-[45%] xs:min-w-[35%] xs:max-w-[35%] sm:min-w-[30%] sm:max-w-[30%] lg:min-w-[35%] lg:max-w-[35%] xl:min-w-[25%] xl:max-w-[25%] snap-start rounded-lg p-2 mb-2"
                  style={{ backgroundColor: translucidToUse }}
                >
                  <div className="flex flex-col justify-between h-full">
                    <div>
                      {it.image_url && (
                        <div className="relative mb-2">
                          <img
                            src={supabaseImg(it.image_url, {
                              height: 320,
                              width: 320,
                              quality: 80,
                            })}
                            alt={it.name}
                            loading="lazy"
                            decoding="async"
                            className="w-full aspect-square object-cover rounded-md"
                          />

                          <button
                            ref={(el) =>
                              (starredMenuBtnRefs.current[it.id] = el)
                            }
                            type="button"
                            onClick={() =>
                              setStarredMenuOpenId((prev) =>
                                prev === it.id ? null : it.id,
                              )
                            }
                            className="cursor-pointer absolute top-2 right-2 p-2 rounded-lg"
                            style={{
                              backgroundColor: "#00000055",
                              color: "white",
                            }}
                          >
                            <FaEllipsisVertical size={13} />
                          </button>

                          {starredMenuOpenId === it.id && (
                            <ItemActionsMenu
                              anchorRef={{
                                current: starredMenuBtnRefs.current[it.id],
                              }}
                              onClose={() => setStarredMenuOpenId(null)}
                              menuBg={menuBg}
                              borderColor={menuBorder}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  openItemModal("edit", it.category_id, it);
                                  setStarredMenuOpenId(null);
                                }}
                                className="w-full flex items-center gap-2 px-3 py-3 text-sm text-left cursor-pointer transition"
                                style={{ color: menuText }}
                                onMouseEnter={(e) =>
                                  (e.currentTarget.style.backgroundColor =
                                    menuHover)
                                }
                                onMouseLeave={(e) =>
                                  (e.currentTarget.style.backgroundColor =
                                    "transparent")
                                }
                              >
                                <FaPen size={13} />
                                Editar item
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  toggleItemStarred(it.id, true);
                                  setStarredMenuOpenId(null);
                                }}
                                className="w-full flex items-center gap-2 px-3 py-3 text-sm text-left cursor-pointer transition"
                                style={{ color: menuText }}
                                onMouseEnter={(e) =>
                                  (e.currentTarget.style.backgroundColor =
                                    menuHover)
                                }
                                onMouseLeave={(e) =>
                                  (e.currentTarget.style.backgroundColor =
                                    "transparent")
                                }
                              >
                                <FaStar size={13} />
                                Remover destaque
                              </button>
                            </ItemActionsMenu>
                          )}
                        </div>
                      )}
                      <div
                        className="text-lg font-semibold line-clamp-1"
                        style={{ color: foregroundToUse }}
                      >
                        {it.name}
                      </div>
                      <div
                        className="text-sm line-clamp-1 mb-1"
                        style={{ color: grayToUse }}
                      >
                        {it.description}
                      </div>
                    </div>
                    <div>
                      {it.promo_price && canShowPromoPrice ? (
                        <div>
                          <span
                            className="text-sm line-through"
                            style={{ color: grayToUse }}
                          >
                            {formatCurrency(it.price, menu?.currency)}
                          </span>
                          <div
                            className="font-bold text-2xl"
                            style={{ color: foregroundToUse }}
                          >
                            {formatCurrency(it.promo_price, menu?.currency)}
                          </div>
                        </div>
                      ) : (
                        <div
                          className="font-bold text-2xl"
                          style={{ color: foregroundToUse }}
                        >
                          {it.variations?.options?.length > 0 && (
                            <span className="block text-xs font-normal">
                              a partir de
                            </span>
                          )}
                          {formatCurrency(it.price, menu?.currency)}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          measuring={DND_MEASURING}
          onDragStart={handleItemDragStart}
          onDragOver={handleItemDragOver}
          onDragEnd={handleItemsDragEnd}
          onDragCancel={handleItemDragCancel}
        >
        {categories.map((cat) => (
          <div
            key={cat.id}
            id={cat.id.slice(0, 5)}
            className="mb-6 bg-translucid p-2 rounded-lg"
            style={{ backgroundColor: translucidToUse }}
          >
            <div className="flex items-center justify-between mb-2">
              <div
                className="flex items-center gap-2 min-w-0 cursor-pointer"
                onClick={() => toggleCategoryCollapse(cat.id)}
              >
                <button
                  type="button"
                  className="cursor-pointer p-1 flex-shrink-0"
                  style={{ color: foregroundToUse }}
                  title={
                    collapsedCategories[cat.id]
                      ? "Expandir categoria"
                      : "Recolher categoria"
                  }
                >
                  {collapsedCategories[cat.id] ? (
                    <FaChevronRight size={14} />
                  ) : (
                    <FaChevronDown size={14} />
                  )}
                </button>

                <div className="flex items-center flex-wrap gap-x-2 min-w-0">
                  <strong
                    style={{ color: foregroundToUse }}
                    className="line-clamp-1"
                  >
                    {cat.name}
                  </strong>
                  <span className="text-sm" style={{ color: grayToUse }}>
                    ({cat.menu_items?.length ?? 0} itens)
                  </span>
                </div>
              </div>

              <button
                ref={(el) => (categoryMenuBtnRefs.current[cat.id] = el)}
                type="button"
                onClick={() =>
                  setCategoryMenuOpenId((prev) =>
                    prev === cat.id ? null : cat.id,
                  )
                }
                className="cursor-pointer p-2 mr-2 rounded-lg flex-shrink-0"
                style={{
                  backgroundColor:
                    getContrastTextColor(backgroundColor) === "white"
                      ? "#ffffff25"
                      : "#00000025",
                  color: foregroundToUse,
                }}
              >
                <FaEllipsisVertical />
              </button>

              {categoryMenuOpenId === cat.id && (
                <ItemActionsMenu
                  anchorRef={{ current: categoryMenuBtnRefs.current[cat.id] }}
                  onClose={() => setCategoryMenuOpenId(null)}
                  menuBg={menuBg}
                  borderColor={menuBorder}
                >
                  <button
                    type="button"
                    onClick={() => {
                      const makeVisible = !categoryHasVisibleItems(cat);
                      toggleCategoryVisibility(cat.id, makeVisible);
                      setCategoryMenuOpenId(null);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-3 text-sm text-left cursor-pointer transition"
                    style={{ color: menuText }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.backgroundColor = menuHover)
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.backgroundColor = "transparent")
                    }
                  >
                    {categoryHasVisibleItems(cat) ? (
                      <FaEyeSlash size={13} />
                    ) : (
                      <FaEye size={13} />
                    )}
                    {categoryHasVisibleItems(cat)
                      ? "Ocultar todos os itens"
                      : "Exibir todos os itens"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      openCategoryModal("edit", cat);
                      setCategoryMenuOpenId(null);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-3 text-sm text-left cursor-pointer transition"
                    style={{ color: menuText }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.backgroundColor = menuHover)
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.backgroundColor = "transparent")
                    }
                  >
                    <FaPen size={13} />
                    Editar categoria
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      openItemModal("create", cat.id);
                      setCategoryMenuOpenId(null);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-3 text-sm text-left cursor-pointer transition"
                    style={{ color: menuText }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.backgroundColor = menuHover)
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.backgroundColor = "transparent")
                    }
                  >
                    <FaPlus size={12} />
                    Adicionar item
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      deleteCategory(cat.id);
                      setCategoryMenuOpenId(null);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-left cursor-pointer transition text-brand-red"
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.backgroundColor = menuHover)
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.backgroundColor = "transparent")
                    }
                  >
                    <FaTrash size={13} />
                    Excluir categoria
                  </button>
                </ItemActionsMenu>
              )}
            </div>

            {!collapsedCategories[cat.id] && (
              <div ref={fluid} className="fluid-expand">
                  <SortableContext
                    items={(cat.menu_items || []).map((it) => it.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    {(cat.menu_items || []).length === 0 ? (
                      <EmptyCatDrop catId={cat.id}>
                      <div
                        className="mt-3 flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center"
                        style={{
                          borderColor: translucidToUse,
                          backgroundColor: translucidToUse,
                        }}
                      >
                        <div
                          className="mb-2 text-base font-semibold"
                          style={{ color: foregroundToUse }}
                        >
                          Essa categoria está vazia
                        </div>

                        <p
                          className="mb-4 max-w-sm text-sm leading-relaxed"
                          style={{ color: grayToUse }}
                        >
                          Adicione itens para que eles apareçam no cardápio dos
                          clientes.
                        </p>

                        <button
                          onClick={() => openItemModal("create", cat.id)}
                          className={`cursor-pointer px-4 py-2 bg-azul hover:opacity-90 text-white rounded-full font-medium transition-all ${
                            cat.menu_items?.length === 0 ? "pulse-btn" : ""
                          }`}
                        >
                          + Criar primeiro item
                        </button>
                      </div>
                      </EmptyCatDrop>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {(cat.menu_items || []).map((it) => (
                          <SortableMenuItem
                            key={it.id}
                            item={it}
                            cat={cat}
                            openItemModal={openItemModal}
                            deleteItem={deleteItem}
                            duplicateItem={duplicateItem}
                            toggleItemVisibility={toggleItemVisibility}
                            detailsColor={detailsColor}
                            backgroundColor={backgroundColor}
                            foregroundToUse={foregroundToUse}
                            grayToUse={grayToUse}
                            canShowPromoPrice={canShowPromoPrice}
                            showStock={STOCK_ROLES.includes(ownerRole)}
                            getContrastTextColor={getContrastTextColor}
                            currency={menu?.currency}
                          />
                        ))}
                      </div>
                    )}
                  </SortableContext>
                {cat.menu_items?.length > 0 && (
                  <button
                    onClick={() => openItemModal("create", cat.id)}
                    className={`cursor-pointer px-4 py-2 mt-2 w-full border-2 border-dotted ${getContrastTextColor(backgroundColor) === "white" ? "border-[#ffffff40] text-[#ffffff]" : "border-[#00000040] text-[#000000]"} rounded-lg font-medium transition-all hover:opacity-80 transition-opacity`}
                  >
                    + Adicionar item
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
        <DragPreview>
          {draggingItem && (
            <SortableMenuItem
              overlay
              item={draggingItem}
              cat={{ id: draggingItem.category_id }}
              openItemModal={openItemModal}
              deleteItem={deleteItem}
              duplicateItem={duplicateItem}
              toggleItemVisibility={toggleItemVisibility}
              detailsColor={detailsColor}
              backgroundColor={backgroundColor}
              foregroundToUse={foregroundToUse}
              grayToUse={grayToUse}
              canShowPromoPrice={canShowPromoPrice}
              showStock={STOCK_ROLES.includes(ownerRole)}
              getContrastTextColor={getContrastTextColor}
              currency={menu?.currency}
            />
          )}
        </DragPreview>
        </DndContext>
      </div>

      {/* Modal */}
      {modalOpen && (
        <GenericModal
          wfull
          maxWidth={"480px"}
          title={
            modalPayload.type === "sort"
              ? "Ordenar itens"
              : modalPayload.type === "category"
                ? modalPayload.mode === "create"
                  ? "Criar categoria"
                  : "Editar categoria"
                : modalPayload.type === "item"
                  ? modalPayload.mode === "create"
                    ? "Criar item"
                    : "Editar item"
                  : ""
          }
          onClose={closeModal}
        >
          {/* Categoria */}
          {modalPayload.type === "category" && (
            <label className="block mb-2">
              <div className="text-sm color-gray">Nome da categoria</div>
              <input
                type="text"
                value={modalPayload.data.name}
                onChange={(e) => {
                  const v = e.target.value.slice(0, 20);
                  setModalPayload((p) => ({
                    ...p,
                    data: { ...p.data, name: v },
                  }));
                }}
                maxLength={20}
                className="w-full p-2 rounded-lg border border-translucid bg-translucid mb-2"
                placeholder="Item"
              />
            </label>
          )}

          {/* Item */}
          {modalPayload.type === "item" && (
            <>
              <div className="flex gap-2  sm:gap-4">
                <div className="mb-2">
                  <div className="text-sm color-gray mb-1">Imagem do item:</div>

                  <label className="text-center flex flex-col items-center justify-center w-30 h-30 border border-dashed border-[var(--high-translucid)] rounded-2xl cursor-pointer hover:bg-[var(--low-translucid)] transition-all overflow-hidden">
                    {modalPayload.data.image_url ? (
                      <img
                        src={supabaseImg(modalPayload.data.image_url, {
                          width: 200,
                          height: 200,
                          quality: 75,
                        })}
                        alt="Prévia"
                        className="object-cover w-full h-full"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <span className="color-gray m-4 text-sm">
                        Clique aqui para inserir uma imagem
                      </span>
                    )}

                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;

                        try {
                          setUploadingImage(true);

                          const webpFile = await fileToWebp(file, {
                            maxBytes: 250 * 1024,
                            maxDimension: 720,
                            minDimension: 520,
                            startQuality: 0.9,
                            minQuality: 0.75,
                          });

                          const thumbFile = await fileToThumbnailWebp(
                            webpFile,
                            { size: 216, quality: 0.82 },
                          );

                          const { url, thumbUrl } = await uploadItemImage(
                            webpFile,
                            thumbFile,
                            menu?.owner_id,
                          );

                          setModalPayload((p) => ({
                            ...p,
                            data: {
                              ...p.data,
                              image_url: url,
                              thumb_url: thumbUrl,
                            },
                          }));
                        } catch (err) {
                          console.error("upload image error:", err);
                          const msg = String(err?.message || "");
                          if (msg.includes("Não foi possível comprimir")) {
                            alert?.(
                              "Essa imagem é pesada demais. Tente recortar ou escolher outra.",
                              "error",
                            );
                          } else if (err instanceof DOMException) {
                            alert?.("Tipo de imagem não suportado.", "error");
                          } else {
                            alert?.("Erro ao enviar imagem. Tente novamente.", "error");
                          }
                        } finally {
                          setUploadingImage(false);
                          e.target.value = "";
                        }
                      }}
                    />
                  </label>

                  {modalPayload.data.image_url && (
                    <button
                      onClick={() =>
                        setModalPayload((p) => ({
                          ...p,
                          data: { ...p.data, image_url: "", thumb_url: "" },
                        }))
                      }
                      className="mt-1 text-sm text-brand-red hover:underline"
                      type="button"
                    >
                      Remover imagem
                    </button>
                  )}
                </div>

                <div className="flex flex-col w-full gap-2">
                  <label className="block mb-2 w-full">
                    <div className="text-sm color-gray">Nome:</div>
                    <input
                      type="text"
                      value={modalPayload.data.name}
                      onChange={(e) => {
                        const v = e.target.value.slice(0, 25);
                        setModalPayload((p) => ({
                          ...p,
                          data: { ...p.data, name: v },
                        }));
                      }}
                      maxLength={25}
                      className="w-full p-2 rounded-lg border border-translucid bg-translucid mb-2"
                    />
                  </label>

                  {hasVariations ? (
                    <div className="mb-2">
                      <div className="text-sm color-gray">Preço:</div>
                      <div>
                        <span className="font-semibold">
                          A partir de{" "}
                          {variationPrices.length
                            ? formatCurrency(
                                Math.min(...variationPrices),
                                menu?.currency,
                              )
                            : "-"}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <label className="block mb-2 w-[75px] xs:w-[100px]">
                        <div className="text-sm color-gray">Preço:</div>
                        <div className="flex items-center mb-2">
                          <span className="absolute text-sm p-1 xs:text-base xs:p-2">
                            {getCurrencySymbol(menu?.currency)}
                          </span>
                          <input
                            type="text"
                            value={modalPayload.data.price}
                            onChange={(e) => {
                              let value = e.target.value;
                              value = value.replace(/[^0-9.,]/g, "");
                              value = value.replace(",", ".");
                              const parts = value.split(".");
                              if (parts.length > 2)
                                value =
                                  parts[0] + "." + parts.slice(1).join("");
                              setModalPayload((p) => ({
                                ...p,
                                data: { ...p.data, price: value },
                              }));
                            }}
                            maxLength={10}
                            className="w-full p-2 pl-6 xs:pl-7.5 rounded-lg border border-translucid bg-translucid"
                            placeholder="00.00"
                          />
                        </div>
                      </label>
                      <label className="block mb-2 w-[75px] xs:w-[100px]">
                        <div className="text-sm color-gray">Promoção:</div>
                        <div className="flex items-center mb-2">
                          <span className="absolute text-sm p-1 xs:text-base xs:p-2">
                            {getCurrencySymbol(menu?.currency)}
                          </span>
                          <input
                            type="text"
                            value={modalPayload.data.promo_price ?? ""}
                            onChange={(e) => {
                              let value = e.target.value;
                              value = value.replace(/[^0-9.,]/g, "");
                              value = value.replace(",", ".");
                              const parts = value.split(".");
                              if (parts.length > 2)
                                value =
                                  parts[0] + "." + parts.slice(1).join("");

                              const num = Number(value);
                              if (value !== "" && !isNaN(num) && num === 0) {
                                value = "";
                              }

                              setModalPayload((p) => ({
                                ...p,
                                data: { ...p.data, promo_price: value },
                              }));
                            }}
                            maxLength={10}
                            className="w-full p-2 pl-6 xs:pl-7.5 rounded-lg border border-translucid bg-translucid"
                            placeholder="00.00"
                          />
                        </div>
                      </label>
                    </div>
                  )}
                </div>
              </div>

              <label className="block mb-2">
                <div className="text-sm color-gray">Descrição:</div>
                <textarea
                  value={modalPayload.data.description}
                  onChange={(e) =>
                    setModalPayload((p) => ({
                      ...p,
                      data: { ...p.data, description: e.target.value },
                    }))
                  }
                  className="w-full p-2 rounded-lg border border-translucid bg-translucid mb-2"
                  placeholder="Escreva a descrição (opcional)"
                />
              </label>

              {/* Variação — botão de atalho */}
              <button
                type="button"
                onClick={() => {
                  if (!modalPayload.data.variations) {
                    updateVariations(() => ({
                      name: "Tamanho",
                      options: [
                        { name: "", price: "" },
                        { name: "", price: "" },
                      ],
                    }));
                  }
                  setVariationsModalOpen(true);
                }}
                className="w-full mb-2 cursor-pointer px-3 py-2 rounded-lg border border-translucid bg-translucid hover:opacity-80 transition flex items-center justify-between"
              >
                <span className="text-sm">Variação</span>
                <span className="flex items-center gap-2 text-sm color-gray">
                  {hasVariations
                    ? `${modalPayload.data.variations.name || "Variação"} · ${modalPayload.data.variations.options.length} opção(ões)`
                    : "Nenhuma"}
                  <FaChevronRight size={11} />
                </span>
              </button>

              {/* Option Groups — botão de atalho */}
              <button
                type="button"
                onClick={() => setOptionGroupsModalOpen(true)}
                className="w-full mb-2 cursor-pointer px-3 py-2 rounded-lg border border-translucid bg-translucid hover:opacity-80 transition flex items-center justify-between"
              >
                <span className="text-sm">Grupos de opções</span>
                <span className="flex items-center gap-2 text-sm color-gray">
                  {(modalPayload.data.option_groups || []).length > 0
                    ? `${(modalPayload.data.option_groups || []).length} grupo(s) configurado(s)`
                    : "Nenhum grupo"}
                  <FaChevronRight size={11} />
                </span>
              </button>

              {/* botões plus || pro */}
              <div className="flex h-[40px] items-end justify-end mt-4 gap-4 w-full ">
                <button
                  onClick={() => highlightItem()}
                  className="p-2 rounded-lg flex items-center justify-center gap-2 font-semibold w-[50%] cursor-pointer transition"
                  style={{
                    backgroundColor: isStarred
                      ? "var(--theme-yellow)"
                      : "transparent",
                    color: isStarred
                      ? "var(--low-gray)"
                      : "var(--theme-yellow)",
                    border: "2px solid",
                    borderColor: "var(--theme-yellow)",
                  }}
                >
                  <FaStar />
                  <span className="hide-on-400px">
                    {isStarred ? "Item destacado" : "Destacar item"}
                  </span>
                  <span className="show-on-400px">
                    {isStarred ? "Destacado" : "Destacar"}
                  </span>
                </button>
              </div>
            </>
          )}

          {/* Ordenação: arraste categorias e itens (inclusive entre categorias) */}
          {modalPayload.type === "sort" && (
            <>
              <p className="text-sm color-gray mb-2">
                Arraste pelo ícone <FaGripVertical className="inline" /> para
                reordenar. Itens podem ser movidos entre categorias.
              </p>
              <div className="space-y-3 max-h-[60vh] overflow-auto pr-2">
                <DndContext
                  sensors={sensors}
                  collisionDetection={sortCollision}
                  measuring={DND_MEASURING}
                  onDragStart={handleSortDragStart}
                  onDragOver={handleSortDragOver}
                  onDragEnd={handleSortDragEnd}
                >
                  <SortableContext
                    items={(modalPayload.data?.ordering || []).map(
                      (c) => SORT_CAT + c.id,
                    )}
                    strategy={verticalListSortingStrategy}
                  >
                    {(modalPayload.data?.ordering || []).map((cat) => {
                      const collapsed = !!sortCollapsed[cat.id];
                      const items = cat.menu_items || [];
                      return (
                        <SortableRow
                          key={cat.id}
                          id={SORT_CAT + cat.id}
                          className="p-2 rounded-lg bg-translucid"
                          dragStyle={{
                            position: "relative",
                            zIndex: 10,
                            boxShadow: "0 8px 24px rgba(0,0,0,.25)",
                          }}
                        >
                          {(handleProps) => (
                            <>
                              <div className="flex items-center gap-2 mb-2">
                                <button
                                  type="button"
                                  {...handleProps}
                                  className="p-1 cursor-grab active:cursor-grabbing color-gray"
                                  style={{ touchAction: "none" }}
                                  title="Arrastar categoria"
                                >
                                  <FaGripVertical />
                                </button>
                                <button
                                  className="cursor-pointer flex items-center gap-2 min-w-0 text-left"
                                  onClick={() => toggleCollapse(cat.id)}
                                  title={
                                    collapsed
                                      ? "Mostrar itens"
                                      : "Recolher itens"
                                  }
                                >
                                  {collapsed ? (
                                    <FaChevronRight />
                                  ) : (
                                    <FaChevronDown />
                                  )}
                                  <strong className="truncate">
                                    {cat.name}
                                  </strong>
                                  <span className="text-sm color-gray shrink-0">
                                    ({items.length} itens)
                                  </span>
                                </button>
                              </div>

                              {!collapsed && (
                                <SortableContext
                                  items={items.map((it) => it.id)}
                                  strategy={verticalListSortingStrategy}
                                >
                                  {items.length === 0 ? (
                                    <EmptyCatDrop catId={cat.id}>
                                      <div className="text-sm color-gray text-center py-3 border border-dashed border-translucid rounded-lg">
                                        Solte itens aqui
                                      </div>
                                    </EmptyCatDrop>
                                  ) : (
                                    <div className="space-y-2">
                                      {items.map((it) => (
                                        <SortableRow
                                          key={it.id}
                                          id={it.id}
                                          className="flex items-center gap-2 px-2 py-1 rounded-lg bg-translucid"
                                          dragStyle={{ opacity: 0 }}
                                        >
                                          {(itemHandleProps) => (
                                            <>
                                              <button
                                                type="button"
                                                {...itemHandleProps}
                                                className="p-1 cursor-grab active:cursor-grabbing color-gray"
                                                style={{ touchAction: "none" }}
                                                title="Arrastar item"
                                              >
                                                <FaGripVertical size={12} />
                                              </button>
                                              <div className="truncate">
                                                {it.name}
                                              </div>
                                            </>
                                          )}
                                        </SortableRow>
                                      ))}
                                    </div>
                                  )}
                                </SortableContext>
                              )}
                            </>
                          )}
                        </SortableRow>
                      );
                    })}
                  </SortableContext>
                  <DragPreview>
                    {draggingItem && (
                      // mesmas camadas do modal para manter a cor da linha
                      <div
                        className="rounded-lg shadow-lg"
                        style={{ backgroundColor: "var(--low-gray)" }}
                      >
                        <div className="rounded-lg bg-translucid">
                          <div className="flex items-center gap-2 px-2 py-1 rounded-lg bg-translucid cursor-grabbing">
                            <span className="p-1 color-gray">
                              <FaGripVertical size={12} />
                            </span>
                            <div className="truncate">{draggingItem.name}</div>
                          </div>
                        </div>
                      </div>
                    )}
                  </DragPreview>
                </DndContext>
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 mt-4">
            <div className="w-[70%] xs:w-[50%] flex gap-2">
              <button
                onClick={closeModal}
                disabled={saving}
                className="cursor-pointer px-4 py-2 border border-brand-line hover:bg-[var(--translucid)] rounded-full transition w-[50%] disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                onClick={handleModalSave}
                disabled={saving || uploadingImage}
                className="cursor-pointer px-4 py-2 bg-verde text-white rounded-full transition hover:opacity-90 w-[50%] disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {saving ? (
                  <>
                    <svg
                      className="animate-spin h-4 w-4 text-white"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8v8z"
                      />
                    </svg>
                    Salvando...
                  </>
                ) : (
                  "Salvar"
                )}
              </button>
            </div>
          </div>
        </GenericModal>
      )}

      {modalOpen && optionGroupsModalOpen && modalPayload.type === "item" && (
        <GenericModal
          wfull
          maxWidth={"500px"}
          title="Grupos de opções"
          onClose={closeOptionGroupsModal}
        >
          <div className="space-y-3 max-h-[65vh] overflow-y-auto pr-1">
            {(modalPayload.data.option_groups || []).length === 0 && (
              <p className="text-sm color-gray text-center py-4">
                Nenhum grupo criado. Clique em "+ Grupo" para começar.
              </p>
            )}

            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={(e) => handleOptionDragEnd(undefined, e)}
            >
              <SortableContext
                items={(modalPayload.data.option_groups || []).map((g) => g.id)}
                strategy={verticalListSortingStrategy}
              >
                {(modalPayload.data.option_groups || []).map((group, gi) => (
                  <SortableRow
                    key={group.id ?? gi}
                    id={group.id}
                    className="rounded-lg border border-translucid p-2 space-y-2"
                  >
                    {(dragHandle) => (
                      <>
                        {/* Cabeçalho do grupo */}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            title="Arrastar para reordenar"
                            {...dragHandle}
                            className="cursor-grab touch-none color-gray px-1"
                          >
                            <FaGripVertical size={12} />
                          </button>
                          <input
                            type="text"
                            value={group.name}
                            onChange={(e) =>
                              setModalPayload((p) => {
                                const next = [...(p.data.option_groups || [])];
                                next[gi] = {
                                  ...next[gi],
                                  name: e.target.value,
                                };
                                return {
                                  ...p,
                                  data: { ...p.data, option_groups: next },
                                };
                              })
                            }
                            className="flex-1 p-1.5 text-sm rounded-lg border border-translucid bg-translucid font-semibold"
                            placeholder="Nome do grupo (ex: Borda da pizza)"
                          />

                          <ActionsMenu
                            options={[
                              {
                                label: "Configurar obrigatoriedade",
                                icon: <FaCog size={12} />,
                                onClick: () => {
                                  setAdditionalsCfgDraft({
                                    min_choices: String(group.min_choices ?? 0),
                                    max_choices: String(group.max_choices ?? 0),
                                    allow_qty: !!group.allow_qty,
                                  });
                                  setCfgGroupIdx(gi);
                                  setAdditionalsCfgOpen(true);
                                },
                              },
                              {
                                label: "Excluir grupo",
                                icon: <FaTrash size={12} />,
                                danger: true,
                                onClick: async () => {
                                  const ok = await confirm(
                                    `Remover o grupo "${group.name}"?`,
                                  );
                                  if (!ok) return;
                                  setModalPayload((p) => {
                                    const next = [
                                      ...(p.data.option_groups || []),
                                    ];
                                    next.splice(gi, 1);
                                    return {
                                      ...p,
                                      data: { ...p.data, option_groups: next },
                                    };
                                  });
                                  if (
                                    !isPersistedItem() ||
                                    String(group.id).startsWith("tmp-")
                                  )
                                    return;
                                  const { error } = await supabase
                                    .from("option_groups")
                                    .delete()
                                    .eq("id", group.id);
                                  if (error) {
                                    console.error(error);
                                    alert?.("Erro ao remover grupo", "error");
                                  } else {
                                    alert?.("Grupo removido", "success");
                                  }
                                },
                              },
                            ]}
                          />
                        </div>

                        {/* Badge min/max */}
                        <div className="text-xs color-gray">
                          {group.min_choices > 0
                            ? `mín. ${group.min_choices}`
                            : "Opcional"}
                          {group.max_choices > 0
                            ? ` · máx. ${group.max_choices}`
                            : " · sem limite"}
                          {group.allow_qty ? " · com quantidade" : ""}
                        </div>

                        {/* Choices */}
                        <DndContext
                          sensors={sensors}
                          collisionDetection={closestCenter}
                          onDragEnd={(e) => handleOptionDragEnd(gi, e)}
                        >
                          <SortableContext
                            items={(group.option_choices || []).map(
                              (c) => c.id,
                            )}
                            strategy={verticalListSortingStrategy}
                          >
                            <div className="space-y-1.5">
                              {(group.option_choices || []).map(
                                (choice, ci) => {
                                  const canSyncAcrossMenu = hasMatchElsewhere(
                                    group.name,
                                    choice.name,
                                  );

                                  return (
                                    <SortableRow
                                      key={choice.id ?? ci}
                                      id={choice.id}
                                      className={`flex items-center gap-1.5 ${choice.hidden ? "opacity-50" : ""}`}
                                    >
                                      {(dragHandle) => (
                                        <>
                                          <button
                                            type="button"
                                            title="Arrastar para reordenar"
                                            {...dragHandle}
                                            className="cursor-grab touch-none color-gray flex-none"
                                          >
                                            <FaGripVertical size={11} />
                                          </button>
                                          <input
                                            type="text"
                                            value={choice.name}
                                            onChange={(e) =>
                                              setModalPayload((p) => {
                                                const groups = [
                                                  ...(p.data.option_groups ||
                                                    []),
                                                ];
                                                const choices = [
                                                  ...(groups[gi]
                                                    .option_choices || []),
                                                ];
                                                choices[ci] = {
                                                  ...choices[ci],
                                                  name: e.target.value,
                                                };
                                                groups[gi] = {
                                                  ...groups[gi],
                                                  option_choices: choices,
                                                };
                                                return {
                                                  ...p,
                                                  data: {
                                                    ...p.data,
                                                    option_groups: groups,
                                                  },
                                                };
                                              })
                                            }
                                            className="flex-1 min-w-0 p-1.5 text-sm rounded-lg border border-translucid bg-translucid"
                                            placeholder="Nome da opção"
                                          />
                                          <input
                                            type="text"
                                            value={String(choice.price)}
                                            onChange={(e) => {
                                              let value = e.target.value
                                                .replace(/[^0-9.,-]/g, "")
                                                .replace(",", ".");
                                              setModalPayload((p) => {
                                                const groups = [
                                                  ...(p.data.option_groups ||
                                                    []),
                                                ];
                                                const choices = [
                                                  ...(groups[gi]
                                                    .option_choices || []),
                                                ];
                                                choices[ci] = {
                                                  ...choices[ci],
                                                  price: value,
                                                };
                                                groups[gi] = {
                                                  ...groups[gi],
                                                  option_choices: choices,
                                                };
                                                return {
                                                  ...p,
                                                  data: {
                                                    ...p.data,
                                                    option_groups: groups,
                                                  },
                                                };
                                              });
                                            }}
                                            className="w-16 flex-none p-1.5 text-sm rounded-lg border border-translucid bg-translucid"
                                            placeholder="0.00"
                                          />
                                          <ActionsMenu
                                            options={[
                                              {
                                                label: choice.hidden
                                                  ? "Exibir opção neste item"
                                                  : "Ocultar opção neste item",
                                                icon: choice.hidden ? (
                                                  <FaEye size={12} />
                                                ) : (
                                                  <FaEyeSlash size={12} />
                                                ),
                                                onClick: () =>
                                                  toggleChoiceHiddenNow(gi, ci),
                                              },
                                              canSyncAcrossMenu && {
                                                label: choice.hidden
                                                  ? "Exibir opção em todos os itens"
                                                  : "Ocultar opção em todos os itens",
                                                icon: choice.hidden ? (
                                                  <FaEye size={12} />
                                                ) : (
                                                  <FaEyeSlash size={12} />
                                                ),
                                                onClick: () =>
                                                  syncChoiceVisibilityAcrossMenu(
                                                    group.name,
                                                    choice.name,
                                                    !choice.hidden,
                                                  ),
                                              },
                                              {
                                                label: "Excluir opção",
                                                icon: <FaTrash size={12} />,
                                                danger: true,
                                                onClick: () =>
                                                  deleteChoiceNow(gi, ci),
                                              },
                                            ].filter(Boolean)}
                                          />
                                        </>
                                      )}
                                    </SortableRow>
                                  );
                                },
                              )}
                            </div>
                          </SortableContext>
                        </DndContext>

                        {/* Adicionar opção */}
                        <button
                          type="button"
                          onClick={() =>
                            setModalPayload((p) => {
                              const groups = [...(p.data.option_groups || [])];
                              const choices = [
                                ...(groups[gi].option_choices || []),
                              ];
                              choices.push({
                                id: `tmp-${uid()}`,
                                name: "",
                                price: "",
                                hidden: false,
                                position: choices.length,
                              });
                              groups[gi] = {
                                ...groups[gi],
                                option_choices: choices,
                              };
                              return {
                                ...p,
                                data: { ...p.data, option_groups: groups },
                              };
                            })
                          }
                          className="w-full text-sm cursor-pointer px-2 py-1 rounded-lg border border-dashed border-info/50 text-info hover:bg-info/10 transition"
                        >
                          + Opção
                        </button>
                      </>
                    )}
                  </SortableRow>
                ))}
              </SortableContext>
            </DndContext>
          </div>

          {/* Rodapé do modal de grupos */}
          <div className="flex justify-between items-center mt-4 gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  setModalPayload((p) => ({
                    ...p,
                    data: {
                      ...p.data,
                      option_groups: [
                        ...(p.data.option_groups || []),
                        {
                          id: `tmp-${uid()}`,
                          name: "Novo grupo",
                          min_choices: 0,
                          max_choices: 0,
                          position: (p.data.option_groups || []).length,
                          option_choices: [],
                        },
                      ],
                    },
                  }))
                }
                className="cursor-pointer px-3 py-2 rounded-full border border-info/40 text-info hover:bg-info/10 text-sm transition"
              >
                + Grupo
              </button>

              <button
                type="button"
                onClick={async () => {
                  const grouped = await fetchAllOptionGroups();
                  setImportableGroups(grouped);
                  setSelectedImportIds(new Set());
                  setExpandedImportItemId(null); // <- reset
                  setImportModalOpen(true);
                }}
                className="cursor-pointer px-3 py-2 rounded-lg border border-translucid bg-translucid text-sm"
              >
                Importar grupos
              </button>
            </div>

            <button
              type="button"
              onClick={async () => {
                if (
                  await persistOptionGroups(
                    modalPayload.data.option_groups || [],
                  )
                )
                  closeOptionGroupsModal();
              }}
              className="cursor-pointer px-4 py-2 bg-verde hover:opacity-90 text-white rounded-full text-sm"
            >
              Salvar
            </button>
          </div>
        </GenericModal>
      )}

      {modalOpen && variationsModalOpen && modalPayload.type === "item" && (
        <GenericModal
          wfull
          maxWidth={"500px"}
          title="Variação"
          onClose={closeVariationsModal}
        >
          <p className="text-sm color-gray mb-3">
            O cliente escolhe uma opção e o preço dela vira o preço do item (ex:
            Tamanho → Pequeno, Médio, Grande).
          </p>
          <div className="max-h-[65vh] overflow-y-auto pr-1">
            {modalPayload.data.variations && (
              <>
                <input
                  type="text"
                  value={modalPayload.data.variations.name}
                  onChange={(e) =>
                    updateVariations((v) => ({
                      ...v,
                      name: e.target.value.slice(0, 25),
                    }))
                  }
                  maxLength={25}
                  placeholder="Nome (ex: Tamanho)"
                  className="w-full p-2 rounded-lg border border-translucid bg-translucid mb-3"
                />
                {(modalPayload.data.variations.options || []).map((o, i) => (
                  <div key={i} className="flex gap-2 mb-2 items-center">
                    <input
                      type="text"
                      value={o.name}
                      onChange={(e) =>
                        updateVariations((v) => ({
                          ...v,
                          options: v.options.map((x, j) =>
                            j === i
                              ? { ...x, name: e.target.value.slice(0, 25) }
                              : x,
                          ),
                        }))
                      }
                      maxLength={25}
                      placeholder="Ex: Pequeno"
                      className="flex-1 min-w-0 p-2 rounded-lg border border-translucid bg-translucid"
                    />
                    <div className="relative flex items-center w-[90px] xs:w-[110px]">
                      <span className="absolute text-sm p-1 xs:text-base xs:p-2">
                        {getCurrencySymbol(menu?.currency)}
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={o.price}
                        onChange={(e) => {
                          const val = e.target.value
                            .replace(/[^0-9.,]/g, "")
                            .replace(",", ".");
                          updateVariations((v) => ({
                            ...v,
                            options: v.options.map((x, j) =>
                              j === i ? { ...x, price: val } : x,
                            ),
                          }));
                        }}
                        maxLength={10}
                        placeholder="00.00"
                        className="w-full p-2 pl-6 xs:pl-7.5 rounded-lg border border-translucid bg-translucid"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        // linha vazia sai direto, sem confirmar
                        if (
                          (String(o.name).trim() || String(o.price).trim()) &&
                          !(await confirm(
                            `Remover a opção "${o.name || "sem nome"}"?`,
                          ))
                        )
                          return;
                        const v = modalPayload.data.variations;
                        const options = v.options.filter((_, j) => j !== i);
                        const next = options.length ? { ...v, options } : null;
                        updateVariations(() => next);
                        // salva já se o resto estiver válido; senão fica pro "Salvar" do modal
                        persistVariations(dropEmptyVariationRows(next), true);
                      }}
                      className="h-9 w-9 flex shrink-0 items-center justify-center rounded-2xl border border-translucid color-gray hover:text-brand-red hover:border-bite/30 hover:bg-bite/10 text-sm font-semibold transition hover:opacity-90 cursor-pointer"
                      aria-label="Remover opção"
                    >
                      <FaTrash size={13} />
                    </button>
                  </div>
                ))}
              </>
            )}
          </div>

          <div className="flex justify-between items-center mt-4 gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  updateVariations((v) => ({
                    ...v,
                    options: [...v.options, { name: "", price: "" }],
                  }))
                }
                className="cursor-pointer px-3 py-2 rounded-full border border-info/40 text-info hover:bg-info/10 text-sm transition"
              >
                + Opção
              </button>
              {hasVariations && (
                <button
                  type="button"
                  onClick={async () => {
                    if (!(await confirm("Remover variação?"))) return;
                    updateVariations(() => null);
                    closeVariationsModal();
                    persistVariations(null);
                  }}
                  className="flex items-center gap-2 px-3 py-2 rounded-2xl border border-translucid color-gray hover:text-brand-red hover:border-bite/30 hover:bg-bite/10 text-sm font-semibold transition hover:opacity-90 cursor-pointer"
                >
                  <FaTrash size={12} /> Remover
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={async () => {
                const next = dropEmptyVariationRows(
                  modalPayload.data.variations,
                );
                if (await persistVariations(next)) closeVariationsModal();
              }}
              className="cursor-pointer px-4 py-2 bg-verde hover:opacity-90 text-white rounded-full text-sm"
            >
              Salvar
            </button>
          </div>
        </GenericModal>
      )}

      {modalOpen &&
        additionalsCfgOpen &&
        modalPayload.type === "item" &&
        cfgGroupIdx !== null && (
          <GenericModal
            backdropDontClose
            wfull
            maxWidth={"420px"}
            title="Configurar grupo"
            onClose={closeAdditionalsCfgModal}
          >
            <div className="space-y-4">
              <label className="block">
                <div className="text-sm color-gray mb-1">
                  Mínimo de escolhas
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={additionalsCfgDraft?.min_choices ?? ""}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^0-9]/g, "");
                    setAdditionalsCfgDraft((d) => ({ ...d, min_choices: raw }));
                  }}
                  className="w-full p-2 rounded-lg border border-translucid bg-translucid"
                />
                <div className="text-xs mt-1 color-gray">
                  0 = opcional; 1 ou mais = obrigatório
                </div>
              </label>

              <label className="block">
                <div className="text-sm color-gray mb-1">
                  Máximo de escolhas
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={additionalsCfgDraft?.max_choices ?? ""}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^0-9]/g, "");
                    setAdditionalsCfgDraft((d) => ({ ...d, max_choices: raw }));
                  }}
                  className="w-full p-2 rounded-lg border border-translucid bg-translucid"
                />
                <div className="text-xs mt-1 color-gray">0 = sem limite</div>
              </label>

              <label className="flex items-start gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={!!additionalsCfgDraft?.allow_qty}
                  onChange={(e) =>
                    setAdditionalsCfgDraft((d) => ({ ...d, allow_qty: e.target.checked }))
                  }
                  className="mt-1 w-5 h-5 flex-shrink-0 cursor-pointer"
                />
                <div>
                  <div className="text-sm">Cliente escolhe a quantidade de cada opção</div>
                  <div className="text-xs mt-1 color-gray">
                    Ex.: 2x Bacon, 1x Cheddar. O mínimo e o máximo passam a contar as quantidades.
                  </div>
                </div>
              </label>

              <div className="flex justify-end gap-2 mt-4">
                <button
                  type="button"
                  onClick={closeAdditionalsCfgModal}
                  className="cursor-pointer px-4 py-2 border border-brand-line hover:bg-[var(--translucid)] rounded-full transition"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const minC = Number(additionalsCfgDraft?.min_choices ?? 0);
                    const maxC = Number(additionalsCfgDraft?.max_choices ?? 0);

                    if (minC > 0 && maxC > 0 && minC > maxC) {
                      alert?.(
                        "Mínimo não pode ser maior que o máximo.",
                        "error",
                      );
                      return;
                    }

                    const groups = [...(modalPayload.data.option_groups || [])];
                    groups[cfgGroupIdx] = {
                      ...groups[cfgGroupIdx],
                      min_choices: minC,
                      max_choices: maxC,
                      allow_qty: !!additionalsCfgDraft?.allow_qty,
                    };
                    setModalPayload((p) => ({
                      ...p,
                      data: { ...p.data, option_groups: groups },
                    }));

                    closeAdditionalsCfgModal();
                    persistOptionGroups(groups);
                  }}
                  className="cursor-pointer px-4 py-2 bg-verde text-white rounded-full transition hover:opacity-90"
                >
                  Confirmar
                </button>
              </div>
            </div>
          </GenericModal>
        )}

      {/* modal de importação */}
      {modalOpen && importModalOpen && (
        <GenericModal
          wfull
          maxWidth={"420px"}
          title="Importar grupos de opções"
          onClose={closeImportModal}
        >
          {importableGroups.length === 0 ? (
            <p className="text-sm color-gray text-center py-4">
              Nenhum grupo encontrado em outros itens.
            </p>
          ) : (
            <div className="space-y-2 max-h-[55vh] overflow-y-auto pr-1">
              {importableGroups.map((entry) => {
                const isExpanded = expandedImportItemId === entry.itemId;
                return (
                  <div
                    key={entry.itemId}
                    className="rounded-lg border border-translucid overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedImportItemId(
                          isExpanded ? null : entry.itemId,
                        )
                      }
                      className="w-full flex items-center justify-between px-3 py-2 bg-translucid hover:opacity-80 transition cursor-pointer"
                    >
                      <span className="text-sm font-semibold">
                        {entry.itemName}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs color-gray">
                          {entry.groups.length} grupo(s)
                        </span>
                        {isExpanded ? (
                          <FaChevronUp size={11} />
                        ) : (
                          <FaChevronDown size={11} />
                        )}
                      </div>
                    </button>

                    <div
                      className="overflow-hidden transition-all duration-300 ease-in-out"
                      style={{
                        maxHeight: isExpanded ? "500px" : "0px",
                        opacity: isExpanded ? 1 : 0,
                      }}
                    >
                      {entry.groups.map((g) => (
                        <label
                          key={g.id}
                          className={`flex items-start gap-3 p-2 rounded-lg border cursor-pointer transition
                        ${selectedImportIds.has(g.id) ? "border-brand-select bg-brand-select/10" : "border-translucid bg-translucid"}`}
                        >
                          <input
                            type="checkbox"
                            className="mt-1 flex-shrink-0"
                            checked={selectedImportIds.has(g.id)}
                            onChange={() => {
                              setSelectedImportIds((prev) => {
                                const next = new Set(prev);
                                next.has(g.id)
                                  ? next.delete(g.id)
                                  : next.add(g.id);
                                return next;
                              });
                            }}
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-sm">
                              {g.name}
                            </div>
                            <div className="text-xs color-gray">
                              {g.min_choices > 0
                                ? `Obrigatório (mín. ${g.min_choices})`
                                : "Opcional"}
                              {g.max_choices > 0
                                ? ` · máx. ${g.max_choices}`
                                : " · sem limite"}
                            </div>
                            {(g.option_choices || []).length > 0 && (
                              <div className="text-xs color-gray mt-0.5 truncate">
                                {g.option_choices.map((c) => c.name).join(", ")}
                              </div>
                            )}
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex justify-end gap-2 mt-4">
            <button
              onClick={closeImportModal}
              className="cursor-pointer px-4 py-2 border border-brand-line hover:bg-[var(--translucid)] rounded-full transition"
            >
              Cancelar
            </button>
            <button
              disabled={selectedImportIds.size === 0}
              onClick={() => {
                const toImport = importableGroups
                  .flatMap((e) => e.groups)
                  .filter((g) => selectedImportIds.has(g.id))
                  .map((g) => ({
                    ...g,
                    id: `tmp-${uid()}`,
                    option_choices: (g.option_choices || []).map((c) => ({
                      ...c,
                      id: `tmp-${uid()}`,
                    })),
                  }));

                const groups = [
                  ...(modalPayload.data.option_groups || []),
                  ...toImport,
                ];
                setModalPayload((p) => ({
                  ...p,
                  data: { ...p.data, option_groups: groups },
                }));

                closeImportModal();
                persistOptionGroups(groups);
              }}
              className="cursor-pointer px-4 py-2 bg-verde disabled:opacity-50 text-white rounded-full transition hover:opacity-90"
            >
              Importar ({selectedImportIds.size})
            </button>
          </div>
        </GenericModal>
      )}

      {combosModalOpen && (
        <GenericModal
          wfull
          maxWidth={"420px"}
          py={"24px"}
          title="Combos"
          onClose={closeCombosModal}
        >
          <p className="text-sm color-gray mb-3">
            Configure descontos automáticos por quantidade ou valor gasto,
            aplicados a um item, categoria ou ao carrinho todo.
          </p>

          <>
            <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
              {(combos || []).length === 0 && (
                <p className="text-sm color-gray text-center py-4">
                  Nenhum combo criado ainda.
                </p>
              )}
              {(combos || []).map((combo) => {
                const { target, trigger, discount } = describeCombo(combo);
                return (
                  <div
                    key={combo.id}
                    className="flex items-center justify-between p-2 rounded-lg border border-translucid bg-translucid"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold line-clamp-1">
                        {target}
                      </div>
                      <div className="text-xs color-gray">
                        {trigger} → {discount}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        onClick={() => openComboForm(combo)}
                        className="p-2 cursor-pointer"
                      >
                        <FaPen size={13} />
                      </button>
                      <button
                        onClick={() => deleteCombo(combo.id)}
                        className="p-2 cursor-pointer color-gray hover:text-brand-red transition"
                      >
                        <FaTrash size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => openComboForm(null)}
              className="w-full mt-4 cursor-pointer p-2 bg-azul text-white font-semibold rounded-full hover:opacity-90 transition"
            >
              + Novo combo
            </button>
          </>
        </GenericModal>
      )}

      {loyaltyModalOpen && (
        <LoyaltyModal
          menuId={menu?.id}
          canSave={LOYALTY_ROLES.includes(ownerRole)}
          items={allItemsFlat}
          currency={menu?.currency}
          onClose={() => setLoyaltyModalOpen(false)}
        />
      )}

      {couponsModalOpen && (
        <CouponsModal
          menuId={menu?.id}
          currency={menu?.currency}
          canCreate={["pro", "business", "enterprise", "admin", "designer"].includes(ownerRole)}
          showUpgrade={ownerRole === "free"}
          onClose={() => setCouponsModalOpen(false)}
        />
      )}

      {comboFormOpen && comboDraft && (
        <GenericModal
          wfull
          maxWidth={"420px"}
          py={"24px"}
          title={comboDraft.id ? "Editar combo" : "Novo combo"}
          onClose={() => {
            setComboFormOpen(false);
            setComboDraft(null);
          }}
        >
          <div className="space-y-3">
            {/* Escopo */}
            <label className="block">
              <div className="text-sm color-gray mb-1">Aplicar em</div>
              <div className="flex gap-2">
                {[
                  { value: "item", label: "Item" },
                  { value: "category", label: "Categoria" },
                  { value: "cart", label: "Carrinho todo" },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      setComboDraft((d) => ({
                        ...d,
                        scope: opt.value,
                        item_id: opt.value === "item" ? d.item_id : "",
                        category_id:
                          opt.value === "category" ? d.category_id : "",
                        // carrinho só faz sentido por valor, mas deixamos livre pra escolher também por quantidade total
                      }))
                    }
                    className={`flex-1 p-2 rounded-xl border border-[var(--translucid)] cursor-pointer text-sm font-semibold transition ${comboDraft.scope === opt.value ? "bg-brand-select text-white" : "hover:bg-[var(--translucid)]"}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </label>

            {/* Alvo: item ou categoria */}
            {comboDraft.scope === "item" && (
              <label className="block">
                <div className="text-sm color-gray mb-1">Item</div>
                <SearchableSelect
                  value={comboDraft.item_id}
                  onChange={(val) =>
                    setComboDraft((d) => ({ ...d, item_id: val }))
                  }
                  placeholder="Selecione um item"
                  emptyLabel="Nenhum item encontrado"
                  options={allItemsFlat.map((it) => ({
                    value: it.id,
                    label: `${it.categoryName} — ${it.name}`,
                  }))}
                />
              </label>
            )}

            {comboDraft.scope === "category" && (
              <label className="block">
                <div className="text-sm color-gray mb-1">Categoria</div>
                <SearchableSelect
                  value={comboDraft.category_id}
                  onChange={(val) =>
                    setComboDraft((d) => ({ ...d, category_id: val }))
                  }
                  placeholder="Selecione uma categoria"
                  emptyLabel="Nenhuma categoria encontrada"
                  options={(categories || []).map((c) => ({
                    value: c.id,
                    label: c.name,
                  }))}
                />
              </label>
            )}

            {/* Tipo de gatilho */}
            <label className="block">
              <div className="text-sm color-gray mb-1">Condição</div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setComboDraft((d) => ({ ...d, trigger_type: "quantity" }))
                  }
                  className={`flex-1 p-2 rounded-xl border border-[var(--translucid)] cursor-pointer text-sm font-semibold transition ${comboDraft.trigger_type === "quantity" ? "bg-brand-select text-white" : "hover:bg-[var(--translucid)]"}`}
                >
                  Por quantidade
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setComboDraft((d) => ({ ...d, trigger_type: "value" }))
                  }
                  className={`flex-1 p-2 rounded-xl border border-[var(--translucid)] cursor-pointer text-sm font-semibold transition ${comboDraft.trigger_type === "value" ? "bg-brand-select text-white" : "hover:bg-[var(--translucid)]"}`}
                >
                  Por valor gasto
                </button>
              </div>
            </label>

            <label className="block">
              <div className="text-sm color-gray mb-1">
                {comboDraft.trigger_type === "quantity"
                  ? "Quantidade mínima"
                  : "Valor mínimo"}
              </div>
              <input
                type="text"
                inputMode="numeric"
                value={comboDraft.trigger_value}
                onChange={(e) => {
                  let value = e.target.value;
                  if (comboDraft.trigger_type === "quantity") {
                    value = value.replace(/[^0-9]/g, "");
                  } else {
                    value = value.replace(/[^0-9.,]/g, "").replace(",", ".");
                  }
                  setComboDraft((d) => ({ ...d, trigger_value: value }));
                }}
                className="w-full p-2 rounded-lg border border-translucid bg-translucid"
                placeholder={
                  comboDraft.trigger_type === "quantity"
                    ? "Ex: 6"
                    : "Ex: 100.00"
                }
              />
            </label>

            {/* Tipo de desconto */}
            <label className="block">
              <div className="text-sm color-gray mb-1">Tipo de desconto</div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setComboDraft((d) => ({
                      ...d,
                      discount_type: "percentage",
                    }))
                  }
                  className={`flex-1 p-2 rounded-xl border border-[var(--translucid)] cursor-pointer text-sm font-semibold transition ${comboDraft.discount_type === "percentage" ? "bg-brand-select text-white" : "hover:bg-[var(--translucid)]"}`}
                >
                  Porcentagem (%)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setComboDraft((d) => ({ ...d, discount_type: "fixed" }))
                  }
                  className={`flex-1 p-2 rounded-xl border border-[var(--translucid)] cursor-pointer text-sm font-semibold transition ${comboDraft.discount_type === "fixed" ? "bg-brand-select text-white" : "hover:bg-[var(--translucid)]"}`}
                >
                  Valor fixo ({getCurrencySymbol(menu?.currency)})
                </button>
              </div>
            </label>

            <label className="block">
              <div className="text-sm color-gray mb-1">
                {comboDraft.discount_type === "percentage"
                  ? "Percentual de desconto"
                  : "Valor do desconto"}
              </div>
              <input
                type="text"
                value={comboDraft.discount_value}
                onChange={(e) =>
                  setComboDraft((d) => ({
                    ...d,
                    discount_value: e.target.value
                      .replace(/[^0-9.,]/g, "")
                      .replace(",", "."),
                  }))
                }
                className="w-full p-2 rounded-lg border border-translucid bg-translucid"
                placeholder={
                  comboDraft.discount_type === "percentage" ? "15" : "20.00"
                }
              />
            </label>

            <div className="grid gap-2 pt-3">
              <button
                onClick={saveCombo}
                className="cursor-pointer p-2 bg-verde text-white font-semibold rounded-full hover:opacity-90 transition"
              >
                Salvar
              </button>
              <button
                onClick={() => {
                  setComboFormOpen(false);
                  setComboDraft(null);
                }}
                className="cursor-pointer p-2 font-semibold rounded-full hover:bg-[var(--translucid)] border border-[var(--translucid)] transition"
              >
                Cancelar
              </button>
            </div>
          </div>
        </GenericModal>
      )}

      {planModalOpen && planModalFeature && (
        <UpdatePlanModal
          onClose={closePlanModal}
          title={
            planModalFeature === "combos"
              ? "Combos"
              : planModalFeature === "promo_price"
              ? "Preços promocionais"
              : planModalFeature === "highlight_items"
                ? "Itens em destaque"
                : planModalFeature === "items_limit"
                  ? "Você atingiu o limite de itens do seu plano"
                  : planModalFeature === "categories_limit"
                    ? "Você atingiu o limite de categorias do seu plano"
                    : ""
          }
          text={
            planModalFeature.endsWith("_limit") && ["business", "enterprise"].includes(ownerRole)
              ? BUSINESS_LIMIT_TEXT
              : planModalFeature === "combos"
              ? "Assine o plano Plus para salvar seus combos. Monte combos com desconto automático e aumente o ticket médio."
              : planModalFeature === "promo_price"
              ? "Assine o plano Plus para salvar o preço promocional. Crie preços promocionais que chamam atenção e incentivam a decisão de compra no seu menu."
              : planModalFeature === "highlight_items"
                ? "Destaque os itens mais estratégicos do seu menu e guie o olhar dos clientes para o que mais vende."
                : planModalFeature === "items_limit"
                  ? "Faça upgrade para continuar adicionando/editando  produtos ao seu cardápio."
                  : planModalFeature === "categories_limit"
                    ? ownerRole === "free"
                      ? "Seu plano gratuito permite até 4 categorias. Faça upgrade para organizar melhor seu cardápio com mais categorias."
                      : ownerRole === "plus"
                        ? "Seu plano Plus permite até 10 categorias. Faça upgrade para continuar organizando seu cardápio."
                        : "Seu plano atual atingiu o limite de categorias."
                    : ""
          }
          image={
            planModalFeature === "promo_price"
              ? "https://rfgkalwtrxbiqrqwxmxf.supabase.co/storage/v1/object/sign/utilImages/promo_price.png?token=eyJraWQiOiJzdG9yYWdlLXVybC1zaWduaW5nLWtleV8xOTdiYmQzMC01Njg2LTQzNTQtOWE2ZS1iOTA4YjlmNGRhYjIiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJ1dGlsSW1hZ2VzL3Byb21vX3ByaWNlLnBuZyIsImlhdCI6MTc2ODU3MDk3NiwiZXhwIjo4MDc1NzcwOTc2fQ.LDuJ92gP47FRUDqCT2Jikc9SISU2IyNdhAetQ8KlU3U"
              : planModalFeature === "highlight_items"
                ? "https://rfgkalwtrxbiqrqwxmxf.supabase.co/storage/v1/object/sign/utilImages/starred_items.png?token=eyJraWQiOiJzdG9yYWdlLXVybC1zaWduaW5nLWtleV8xOTdiYmQzMC01Njg2LTQzNTQtOWE2ZS1iOTA4YjlmNGRhYjIiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJ1dGlsSW1hZ2VzL3N0YXJyZWRfaXRlbXMucG5nIiwiaWF0IjoxNzY4NTcxMTY5LCJleHAiOjgwNzU3NzExNjl9.v7wkyYJZ8fMn1b34AdPUEzBvz1_AtBtHQeI_tq5s1n8"
                : null
          }
          plan={planModalFeature.endsWith("_limit") ? undefined : "plus"}
          ctaText={planModalFeature.endsWith("_limit") && ["business", "enterprise"].includes(ownerRole) ? "Falar com o suporte" : undefined}
          onCta={() => {
            // promo/destaque resolvem no Plus; limite leva pro plano seguinte (Business: suporte)
            if (!planModalFeature.endsWith("_limit")) return goToPlan("plus");
            const next = nextPlan(ownerRole);
            if (next) goToPlan(next);
            else window.location.href = "/support";
          }}
        />
      )}
    </div>
  );
}
