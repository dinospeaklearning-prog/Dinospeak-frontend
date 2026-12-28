/// <reference path="../assets.d.ts" />
import parkShopBg from '../assets/shop/park-shop-bg.webp';
import wardrobeStudioBg from '../assets/shop/wardrobe-studio-bg.webp';

import thumbAccPencil from '../assets/shop/thumb-acc-pencil.webp';
import thumbBackpackGalaxy from '../assets/shop/thumb-backpack-galaxy.webp';
import thumbBowtieCoral from '../assets/shop/thumb-bowtie-coral.webp';
import thumbCostumeCape from '../assets/shop/thumb-costume-cape.webp';
import thumbCrownRoyal from '../assets/shop/thumb-crown-royal.webp';
import thumbGlassesCool from '../assets/shop/thumb-glasses-cool.webp';
import thumbGlassesScholar from '../assets/shop/thumb-glasses-scholar.webp';
import thumbGlassesSun from '../assets/shop/thumb-glasses-sun.webp';
import thumbHatExplorer from '../assets/shop/thumb-hat-explorer.webp';
import thumbHatWizard from '../assets/shop/thumb-hat-wizard.webp';
import thumbHeadphonesStudio from '../assets/shop/thumb-headphones-studio.webp';
import thumbHoodieDino from '../assets/shop/thumb-hoodie-dino.webp';
import thumbJacketCampus from '../assets/shop/thumb-jacket-campus.webp';
import thumbScarfMint from '../assets/shop/thumb-scarf-mint.webp';
import thumbScarfWarm from '../assets/shop/thumb-scarf-warm.webp';
import thumbShoesBoots from '../assets/shop/thumb-shoes-boots.webp';
import thumbShoesSneakers from '../assets/shop/thumb-shoes-sneakers.webp';
import thumbTshirtHero from '../assets/shop/thumb-tshirt-hero.webp';
import thumbTshirtStar from '../assets/shop/thumb-tshirt-star.webp';

import wearAccPencil from '../assets/shop/wear-acc-pencil.webp';
import wearBackpackBack from '../assets/shop/wear-backpack-back.webp';
import wearBackpackFront from '../assets/shop/wear-backpack-front.webp';
import wearBowtieCoral from '../assets/shop/wear-bowtie-coral.webp';
import wearCostumeBack from '../assets/shop/wear-costume-back.webp';
import wearCostumeFront from '../assets/shop/wear-costume-front.webp';
import wearCrownRoyal from '../assets/shop/wear-crown-royal.webp';
import wearGlassesCool from '../assets/shop/wear-glasses-cool.webp';
import wearGlassesScholar from '../assets/shop/wear-glasses-scholar.webp';
import wearGlassesSun from '../assets/shop/wear-glasses-sun.webp';
import wearHatExplorer from '../assets/shop/wear-hat-explorer.webp';
import wearHatWizard from '../assets/shop/wear-hat-wizard.webp';
import wearHeadphonesStudio from '../assets/shop/wear-headphones-studio.webp';
import wearHoodieDino from '../assets/shop/wear-hoodie-dino.webp';
import wearJacketCampus from '../assets/shop/wear-jacket-campus.webp';
import wearScarfMint from '../assets/shop/wear-scarf-mint.webp';
import wearScarfWarm from '../assets/shop/wear-scarf-warm.webp';
import wearShoesBoots from '../assets/shop/wear-shoes-boots.webp';
import wearShoesSneakers from '../assets/shop/wear-shoes-sneakers.webp';
import wearTshirtHero from '../assets/shop/wear-tshirt-hero.webp';
import wearTshirtStar from '../assets/shop/wear-tshirt-star.webp';

