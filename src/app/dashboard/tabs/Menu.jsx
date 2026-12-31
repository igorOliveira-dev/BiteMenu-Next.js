"use client";

import { useAlert } from "@/providers/AlertProvider";
import useMenu from "@/hooks/useMenu";
import {
  FaPen,
  FaCamera,
  FaChevronLeft,
  FaLightbulb,
  FaMapMarkerAlt,
  FaShareAlt,
  FaQrcode,
  FaPalette,
  FaMagic,
} from "react-icons/fa";
import { FiSettings } from "react-icons/fi";
import { HexColorPicker, HexColorInput } from "react-colorful";
import GenericModal from "@/components/GenericModal";
import { useEffect, useMemo, useRef, useState } from "react";
import Loading from "@/components/Loading";
import { COLOR_PALETTES } from "@/consts/colorPallets";
import MenuItems from "./components/menu/MenuItems";
import QrCodeModal from "./components/menu/QrCodeModal";
import StoreStatus from "./components/menu/StoreStatus";
import DiscoverStatus from "./components/menu/DiscoverStatus";
import BannerCropper, { BANNER_CROPS } from "./components/menu/BannerCropper";
import BannerImage, { BANNER_ASPECT_CLASS } from "@/components/BannerImage";
import { uploadItemImage } from "@/lib/uploadImage";
import { fileToWebp, cropToWebp } from "@/app/utils/imageToWebp";
import useModalBackHandler from "@/hooks/useModalBackHandler";
import useUser from "@/hooks/useUser";
import SurveyBanner from "@/components/CustomBanner";
import { LegacyPlanEndingBanner } from "@/components/LegacyPlanNotice";
import BillingAlert from "../components/BillingAlert";
import MenuImportNotice from "../components/MenuImportNotice";
import SetupGuide, { markMenuShared } from "../components/SetupGuide";
import FreeOrderLimitNotice from "../components/FreeOrderLimitNotice";
import { getContrastTextColor as contrastText } from "@/utils/color";
import { formatAddress } from "@/components/AddressFields";

const getContrastTextColor = (hex) => contrastText(hex, "#000000");

