import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useResponsive } from '../hooks/useResponsive';
import { useLanguage } from '../theme/LanguageContext';
import { EquippedAccessory, useStudentAuth } from '../theme/StudentAuthContext';
import { getAccessorySlot } from '../utils/dinoGarmentArtwork';
import { parkShopBg, wardrobeStudioBg } from '../utils/shopAssetManifest';
import { svgToDataUri } from './fun_zone/FunZoneShared';
import { DinoAccessoryThumbnail, TalkingDinoAvatar } from './TalkingDinoAvatar';

export interface ShopAccessoryItem {
  id: number;
  code: string;
  title: string;
  description: string;
  category: string;
  icon_emoji: string;
  visual_key: string;
  color_hex: string;
  image_url?: string | null;
  fit_config?: Record<string, any>;
  price_coins: number;
  is_published: boolean;
  is_active: boolean;
  owned: boolean;
  is_equipped: boolean;
}

interface ShopCatalogPayload {
  coins_balance: number;
  equipped_codes: string[];
  equipped_accessories: EquippedAccessory[];
  items: ShopAccessoryItem[];
}

export interface DinoShopPanelProps {
  apiUrl: string;
  onBalanceChanged?: () => void;
  onEarnCoins?: () => void;
}

type StudioTab = 'shop' | 'collection' | 'wearing';

const SHOP_CATEGORIES: {
  key: string;
  label: string;
  tamil: string;
  visual_key: string;
  color_hex: string;
}[] = [
  { key: 'all', label: 'All', tamil: 'எல்லாம்', visual_key: 'tshirt_star', color_hex: '#7C3AED' },
  { key: 'hat', label: 'Hats', tamil: 'தொப்பி', visual_key: 'hat_explorer', color_hex: '#2563EB' },
  { key: 'crown', label: 'Crowns', tamil: 'கிரீடம்', visual_key: 'crown_royal', color_hex: '#F59E0B' },
  { key: 'glasses', label: 'Glasses', tamil: 'கண்ணாடி', visual_key: 'glasses_cool', color_hex: '#1E293B' },
  { key: 'headphones', label: 'Audio', tamil: 'ஒலி', visual_key: 'headphones_studio', color_hex: '#0284C7' },
  { key: 'tshirt', label: 'T-Shirts', tamil: 'டி-ஷர்ட்', visual_key: 'tshirt_star', color_hex: '#7C3AED' },
  { key: 'jacket', label: 'Jackets', tamil: 'ஜாக்கெட்', visual_key: 'jacket_campus', color_hex: '#1D4ED8' },
  { key: 'hoodie', label: 'Hoodies', tamil: 'ஹூடி', visual_key: 'hoodie_dino', color_hex: '#EAB308' },
  { key: 'scarf', label: 'Scarves', tamil: 'தாவணி', visual_key: 'scarf_warm', color_hex: '#DC2626' },
  { key: 'bowtie', label: 'Bow Ties', tamil: 'போ டை', visual_key: 'bowtie_coral', color_hex: '#EC4899' },
  { key: 'backpack', label: 'Bags', tamil: 'பைகள்', visual_key: 'backpack_galaxy', color_hex: '#6D28D9' },
  { key: 'shoes', label: 'Shoes', tamil: 'காலணி', visual_key: 'shoes_sneakers', color_hex: '#16A34A' },
  { key: 'costume', label: 'Capes', tamil: 'உடைகள்', visual_key: 'costume_cape', color_hex: '#DC2626' },
  { key: 'accessory', label: 'Extras', tamil: 'கூடுதல்', visual_key: 'acc_pencil', color_hex: '#CA8A04' },
];

const WEARING_SLOTS = [
  { slot: 'head_top', label: 'Hat / Crown', tamil: 'தொப்பி / கிரீடம்', cat: 'hat', vkey: 'hat_explorer' },
  { slot: 'ears', label: 'Headphones', tamil: 'ஹெட்போன்', cat: 'headphones', vkey: 'headphones_studio' },
  { slot: 'eyes', label: 'Glasses', tamil: 'கண்ணாடி', cat: 'glasses', vkey: 'glasses_cool' },
  { slot: 'neck', label: 'Neckwear', tamil: 'கழுத்து அணி', cat: 'scarf', vkey: 'scarf_warm' },
  { slot: 'torso', label: 'Top / Outfit', tamil: 'மேல் உடை', cat: 'tshirt', vkey: 'tshirt_star' },
  { slot: 'back', label: 'Backpack', tamil: 'பள்ளிப் பை', cat: 'backpack', vkey: 'backpack_galaxy' },
  { slot: 'feet', label: 'Shoes', tamil: 'காலணி', cat: 'shoes', vkey: 'shoes_sneakers' },
  { slot: 'hand', label: 'Hand Extra', tamil: 'கையில்', cat: 'accessory', vkey: 'acc_pencil' },
];

const SHOP_STALL_ICON_URI = svgToDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44">
    <rect x="7" y="18" width="30" height="20" rx="3" fill="#FFFBEB" stroke="#D97706" stroke-width="2"/>
    <rect x="11" y="23" width="12" height="10" rx="2" fill="#BAE6FD" stroke="#0284C7" stroke-width="1.5"/>
    <rect x="26" y="23" width="8" height="15" rx="1.5" fill="#F59E0B"/>
    <path d="M4 16 L8 6 H36 L40 16 Z" fill="#EF4444" stroke="#991B1B" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M12 6 L10 16 H18 L18 6 Z M26 6 L26 16 H34 L32 6 Z" fill="#FFFFFF"/>
    <path d="M4 16 Q8 21 13 16 Q17 21 22 16 Q26 21 31 16 Q35 21 40 16" fill="#DC2626" stroke="#991B1B" stroke-width="1.2"/>
  </svg>`
);

const GOLD_COIN_ICON_URI = svgToDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36">
    <circle cx="18" cy="18" r="16" fill="#FACC15" stroke="#B45309" stroke-width="2.4"/>
    <circle cx="18" cy="18" r="12" fill="#FDE047" stroke="#EAB308" stroke-width="1.4"/>
    <polygon points="18,9 20.6,14.5 26.6,15.3 22.2,19.4 23.3,25.4 18,22.4 12.7,25.4 13.8,19.4 9.4,15.3 15.4,14.5" fill="#D97706"/>
  </svg>`
);

