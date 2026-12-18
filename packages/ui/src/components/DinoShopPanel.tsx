import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import { radii } from '../theme/tokens';
import { getAccessorySlot } from '../utils/dinoGarmentArtwork';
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

const SHOP_CATEGORIES: {
  key: string;
  label: string;
  tamil: string;
  visual_key: string;
  color_hex: string;
}[] = [
  { key: 'all', label: 'All', tamil: 'அனைத்தும்', visual_key: 'tshirt_hero', color_hex: '#16A34A' },
  { key: 'hat', label: 'Hats', tamil: 'தொப்பிகள்', visual_key: 'hat_explorer', color_hex: '#2563EB' },
  { key: 'crown', label: 'Crowns', tamil: 'கிரீடங்கள்', visual_key: 'crown_royal', color_hex: '#F59E0B' },
  { key: 'tshirt', label: 'T-Shirts', tamil: 'டி-ஷர்ட்கள்', visual_key: 'tshirt_star', color_hex: '#7C3AED' },
  { key: 'jacket', label: 'Jackets', tamil: 'ஜாக்கெட்டுகள்', visual_key: 'jacket_campus', color_hex: '#1D4ED8' },
  { key: 'hoodie', label: 'Hoodies', tamil: 'ஹூடிகள்', visual_key: 'hoodie_dino', color_hex: '#EAB308' },
  { key: 'glasses', label: 'Glasses', tamil: 'கண்ணாடிகள்', visual_key: 'glasses_cool', color_hex: '#1E293B' },
  { key: 'scarf', label: 'Scarves', tamil: 'தாவணிகள்', visual_key: 'scarf_warm', color_hex: '#DC2626' },
  { key: 'bowtie', label: 'Bow Ties', tamil: 'போ டைகள்', visual_key: 'bowtie_coral', color_hex: '#EC4899' },
  { key: 'headphones', label: 'Audio', tamil: 'ஹெட்போன்கள்', visual_key: 'headphones_studio', color_hex: '#0284C7' },
  { key: 'backpack', label: 'Backpacks', tamil: 'பைகள்', visual_key: 'backpack_galaxy', color_hex: '#6D28D9' },
  { key: 'shoes', label: 'Shoes', tamil: 'காலணிகள்', visual_key: 'shoes_sneakers', color_hex: '#16A34A' },
  { key: 'costume', label: 'Costumes', tamil: 'உடைகள்', visual_key: 'costume_cape', color_hex: '#DC2626' },
  { key: 'accessory', label: 'Extras', tamil: 'கூடுதல்', visual_key: 'acc_pencil', color_hex: '#CA8A04' },
];

const EQUIPPED_DISPLAY_SLOTS = [
  { slot: 'head_top', label: 'Hat', tamil: 'தொப்பி', placeholderCat: 'hat', placeholderKey: 'hat_explorer' },
  { slot: 'torso', label: 'Outfit', tamil: 'உடை', placeholderCat: 'tshirt', placeholderKey: 'tshirt_star' },
  { slot: 'eyes', label: 'Glasses', tamil: 'கண்ணாடி', placeholderCat: 'glasses', placeholderKey: 'glasses_cool' },
  { slot: 'back', label: 'Backpack', tamil: 'பை', placeholderCat: 'backpack', placeholderKey: 'backpack_galaxy' },
  { slot: 'feet', label: 'Shoes', tamil: 'காலணி', placeholderCat: 'shoes', placeholderKey: 'shoes_sneakers' },
];

function levelProgressForXp(totalXp: number, currentLevel: number) {
  // Matches backend progression thresholds cleanly while clamping cleanly
  const perLevel = Math.max(150, currentLevel * 120);
  const inLvl = totalXp % perLevel;
  const pct = Math.max(8, Math.min(100, Math.round((inLvl / perLevel) * 100)));
  return { inLvl, perLevel, pct };
}

