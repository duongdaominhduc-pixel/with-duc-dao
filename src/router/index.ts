import { createRouter, createWebHashHistory } from 'vue-router';
import { getSession } from '../services/authService';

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
      path: '/book/:slug',
      name: 'book-detail',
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
      path: '/flashcards/:chapterId',
      name: 'flashcards',
      component: () => import('../views/FlashcardView.vue'),
      meta: { requiresAuth: true },
    },
  ],
  scrollBehavior() {
    return { top: 0 };
  },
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
