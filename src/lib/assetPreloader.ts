import { useSkinStore } from '../stores/skinStore';
import { getPoseSrc } from '../stores/skinStore';
import { publicAssetUrl } from './publicAsset';

const STATIC_HOME_ASSETS = [
  publicAssetUrl('assets/withducdao-domain-covers/domain-sql.webp'),
  publicAssetUrl('assets/withducdao-domain-covers/domain-statistics.webp'),
  publicAssetUrl('assets/withducdao-domain-covers/domain-product-sense.webp'),
  publicAssetUrl('assets/withducdao-domain-covers/domain-power-bi.webp'),
  publicAssetUrl('assets/withducdao-domain-covers/domain-testing.webp'),
  publicAssetUrl('assets/withducdao-domain-covers/domain-mongodb.webp'),
  publicAssetUrl('assets/withducdao-domain-covers/domain-cassandra.webp'),
  publicAssetUrl('assets/withducdao-domain-covers/domain-postgresql.webp'),
  publicAssetUrl('assets/withducdao-domain-covers/domain-oracle.webp'),
  publicAssetUrl('assets/withducdao-clouds-pack/02-floating-clouds/cloud-01.webp'),
  publicAssetUrl('assets/withducdao-clouds-pack/02-floating-clouds/cloud-02.webp'),
  publicAssetUrl('assets/withducdao-clouds-pack/02-floating-clouds/cloud-03.webp'),
  publicAssetUrl('assets/withducdao-clouds-pack/02-floating-clouds/cloud-05.webp'),
];

let preloaded = false;

/** Preload and decode Home images in background during /auth to eliminate lag on entry. */
export async function preloadHomeAssets(): Promise<void> {
  if (preloaded) return;
  const { activeSkin } = useSkinStore();
  const skinPoses = (Object.keys(activeSkin.value.poses) as Array<keyof typeof activeSkin.value.poses>).map((pose) => getPoseSrc(pose));
  const assets = [...skinPoses, ...STATIC_HOME_ASSETS];

  await Promise.all(
    assets.map((src) => {
      const img = new Image();
      img.src = src;
      return typeof img.decode === 'function' ? img.decode().catch(() => undefined) : Promise.resolve();
    })
  );
  preloaded = true;
}
