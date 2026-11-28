import { useSkinStore } from '../stores/skinStore';

const STATIC_HOME_ASSETS = [
  './assets/cats/flying-cat.webp',
  './assets/withducdao-domain-covers/domain-sql.webp',
  './assets/withducdao-domain-covers/domain-statistics.webp',
  './assets/withducdao-domain-covers/domain-product-sense.webp',
  './assets/withducdao-domain-covers/domain-power-bi.webp',
  './assets/withducdao-domain-covers/domain-testing.webp',
  './assets/withducdao-domain-covers/domain-mongodb.webp',
  './assets/withducdao-domain-covers/domain-cassandra.webp',
  './assets/withducdao-domain-covers/domain-postgresql.webp',
  './assets/withducdao-domain-covers/domain-oracle.webp',
  './assets/withducdao-clouds-pack/02-floating-clouds/cloud-01.webp',
  './assets/withducdao-clouds-pack/02-floating-clouds/cloud-02.webp',
  './assets/withducdao-clouds-pack/02-floating-clouds/cloud-03.webp',
  './assets/withducdao-clouds-pack/02-floating-clouds/cloud-05.webp',
];

let preloaded = false;

/** Preload and decode Home images in background during /auth to eliminate lag on entry. */
export async function preloadHomeAssets(): Promise<void> {
  if (preloaded) return;
  const { activeSkin } = useSkinStore();
  const skinPoses = Object.values(activeSkin.value.poses);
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
