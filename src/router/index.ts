import { createRouter, createWebHashHistory } from 'vue-router';
import { getSession } from '../services/authService';
import { supabase } from '../lib/supabase';

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/auth',
      name: 'auth',
      component: () => import('../views/AuthView.vue'),
      meta: { requiresAuth: false },
    },
    {
      path: '/',
      name: 'home',
      component: () => import('../views/HomeView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/domain/:slug',
      name: 'domain',
      component: () => import('../views/DomainView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/language/:slug',
      name: 'language',
      component: () => import('../views/LanguageView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/contribute',
      name: 'contribute',
      component: () => import('../views/ContributeView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/about',
      name: 'about',
      component: () => import('../views/AboutView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/review',
      name: 'review',
      component: () => import('../views/ReviewView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/book/:slug',
      name: 'book-detail',
      component: () => import('../views/BookDetailView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/uel/:slug',
      name: 'uel-course-detail',
      component: () => import('../views/BookDetailView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/quiz/:chapterId',
      name: 'quiz',
      component: () => import('../views/QuizView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/reading/:chapterId',
      name: 'reading',
      component: () => import('../views/ReadingView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/writing/:chapterId',
      name: 'writing',
      component: () => import('../views/WritingView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/flashcards/:chapterId',
      name: 'flashcards',
      component: () => import('../views/FlashcardView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/profile',
      name: 'profile',
      component: () => import('../views/ProfileView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
  scrollBehavior(to) {
    if (to.hash) {
      return { el: to.hash, behavior: 'smooth', top: 72 };
    }
    return { top: 0 };
  },
});

// Redirect cleanly to home when Supabase finishes processing email-confirm / OAuth callback
supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'SIGNED_IN' && session) {
    if (window.location.hash.includes('access_token=') || router.currentRoute.value.path === '/auth') {
      router.replace('/');
    }
  }
});

/** Auth-First Guard (RULE-02, VAL-F04). */
router.beforeEach(async (to) => {
  const session = await getSession();
  if (to.meta.requiresAuth && !session) {
    return { path: '/auth' };
  }
  if (to.path === '/auth' && session) {
    return { path: '/' };
  }
  return true;
});

export default router;
