<script setup lang="ts">
import { useRouter } from 'vue-router';
import AppHeader from '../components/AppHeader.vue';
import AppFooter from '../components/AppFooter.vue';
import ParallaxSky from '../components/ParallaxSky.vue';
import ProfileModal from '../components/ProfileModal.vue';

const router = useRouter();

function handleClose() {
  router.push('/');
}
</script>

<template>
  <div class="min-h-[100dvh] flex flex-col">
    <ParallaxSky variant="subpage" />
    <AppHeader />
    <main class="flex-1"></main>
    <ProfileModal :open="true" @close="handleClose" />
    <AppFooter />
  </div>
</template>