// Tailored 3D bone-fitted torso & sleeve splits
import wearTshirtStarTorso from '../assets/shop/wear-tshirt-star-torso.webp';
import wearTshirtStarSleeveL from '../assets/shop/wear-tshirt-star-sleeve-l.webp';
import wearTshirtStarSleeveR from '../assets/shop/wear-tshirt-star-sleeve-r.webp';
import wearTshirtHeroTorso from '../assets/shop/wear-tshirt-hero-torso.webp';
import wearTshirtHeroSleeveL from '../assets/shop/wear-tshirt-hero-sleeve-l.webp';
import wearTshirtHeroSleeveR from '../assets/shop/wear-tshirt-hero-sleeve-r.webp';
import wearJacketCampusTorso from '../assets/shop/wear-jacket-campus-torso.webp';
import wearJacketCampusSleeveL from '../assets/shop/wear-jacket-campus-sleeve-l.webp';
import wearJacketCampusSleeveR from '../assets/shop/wear-jacket-campus-sleeve-r.webp';
import wearHoodieDinoTorso from '../assets/shop/wear-hoodie-dino-torso.webp';
import wearHoodieDinoSleeveL from '../assets/shop/wear-hoodie-dino-sleeve-l.webp';
import wearHoodieDinoSleeveR from '../assets/shop/wear-hoodie-dino-sleeve-r.webp';
import wearCostumeFrontTorso from '../assets/shop/wear-costume-front-torso.webp';
import wearCostumeSleeveL from '../assets/shop/wear-costume-sleeve-l.webp';
import wearCostumeSleeveR from '../assets/shop/wear-costume-sleeve-r.webp';
import wearShoesSneakersL from '../assets/shop/wear-shoes-sneakers-l.webp';
import wearShoesSneakersR from '../assets/shop/wear-shoes-sneakers-r.webp';
import wearShoesBootsL from '../assets/shop/wear-shoes-boots-l.webp';
import wearShoesBootsR from '../assets/shop/wear-shoes-boots-r.webp';

// Original 7-part articulated Leo character rig + independent iris eyes
import leoHead from '../assets/rig/leo-head.webp';
import leoIrisL from '../assets/rig/leo-iris-l.webp';
import leoIrisR from '../assets/rig/leo-iris-r.webp';
import leoTorso from '../assets/rig/leo-torso.webp';
import leoArmL from '../assets/rig/leo-arm-l.webp';
import leoArmR from '../assets/rig/leo-arm-r.webp';
import leoLegL from '../assets/rig/leo-leg-l.webp';
import leoLegR from '../assets/rig/leo-leg-r.webp';
import leoTail from '../assets/rig/leo-tail.webp';

export { parkShopBg, wardrobeStudioBg };

export const LEO_RIG_ASSETS = {
  head: leoHead,
  irisL: leoIrisL,
  irisR: leoIrisR,
  torso: leoTorso,
  armL: leoArmL,
  armR: leoArmR,
  legL: leoLegL,
  legR: leoLegR,
  tail: leoTail,
} as const;

const THUMB_BY_KEY: Record<string, number> = {
  hat_explorer: thumbHatExplorer,
  hat_wizard: thumbHatWizard,
  crown_royal: thumbCrownRoyal,
  glasses_cool: thumbGlassesCool,
  glasses_scholar: thumbGlassesScholar,
  glasses_sun: thumbGlassesSun,
  headphones_studio: thumbHeadphonesStudio,
  scarf_warm: thumbScarfWarm,
  scarf_mint: thumbScarfMint,
  tshirt_star: thumbTshirtStar,
  tshirt_hero: thumbTshirtHero,
  jacket_campus: thumbJacketCampus,
  hoodie_dino: thumbHoodieDino,
  costume_cape: thumbCostumeCape,
  backpack_galaxy: thumbBackpackGalaxy,
  shoes_sneakers: thumbShoesSneakers,
  shoes_boots: thumbShoesBoots,
  bowtie_coral: thumbBowtieCoral,
  acc_pencil: thumbAccPencil,
};

const THUMB_BY_CATEGORY: Record<string, number> = {
  hat: thumbHatExplorer,
  crown: thumbCrownRoyal,
  glasses: thumbGlassesCool,
  headphones: thumbHeadphonesStudio,
  scarf: thumbScarfWarm,
  bowtie: thumbBowtieCoral,
  tshirt: thumbTshirtStar,
  shirt: thumbTshirtHero,
  jacket: thumbJacketCampus,
  hoodie: thumbHoodieDino,
  costume: thumbCostumeCape,
  backpack: thumbBackpackGalaxy,
  shoes: thumbShoesSneakers,
  accessory: thumbAccPencil,
  extra: thumbAccPencil,
};