const Menu = (props) => {
  const {
    setSelectedTab,
    title: propTitle,
    setTitle: propSetTitle,
    description: propDescription,
    setAddress: propSetAddress,
    setDescription: propSetDescription,
    backgroundColor: propBg,
    setBackgroundColor: propSetBg,
    titleColor: propTitleColor,
    setTitleColor: propSetTitleColor,
    detailsColor: propDetailsColor,
    setDetailsColor: propSetDetailsColor,
    menuState,
    changedFields,
  } = props;

  const { profile } = useUser();
  // botão aparece pra todos; o AiAssistant avisa quem não é Business
  const openAiAssistant = () => window.dispatchEvent(new Event("open-ai-assistant"));

  const usingExternal = Array.isArray(menuState) && menuState.length === 2;
  const [externalState, externalSetState] = usingExternal ? menuState : [null, null];

  const title = usingExternal ? externalState.title : propTitle;
  const setTitle = usingExternal ? (v) => externalSetState((p) => ({ ...p, title: v })) : propSetTitle;

  const address = usingExternal
    ? externalState.addressDetails
      ? formatAddress(externalState.addressDetails)
      : externalState.address
    : propAddress;
  const setAddress = usingExternal ? (v) => externalSetState((p) => ({ ...p, address: v })) : propSetAddress;

  const description = usingExternal ? externalState.description : propDescription;
  const setDescription = usingExternal
    ? (v) => externalSetState((p) => ({ ...p, description: v }))
    : propSetDescription;

  const backgroundColor = usingExternal ? externalState.backgroundColor : propBg;
  const setBackgroundColor = usingExternal ? (v) => externalSetState((p) => ({ ...p, backgroundColor: v })) : propSetBg;

  const titleColor = usingExternal ? externalState.titleColor : propTitleColor;
  const setTitleColor = usingExternal ? (v) => externalSetState((p) => ({ ...p, titleColor: v })) : propSetTitleColor;

  const detailsColor = usingExternal ? externalState.detailsColor : propDetailsColor;
  const setDetailsColor = usingExternal
    ? (v) => externalSetState((p) => ({ ...p, detailsColor: v }))
    : propSetDetailsColor;

  const { menu, loading } = useMenu();
  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
  const externalUrl = menu?.slug ? `https://external.bitemenu.com.br/menu/${menu.slug}` : "";
  const customAlert = useAlert();

  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  // banner/logo values live in externalState.bannerFile / logoFile when usingExternal
  const bannerFile = usingExternal ? externalState.bannerFile : null;
  const bannerMobileFile = usingExternal ? externalState.bannerMobileFile : null;
  // imagens novas do modal, uma por tela (pode ser o mesmo arquivo nas duas)
  const NO_BANNER_FILES = { desktop: null, mobile: null };
  const [bannerFiles, setBannerFiles] = useState(NO_BANNER_FILES);
  const [bannerCropAreas, setBannerCropAreas] = useState(NO_BANNER_FILES);
  const logoFile = usingExternal ? externalState.logoFile : null;

  // temp files for modals (local to the component)
  const [tempBannerFile, setTempBannerFile] = useState(bannerFile ?? null);
  const [tempLogoFile, setTempLogoFile] = useState(logoFile ?? null);

  // titulo temporário
  const [tempTitle, setTempTitle] = useState(title);

  // modal booleans
  const [titleModalOpen, setTitleModalOpen] = useState(false);
  const [bannerModalOpen, setBannerModalOpen] = useState(false);
  const [logoModalOpen, setLogoModalOpen] = useState(false);
  const [watermarkModalOpen, setWatermarkModalOpen] = useState(false);

  const [showQrCode, setShowQrCode] = useState(false);

  // palette index
  const [paletteIndex, setPaletteIndex] = useState(0);
  // seletor de cor aberto (só um por vez; o nativo do Firefox/Linux não dá pra fechar via JS)
  const [openColorIdx, setOpenColorIdx] = useState(null);
  const colorListRef = useRef(null);
  useEffect(() => {
    if (openColorIdx === null) return;
    const close = (e) => {
      if (!colorListRef.current?.contains(e.target)) setOpenColorIdx(null);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [openColorIdx]);
  const colorFields = [
    { label: "Cor do fundo:", value: backgroundColor, setter: setBackgroundColor },
    { label: "Cor do título:", value: titleColor, setter: setTitleColor },
    { label: "Cor dos detalhes:", value: detailsColor, setter: setDetailsColor },
  ];
  // seletor usado inline (barra expandida) e no popover (barra recolhida)
  const colorPicker = (item) => (
    <>
      <HexColorPicker color={item.value} onChange={item.setter} style={{ width: "100%", height: 140 }} />
      <HexColorInput
        prefixed
        color={item.value}
        onChange={item.setter}
        aria-label={`Hexadecimal: ${item.label}`}
        className="w-full p-2 rounded-xl border border-translucid bg-translucid text-sm uppercase"
      />
    </>
  );

  // barra direita recolhida (desktop): lido após o mount pra não dar erro de hidratação
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem("dashboard-rightbar-collapsed") === "1");
    } catch {}
  }, []);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    setOpenColorIdx(null);
    try {
      localStorage.setItem("dashboard-rightbar-collapsed", next ? "1" : "0");
    } catch {}
  };

  const [slug, setSlug] = useState("");

  useEffect(() => {
    if (menu?.slug) setSlug(menu.slug);
  }, [menu?.slug]);

  const anyModalOpen = titleModalOpen || bannerModalOpen || logoModalOpen;

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    const s = menu?.slug || slug;
    if (!s) return "";
    return `${window.location.origin}/menu/${s}`;
  }, [menu?.slug, slug]);

  const openShare = () => {
    if (!shareUrl) return;
    markMenuShared(profile);
    setShowQrCode(true);
  };

  const openBannerModal = () => {
    setTempBannerFile(bannerFile ?? null);
    setBannerFiles(NO_BANNER_FILES);
    setBannerCropAreas(NO_BANNER_FILES);
    setBannerModalOpen(true);
  };

  const openLogoModal = () => {
    setTempLogoFile(logoFile ?? null);
    setLogoModalOpen(true);
  };

  // guia inicial: categorias vêm do MenuItems (null = ainda carregando)
  const [categories, setCategories] = useState(null);
  const itemsRef = useRef(null);
  const openConfigSection = (section) => {
    try {
      sessionStorage.setItem("configMenuSection", section);
    } catch {}
    setSelectedTab("configMenu");
  };

  // função de fechar modais
  const closeAllModals = () => {
    setTitleModalOpen(false);
    setWatermarkModalOpen(false);
    setBannerModalOpen(false);
    setLogoModalOpen(false);
  };

  // Fecha cada modal com o botão Voltar, sem duplicar lógica de history
  useModalBackHandler(titleModalOpen, () => setTitleModalOpen(false));
  useModalBackHandler(watermarkModalOpen, () => setWatermarkModalOpen(false));
  useModalBackHandler(bannerModalOpen, () => setBannerModalOpen(false));
  useModalBackHandler(logoModalOpen, () => setLogoModalOpen(false));

  // synchronize temp files when external files change
  useEffect(() => {
    if (usingExternal) {
      setTempBannerFile(bannerFile ?? null);
      setTempLogoFile(logoFile ?? null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bannerFile, logoFile]);

  // previews with cleanup
  const [bannerPreview, setBannerPreview] = useState(null);
  const bannerPreviewRef = useRef(null);
  useEffect(() => {
    if (bannerPreviewRef.current) {
      URL.revokeObjectURL(bannerPreviewRef.current);
      bannerPreviewRef.current = null;
    }
    if (bannerFile instanceof File) {
      const url = URL.createObjectURL(bannerFile);
      bannerPreviewRef.current = url;
      setBannerPreview(url);
    } else {
      setBannerPreview(bannerFile ?? null);
    }
    return () => {
      if (bannerPreviewRef.current) {
        URL.revokeObjectURL(bannerPreviewRef.current);
        bannerPreviewRef.current = null;
      }
    };
  }, [bannerFile]);

  const [logoPreview, setLogoPreview] = useState(null);
  const logoPreviewRef = useRef(null);
  useEffect(() => {
    if (logoPreviewRef.current) {
      URL.revokeObjectURL(logoPreviewRef.current);
      logoPreviewRef.current = null;
    }
    if (logoFile instanceof File) {
      const url = URL.createObjectURL(logoFile);
      logoPreviewRef.current = url;
      setLogoPreview(url);
    } else {
      setLogoPreview(logoFile ?? null);
    }
    return () => {
      if (logoPreviewRef.current) {
        URL.revokeObjectURL(logoPreviewRef.current);
        logoPreviewRef.current = null;
      }
    };
  }, [logoFile]);

  // temp previews for modal (with cleanup)
  const bannerSources = useMemo(
    () => ({
      desktop: bannerFiles.desktop && URL.createObjectURL(bannerFiles.desktop),
      mobile: bannerFiles.mobile && URL.createObjectURL(bannerFiles.mobile),
    }),
    [bannerFiles],
  );
  useEffect(
    () => () => Object.values(bannerSources).forEach((url) => url && URL.revokeObjectURL(url)),
    [bannerSources],
  );

  const [tempLogoPreview, setTempLogoPreview] = useState(null);
  const tempLogoRef = useRef(null);
  useEffect(() => {
    if (tempLogoRef.current) {
      URL.revokeObjectURL(tempLogoRef.current);
      tempLogoRef.current = null;
    }
    if (tempLogoFile instanceof File) {
      const url = URL.createObjectURL(tempLogoFile);
      tempLogoRef.current = url;
      setTempLogoPreview(url);
    } else {
      setTempLogoPreview(tempLogoFile ?? null);
    }
    return () => {
      if (tempLogoRef.current) {
        URL.revokeObjectURL(tempLogoRef.current);
        tempLogoRef.current = null;
      }
    };
  }, [tempLogoFile]);

  // file input handlers for modal
  // imagem principal: vale para as duas telas
  const setBannerBoth = (file) => {
    setBannerCropAreas(NO_BANNER_FILES);
    setBannerFiles({ desktop: file, mobile: file });
  };
  const handleTempBannerChange = (e) => {
    if (e.target.files?.length) setBannerBoth(e.target.files[0]);
    e.target.value = "";
  };
  const handleTempLogoChange = (e) => {
    if (e.target.files?.length) setTempLogoFile(e.target.files[0]);
    e.target.value = "";
  };

  // imagem só para uma tela; se a outra tela não tem imagem própria, vira a principal
  // (banner antigo sem recorte de celular usa a imagem do computador no celular)
  const pickBannerFor = (mode, file) => {
    const otherHasOwn =
      mode === "mobile"
        ? tempBannerFile || bannerFiles.desktop
        : bannerFiles.mobile || (tempBannerFile && bannerMobileFile);
    if (!otherHasOwn) return setBannerBoth(file);
    setBannerCropAreas((a) => ({ ...a, [mode]: null }));
    setBannerFiles((f) => ({ ...f, [mode]: file }));
  };

  // apply temp files to central state
  const applyTempBanner = async () => {
    if (!usingExternal) return closeAllModals();

    try {
      setUploadingBanner(true);

      // nenhuma imagem nova: só remove (se pediu) ou fecha
      if (!bannerFiles.desktop && !bannerFiles.mobile) {
        if (!tempBannerFile) externalSetState((p) => ({ ...p, bannerFile: null, bannerMobileFile: null }));
        closeAllModals();
        return;
      }

      const userId = menu?.owner_id;

      // recorta só as telas que receberam imagem nova
      const [desktopWebp, mobileWebp] = await Promise.all(
        ["desktop", "mobile"].map(
          (key) =>
            bannerFiles[key] &&
            cropToWebp(bannerFiles[key], bannerCropAreas[key], {
              aspect: BANNER_CROPS[key].aspect,
              maxWidth: BANNER_CROPS[key].maxWidth,
              name: `banner-${key}.webp`,
            }),
        ),
      );

      // o mobile vai no slot de "thumb" do upload quando as duas mudam juntas
      let next;
      if (desktopWebp && mobileWebp) {
        const r = await uploadItemImage(desktopWebp, mobileWebp, userId);
        next = { bannerFile: r.url, bannerMobileFile: r.thumbUrl };
      } else if (desktopWebp) {
        const r = await uploadItemImage(desktopWebp, null, userId);
        next = { bannerFile: r.url };
      } else {
        const r = await uploadItemImage(mobileWebp, null, userId);
        next = { bannerMobileFile: r.url };
      }

      externalSetState((p) => ({ ...p, ...next }));
      closeAllModals();
    } catch (err) {
      console.error(err);
      customAlert("Erro ao enviar banner", "error");
    } finally {
      setUploadingBanner(false);
    }
  };

  const applyTempLogo = async () => {
    if (!usingExternal) return closeAllModals();

    try {
      setUploadingLogo(true);

      if (!tempLogoFile) {
        externalSetState((p) => ({ ...p, logoFile: null }));
        closeAllModals();
        return;
      }

      const userId = menu?.owner_id;
      const webp = await fileToWebp(tempLogoFile, {
        maxBytes: 80 * 1024,
        maxDimension: 256,
        minDimension: 128,
        startQuality: 0.9,
        minQuality: 0.6,
        force: true,
      });

      const result = await uploadItemImage(webp, null, userId);

      externalSetState((p) => ({
        ...p,
        logoFile: result.url,
      }));
      closeAllModals();
    } catch (err) {
      console.error(err);
      customAlert("Erro ao enviar logo", "error");
    } finally {
      setUploadingLogo(false);
    }
  };

  const removeLogo = () => {
    if (usingExternal) externalSetState((p) => ({ ...p, logoFile: null }));
  };

  const copyLink = () => {
    if (!menu) return customAlert("Menu não carregado ainda", "error");
    const fullUrl = `${baseUrl}/menu/${menu.slug}`;
    navigator.clipboard
      .writeText(fullUrl)
      .then(() => customAlert("Link copiado!"))
      .catch(() => customAlert("Erro ao copiar link", "error"));
  };
  const accessMenu = () => {
    window.open(`${baseUrl}/menu/${menu?.slug}`, "_blank");
  };

  const suggestRandomPalette = () => {
    let next = Math.floor(Math.random() * COLOR_PALETTES.length);
    while (next === paletteIndex) {
      next = Math.floor(Math.random() * COLOR_PALETTES.length);
    }
    setPaletteIndex(next);
    const { bg, title, details } = COLOR_PALETTES[next];
    if (usingExternal) {
      externalSetState((p) => ({ ...p, backgroundColor: bg, titleColor: title, detailsColor: details }));
    } else {
      if (typeof setBackgroundColor === "function") setBackgroundColor(bg);
      if (typeof setTitleColor === "function") setTitleColor(title);
      if (typeof setDetailsColor === "function") setDetailsColor(details);
    }
  };

  if (loading) return <Loading />;
  if (!menu) return <p>Você ainda não criou seu menu.</p>;

  return (
    <>
      <div className="px-2 lg:grid lg:grid-cols-1">
        <div
          className={`flex lg:hidden flex-col items-end gap-2 ${
            changedFields.length > 0 ? "bottom-54" : "bottom-20"
          } right-4 fixed z-90`}
        >
          <button
            onClick={openAiAssistant}
            className="flex cursor-pointer px-4 py-2 bg-brand-surface border border-brand-line shadow-[0_4px_16px_var(--shadow)] font-semibold rounded-full hover:opacity-90 transition items-center justify-center"
          >
            <FaMagic className="text-lg mr-2 text-brasa" />
            Bite Menu IA
          </button>
          <button
            onClick={() => setSelectedTab("configMenu")}
            className="flex cursor-pointer px-4 py-2 bg-brand-surface border border-brand-line shadow-[0_4px_16px_var(--shadow)] font-semibold rounded-full hover:opacity-90 transition items-center justify-center"
          >
            <FiSettings className="text-xl mr-2" />
            Configurar cardápio
          </button>
        </div>
        <div
          className={`md:m-auto lg:m-2 ${collapsed ? "lg:w-[calc(100%-84px)]" : "lg:w-[calc(100%-30dvw+16px)]"} lg:transition-[width] lg:duration-200 min-h-[calc(100dvh-110px)]`}
        >
          {/* ESPAÇO PARA BANNER!!! */}
          <BillingAlert onRegularize={() => setSelectedTab("planDetails")} className="my-2" />
          <FreeOrderLimitNotice menuId={menu?.id} />
          <SetupGuide
            menu={menu}
            state={externalState}
            changedFields={changedFields}
            categories={categories}
            onLogo={openLogoModal}
            onBanner={openBannerModal}
            onItems={() => itemsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
            onShare={openShare}
            onConfig={openConfigSection}
          />
          <MenuImportNotice userId={profile?.id} />
          <LegacyPlanEndingBanner />
          <SurveyBanner />
          <div className="menu-font min-h-[calc(100dvh-110px)] pb-2" style={{ backgroundColor }}>
            {/* Banner */}
            <div className={`relative w-full max-w-full ${BANNER_ASPECT_CLASS}`}>
              {bannerPreview ? (
                <BannerImage desktop={bannerPreview} mobile={bannerMobileFile} alt="Preview do banner" />
              ) : (
                <div
                  className="bg-translucid relative w-full h-full rounded-xl flex items-center justify-center"
                  style={{
                    backgroundColor: getContrastTextColor(backgroundColor) === "white" ? "#ffffff30" : "#00000030",
                    color: getContrastTextColor(backgroundColor) === "white" ? "#ccc" : "#555",
                  }}
                >
                  <p>Banner</p>
                </div>
              )}
              <button
                onClick={openBannerModal}
                className="cursor-pointer absolute inset-0 flex items-end justify-end opacity-75 hover:opacity-100 transition"
              >
                <div className="m-3 p-2.5 rounded-full bg-black/55 backdrop-blur-sm transition">
                  <FaCamera className="text-lg text-white" />
                </div>
              </button>
              <StoreStatus
                setSelectedTab={setSelectedTab}
                hours={usingExternal ? externalState.hours : menu.hours}
                timezone={usingExternal ? externalState.timezone : menu.timezone}
              />
              <DiscoverStatus
                setSelectedTab={setSelectedTab}
                menuState={usingExternal ? menuState : null}
                saveAll={props.saveAll}
                unsaved={(changedFields || []).some((k) => ["discoverable", "discoverLanding", "discoverLinks", "addressDetails", "address", "slug"].includes(k))}
              />
            </div>

            <div className="flex items-center py-4 px-4">
              {/* Logo */}
              <div className="relative w-full max-w-[80px] aspect-[1/1]">
                {logoPreview ? (
                  <img
                    alt="Preview da logo"
                    src={logoPreview}
                    className="object-cover rounded-lg cursor-pointer w-full h-full"
                  />
                ) : (
                  <div
                    className="bg-translucid relative w-full max-w-[80px] aspect-[1/1] rounded-xl flex items-center justify-center"
                    style={{
                      backgroundColor: getContrastTextColor(backgroundColor) === "white" ? "#ffffff30" : "#00000030",
                      color: getContrastTextColor(backgroundColor) === "white" ? "#ccc" : "#555",
                    }}
                  >
                    <p>Logo</p>
                  </div>
                )}
                <button
                  onClick={openLogoModal}
                  className="cursor-pointer absolute inset-0 flex items-end justify-end opacity-75 hover:opacity-100 transition"
                >
                  <div className="m-1 p-1.5 rounded-full bg-black/55 backdrop-blur-sm transition">
                    <FaCamera className="text-xs text-white" />
                  </div>
                </button>
              </div>

              <div className="ml-4">
                {/* Título */}
                <div className="flex items-center">
                  <h1 className="text-xl md:text-2xl font-bold" style={{ color: titleColor }}>
                    {title}
                  </h1>
                  <button onClick={() => setTitleModalOpen(true)}>
                    <FaPen className="cursor-pointer font-xl text-white opacity-75 ml-2 hover:opacity-70 transition" />
                  </button>
                </div>
                {profile?.role == "free" && (
                  <p
                    onClick={() => setWatermarkModalOpen(true)}
                    className="cursor-pointer text-[11px] xs:text-xs mt-1 hover:underline"
                    style={{ color: getContrastTextColor(backgroundColor) === "white" ? "#ccc" : "#333" }}
                  >
                    Remover marca d'água ↗
                  </p>
                )}
              </div>
            </div>

            <p
              className="px-4 flex items-center mb-2"
              style={{ color: getContrastTextColor(backgroundColor) === "white" ? "#ccc" : "#333" }}
            >
              {address && address !== "" && (
                <>
                  <FaMapMarkerAlt className="inline mr-2" />
                  {address}
                </>
              )}
            </p>

            <p
              className="mx-4 text-sm"
              style={{ color: getContrastTextColor(backgroundColor) === "white" ? "#ccc" : "#333" }}
            >
              {description}
            </p>

            <div ref={itemsRef}>
              <MenuItems
                backgroundColor={backgroundColor}
                detailsColor={detailsColor}
                changedFields={changedFields}
                onOpenStock={() => setSelectedTab("stock")}
                onCategoriesChange={setCategories}
              />
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <aside
          className={`hidden m-2 fixed right-0 rounded-2xl bg-translucid border border-translucid ${collapsed ? "w-16 p-2" : "w-[calc(30dvw-36px)] p-4"} transition-[width] duration-200 shadow-[0_0_10px_var(--shadow)] lg:flex flex-col gap-3 ${collapsed ? "overflow-visible" : "overflow-y-auto"} h-[calc(100dvh-110px)]`}
        >
          <button
            onClick={toggleCollapsed}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expandir painel" : "Recolher painel"}
            title={collapsed ? "Expandir painel" : "Recolher painel"}
            className={`flex shrink-0 cursor-pointer items-center h-10 rounded-xl hover-bg-translucid transition-colors color-gray ${collapsed ? "justify-center" : "justify-start px-3"}`}
          >
            <FaChevronLeft className={`text-sm transition-transform duration-200 ${collapsed ? "" : "rotate-180"}`} />
          </button>

          {collapsed ? (
            <>
              <button
                onClick={openShare}
                title="Opções de compartilhamento"
                aria-label="Opções de compartilhamento"
                className="cursor-pointer flex shrink-0 items-center justify-center h-10 bg-azul text-white rounded-full hover:opacity-90 transition"
              >
                <FaShareAlt className="text-lg" />
              </button>

              <div ref={colorListRef} className="flex flex-col items-center gap-2 pt-4">
                {colorFields.map((item, idx) => (
                  <div key={idx} className="relative">
                    <button
                      type="button"
                      onClick={() => setOpenColorIdx(openColorIdx === idx ? null : idx)}
                      title={item.label.replace(":", "")}
                      aria-label={item.label.replace(":", "")}
                      aria-expanded={openColorIdx === idx}
                      className="block h-8 w-8 rounded-lg border border-translucid cursor-pointer hover:opacity-80 transition"
                      style={{ backgroundColor: item.value }}
                    />
                    {openColorIdx === idx && (
                      <div className="absolute right-full top-0 mr-4 w-56 p-3 flex flex-col gap-2 rounded-xl bg-[var(--background)] border border-translucid shadow-[0_0_10px_var(--shadow)]">
                        <span className="text-sm font-semibold">{item.label.replace(":", "")}</span>
                        {colorPicker(item)}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-auto flex flex-col gap-2">
                <button
                  onClick={openAiAssistant}
                  title="Bite Menu IA"
                  aria-label="Bite Menu IA"
                  className="cursor-pointer flex shrink-0 items-center justify-center h-10 border border-brand-line hover:bg-[var(--translucid)] rounded-full transition"
                >
                  <FaMagic className="text-lg text-brasa" />
                </button>
                <button
                  onClick={() => setSelectedTab("configMenu")}
                  title="Configurar cardápio"
                  aria-label="Configurar cardápio"
                  className="cursor-pointer flex shrink-0 items-center justify-center h-10 border border-brand-line hover:bg-[var(--translucid)] rounded-full transition"
                >
                  <FiSettings className="text-xl" />
                </button>
              </div>
            </>
          ) : (
            <>
              {/* Compartilhar */}
              <section className="rounded-xl border border-translucid bg-translucid p-3">
                <p className="flex items-center gap-2 font-semibold">
                  <FaShareAlt className="color-gray" /> Compartilhe seu cardápio
                </p>
                <p className="mt-1 text-xs color-gray">Gere o QR Code ou copie o link para enviar aos seus clientes.</p>
                <button
                  onClick={openShare}
                  className="cursor-pointer w-full mt-3 p-2 bg-azul text-white font-semibold rounded-full hover:opacity-90 transition flex items-center justify-center gap-2"
                >
                  <FaQrcode /> Opções de compartilhamento
                </button>
              </section>
    
              {/* Cores */}
              <section className="rounded-xl border border-translucid bg-translucid p-3">
                <p className="flex items-center gap-2 font-semibold">
                  <FaPalette className="color-gray" /> Cores do cardápio
                </p>
    
                <div ref={colorListRef} className="mt-3 flex flex-col gap-1">
                  {colorFields.map((item, idx) => (
                    <div key={idx}>
                      <button
                        type="button"
                        onClick={() => setOpenColorIdx(openColorIdx === idx ? null : idx)}
                        className="flex w-full items-center gap-3 rounded-xl p-2 cursor-pointer hover-bg-translucid transition text-left"
                        aria-label={item.label}
                        aria-expanded={openColorIdx === idx}
                      >
                        <span
                          className="h-8 w-8 shrink-0 rounded-lg border border-translucid"
                          style={{ backgroundColor: item.value }}
                        />
                        <span className="text-sm flex-1">{item.label.replace(":", "")}</span>
                        <span className="text-xs color-gray uppercase">{item.value}</span>
                      </button>
                      {openColorIdx === idx && <div className="p-2 flex flex-col gap-2">{colorPicker(item)}</div>}
                    </div>
                  ))}
                </div>
    
                <button
                  type="button"
                  onClick={suggestRandomPalette}
                  className="custom-gray-button has-icon w-full justify-center mt-3"
                >
                  <FaLightbulb /> Sugerir cores
                </button>
              </section>
    
              {/* Bite Menu IA + Configurações */}
              <div className="mt-auto flex flex-col gap-2">
                <button
                  onClick={openAiAssistant}
                  className="cursor-pointer w-full p-3 border border-brand-line hover:bg-[var(--translucid)] font-semibold rounded-full transition flex items-center justify-center gap-2"
                >
                  <FaMagic className="text-lg text-brasa" />
                  Bite Menu IA
                </button>
                <button
                  onClick={() => setSelectedTab("configMenu")}
                  className="cursor-pointer w-full p-3 border border-brand-line hover:bg-[var(--translucid)] font-semibold rounded-full transition flex items-center justify-center gap-2"
                >
                  <FiSettings className="text-xl" />
                  Configurar cardápio
                </button>
              </div>
            </>
          )}
        </aside>
      </div>

      {/* MODALS */}
      {titleModalOpen && (
        <GenericModal title="Alterar nome" onClose={closeAllModals} wfull size="md">
          <input
            type="text"
            placeholder="Novo título"
            value={tempTitle ?? ""}
            onChange={(e) => {
              const v = e.target.value.slice(0, 30);
              setTempTitle(v);
            }}
            maxLength={30}
            className="w-full p-2 rounded-xl border bg-translucid mb-4"
          />

          <div className="flex items-center justify-between mt-2">
            <div className="text-sm color-gray">{(tempTitle || "").length}/30</div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => {
                setTempTitle(propTitle);
                closeAllModals();
              }}
              className="cursor-pointer px-4 py-2 border border-brand-line hover:bg-[var(--translucid)] rounded-full transition"
            >
              Cancelar
            </button>
            <button
              onClick={() => {
                setTitle(tempTitle);
                closeAllModals();
              }}
              className="cursor-pointer px-4 py-2 bg-verde text-white rounded-full transition hover:opacity-90"
            >
              Salvar
            </button>
          </div>
        </GenericModal>
      )}

      {watermarkModalOpen && (
        <GenericModal title="Remover marca d'água" onClose={closeAllModals} wfull size="md">
          <p className="text-[var(--gray)] mb-8">
            Utilize qualquer plano pago para remover a marca d'água do seu menu!
          </p>
          <a href="/dashboard/pricing" className="block text-center cursor-pointer cta-button w-full">
            Ver planos
          </a>
        </GenericModal>
      )}

      {bannerModalOpen && (
        <GenericModal title="Alterar banner" onClose={closeAllModals} wfull size="md">
          {tempBannerFile || bannerFiles.desktop || bannerFiles.mobile ? (
            <BannerCropper
              sources={bannerSources}
              saved={{ desktop: tempBannerFile, mobile: tempBannerFile && (bannerMobileFile || tempBannerFile) }}
              onAreaChange={(mode, area) => setBannerCropAreas((a) => ({ ...a, [mode]: area }))}
              onPick={pickBannerFor}
              onPickBoth={setBannerBoth}
              onRemove={() => {
                setTempBannerFile(null);
                setBannerFiles(NO_BANNER_FILES);
              }}
            />
          ) : (
            <label className="text-center flex flex-col items-center justify-center w-full h-30 border border-dashed border-[var(--high-translucid)] rounded-2xl cursor-pointer hover:bg-[var(--low-translucid)] transition-all overflow-hidden">
              <span className="color-gray">Clique aqui para inserir seu banner (recomendado 1640px de largura ou mais)</span>
              <input type="file" accept="image/*" className="hidden" onChange={handleTempBannerChange} />
            </label>
          )}
          <div className="flex justify-end gap-2 mt-4">
            <button onClick={closeAllModals} className="cursor-pointer px-4 py-2 border border-brand-line hover:bg-[var(--translucid)] rounded-full transition">
              Cancelar
            </button>
            <button
              onClick={applyTempBanner}
              disabled={uploadingBanner}
              className="cursor-pointer px-4 py-2 bg-verde text-white rounded-full transition hover:opacity-90 disabled:opacity-60"
            >
              {uploadingBanner ? "Enviando..." : "Salvar"}
            </button>
          </div>
        </GenericModal>
      )}

      {logoModalOpen && (
        <GenericModal title="Alterar logo" onClose={closeAllModals} wfull size="md">
          <label className="text-center flex flex-col items-center justify-center w-30 h-30 border border-dashed border-[var(--high-translucid)] rounded-2xl cursor-pointer hover:bg-[var(--low-translucid)] transition-all overflow-hidden">
            {tempLogoPreview ? (
              <img src={tempLogoPreview} alt="Preview temporário" className="object-cover w-full h-full" />
            ) : (
              <span className="color-gray m-4">Clique aqui para inserir sua logo (1:1)</span>
            )}
            <input type="file" accept="image/*" className="hidden" onChange={handleTempLogoChange} />
          </label>
          {tempLogoFile && (
            <button onClick={() => setTempLogoFile(null)} className="mt-1 text-sm text-brand-red hover:underline">
              Remover logo
            </button>
          )}
          <div className="flex justify-end gap-2 mt-4">
            <button onClick={closeAllModals} className="cursor-pointer px-4 py-2 border border-brand-line hover:bg-[var(--translucid)] rounded-full transition">
              Cancelar
            </button>
            <button
              onClick={applyTempLogo}
              disabled={uploadingLogo}
              className="cursor-pointer px-4 py-2 bg-verde text-white rounded-full transition hover:opacity-90 disabled:opacity-60"
            >
              {uploadingLogo ? "Enviando..." : "Salvar"}
            </button>
          </div>
        </GenericModal>
      )}
      <QrCodeModal
        isOpen={showQrCode}
        onClose={() => setShowQrCode(false)}
        url={shareUrl}
        externalUrl={externalUrl}
        filename={`qrcode-${menu?.slug || slug || "menu"}`}
        onToast={(msg, type) => customAlert(msg, type === "error" ? "error" : undefined)}
      />
    </>
  );
};

export default Menu;