export function DinoShopPanel({
  apiUrl,
  onBalanceChanged,
  onEarnCoins,
}: DinoShopPanelProps) {
  const { width } = useResponsive();
  const { t } = useLanguage();
  const { student, sessionToken, refreshProfile, handleUnauthorized } = useStudentAuth();

  const isDesktopShop = width >= 980;
  const isWideDesktopShop = width >= 1180;
  const shopGridColumns = width >= 1180 ? 4 : width >= 660 ? 3 : width >= 360 ? 2 : 1;

  const [catalog, setCatalog] = useState<ShopCatalogPayload | null>(null);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [collectionFilter, setCollectionFilter] = useState<'all' | 'equipped'>('all');
  const [draftEquippedCodes, setDraftEquippedCodes] = useState<string[]>([]);
  const [previewItem, setPreviewItem] = useState<ShopAccessoryItem | null>(null);
  const [confirmBuyItem, setConfirmBuyItem] = useState<ShopAccessoryItem | null>(null);
  const [celebrateKey, setCelebrateKey] = useState(0);

  const [loading, setLoading] = useState(true);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [savingLook, setSavingLook] = useState(false);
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
      setDraftEquippedCodes(data.equipped_codes || []);
    } finally {
      setLoading(false);
    }
  }, [apiUrl, sessionToken, handleUnauthorized]);

  useEffect(() => {
    void loadShop();
  }, [loadShop]);

  function applyDraftItem(item: ShopAccessoryItem, equip: boolean) {
    const targetSlot = getAccessorySlot(item.category);
    const itemsByCode = new Map((catalog?.items || []).map((it) => [it.code, it]));
    setDraftEquippedCodes((prev) => {
      const filtered = prev.filter((c) => {
        if (c === item.code) return false;
        const other = itemsByCode.get(c);
        return other ? getAccessorySlot(other.category) !== targetSlot : true;
      });
      return equip ? [...filtered, item.code] : filtered;
    });
  }

  async function handleConfirmBuy(item: ShopAccessoryItem) {
    if (!sessionToken || busyCode) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setConfirmBuyItem(null);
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
      if (!res.ok) {
        setErrorMsg(
          body?.error?.message ||
            body?.detail ||
            t(
              'Not enough Dino Coins! Complete learning activities or games to earn more.',
              'போதிய டைனோ நாணயங்கள் இல்லை! மேலும் நாணயங்கள் பெற கற்றல் சுற்றுகளை முடியுங்கள்.'
            )
        );
        return;
      }
      setPreviewItem(null);
      setCelebrateKey((k) => k + 1);
      setStatusMsg(
        body?.message ||
          t(`Unlocked & equipped ${item.title}!`, `${item.title} திறக்கப்பட்டு அணிவிக்கப்பட்டது!`)
      );
      await loadShop();
      await refreshProfile(apiUrl);
      onBalanceChanged?.();
    } finally {
      setBusyCode(null);
    }
  }

  async function handleEquipToggle(item: ShopAccessoryItem, equip: boolean) {
    if (!sessionToken || busyCode) return;
    if (!item.owned) {
      setPreviewItem(item);
      setCelebrateKey((k) => k + 1);
      setErrorMsg(
        t(
          `Buy ${item.title} with ${item.price_coins} Dino Coins to equip it permanently!`,
          `${item.title} நிரந்தரமாக அணிய ${item.price_coins} நாணயங்கள் கொடுத்து வாங்குங்கள்!`
        )
      );
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    setPreviewItem(null);
    applyDraftItem(item, equip);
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
      if (!res.ok) {
        setErrorMsg(body?.error?.message || body?.detail || t('Could not update accessory.', 'மாற்ற முடியவில்லை.'));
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
      setDraftEquippedCodes(body.equipped_codes || []);
      setStatusMsg(
        equip
          ? t(`Leo is wearing ${item.title}!`, `லியோ ${item.title} அணிந்துள்ளார்!`)
          : t(`Removed ${item.title}.`, `${item.title} அகற்றப்பட்டது.`)
      );
      await refreshProfile(apiUrl);
      onBalanceChanged?.();
    } finally {
      setBusyCode(null);
    }
  }

  async function handleSaveLook() {
    if (!sessionToken || savingLook) return;
    setSavingLook(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch(`${apiUrl}/student/games/shop/save-look`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ equipped_codes: draftEquippedCodes }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(body?.detail || t('Could not save outfit.', 'உடையைச் சேமிக்க முடியவில்லை.'));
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
      setDraftEquippedCodes(body.equipped_codes || []);
      setPreviewItem(null);
      setCelebrateKey((k) => k + 1);
      setStatusMsg(
        t(
          'Look saved! Leo will wear this outfit across your Dashboard & modules.',
          'உங்கள் தோற்றம் சேமிக்கப்பட்டது!'
        )
      );
      await refreshProfile(apiUrl);
      onBalanceChanged?.();
    } finally {
      setSavingLook(false);
    }
  }

  async function handleResetLook() {
    if (!sessionToken || savingLook) return;
    setSavingLook(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch(`${apiUrl}/student/games/shop/reset-look`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(body?.detail || t('Could not reset outfit.', 'மீட்டமைக்க முடியவில்லை.'));
        return;
      }
      setCatalog((prev) =>
        prev
          ? {
              ...prev,
              coins_balance: body.coins_balance,
              equipped_codes: [],
              equipped_accessories: [],
              items: body.items,
            }
          : null
      );
      setDraftEquippedCodes([]);
      setPreviewItem(null);
      setCelebrateKey((k) => k + 1);
      setStatusMsg(
        t(
          'Look reset! All your purchased items stay safely in My Collection.',
          'தோற்றம் மீட்டமைக்கப்பட்டது! உங்கள் பொருட்கள் சேகரிப்பில் பத்திரமாக உள்ளன.'
        )
      );
      await refreshProfile(apiUrl);
      onBalanceChanged?.();
    } finally {
      setSavingLook(false);
    }
  }

  const allItems = catalog?.items ?? [];
  const coins = catalog?.coins_balance ?? student?.coinsBalance ?? 0;

  // Build active outfit layered onto Leo: draft equipped items + any unowned Try On preview in its compatible slot
  const activeStageAccessories = useMemo(() => {
    const byCode = new Map(allItems.map((it) => [it.code, it]));
    const draftObjs = draftEquippedCodes
      .map((c) => byCode.get(c))
      .filter((x): x is ShopAccessoryItem => Boolean(x));

    let combined: ShopAccessoryItem[] = draftObjs;
    if (previewItem) {
      const pvSlot = getAccessorySlot(previewItem.category);
      combined = [
        ...draftObjs.filter((it) => getAccessorySlot(it.category) !== pvSlot),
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
  }, [allItems, draftEquippedCodes, previewItem]);

  const filteredShopItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allItems.filter((it) => {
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
  }, [allItems, selectedCategory, searchQuery]);

  const ownedItems = useMemo(() => allItems.filter((it) => it.owned), [allItems]);
  const visibleCollectionItems = useMemo(
    () =>
      collectionFilter === 'equipped'
        ? ownedItems.filter((it) => draftEquippedCodes.includes(it.code))
        : ownedItems,
    [ownedItems, collectionFilter, draftEquippedCodes]
  );

  const lvlInfo = levelProgressForXp(student?.totalXp ?? 0, student?.level ?? 1);
  const activeCategoryLabel =
    SHOP_CATEGORIES.find((c) => c.key === selectedCategory) || SHOP_CATEGORIES[0];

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

  return (
    <View style={styles.shopRoot}>
      {/* TOP WOODEN TITLE BANNER + MY DINO COINS WALLET PILL */}
      <View style={[styles.topBannerBar, !isDesktopShop && styles.topBannerBarCol]}>
        <View style={styles.woodenSignOuter}>
          <View style={styles.woodenAwningPill}>
            <Text style={styles.woodenAwningIcon}>🏪</Text>
          </View>
          <View>
            <Text style={styles.woodenTitle}>{t('Dino Shop', 'டைனோ கடை')}</Text>
            <Text style={styles.woodenSub}>{t('Dress Up Your Dino!', 'உங்கள் டைனோவை அலங்கரிக்கவும்!')}</Text>
          </View>
        </View>

        <View style={styles.walletPill}>
          <View style={styles.coinGoldCircle}>
            <Text style={styles.coinStarTxt}>★</Text>
          </View>
          <View>
            <Text style={styles.walletCaption}>{t('My Dino Coins', 'என் நாணயங்கள்')}</Text>
            <Text style={styles.walletValue}>{coins}</Text>
          </View>
          {onEarnCoins ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Earn more Dino Coins', 'மேலும் நாணயங்கள் பெறுக')}
              onPress={onEarnCoins}
              style={({ pressed }) => [styles.plusCoinsBtn, pressed && { opacity: 0.85 }]}
            >
              <Text style={styles.plusCoinsTxt}>+</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* FRIENDLY FEEDBACK / PURCHASE CONFIRMATION BARS */}
      {confirmBuyItem ? (
        <View style={styles.confirmBanner}>
          <View style={styles.confirmLeft}>
            <DinoAccessoryThumbnail item={confirmBuyItem} apiUrl={apiUrl} size={42} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.confirmTitle}>
                {t(
                  `Buy "${confirmBuyItem.title}" for ${confirmBuyItem.price_coins} Dino Coins?`,
                  `"${confirmBuyItem.title}" ${confirmBuyItem.price_coins} நாணயங்களுக்கு வாங்கவா?`
                )}
              </Text>
              <Text style={styles.confirmSub}>
                {t(
                  `Balance after purchase: ${coins - confirmBuyItem.price_coins} Dino Coins`,
                  `வாங்கிய பின் இருப்பு: ${coins - confirmBuyItem.price_coins} நாணயங்கள்`
                )}
              </Text>
            </View>
          </View>
          <View style={styles.confirmBtns}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setConfirmBuyItem(null)}
              style={styles.confirmCancelBtn}
            >
              <Text style={styles.confirmCancelTxt}>{t('Cancel', 'ரத்து')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => void handleConfirmBuy(confirmBuyItem)}
              style={styles.confirmOkBtn}
            >
              <Text style={styles.confirmOkTxt}>{t('Confirm Purchase', 'உறுதிசெய்')}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {errorMsg ? (
        <View style={styles.alertAmberBanner}>
          <Text style={styles.alertAmberTxt}>⚠️ {errorMsg}</Text>
          {onEarnCoins ? (
            <Pressable accessibilityRole="button" onPress={onEarnCoins} style={styles.earnLinkBtn}>
              <Text style={styles.earnLinkTxt}>{t('Earn Coins →', 'நாணயங்கள் பெற →')}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {statusMsg ? (
        <View style={styles.alertGreenBanner}>
          <Text style={styles.alertGreenTxt}>🎉 {statusMsg}</Text>
        </View>
      ) : null}

      {/* MAIN 2-COLUMN WORKSPACE: STICKY LEFT CHARACTER STAGE + FULL-WIDTH RESPONSIVE RIGHT CATALOG */}
      <View style={[styles.workspaceRow, !isDesktopShop && styles.workspaceCol]}>
        {/* LEFT STAGE: CATEGORIES RAIL + STANDING LEO ON PLATFORM + EQUIPPED ITEMS CARD */}
        <View
          style={[
            styles.leftStageCol,
            isDesktopShop
              ? [
                  styles.leftStageDesktop,
                  isWideDesktopShop && styles.leftStageWideDesktop,
                  Platform.OS === 'web'
                    ? ({ position: 'sticky', top: 14, alignSelf: 'flex-start' } as any)
                    : null,
                ]
              : styles.fullWidth,
          ]}
        >
          <View style={[styles.dressingUpperRow, width < 520 && styles.dressingUpperCol]}>
            {/* Vertical Categories Rail on Desktop/Tablet, Horizontal Scroll Strip on Compact Phone */}
            <View style={[styles.categoriesRail, width < 520 && styles.categoriesHorizontal]}>
              <ScrollView
                horizontal={width < 520}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={[
                  styles.catScrollInner,
                  width < 520 && styles.catScrollRow,
                ]}
              >
                {SHOP_CATEGORIES.map((cat) => {
                  const active = selectedCategory === cat.key;
                  return (
                    <Pressable
                      key={cat.key}
                      accessibilityRole="button"
                      onPress={() => setSelectedCategory(cat.key)}
                      style={({ pressed }) => [
                        styles.catPill,
                        active && styles.catPillActive,
                        pressed && { opacity: 0.88 },
                      ]}
                    >
                      <DinoAccessoryThumbnail
                        item={{
                          category: cat.key === 'all' ? 'tshirt' : cat.key,
                          visual_key: cat.visual_key,
                          color_hex: cat.color_hex,
                        }}
                        size={22}
                      />
                      <Text
                        numberOfLines={1}
                        style={[styles.catPillTxt, active && styles.catPillTxtActive]}
                      >
                        {t(cat.label, cat.tamil)}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {/* Large Full-Body Standing Original Mascot on Stone Stage Platform */}
            <View style={styles.mascotPlatformStage}>
              <TalkingDinoAvatar
                size={isDesktopShop ? '2xl' : 'xl'}
                accessories={activeStageAccessories}
                apiUrl={apiUrl}
                celebrateKey={celebrateKey}
                showControls={false}
                showSpeechBubble={false}
              />
              <View style={styles.stonePedestal}>
                <View style={styles.stonePedestalRim} />
              </View>

              {previewItem ? (
                <View style={styles.previewTagRow}>
                  <Text style={styles.previewTagTxt}>
                    👁️ {t('Try On:', 'முன்னோட்டம்:')} {previewItem.title}
                  </Text>
                  <Pressable accessibilityRole="button" onPress={() => setPreviewItem(null)}>
                    <Text style={styles.previewClearLink}>{t('Clear', 'நீக்கு')}</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          </View>

          {/* EQUIPPED ITEMS PANEL + SAVE LOOK / RESET BUTTONS */}
          <View style={styles.equippedCard}>
            <Text style={styles.equippedTitle}>
              ✨ {t('Equipped Items', 'அணிந்த பொருட்கள்')} ✨
            </Text>

            <View style={styles.equippedSlotsRow}>
              {EQUIPPED_DISPLAY_SLOTS.map((slotDef) => {
                const matchAcc = activeStageAccessories.find(
                  (a) => getAccessorySlot(a.category) === slotDef.slot
                );
                const ownedObj = matchAcc
                  ? allItems.find((it) => it.code === matchAcc.code)
                  : undefined;
                return (
                  <Pressable
                    key={slotDef.slot}
                    accessibilityRole="button"
                    onPress={() => {
                      if (ownedObj?.owned && draftEquippedCodes.includes(ownedObj.code)) {
                        void handleEquipToggle(ownedObj, false);
                      } else if (previewItem && previewItem.code === matchAcc?.code) {
                        setPreviewItem(null);
                      } else {
                        setSelectedCategory(slotDef.placeholderCat);
                      }
                    }}
                    style={[
                      styles.equippedSlotBox,
                      matchAcc ? styles.equippedSlotFilled : null,
                    ]}
                  >
                    {matchAcc ? (
                      <>
                        <DinoAccessoryThumbnail item={matchAcc} apiUrl={apiUrl} size={36} />
                        <Text numberOfLines={1} style={styles.equippedSlotLbl}>
                          {matchAcc.title}
                        </Text>
                      </>
                    ) : (
                      <>
                        <View style={{ opacity: 0.25 }}>
                          <DinoAccessoryThumbnail
                            item={{
                              category: slotDef.placeholderCat,
                              visual_key: slotDef.placeholderKey,
                              color_hex: '#94A3B8',
                            }}
                            size={30}
                          />
                        </View>
                        <Text numberOfLines={1} style={styles.equippedSlotEmptyLbl}>
                          {t(slotDef.label, slotDef.tamil)}
                        </Text>
                      </>
                    )}
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.lookActionsRow}>
              <Pressable
                accessibilityRole="button"
                disabled={savingLook}
                onPress={() => void handleSaveLook()}
                style={({ pressed }) => [
                  styles.saveLookBtn,
                  (savingLook || pressed) && { opacity: 0.85 },
                ]}
              >
                <Text style={styles.saveLookTxt}>
                  {savingLook ? t('Saving...', 'சேமிக்கிறது...') : `✓ ${t('Save Look', 'தோற்றத்தைச் சேமி')}`}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                disabled={savingLook}
                onPress={() => void handleResetLook()}
                style={({ pressed }) => [
                  styles.resetLookBtn,
                  (savingLook || pressed) && { opacity: 0.85 },
                ]}
              >
                <Text style={styles.resetLookTxt}>↻ {t('Reset', 'மீட்டமை')}</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* RIGHT CATALOG + MY COLLECTION + MY LEVEL */}
        <View style={[styles.rightCatalogCol, !isDesktopShop && styles.fullWidth]}>
          {/* ALL ITEMS GRID CARD */}
          <View style={styles.itemsPanelCard}>
            <View style={styles.itemsHeaderRow}>
              <Text style={styles.itemsHeading}>
                {t(activeCategoryLabel.label, activeCategoryLabel.tamil)} {t('Items', 'பொருட்கள்')}
              </Text>
              <View style={styles.searchWrap}>
                <Text style={styles.searchIcon}>🔍</Text>
                <TextInput
                  style={styles.searchInput}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder={t('Search accessories...', 'பொருட்களைத் தேடு...')}
                  placeholderTextColor="#64748B"
                />
              </View>
            </View>

            {filteredShopItems.length === 0 ? (
              <View style={styles.emptySearchBox}>
                <Text style={styles.emptySearchTxt}>
                  {t(
                    'No accessories matched your search.',
                    'தேடலுக்குப் பொருந்தும் பொருள் எதுவும் இல்லை.'
                  )}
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
                        gap: 11,
                        width: '100%',
                        alignItems: 'stretch',
                      } as any)
                    : null,
                ]}
              >
                {filteredShopItems.map((item) => {
                  const isDraftEquipped = draftEquippedCodes.includes(item.code);
                  const isPreviewing = previewItem?.code === item.code;
                  const canAfford = coins >= item.price_coins;
                  const nativeWidth =
                    shopGridColumns === 4
                      ? '23.8%'
                      : shopGridColumns === 3
                        ? '31.8%'
                        : shopGridColumns === 2
                          ? '48.2%'
                          : '100%';

                  return (
                    <View
                      key={item.code}
                      style={[
                        styles.shopCard,
                        Platform.OS === 'web' ? styles.shopCardWeb : { width: nativeWidth },
                        (isDraftEquipped || isPreviewing) && styles.shopCardHighlighted,
                      ]}
                    >
                      <View style={styles.thumbStage}>
                        <DinoAccessoryThumbnail item={item} apiUrl={apiUrl} size={62} />
                        {item.owned ? (
                          <View style={styles.ownedCornerCheck}>
                            <Text style={styles.ownedCornerTxt}>✓</Text>
                          </View>
                        ) : null}
                      </View>

                      <Text numberOfLines={2} style={styles.cardItemTitle}>
                        {item.title}
                      </Text>

                      <View style={styles.cardPriceRow}>
                        <View style={styles.miniCoinDot}>
                          <Text style={styles.miniCoinStar}>★</Text>
                        </View>
                        <Text style={styles.cardPriceTxt}>{item.price_coins}</Text>
                      </View>

                      <View style={styles.cardBtnsStack}>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => {
                            setPreviewItem(isPreviewing ? null : item);
                            setCelebrateKey((k) => k + 1);
                          }}
                          style={({ pressed }) => [
                            styles.tryOnBtn,
                            isPreviewing && styles.tryOnBtnActive,
                            pressed && { opacity: 0.85 },
                          ]}
                        >
                          <Text style={[styles.tryOnTxt, isPreviewing && styles.tryOnTxtActive]}>
                            👁️ {isPreviewing ? t('Stop Try', 'நிறுத்து') : t('Try On', 'அணிந்து பார்')}
                          </Text>
                        </Pressable>

                        {item.owned ? (
                          <Pressable
                            accessibilityRole="button"
                            disabled={busyCode === item.code}
                            onPress={() => void handleEquipToggle(item, !isDraftEquipped)}
                            style={({ pressed }) => [
                              isDraftEquipped ? styles.unequipBtn : styles.equipBtn,
                              pressed && { opacity: 0.85 },
                            ]}
                          >
                            <Text style={isDraftEquipped ? styles.unequipTxt : styles.equipTxt}>
                              {busyCode === item.code
                                ? '...'
                                : isDraftEquipped
                                  ? t('Unequip', 'கழற்று')
                                  : `✓ ${t('Equip', 'அணி')}`}
                            </Text>
                          </Pressable>
                        ) : (
                          <Pressable
                            accessibilityRole="button"
                            disabled={busyCode === item.code}
                            onPress={() => {
                              setErrorMsg(null);
                              setStatusMsg(null);
                              if (!canAfford) {
                                setPreviewItem(item);
                                setErrorMsg(
                                  t(
                                    `You need ${item.price_coins} Dino Coins for ${item.title} (current balance: ${coins}). Complete lessons, quizzes, or games to earn coins!`,
                                    `${item.title} வாங்க ${item.price_coins} நாணயங்கள் தேவை (உங்கள் இருப்பு: ${coins}).`
                                  )
                                );
                                return;
                              }
                              setConfirmBuyItem(item);
                            }}
                            style={({ pressed }) => [
                              styles.buyBtn,
                              !canAfford && styles.buyBtnNeedCoins,
                              pressed && { opacity: 0.88 },
                            ]}
                          >
                            <Text style={styles.buyBtnTxt}>
                              {busyCode === item.code ? '...' : `🛒 ${t('Buy', 'வாங்கு')}`}
                            </Text>
                          </Pressable>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {/* BOTTOM ROW: MY COLLECTION + MY LEVEL PROGRESS */}
          <View style={[styles.bottomSplitRow, width < 680 && styles.bottomSplitCol]}>
            <View style={[styles.collectionCard, width < 680 && styles.fullWidth]}>
              <View style={styles.collectionHead}>
                <Text style={styles.collectionTitle}>
                  🎒 {t('My Collection', 'என் சேகரிப்பு')}{' '}
                  <Text style={styles.collectionCount}>
                    ({ownedItems.length} {t('Owned', 'உரிமை')})
                  </Text>
                </Text>
                <View style={styles.colFilterRow}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setCollectionFilter('all')}
                    style={[
                      styles.colFilterBtn,
                      collectionFilter === 'all' && styles.colFilterBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.colFilterTxt,
                        collectionFilter === 'all' && styles.colFilterTxtActive,
                      ]}
                    >
                      {t('All', 'அனைத்தும்')}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setCollectionFilter('equipped')}
                    style={[
                      styles.colFilterBtn,
                      collectionFilter === 'equipped' && styles.colFilterBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.colFilterTxt,
                        collectionFilter === 'equipped' && styles.colFilterTxtActive,
                      ]}
                    >
                      {t('Wearing', 'அணிந்தவை')}
                    </Text>
                  </Pressable>
                </View>
              </View>

              {visibleCollectionItems.length === 0 ? (
                <Text style={styles.collectionEmptyTxt}>
                  {t(
                    'Buy accessories above with Dino Coins to grow your wardrobe!',
                    'உங்கள் அலமாரியை நிரப்ப மேலே உள்ள பொருட்களை வாங்குங்கள்!'
                  )}
                </Text>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.collectionThumbsRow}
                >
                  {visibleCollectionItems.map((it) => {
                    const wearing = draftEquippedCodes.includes(it.code);
                    return (
                      <Pressable
                        key={it.code}
                        accessibilityRole="button"
                        onPress={() => void handleEquipToggle(it, !wearing)}
                        style={[
                          styles.collectionThumbBox,
                          wearing && styles.collectionThumbActive,
                        ]}
                      >
                        <DinoAccessoryThumbnail item={it} apiUrl={apiUrl} size={40} />
                        {wearing ? (
                          <View style={styles.colGreenBadge}>
                            <Text style={styles.colGreenCheck}>✓</Text>
                          </View>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
            </View>

            <View style={[styles.levelCard, width < 680 && styles.fullWidth]}>
              <View style={styles.levelHeadRow}>
                <View style={styles.levelStarBadge}>
                  <Text style={styles.levelStarTxt}>★</Text>
                </View>
                <View>
                  <Text style={styles.levelCap}>{t('My Level', 'என் நிலை')}</Text>
                  <Text style={styles.levelTitleVal}>
                    {t(`Level ${student?.level ?? 1}`, `நிலை ${student?.level ?? 1}`)}
                  </Text>
                </View>
              </View>
              <Text style={styles.xpFractionTxt}>
                XP: {lvlInfo.inLvl} / {lvlInfo.perLevel} ({student?.totalXp ?? 0} {t('total', 'மொத்தம்')})
              </Text>
              <View style={styles.xpTrack}>
                <View style={[styles.xpFill, { width: `${lvlInfo.pct}%` }]} />
              </View>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shopRoot: {
    gap: 14,
    width: '100%',
    minWidth: 0,
  },
  loadingStage: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 10,
  },
  loadingTxt: {
    fontSize: 15,
    fontWeight: '800',
    color: '#14532D',
  },
  topBannerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  topBannerBarCol: {
    justifyContent: 'center',
  },
  woodenSignOuter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#92400E',
    borderWidth: 3,
    borderColor: '#451A03',
    borderRadius: radii.xl,
    paddingHorizontal: 18,
    paddingVertical: 10,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  woodenAwningPill: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#F59E0B',
  },
  woodenAwningIcon: {
    fontSize: 22,
  },
  woodenTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#FDE047',
    letterSpacing: 0.3,
  },
  woodenSub: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FEF3C7',
  },
  walletPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FEFCE8',
    borderWidth: 2,
    borderColor: '#FDE047',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  coinGoldCircle: {
    width: 34,
    height: 34,
    borderRadius: 999,
    backgroundColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#B45309',
  },
  coinStarTxt: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FEF9C3',
  },
  walletCaption: {
    fontSize: 11,
    fontWeight: '800',
    color: '#854D0E',
  },
  walletValue: {
    fontSize: 19,
    fontWeight: '900',
    color: '#451A03',
    lineHeight: 22,
  },
  plusCoinsBtn: {
    width: 28,
    height: 28,
    borderRadius: 999,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusCoinsTxt: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
    lineHeight: 20,
  },
  confirmBanner: {
    backgroundColor: '#ECFDF5',
    borderWidth: 2,
    borderColor: '#16A34A',
    borderRadius: radii.lg,
    padding: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  confirmLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 200,
  },
  confirmTitle: {
    fontSize: 14.5,
    fontWeight: '900',
    color: '#065F46',
  },
  confirmSub: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#047857',
  },
  confirmBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  confirmCancelBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  confirmCancelTxt: {
    fontSize: 13,
    fontWeight: '800',
    color: '#334155',
  },
  confirmOkBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  confirmOkTxt: {
    fontSize: 13,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  alertAmberBanner: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  alertAmberTxt: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#92400E',
    flex: 1,
  },
  earnLinkBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  earnLinkTxt: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  alertGreenBanner: {
    backgroundColor: '#DCFCE7',
    borderWidth: 1.5,
    borderColor: '#22C55E',
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  alertGreenTxt: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#14532D',
  },
  workspaceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
    width: '100%',
  },
  workspaceCol: {
    flexDirection: 'column',
  },
  fullWidth: {
    width: '100%',
  },
  leftStageCol: {
    width: '100%',
    gap: 10,
  },
  leftStageDesktop: {
    width: 392,
    flexShrink: 0,
  },
  leftStageWideDesktop: {
    width: 422,
  },
  dressingUpperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.44)',
    borderRadius: radii.xl,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.82)',
    padding: 10,
  },
  dressingUpperCol: {
    flexDirection: 'column-reverse',
  },
  categoriesRail: {
    width: 112,
    maxHeight: 374,
  },
  categoriesHorizontal: {
    width: '100%',
    maxHeight: 60,
  },
  catScrollInner: {
    gap: 5,
    paddingBottom: 2,
  },
  catScrollRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 4.5,
  },
  catPillActive: {
    backgroundColor: '#16A34A',
    borderColor: '#15803D',
  },
  catPillTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#14532D',
    flexShrink: 1,
  },
  catPillTxtActive: {
    color: '#FFFFFF',
  },
  mascotPlatformStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
    minWidth: 0,
  },
  stonePedestal: {
    width: 214,
    height: 22,
    borderRadius: 999,
    backgroundColor: '#D6B88D',
    borderWidth: 2,
    borderColor: '#926C3B',
    marginTop: -6,
    zIndex: 0,
    justifyContent: 'flex-start',
    overflow: 'hidden',
  },
  stonePedestalRim: {
    width: '100%',
    height: 8,
    backgroundColor: '#F3E1C0',
  },
  previewTagRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1.5,
    borderColor: '#22C55E',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  previewTagTxt: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#065F46',
  },
  previewClearLink: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#DC2626',
  },
  equippedCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: radii.xl,
    borderWidth: 1.5,
    borderColor: '#DCFCE7',
    padding: 12,
    gap: 10,
  },
  equippedTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#1E293B',
    textAlign: 'center',
  },
  equippedSlotsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 6,
  },
  equippedSlotBox: {
    width: '18.5%',
    minWidth: 52,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
    borderRadius: 12,
    paddingVertical: 6,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 3,
  },
  equippedSlotFilled: {
    backgroundColor: '#ECFDF5',
    borderColor: '#22C55E',
    borderStyle: 'solid',
  },
  equippedSlotLbl: {
    fontSize: 10,
    fontWeight: '800',
    color: '#065F46',
  },
  equippedSlotEmptyLbl: {
    fontSize: 10,
    fontWeight: '700',
    color: '#94A3B8',
  },
  lookActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  saveLookBtn: {
    flex: 1,
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingVertical: 10,
    alignItems: 'center',
  },
  saveLookTxt: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  resetLookBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 999,
    paddingVertical: 10,
    alignItems: 'center',
  },
  resetLookTxt: {
    fontSize: 14,
    fontWeight: '900',
    color: '#1E293B',
  },
  rightCatalogCol: {
    flex: 1,
    minWidth: 0,
    gap: 12,
  },
  itemsPanelCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: radii.xl,
    borderWidth: 1.5,
    borderColor: '#DCFCE7',
    padding: 14,
    gap: 12,
  },
  itemsHeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  itemsHeading: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 999,
    paddingHorizontal: 12,
    minWidth: 140,
    maxWidth: 260,
    flexShrink: 1,
    height: 36,
  },
  searchIcon: {
    fontSize: 13,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    paddingVertical: 4,
  },
  emptySearchBox: {
    paddingVertical: 28,
    alignItems: 'center',
  },
  emptySearchTxt: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B',
  },
  cardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    width: '100%',
  },
  shopCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 10,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  shopCardWeb: {
    width: '100%',
    height: '100%',
  },
  shopCardHighlighted: {
    borderColor: '#22C55E',
    backgroundColor: '#F0FDF4',
    borderWidth: 2,
  },
  thumbStage: {
    width: '100%',
    height: 70,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  ownedCornerCheck: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 18,
    height: 18,
    borderRadius: 999,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ownedCornerTxt: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
  },
  cardItemTitle: {
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
    minHeight: 32,
  },
  cardPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  miniCoinDot: {
    width: 16,
    height: 16,
    borderRadius: 999,
    backgroundColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniCoinStar: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#FEF9C3',
  },
  cardPriceTxt: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#B45309',
  },
  cardBtnsStack: {
    width: '100%',
    gap: 4,
    marginTop: 2,
  },
  tryOnBtn: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    borderRadius: 999,
    paddingVertical: 4,
    alignItems: 'center',
  },
  tryOnBtnActive: {
    backgroundColor: '#DCFCE7',
    borderColor: '#16A34A',
  },
  tryOnTxt: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803D',
  },
  tryOnTxtActive: {
    color: '#14532D',
    fontWeight: '900',
  },
  buyBtn: {
    width: '100%',
    backgroundColor: '#6D28D9',
    borderRadius: 999,
    paddingVertical: 6,
    alignItems: 'center',
  },
  buyBtnNeedCoins: {
    backgroundColor: '#64748B',
  },
  buyBtnTxt: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  equipBtn: {
    width: '100%',
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingVertical: 6,
    alignItems: 'center',
  },
  equipTxt: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  unequipBtn: {
    width: '100%',
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    paddingVertical: 6,
    alignItems: 'center',
  },
  unequipTxt: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#1E293B',
  },
  bottomSplitRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'stretch',
  },
  bottomSplitCol: {
    flexDirection: 'column',
  },
  collectionCard: {
    flex: 1.4,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: radii.xl,
    borderWidth: 1.5,
    borderColor: '#DCFCE7',
    padding: 12,
    gap: 8,
    minWidth: 0,
  },
  collectionHead: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  collectionTitle: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#0F172A',
  },
  collectionCount: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  colFilterRow: {
    flexDirection: 'row',
    gap: 4,
  },
  colFilterBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
  },
  colFilterBtnActive: {
    backgroundColor: '#16A34A',
  },
  colFilterTxt: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155',
  },
  colFilterTxtActive: {
    color: '#FFFFFF',
  },
  collectionEmptyTxt: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  collectionThumbsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  collectionThumbBox: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  collectionThumbActive: {
    borderColor: '#16A34A',
    backgroundColor: '#ECFDF5',
    borderWidth: 2,
  },
  colGreenBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 17,
    height: 17,
    borderRadius: 999,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  colGreenCheck: {
    fontSize: 10,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  levelCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: radii.xl,
    borderWidth: 1.5,
    borderColor: '#DCFCE7',
    padding: 12,
    justifyContent: 'center',
    gap: 6,
    minWidth: 185,
  },
  levelHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  levelStarBadge: {
    width: 34,
    height: 34,
    borderRadius: 999,
    backgroundColor: '#FACC15',
    borderWidth: 2,
    borderColor: '#D97706',
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelStarTxt: {
    fontSize: 17,
    fontWeight: '900',
    color: '#78350F',
  },
  levelCap: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
  },
  levelTitleVal: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  xpFractionTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#334155',
  },
  xpTrack: {
    width: '100%',
    height: 10,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  xpFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#22C55E',
  },
});