const WEAR_BY_KEY: Record<string, { backSource?: number; frontSource: number }> = {
  hat_explorer: { frontSource: wearHatExplorer },
  hat_wizard: { frontSource: wearHatWizard },
  crown_royal: { frontSource: wearCrownRoyal },
  glasses_cool: { frontSource: wearGlassesCool },
  glasses_scholar: { frontSource: wearGlassesScholar },
  glasses_sun: { frontSource: wearGlassesSun },
  headphones_studio: { frontSource: wearHeadphonesStudio },
  scarf_warm: { frontSource: wearScarfWarm },
  scarf_mint: { frontSource: wearScarfMint },
  bowtie_coral: { frontSource: wearBowtieCoral },
  tshirt_star: { frontSource: wearTshirtStar },
  tshirt_hero: { frontSource: wearTshirtHero },
  jacket_campus: { frontSource: wearJacketCampus },
  hoodie_dino: { frontSource: wearHoodieDino },
  costume_cape: { backSource: wearCostumeBack, frontSource: wearCostumeFront },
  backpack_galaxy: { backSource: wearBackpackBack, frontSource: wearBackpackFront },
  shoes_sneakers: { frontSource: wearShoesSneakers },
  shoes_boots: { frontSource: wearShoesBoots },
  acc_pencil: { frontSource: wearAccPencil },
};

const CODE_TO_KEY: Record<string, string> = {
  JUNGLE_CAP: 'hat_explorer',
  WIZARD_HAT: 'hat_wizard',
  TROPHY_CROWN: 'crown_royal',
  COOL_GLASSES: 'glasses_cool',
  STAR_GLASSES: 'glasses_scholar',
  SUN_SHADES: 'glasses_sun',
  STUDIO_HEADPHONES: 'headphones_studio',
  WARM_SCARF: 'scarf_warm',
  MINT_SCARF: 'scarf_mint',
  PARTY_BOWTIE: 'bowtie_coral',
  STAR_TSHIRT: 'tshirt_star',
  HERO_TSHIRT: 'tshirt_hero',
  CAMPUS_JACKET: 'jacket_campus',
  DINO_HOODIE: 'hoodie_dino',
  SPACE_COSTUME: 'costume_cape',
  MAGIC_BACKPACK: 'backpack_galaxy',
  SNEAKERS_DINO: 'shoes_sneakers',
  EXPLORER_BOOTS: 'shoes_boots',
  MAGIC_PENCIL: 'acc_pencil',
};

export function resolveCanonicalShopKey(spec: {
  code?: string;
  visual_key?: string;
  category?: string;
}): string | null {
  const vk = (spec.visual_key || '').trim().toLowerCase();
  if (vk && THUMB_BY_KEY[vk]) return vk;
  const cd = (spec.code || '').trim().toUpperCase();
  if (cd && CODE_TO_KEY[cd]) return CODE_TO_KEY[cd];
  return null;
}

export function getShopThumbSource(spec: {
  code?: string;
  visual_key?: string;
  category: string;
}): number | null {
  const key = resolveCanonicalShopKey(spec);
  if (key && THUMB_BY_KEY[key]) return THUMB_BY_KEY[key];
  const cat = (spec.category || '').trim().toLowerCase();
  return THUMB_BY_CATEGORY[cat] ?? null;
}

export interface ArticulatedWearableParts {
  backSource: number | null;
  frontSource: number | null;
  torsoSource: number | null;
  sleeveLSource: number | null;
  sleeveRSource: number | null;
  shoeLSource: number | null;
  shoeRSource: number | null;
}

