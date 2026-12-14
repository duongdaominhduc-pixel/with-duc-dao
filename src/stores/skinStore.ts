import { ref, computed } from 'vue';
import {
  DEFAULT_SKIN_ID,
  SKIN_CATALOG,
  isValidSkinId,
  resolveSkinById,
  type SkinDefinition,
  type SkinId,
  type SkinPose,
} from '../lib/skinCatalog';
import { publicAssetUrl } from '../lib/publicAsset';

const SKIN_STORAGE_KEY = 'withducdao_skin_id';

function loadCachedSkinId(): SkinId {
  try {
    const raw = localStorage.getItem(SKIN_STORAGE_KEY);
    return isValidSkinId(raw) ? raw : DEFAULT_SKIN_ID;
  } catch {
    return DEFAULT_SKIN_ID;
  }
}

const activeSkinId = ref<SkinId>(loadCachedSkinId());
const activeSkin = computed<SkinDefinition>(() => resolveSkinById(activeSkinId.value));

export function setSkinId(nextId: string | null | undefined): void {
  const safeId: SkinId = isValidSkinId(nextId) ? nextId : DEFAULT_SKIN_ID;
  activeSkinId.value = safeId;
  try {
    localStorage.setItem(SKIN_STORAGE_KEY, safeId);
  } catch {
    // Ignore storage quota errors
  }
}

export function getPoseSrc(pose: SkinPose, skinId?: SkinId): string {
  const skin = skinId ? resolveSkinById(skinId) : activeSkin.value;
  return publicAssetUrl(skin.poses[pose]);
}

export function handlePoseError(event: Event, pose: SkinPose, skinId?: SkinId): void {
  const img = event.target as HTMLImageElement | null;
  if (!img || img.dataset.fallbackApplied === 'true') return;

  const skin = skinId ? resolveSkinById(skinId) : activeSkin.value;
  if (pose === 'card' && img.dataset.fallbackStep !== '1' && skin.id !== DEFAULT_SKIN_ID) {
    img.dataset.fallbackStep = '1';
    img.src = publicAssetUrl(skin.poses.hi);
    return;
  }

  img.dataset.fallbackApplied = 'true';
  img.src = publicAssetUrl(SKIN_CATALOG[0].poses[pose]);
}

export function useSkinStore() {
  return {
    activeSkinId,
    activeSkin,
    setSkinId,
    getPoseSrc,
    handlePoseError,
  };
}