const SPROUT_LEAF_URI = svgToDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="24" viewBox="0 0 28 24">
    <path d="M14 22 C14 14, 7 8, 2 7 C5 14, 9 18, 14 22 Z" fill="#22C55E" stroke="#15803D" stroke-width="1.2"/>
    <path d="M14 22 C15 12, 22 5, 26 4 C24 12, 19 18, 14 22 Z" fill="#4ADE80" stroke="#15803D" stroke-width="1.2"/>
  </svg>`
);

export function DinoShopPanel({
  apiUrl,
  onBalanceChanged,
  onEarnCoins,
}: DinoShopPanelProps) {
  const { width } = useResponsive();
  const { t } = useLanguage();
  const { student, sessionToken, refreshProfile, handleUnauthorized } = useStudentAuth();

  const isDesktopShop = width >= 980;
  const isCompactPhone = width < 440;
  const shopGridColumns = isDesktopShop ? (width >= 1460 ? 3 : 2) : width >= 680 ? 3 : width >= 340 ? 2 : 1;

  const [catalog, setCatalog] = useState<ShopCatalogPayload | null>(null);
  const [activeTab, setActiveTab] = useState<StudioTab>('shop');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewItem, setPreviewItem] = useState<ShopAccessoryItem | null>(null);
  const [celebrateKey, setCelebrateKey] = useState(0);
  const [dinoReaction, setDinoReaction] = useState<'tryon' | 'purchase' | 'equip' | undefined>(undefined);
  const purchaseInFlightRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadShop = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/student/games/shop`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as ShopCatalogPayload;
      setCatalog(data);
    } finally {
      setLoading(false);
    }
  }, [apiUrl, sessionToken, handleUnauthorized]);

  useEffect(() => {
    void loadShop();
  }, [loadShop]);

  const allItems = catalog?.items ?? [];
  const coins = catalog?.coins_balance ?? student?.coinsBalance ?? 0;
  const savedEquippedCodes = catalog?.equipped_codes ?? [];

  // Layer student's saved equipped items + any active Try On preview in its compatible slot
  const activeStageAccessories = useMemo(() => {
    const byCode = new Map(allItems.map((it) => [it.code, it]));
    const savedObjs = savedEquippedCodes
      .map((c) => byCode.get(c))
      .filter((x): x is ShopAccessoryItem => Boolean(x));

    let combined: ShopAccessoryItem[] = savedObjs;
    if (previewItem) {
      const pvSlot = getAccessorySlot(previewItem.category);
      combined = [
        ...savedObjs.filter((it) => getAccessorySlot(it.category) !== pvSlot),
        previewItem,
      ];
    }

    return combined.map((it) => ({
      code: it.code,
      title: it.title,
      category: it.category,
      icon_emoji: it.icon_emoji,
      visual_key: it.visual_key,
      color_hex: it.color_hex,
      image_url: it.image_url,
      fit_config: it.fit_config,
    }));
  }, [allItems, savedEquippedCodes, previewItem]);

  const ownedItems = useMemo(() => allItems.filter((it) => it.owned), [allItems]);
  const equippedItems = useMemo(
    () => allItems.filter((it) => savedEquippedCodes.includes(it.code)),
    [allItems, savedEquippedCodes]
  );

  const filteredItems = useMemo(() => {
    const source = activeTab === 'collection' ? ownedItems : allItems;
    const q = searchQuery.trim().toLowerCase();
    return source.filter((it) => {
      if (selectedCategory !== 'all') {
        const matchCat =
          selectedCategory === 'tshirt'
            ? it.category === 'tshirt' || it.category === 'shirt'
            : selectedCategory === 'accessory'
              ? it.category === 'accessory' || it.category === 'extra'
              : it.category === selectedCategory;
        if (!matchCat) return false;
      }
      if (q) {
        const hay = `${it.title} ${it.category} ${it.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeTab, allItems, ownedItems, selectedCategory, searchQuery]);

  async function handleDirectPurchase(item: ShopAccessoryItem) {
    if (!sessionToken || busyCode || purchaseInFlightRef.current) return;
    setErrorMsg(null);
    setStatusMsg(null);
    if (coins < item.price_coins) {
      setPreviewItem(item);
      setDinoReaction('tryon');
      setCelebrateKey((k) => k + 1);
      setErrorMsg(
        t(
          `You need ${item.price_coins} Dino Coins for ${item.title} (current balance: ${coins}). Earn coins cleanly by completing lessons & games!`,
          `${item.title} வாங்க ${item.price_coins} நாணயங்கள் தேவை (தற்போதைய இருப்பு: ${coins}).`
        )
      );
      return;
    }
    purchaseInFlightRef.current = true;
    setBusyCode(item.code);
    try {
      const res = await fetch(`${apiUrl}/student/games/shop/buy`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ item_code: item.code }),
      });
      const body = await res.json().catch(() => null);
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) {
        setErrorMsg(
          body?.error?.message ||
            body?.detail ||
            t(
              'Not enough Dino Coins! Complete learning lessons or games to earn more.',
              'போதிய டைனோ நாணயங்கள் இல்லை! மேலும் நாணயங்கள் பெற கற்றல் சுற்றுகளை முடியுங்கள்.'
            )
        );
        return;
      }
      setPreviewItem(null);
      setDinoReaction('purchase');
      setCelebrateKey((k) => k + 1);
      setStatusMsg(
        t(`Unlocked & equipped ${item.title}!`, `${item.title} திறக்கப்பட்டு அணிவிக்கப்பட்டது!`)
      );
      await loadShop();
      await refreshProfile(apiUrl);
      onBalanceChanged?.();
    } catch {
      setErrorMsg(t('Network error while purchasing. Please retry.', 'வாங்கும் போது இணையப் பிழை ஏற்பட்டது.'));
    } finally {
      purchaseInFlightRef.current = false;
      setBusyCode(null);
    }
  }

  async function handleEquipToggle(item: ShopAccessoryItem, equip: boolean) {
    if (!sessionToken || busyCode) return;
    if (!item.owned) {
      setPreviewItem(item);
      setDinoReaction('tryon');
      setCelebrateKey((k) => k + 1);
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    setPreviewItem(null);
    setDinoReaction('equip');
    setCelebrateKey((k) => k + 1);
    setBusyCode(item.code);
    try {
      const res = await fetch(`${apiUrl}/student/games/shop/equip`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ item_code: item.code, equip }),
      });
      const body = await res.json().catch(() => null);
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) {
        setErrorMsg(
          body?.error?.message || body?.detail || t('Could not update outfit.', 'உடையை மாற்ற முடியவில்லை.')
        );
        await loadShop();
        return;
      }
      setCatalog((prev) =>
        prev
          ? {
              ...prev,
              coins_balance: body.coins_balance,
              equipped_codes: body.equipped_codes,
              equipped_accessories: body.equipped_accessories,
              items: body.items,
            }
          : null
      );
      setStatusMsg(
        equip
          ? t(`Leo is wearing ${item.title}! Outfit saved automatically.`, `லியோ ${item.title} அணிந்துள்ளார்!`)
          : t(`Removed ${item.title}.`, `${item.title} அகற்றப்பட்டது.`)
      );
      await refreshProfile(apiUrl);
      onBalanceChanged?.();
    } catch {
      setErrorMsg(t('Network error while updating outfit.', 'உடையை மாற்றும் போது பிழை.'));
    } finally {
      setBusyCode(null);
    }
  }

  function handleTryOnToggle(item: ShopAccessoryItem) {
    setErrorMsg(null);
    setStatusMsg(null);
    setPreviewItem((prev) => (prev?.code === item.code ? null : item));
    setDinoReaction('tryon');
    setCelebrateKey((k) => k + 1);
  }

  if (loading && !catalog) {
    return (
      <View style={styles.loadingStage}>
        <ActivityIndicator size="large" color="#16A34A" />
        <Text style={styles.loadingTxt}>
          {t('Opening Dino Shop...', 'டைனோ கடையைத் திறக்கிறது...')}
        </Text>
      </View>
    );
  }

  const useStudioDressingRoom = Boolean(previewItem) || activeTab === 'wearing';

  function renderStudioHeroStage() {
    if (useStudioDressingRoom) {
      // REFERENCE IMAGE 2: Warm Wardrobe Dressing Studio (Mirror + Oval Rug + Closet)
      return (
        <ImageBackground
          source={wardrobeStudioBg}
          style={[styles.studioHeroCard, isDesktopShop && styles.studioHeroDesktop]}
          imageStyle={styles.heroBgRounded}
          resizeMode="cover"
        >
          <View style={styles.studioTopRow}>
            <View style={styles.woodSignCompact}>
              <Image source={{ uri: SPROUT_LEAF_URI }} style={styles.woodSproutTiny} resizeMode="contain" />
              <View style={styles.woodBoardInnerCompact}>
                <Image source={{ uri: SHOP_STALL_ICON_URI }} style={styles.woodStallCompact} resizeMode="contain" />
                <View style={{ minWidth: 0, flexShrink: 1, alignItems: 'center' }}>
                  <Text style={styles.woodTitleCompact} numberOfLines={1}>
                    {t('Dino Shop', 'டைனோ கடை')}
                  </Text>
                  <Text style={styles.woodSubCompact} numberOfLines={1}>
                    {t('Dress Up Your Dino!', 'உங்கள் டைனோவை அலங்கரிக்கவும்!')}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.coinsPillCompact}>
              <Image source={{ uri: GOLD_COIN_ICON_URI }} style={styles.coinImgSm} resizeMode="contain" />
              <Text style={styles.coinsValCompact}>{coins.toLocaleString('en-IN')}</Text>
            </View>
          </View>

          <View style={styles.studioDinoCenter}>
            <TalkingDinoAvatar
              size={isDesktopShop ? 'xl' : 'lg'}
              accessories={activeStageAccessories}
              apiUrl={apiUrl}
              celebrateKey={celebrateKey}
              reactionTrigger={dinoReaction}
              showControls={false}
              showSpeechBubble={false}
            />
          </View>

          {previewItem ? (
            <View style={styles.previewActionStrip}>
              <Text style={styles.previewStripLabel} numberOfLines={1}>
                👁 {t('Trying:', 'முன்னோட்டம்:')} {previewItem.title}
                {!previewItem.owned ? ` (${t('Not Owned', 'வாங்கவில்லை')})` : ''}
              </Text>
              <View style={styles.previewStripBtns}>
                {!previewItem.owned ? (
                  <Pressable
                    accessibilityRole="button"
                    disabled={busyCode === previewItem.code}
                    onPress={() => void handleDirectPurchase(previewItem)}
                    style={({ pressed }) => [styles.previewBuyMini, pressed && { opacity: 0.88 }]}
                  >
                    <Text style={styles.previewBuyMiniTxt}>
                      🛒 {busyCode === previewItem.code ? '...' : `${t('Buy', 'வாங்கு')} (${previewItem.price_coins})`}
                    </Text>
                  </Pressable>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    disabled={busyCode === previewItem.code}
                    onPress={() => void handleEquipToggle(previewItem, !savedEquippedCodes.includes(previewItem.code))}
                    style={({ pressed }) => [styles.previewEquipMini, pressed && { opacity: 0.88 }]}
                  >
                    <Text style={styles.previewBuyMiniTxt}>
                      {savedEquippedCodes.includes(previewItem.code)
                        ? t('Unequip', 'கழற்று')
                        : `✓ ${t('Equip', 'அணி')}`}
                    </Text>
                  </Pressable>
                )}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setPreviewItem(null)}
                  style={({ pressed }) => [styles.previewCancelMini, pressed && { opacity: 0.85 }]}
                >
                  <Text style={styles.previewCancelMiniTxt}>✕ {t('Cancel', 'ரத்து')}</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </ImageBackground>
      );
    }

    // REFERENCE IMAGE 1: Sunny Jungle Park Hero (3D Leo Left + Wooden Sign & Coins Pill Right)
    return (
      <ImageBackground
        source={parkShopBg}
        style={[styles.parkHeroCard, isDesktopShop && styles.parkHeroDesktop]}
        imageStyle={styles.heroBgRounded}
        resizeMode="cover"
      >
        <View style={[styles.parkHeroRow, isDesktopShop && styles.parkHeroRowDesktop]}>
          <View style={styles.parkMascotLeft}>
            <TalkingDinoAvatar
              size={isDesktopShop ? 'xl' : 'lg'}
              accessories={activeStageAccessories}
              apiUrl={apiUrl}
              celebrateKey={celebrateKey}
              reactionTrigger={dinoReaction}
              showControls={false}
              showSpeechBubble={false}
            />
          </View>

          <View style={[styles.parkRightCol, isDesktopShop && styles.parkRightColDesktop]}>
            <View style={styles.woodSignWrap}>
              <Image source={{ uri: SPROUT_LEAF_URI }} style={styles.woodSproutTop} resizeMode="contain" />
              <View style={styles.woodSignPlank}>
                <View style={styles.woodNailLeft} />
                <View style={styles.woodNailRight} />
                <Image source={{ uri: SHOP_STALL_ICON_URI }} style={styles.woodStallBig} resizeMode="contain" />
                <View style={{ minWidth: 0, flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={[styles.woodTitleBig, isCompactPhone && { fontSize: 15.5 }]}>
                    {t('Dino Shop & Outfit Studio', 'டைனோ கடை & உடைகள்')}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.coinsWalletCard}>
              <Image source={{ uri: GOLD_COIN_ICON_URI }} style={styles.coinImgBig} resizeMode="contain" />
              <View style={{ minWidth: 0 }}>
                <Text style={styles.coinsCaptionTxt}>{t('My Dino Coins', 'என் நாணயங்கள்')}</Text>
                <Text style={[styles.coinsBigVal, isCompactPhone && { fontSize: 21 }]}>
                  {coins.toLocaleString('en-IN')}
                </Text>
              </View>
            </View>
          </View>
        </View>
      </ImageBackground>
    );
  }

  return (
    <View style={styles.shopRoot}>
      <View style={[styles.mainWorkspaceRow, isDesktopShop && styles.mainWorkspaceDesktop]}>
        {/* STICKY HERO PREVIEW (Pins to top on mobile during Try On so student never scrolls up repeatedly!) */}
        <View
          style={[
            styles.heroContainerCol,
            isDesktopShop && styles.heroContainerDesktop,
            Platform.OS === 'web' && (isDesktopShop || Boolean(previewItem))
              ? ({ position: 'sticky', top: 4, zIndex: 25, alignSelf: 'flex-start' } as any)
              : null,
          ]}
        >
          {renderStudioHeroStage()}

          {errorMsg ? (
            <View style={styles.alertAmberBanner} accessibilityRole="alert">
              <Text style={styles.alertAmberTxt}>⚠️ {errorMsg}</Text>
              {onEarnCoins ? (
                <Pressable accessibilityRole="button" onPress={onEarnCoins} style={styles.earnLinkBtn}>
                  <Text style={styles.earnLinkTxt}>{t('Earn Coins →', 'நாணயம் பெற →')}</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {statusMsg ? (
            <View style={styles.alertGreenBanner} accessibilityRole="alert">
              <Text style={styles.alertGreenTxt}>🎉 {statusMsg}</Text>
            </View>
          ) : null}
        </View>

        {/* CATALOG COLUMN: 3 TABS + SCROLLABLE CATEGORY ICONS + COMPACT PRODUCT GRID */}
        <View style={[styles.catalogCol, isDesktopShop && styles.catalogColDesktop]}>
          {/* 3-TAB NAVIGATION BAR matching Reference Images 1 & 2 */}
          <View style={styles.tabsShell}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setActiveTab('shop')}
              style={[styles.tabPillBtn, { flex: 0.8 }, activeTab === 'shop' && styles.tabPillBtnActive]}
            >
              <Text
                style={[
                  styles.tabPillTxt,
                  isCompactPhone && { fontSize: 11.5 },
                  activeTab === 'shop' && styles.tabPillTxtActive,
                ]}
                numberOfLines={1}
              >
                🛒 {t('Shop', 'கடை')}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setPreviewItem(null);
                setActiveTab('collection');
              }}
              style={[styles.tabPillBtn, { flex: 1.28 }, activeTab === 'collection' && styles.tabPillBtnActive]}
            >
              <Text
                style={[
                  styles.tabPillTxt,
                  isCompactPhone && { fontSize: 11.5 },
                  activeTab === 'collection' && styles.tabPillTxtActive,
                ]}
                numberOfLines={1}
              >
                🎁 {t('My Collection', 'என் சேகரிப்பு')}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setPreviewItem(null);
                setActiveTab('wearing');
              }}
              style={[styles.tabPillBtn, { flex: 1.05 }, activeTab === 'wearing' && styles.tabPillBtnActive]}
            >
              <Text
                style={[
                  styles.tabPillTxt,
                  isCompactPhone && { fontSize: 11.5 },
                  activeTab === 'wearing' && styles.tabPillTxtActive,
                ]}
                numberOfLines={1}
              >
                🧥 {t(`Wearing (${equippedItems.length})`, `அணி (${equippedItems.length})`)}
              </Text>
            </Pressable>
          </View>

          {activeTab === 'wearing' ? (
            /* WEARING TAB: Live Slot Manager with Remove buttons */
            <View style={styles.wearingPanel}>
              <Text style={styles.sectionMiniHeading}>
                🧥 {t('Currently Equipped Outfit Slots', 'தற்போது அணிந்துள்ள உடைகள்')}
              </Text>
              <View style={styles.wearingSlotsGrid}>
                {WEARING_SLOTS.map((slotDef) => {
                  const wornItem = equippedItems.find(
                    (it) => getAccessorySlot(it.category) === slotDef.slot
                  );
                  return (
                    <View
                      key={slotDef.slot}
                      style={[
                        styles.wearingSlotCard,
                        wornItem ? styles.wearingSlotCardFilled : styles.wearingSlotCardEmpty,
                      ]}
                    >
                      <View style={styles.wearingSlotLeft}>
                        <View style={[styles.wearingThumbBox, !wornItem && { opacity: 0.32 }]}>
                          <DinoAccessoryThumbnail
                            item={
                              wornItem ?? {
                                category: slotDef.cat,
                                visual_key: slotDef.vkey,
                              }
                            }
                            apiUrl={apiUrl}
                            size={44}
                          />
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={styles.wearingSlotType}>{t(slotDef.label, slotDef.tamil)}</Text>
                          <Text style={styles.wearingSlotName} numberOfLines={1}>
                            {wornItem ? wornItem.title : t('Empty Slot', 'காலியாக உள்ளது')}
                          </Text>
                        </View>
                      </View>
                      {wornItem ? (
                        <Pressable
                          accessibilityRole="button"
                          disabled={busyCode === wornItem.code}
                          onPress={() => void handleEquipToggle(wornItem, false)}
                          style={({ pressed }) => [styles.removeSlotBtn, pressed && { opacity: 0.85 }]}
                        >
                          <Text style={styles.removeSlotBtnTxt}>
                            {busyCode === wornItem.code ? '...' : t('Remove', 'நீக்கு')}
                          </Text>
                        </Pressable>
                      ) : (
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => {
                            setSelectedCategory(slotDef.cat);
                            setActiveTab('shop');
                          }}
                          style={styles.browseSlotBtn}
                        >
                          <Text style={styles.browseSlotBtnTxt}>{t('Browse', 'பார்')}</Text>
                        </Pressable>
                      )}
                    </View>
                  );
                })}
              </View>
            </View>
          ) : (
            /* SHOP & MY COLLECTION VIEW */
            <View style={{ gap: 10 }}>
              {/* Smooth Horizontally Scrollable Category Selector Row */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.categoryScrollRow}
              >
                {SHOP_CATEGORIES.map((cat) => {
                  const active = selectedCategory === cat.key;
                  return (
                    <Pressable
                      key={cat.key}
                      accessibilityRole="button"
                      onPress={() => setSelectedCategory(cat.key)}
                      style={({ pressed }) => [
                        styles.catIconTile,
                        active && styles.catIconTileActive,
                        pressed && { opacity: 0.86 },
                      ]}
                    >
                      <View style={[styles.catIconInner, active && styles.catIconInnerActive]}>
                        {cat.key === 'all' ? (
                          <View style={styles.allSquaresGrid}>
                            <View style={[styles.allSqDot, { backgroundColor: active ? '#7C3AED' : '#9333EA' }]} />
                            <View style={[styles.allSqDot, { backgroundColor: active ? '#7C3AED' : '#9333EA' }]} />
                            <View style={[styles.allSqDot, { backgroundColor: active ? '#7C3AED' : '#9333EA' }]} />
                            <View style={[styles.allSqDot, { backgroundColor: active ? '#7C3AED' : '#9333EA' }]} />
                          </View>
                        ) : (
                          <DinoAccessoryThumbnail
                            item={{
                              category: cat.key,
                              visual_key: cat.visual_key,
                              color_hex: cat.color_hex,
                            }}
                            size={28}
                          />
                        )}
                      </View>
                      <Text
                        numberOfLines={1}
                        style={[styles.catTileLbl, active && styles.catTileLblActive]}
                      >
                        {t(cat.label, cat.tamil)}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Compact Search Bar */}
              <View style={styles.searchBarShell}>
                <Text style={styles.searchIcon}>🔍</Text>
                <TextInput
                  style={styles.searchInput}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder={t('Search hats, glasses, outfits, shoes...', 'தொப்பி, கண்ணாடி, உடைகளைத் தேடு...')}
                  placeholderTextColor="#64748B"
                />
                {searchQuery.trim().length > 0 ? (
                  <Pressable onPress={() => setSearchQuery('')} style={styles.clearSearchBtn}>
                    <Text style={styles.clearSearchTxt}>✕</Text>
                  </Pressable>
                ) : null}
              </View>

              {/* Product Cards Grid */}
              {filteredItems.length === 0 ? (
                <View style={styles.emptyCardBox}>
                  <Text style={styles.emptyCardTxt}>
                    {activeTab === 'collection'
                      ? t(
                          'No purchased accessories in this category yet. Browse the Shop tab to unlock items with Dino Coins!',
                          'இந்தப் பிரிவில் வாங்கிய பொருட்கள் இல்லை. கடையிலிருந்து நாணயங்கள் மூலம் வாங்கவும்!'
                        )
                      : t('No accessories matched your filter.', 'தேடலுக்குப் பொருந்தும் பொருள் இல்லை.')}
                  </Text>
                </View>
              ) : (
                <View
                  style={[
                    styles.cardsGrid,
                    Platform.OS === 'web'
                      ? ({
                          display: 'grid',
                          gridTemplateColumns: `repeat(${shopGridColumns}, minmax(0, 1fr))`,
                          gap: 10,
                          width: '100%',
                          alignItems: 'stretch',
                        } as any)
                      : null,
                  ]}
                >
                  {filteredItems.map((item) => {
                    const isEquipped = savedEquippedCodes.includes(item.code);
                    const isPreviewing = previewItem?.code === item.code;
                    const canAfford = coins >= item.price_coins;
                    const nativeWidth =
                      shopGridColumns === 3
                        ? '31.6%'
                        : shopGridColumns === 2
                          ? '48.4%'
                          : '100%';

                    return (
                      <View
                        key={item.code}
                        style={[
                          styles.productCard,
                          Platform.OS === 'web' ? styles.productCardWeb : { width: nativeWidth },
                          isEquipped && styles.productCardEquipped,
                          isPreviewing && !isEquipped && styles.productCardPreviewing,
                        ]}
                      >
                        {isEquipped ? (
                          <View style={styles.equippedCornerCheck}>
                            <Text style={styles.equippedCornerTxt}>✓</Text>
                          </View>
                        ) : null}

                        <View style={styles.productTopRow}>
                          <View style={[styles.productThumbStage, isCompactPhone && { width: 54, height: 54 }]}>
                            <DinoAccessoryThumbnail item={item} apiUrl={apiUrl} size={isCompactPhone ? 50 : 60} />
                          </View>
                          <View style={styles.productMetaCol}>
                            <Text numberOfLines={3} style={[styles.productTitle, isCompactPhone && { fontSize: 12, lineHeight: 15.5 }]}>
                              {item.title}
                            </Text>
                            <View style={styles.priceBadgeRow}>
                              <Image source={{ uri: GOLD_COIN_ICON_URI }} style={styles.coinImgXs} resizeMode="contain" />
                              <Text style={styles.productPriceTxt}>{item.price_coins}</Text>
                              {item.owned && !isEquipped ? (
                                <View style={styles.ownedMiniPill}>
                                  <Text style={styles.ownedMiniTxt}>{t('Owned', 'உள்ளது')}</Text>
                                </View>
                              ) : null}
                            </View>
                          </View>
                        </View>

                        <View style={styles.productActionsRow}>
                          {item.owned ? (
                            isEquipped ? (
                              <Pressable
                                accessibilityRole="button"
                                disabled={busyCode === item.code}
                                onPress={() => void handleEquipToggle(item, false)}
                                style={({ pressed }) => [styles.equippedSolidBtn, pressed && { opacity: 0.88 }]}
                              >
                                <Text style={styles.equippedSolidTxt}>
                                  {busyCode === item.code ? '...' : `✓ ${t('Equipped', 'அணிந்தது')}`}
                                </Text>
                              </Pressable>
                            ) : (
                              <>
                                <Pressable
                                  accessibilityRole="button"
                                  onPress={() => handleTryOnToggle(item)}
                                  style={({ pressed }) => [
                                    styles.tryOnPillBtn,
                                    isPreviewing && styles.tryOnPillBtnActive,
                                    pressed && { opacity: 0.85 },
                                  ]}
                                >
                                  <Text numberOfLines={1} style={[styles.tryOnPillTxt, isCompactPhone && { fontSize: 11 }, isPreviewing && styles.tryOnPillTxtActive]}>
                                    👁 {isPreviewing ? t('Stop', 'நிறுத்து') : t('Try On', 'பார்')}
                                  </Text>
                                </Pressable>
                                <Pressable
                                  accessibilityRole="button"
                                  disabled={busyCode === item.code}
                                  onPress={() => void handleEquipToggle(item, true)}
                                  style={({ pressed }) => [styles.equipGreenBtn, pressed && { opacity: 0.88 }]}
                                >
                                  <Text numberOfLines={1} style={[styles.equipGreenTxt, isCompactPhone && { fontSize: 11 }]}>
                                    {busyCode === item.code ? '...' : `✓ ${t('Equip', 'அணி')}`}
                                  </Text>
                                </Pressable>
                              </>
                            )
                          ) : (
                            <>
                              <Pressable
                                accessibilityRole="button"
                                onPress={() => handleTryOnToggle(item)}
                                style={({ pressed }) => [
                                  styles.tryOnPillBtn,
                                  { flex: 0.92 },
                                  isPreviewing && styles.tryOnPillBtnActive,
                                  pressed && { opacity: 0.85 },
                                ]}
                              >
                                <Text numberOfLines={1} style={[styles.tryOnPillTxt, isCompactPhone && { fontSize: 11 }, isPreviewing && styles.tryOnPillTxtActive]}>
                                  👁 {isPreviewing ? t('Stop', 'நிறுத்து') : t('Try On', 'பார்')}
                                </Text>
                              </Pressable>

                              <Pressable
                                accessibilityRole="button"
                                disabled={busyCode === item.code}
                                onPress={() => void handleDirectPurchase(item)}
                                style={({ pressed }) => [
                                  styles.buyPurpleBtn,
                                  { flex: 1.08 },
                                  !canAfford && styles.buyPurpleBtnLocked,
                                  pressed && { opacity: 0.88 },
                                ]}
                              >
                                <Text numberOfLines={1} style={[styles.buyPurpleTxt, isCompactPhone && { fontSize: 10.8 }]}>
                                  {busyCode === item.code ? '...' : `🛒 ${t('Buy', 'வாங்கு')}`}
                                </Text>
                              </Pressable>
                            </>
                          )}
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shopRoot: {
    width: '100%',
    minWidth: 0,
    gap: 10,
    paddingBottom: Platform.OS === 'web' ? ('max(56px, env(safe-area-inset-bottom, 56px))' as any) : 56,
  },
  loadingStage: {
    paddingVertical: 56,
    alignItems: 'center',
    gap: 10,
  },
  loadingTxt: {
    fontSize: 15,
    fontWeight: '800',
    color: '#14532D',
  },
  mainWorkspaceRow: {
    flexDirection: 'column',
    gap: 10,
    width: '100%',
  },
  mainWorkspaceDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },
  heroContainerCol: {
    width: '100%',
    gap: 8,
  },
  heroContainerDesktop: {
    width: 390,
    flexShrink: 0,
  },
  heroBgRounded: {
    borderRadius: 20,
    width: '100%',
    height: '100%',
  },

  // Reference Image 1: Sunny Park Shop Hero
  parkHeroCard: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
  parkHeroDesktop: {
    paddingVertical: 14,
  },
  parkHeroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  parkHeroRowDesktop: {
    flexDirection: 'column',
    gap: 10,
  },
  parkMascotLeft: {
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  parkRightCol: {
    flex: 1,
    minWidth: 0,
    gap: 8,
    alignItems: 'stretch',
  },
  parkRightColDesktop: {
    width: '100%',
    flex: 0,
  },
  woodSignWrap: {
    position: 'relative',
    paddingTop: 8,
  },
  woodSproutTop: {
    position: 'absolute',
    top: -1,
    left: 20,
    width: 24,
    height: 20,
    zIndex: 3,
  },
  woodSignPlank: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#8B4A1B',
    borderWidth: 3,
    borderColor: '#52260A',
    borderBottomWidth: 5,
    borderBottomColor: '#3E1C06',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 6,
    elevation: 4,
  },
  woodNailLeft: {
    position: 'absolute',
    left: 7,
    top: 7,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FCD34D',
    borderWidth: 1,
    borderColor: '#92400E',
  },
  woodNailRight: {
    position: 'absolute',
    right: 7,
    top: 7,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FCD34D',
    borderWidth: 1,
    borderColor: '#92400E',
  },
  woodStallBig: {
    width: 32,
    height: 32,
    flexShrink: 0,
  },
  woodTitleBig: {
    fontSize: 17,
    fontWeight: '900',
    color: '#FFFBEB',
    lineHeight: 21,
    textAlign: 'center',
    textShadowColor: 'rgba(54, 24, 6, 0.72)',
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 2,
  },
  coinsWalletCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FEFCE8',
    borderWidth: 2,
    borderColor: '#FDE047',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  coinImgBig: {
    width: 34,
    height: 34,
    flexShrink: 0,
  },
  coinsCaptionTxt: {
    fontSize: 11,
    fontWeight: '800',
    color: '#713F12',
  },
  coinsBigVal: {
    fontSize: 22,
    fontWeight: '900',
    color: '#1E293B',
    lineHeight: 25,
  },

  // Reference Image 2: Wardrobe Dressing Studio Hero
  studioHeroCard: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#99F6E4',
    backgroundColor: '#CCFBF1',
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 4,
    minHeight: 236,
    justifyContent: 'space-between',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  studioHeroDesktop: {
    padding: 14,
  },
  studioTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  woodSignCompact: {
    position: 'relative',
    backgroundColor: '#8B4A1B',
    borderWidth: 2.5,
    borderColor: '#52260A',
    borderBottomWidth: 4,
    borderBottomColor: '#3E1C06',
    borderRadius: 16,
    paddingHorizontal: 11,
    paddingVertical: 6,
    flex: 1,
    minWidth: 0,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 4,
    elevation: 3,
  },
  woodBoardInnerCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  woodSproutTiny: {
    position: 'absolute',
    top: -10,
    right: 14,
    width: 20,
    height: 16,
  },
  woodStallCompact: {
    width: 26,
    height: 26,
    flexShrink: 0,
  },
  woodTitleCompact: {
    fontSize: 14.5,
    fontWeight: '900',
    color: '#FFFFFF',
    lineHeight: 17,
    textAlign: 'center',
    textShadowColor: 'rgba(54, 24, 6, 0.72)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  woodSubCompact: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FEF3C7',
    lineHeight: 13,
    textAlign: 'center',
  },
  coinsPillCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEFCE8',
    borderWidth: 2,
    borderColor: '#FDE047',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    flexShrink: 0,
  },
  coinImgSm: {
    width: 24,
    height: 24,
  },
  coinsValCompact: {
    fontSize: 16,
    fontWeight: '900',
    color: '#1E293B',
  },
  studioDinoCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  previewActionStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  previewStripLabel: {
    fontSize: 12,
    fontWeight: '900',
    color: '#14532D',
    flex: 1,
    minWidth: 110,
  },
  previewStripBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  previewBuyMini: {
    backgroundColor: '#7C3AED',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  previewEquipMini: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  previewBuyMiniTxt: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  previewCancelMini: {
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  previewCancelMiniTxt: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#334155',
  },

  // Alerts / Purchase Confirm
  confirmBanner: {
    backgroundColor: '#ECFDF5',
    borderWidth: 2,
    borderColor: '#16A34A',
    borderRadius: 16,
    padding: 10,
    gap: 8,
  },
  confirmLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  confirmTitle: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#065F46',
  },
  confirmSub: {
    fontSize: 12,
    fontWeight: '700',
    color: '#047857',
  },
  confirmBtns: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  confirmCancelBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  confirmCancelTxt: { fontSize: 12.5, fontWeight: '800', color: '#334155' },
  confirmOkBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  confirmOkTxt: { fontSize: 12.5, fontWeight: '900', color: '#FFFFFF' },
  alertAmberBanner: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  alertAmberTxt: { fontSize: 12, fontWeight: '800', color: '#78350F', flex: 1 },
  earnLinkBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  earnLinkTxt: { fontSize: 11.5, fontWeight: '900', color: '#FFFFFF' },
  alertGreenBanner: {
    backgroundColor: '#DCFCE7',
    borderWidth: 1.5,
    borderColor: '#22C55E',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  alertGreenTxt: { fontSize: 12.5, fontWeight: '900', color: '#14532D' },

  // Right Catalog Column
  catalogCol: {
    flex: 1,
    minWidth: 0,
    gap: 10,
  },
  catalogColDesktop: {
    flex: 1,
  },

  // 3-Tab Pill Bar matching Reference 1 & 2
  tabsShell: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEFCE8',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    padding: 4,
    gap: 5,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 2,
  },
  tabPillBtn: {
    flex: 1,
    minWidth: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingVertical: 9,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tabPillBtnActive: {
    backgroundColor: '#7C3AED',
    borderColor: '#6D28D9',
  },
  tabPillTxt: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#1E293B',
  },
  tabPillTxtActive: {
    color: '#FFFFFF',
  },

  // Scrollable Category Square Tiles matching Reference 1 & 2
  categoryScrollRow: {
    gap: 7,
    paddingHorizontal: 2,
    paddingVertical: 2,
  },
  catIconTile: {
    minWidth: 68,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingVertical: 6,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 3,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  catIconTileActive: {
    borderColor: '#7C3AED',
    borderWidth: 2,
    backgroundColor: '#F5F3FF',
  },
  catIconInner: {
    width: 34,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  catIconInnerActive: {
    backgroundColor: '#EDE9FE',
  },
  allSquaresGrid: {
    width: 18,
    height: 18,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 3,
    alignContent: 'center',
    justifyContent: 'center',
  },
  allSqDot: {
    width: 7,
    height: 7,
    borderRadius: 2,
  },
  catTileLbl: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#334155',
    textAlign: 'center',
  },
  catTileLblActive: {
    color: '#5B21B6',
    fontWeight: '900',
  },

  searchBarShell: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 6,
  },
  searchIcon: { fontSize: 13 },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    paddingVertical: 2,
  },
  clearSearchBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  clearSearchTxt: { fontSize: 12, fontWeight: '900', color: '#64748B' },

  // Product Cards Grid matching Reference Images 1 & 2
  cardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    width: '100%',
  },
  productCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 10,
    gap: 8,
    justifyContent: 'space-between',
    position: 'relative',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 2,
  },
  productCardWeb: {
    width: '100%',
    minWidth: 0,
  },
  productCardEquipped: {
    borderColor: '#22C55E',
    borderWidth: 2,
    backgroundColor: '#F7FEF9',
  },
  productCardPreviewing: {
    borderColor: '#7C3AED',
    borderWidth: 2,
  },
  equippedCornerCheck: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#16A34A',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  equippedCornerTxt: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
  },
  productTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  productThumbStage: {
    width: 68,
    height: 68,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  productMetaCol: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  productTitle: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#0F172A',
    lineHeight: 17,
  },
  priceBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexWrap: 'wrap',
  },
  coinImgXs: {
    width: 18,
    height: 18,
  },
  productPriceTxt: {
    fontSize: 15,
    fontWeight: '900',
    color: '#B45309',
  },
  ownedMiniPill: {
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
    marginLeft: 2,
  },
  ownedMiniTxt: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#15803D',
  },
  productActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tryOnPillBtn: {
    flex: 1,
    minWidth: 0,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#4ADE80',
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tryOnPillBtnActive: {
    backgroundColor: '#DCFCE7',
    borderColor: '#16A34A',
  },
  tryOnPillTxt: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#15803D',
  },
  tryOnPillTxtActive: {
    color: '#14532D',
  },
  buyPurpleBtn: {
    flex: 1,
    minWidth: 0,
    backgroundColor: '#7C3AED',
    borderRadius: 999,
    paddingVertical: 7,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buyPurpleBtnLocked: {
    backgroundColor: '#7C3AED',
    opacity: 0.72,
  },
  buyPurpleTxt: {
    fontSize: 12,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  equipGreenBtn: {
    flex: 1,
    minWidth: 0,
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingVertical: 7,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  equipGreenTxt: {
    fontSize: 12,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  equippedSolidBtn: {
    width: '100%',
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  equippedSolidTxt: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },

  emptyCardBox: {
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 18,
    padding: 22,
    alignItems: 'center',
  },
  emptyCardTxt: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#475569',
    textAlign: 'center',
  },

  // Wearing Tab Slots Panel
  wearingPanel: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    padding: 12,
    gap: 10,
  },
  sectionMiniHeading: {
    fontSize: 14.5,
    fontWeight: '900',
    color: '#14532D',
  },
  wearingSlotsGrid: {
    gap: 8,
  },
  wearingSlotCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 8,
  },
  wearingSlotCardFilled: {
    backgroundColor: '#F0FDF4',
    borderColor: '#4ADE80',
  },
  wearingSlotCardEmpty: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  wearingSlotLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  wearingThumbBox: {
    width: 50,
    height: 50,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  wearingSlotType: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
  },
  wearingSlotName: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#0F172A',
  },
  removeSlotBtn: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#EF4444',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  removeSlotBtnTxt: {
    fontSize: 12,
    fontWeight: '900',
    color: '#B91C1C',
  },
  browseSlotBtn: {
    backgroundColor: '#EDE9FE',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  browseSlotBtnTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#6D28D9',
  },
});