const ARTICULATED_BY_KEY: Record<string, Partial<ArticulatedWearableParts>> = {
  hat_explorer: { frontSource: wearHatExplorer },
  hat_wizard: { frontSource: wearHatWizard },
  crown_royal: { frontSource: wearCrownRoyal },
  glasses_cool: { frontSource: wearGlassesCool },
  glasses_scholar: { frontSource: wearGlassesScholar },
  glasses_sun: { frontSource: wearGlassesSun },
  headphones_studio: { frontSource: wearHeadphonesStudio },
  scarf_warm: { frontSource: wearScarfWarm },
  scarf_mint: { frontSource: wearScarfMint },
  bowtie_coral: { frontSource: wearBowtieCoral },
  tshirt_star: {
    frontSource: wearTshirtStarTorso,
    torsoSource: wearTshirtStarTorso,
    sleeveLSource: wearTshirtStarSleeveL,
    sleeveRSource: wearTshirtStarSleeveR,
  },
  tshirt_hero: {
    frontSource: wearTshirtHeroTorso,
    torsoSource: wearTshirtHeroTorso,
    sleeveLSource: wearTshirtHeroSleeveL,
    sleeveRSource: wearTshirtHeroSleeveR,
  },
  jacket_campus: {
    frontSource: wearJacketCampusTorso,
    torsoSource: wearJacketCampusTorso,
    sleeveLSource: wearJacketCampusSleeveL,
    sleeveRSource: wearJacketCampusSleeveR,
  },
  hoodie_dino: {
    frontSource: wearHoodieDinoTorso,
    torsoSource: wearHoodieDinoTorso,
    sleeveLSource: wearHoodieDinoSleeveL,
    sleeveRSource: wearHoodieDinoSleeveR,
  },
  costume_cape: {
    backSource: wearCostumeBack,
    frontSource: wearCostumeFrontTorso,
    torsoSource: wearCostumeFrontTorso,
    sleeveLSource: wearCostumeSleeveL,
    sleeveRSource: wearCostumeSleeveR,
  },
  backpack_galaxy: {
    backSource: wearBackpackBack,
    frontSource: wearBackpackFront,
    torsoSource: wearBackpackFront,
  },
  shoes_sneakers: {
    frontSource: wearShoesSneakers,
    shoeLSource: wearShoesSneakersL,
    shoeRSource: wearShoesSneakersR,
  },
  shoes_boots: {
    frontSource: wearShoesBoots,
    shoeLSource: wearShoesBootsL,
    shoeRSource: wearShoesBootsR,
  },
  acc_pencil: { frontSource: wearAccPencil },
};

const CAT_FALLBACK: Record<string, string> = {
  hat: 'hat_explorer',
  crown: 'crown_royal',
  glasses: 'glasses_cool',
  headphones: 'headphones_studio',
  scarf: 'scarf_warm',
  bowtie: 'bowtie_coral',
  tshirt: 'tshirt_star',
  shirt: 'tshirt_hero',
  jacket: 'jacket_campus',
  hoodie: 'hoodie_dino',
  costume: 'costume_cape',
  backpack: 'backpack_galaxy',
  shoes: 'shoes_sneakers',
  accessory: 'acc_pencil',
};

export function getArticulatedWearableParts(spec: {
  code?: string;
  visual_key?: string;
  category: string;
}): ArticulatedWearableParts {
  const key = resolveCanonicalShopKey(spec);
  const cat = (spec.category || '').trim().toLowerCase();
  const entry = (key && ARTICULATED_BY_KEY[key]) || (CAT_FALLBACK[cat] && ARTICULATED_BY_KEY[CAT_FALLBACK[cat]]) || {};
  return {
    backSource: entry.backSource ?? null,
    frontSource: entry.frontSource ?? null,
    torsoSource: entry.torsoSource ?? null,
    sleeveLSource: entry.sleeveLSource ?? null,
    sleeveRSource: entry.sleeveRSource ?? null,
    shoeLSource: entry.shoeLSource ?? null,
    shoeRSource: entry.shoeRSource ?? null,
  };
}

export function getWearableRasterSources(spec: {
  code?: string;
  visual_key?: string;
  category: string;
}): { backSource: number | null; frontSource: number | null } {
  const key = resolveCanonicalShopKey(spec);
  if (key && WEAR_BY_KEY[key]) {
    const entry = WEAR_BY_KEY[key];
    return {
      backSource: entry.backSource ?? null,
      frontSource: entry.frontSource,
    };
  }
  const cat = (spec.category || '').trim().toLowerCase();
  const fk = CAT_FALLBACK[cat];
  if (fk && WEAR_BY_KEY[fk]) {
    return {
      backSource: WEAR_BY_KEY[fk].backSource ?? null,
      frontSource: WEAR_BY_KEY[fk].frontSource,
    };
  }
  return { backSource: null, frontSource: null };
}
