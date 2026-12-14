<script setup lang="ts">
import { ref, nextTick, onMounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import ParallaxSky from '../components/ParallaxSky.vue';
import { preloadHomeAssets } from '../lib/assetPreloader';
import { publicAssetUrl } from '../lib/publicAsset';
import { verifyInviteCode, signIn, signUp } from '../services/authService';

const AUTH_DRAFT_KEY = 'withducdao_auth_draft';

interface AuthDraft {
  mode?: 'signin' | 'signup';
  signupStep?: 1 | 2;
  verifiedGroup?: string;
  digits?: string[];
  regName?: string;
  regEmail?: string;
  loginEmail?: string;
}

function loadAuthDraft(): AuthDraft {
  try {
    const raw = sessionStorage.getItem(AUTH_DRAFT_KEY);
    return raw ? (JSON.parse(raw) as AuthDraft) : {};
  } catch {
    return {};
  }
}

const initialDraft = loadAuthDraft();

const router = useRouter();
const mode = ref<'signin' | 'signup'>(initialDraft.mode || 'signin');
const signupStep = ref<1 | 2>(initialDraft.verifiedGroup ? (initialDraft.signupStep || 2) : 1);
const preloadReady = ref(false);

// Sign in fields
const loginEmail = ref(initialDraft.loginEmail || '');
const loginPassword = ref('');
const loginError = ref('');
const loginLoading = ref(false);

// Invite code (4 digits)
const digits = ref(
  Array.isArray(initialDraft.digits) && initialDraft.digits.length === 4
    ? initialDraft.digits
    : ['', '', '', '']
);
const otpInputs = ref<HTMLInputElement[]>([]);
const codeLoading = ref(false);
const codeError = ref('');
const verifiedGroup = ref(initialDraft.verifiedGroup || '');

// Sign up fields
const regName = ref(initialDraft.regName || '');
const regEmail = ref(initialDraft.regEmail || '');
const regPassword = ref('');
const regError = ref('');
const regSuccess = ref('');
const regLoading = ref(false);

watch(
  [mode, signupStep, verifiedGroup, digits, regName, regEmail, loginEmail],
  () => {
    try {
      const draft: AuthDraft = {
        mode: mode.value,
        signupStep: signupStep.value,
        verifiedGroup: verifiedGroup.value,
        digits: digits.value,
        regName: regName.value,
        regEmail: regEmail.value,
        loginEmail: loginEmail.value,
      };
      sessionStorage.setItem(AUTH_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage quota errors
    }
  },
  { deep: true }
);

function clearAuthDraft() {
  try {
    sessionStorage.removeItem(AUTH_DRAFT_KEY);
  } catch {
    // Ignore
  }
}

onMounted(() => {
  preloadHomeAssets().then(() => {
    preloadReady.value = true;
  });
});

async function switchMode(next: 'signin' | 'signup') {
  mode.value = next;
  loginError.value = '';
  codeError.value = '';
  regError.value = '';
  regSuccess.value = '';
  if (next === 'signup') {
    signupStep.value = verifiedGroup.value ? 2 : 1;
    if (signupStep.value === 1) {
      await nextTick();
      otpInputs.value[0]?.focus();
    }
  }
}

async function handleDigitInput(idx: number, e: Event) {
  const input = e.target as HTMLInputElement;
  const clean = input.value.replace(/\D/g, '').slice(0, 1);
  digits.value[idx] = clean;
  input.value = clean;
  codeError.value = '';

  if (clean && idx < 3) {
    otpInputs.value[idx + 1]?.focus();
  } else if (digits.value.every((d) => d.length === 1)) {
    await runVerifyCode();
  }
}

async function handlePaste(e: ClipboardEvent) {
  const text = e.clipboardData?.getData('text').replace(/\D/g, '').slice(0, 4) || '';
  if (text.length === 4) {
    e.preventDefault();
    digits.value = text.split('');
    await runVerifyCode();
  }
}

function handleKeydown(idx: number, e: KeyboardEvent) {
  if (e.key === 'Backspace' && !digits.value[idx] && idx > 0) {
    otpInputs.value[idx - 1]?.focus();
  }
}

async function runVerifyCode() {
  const code = digits.value.join('');
  if (code.length < 4 || codeLoading.value) return;
  codeLoading.value = true;
  codeError.value = '';
  const res = await verifyInviteCode(code);
  codeLoading.value = false;

  if (!res.valid || !res.friendGroup) {
    codeError.value = res.message || 'Mã mời 4 số không hợp lệ.';
    return;
  }
  verifiedGroup.value = res.friendGroup;
  signupStep.value = 2;
}

function resetToStep1() {
  digits.value = ['', '', '', ''];
  verifiedGroup.value = '';
  codeError.value = '';
  signupStep.value = 1;
  nextTick(() => otpInputs.value[0]?.focus());
}

async function handleSignIn() {
  loginError.value = '';
  loginLoading.value = true;
  const res = await signIn(loginEmail.value, loginPassword.value);
  loginLoading.value = false;
  if (!res.ok) {
    loginError.value = res.message || 'Đăng nhập thất bại.';
    return;
  }
  clearAuthDraft();
  await router.push('/');
}

async function handleSignUp() {
  regError.value = '';
  regSuccess.value = '';
  regLoading.value = true;
  const res = await signUp(regEmail.value, regPassword.value, regName.value, verifiedGroup.value);
  regLoading.value = false;
  if (!res.ok) {
    regError.value = res.message || 'Không thể tạo tài khoản.';
    return;
  }
  if (res.needsEmailConfirm) {
    loginEmail.value = regEmail.value;
    regSuccess.value = 'Đã tạo tài khoản! Vui lòng kiểm tra email để xác nhận rồi đăng nhập.';
    return;
  }
  clearAuthDraft();
  await router.push('/');
}
</script>

<template>
  <div class="min-h-[100dvh] grid grid-cols-1 lg:grid-cols-12 items-stretch">
    <ParallaxSky variant="subpage" />

    <aside class="hidden lg:flex lg:col-span-5 h-full min-h-[100dvh] bg-[#EEF3F8]/90 backdrop-blur-sm border-r border-[rgba(30,36,43,0.1)] p-10 xl:p-14 flex-col justify-between relative z-10">
      <div class="flex items-center gap-3 text-[#1E242B]">
        <img :src="publicAssetUrl('assets/logo.webp')" alt="Logo WithĐứcĐào" class="w-10 h-10 rounded-xl object-cover border border-[rgba(30,36,43,0.1)] shadow-sm" />
        <span class="font-serif-display text-[28px] font-semibold">WithĐứcĐào</span>
      </div>

      <div class="space-y-6">
        <div class="bg-white p-3 rounded-2xl border border-[rgba(30,36,43,0.1)] shadow-sm">
          <img :src="publicAssetUrl('assets/hero-atelier.webp')" alt="Không gian học tập WithĐứcĐào" class="w-full aspect-[4/3] object-cover rounded-xl" />
        </div>
        <blockquote class="font-serif-display text-3xl leading-snug text-[#1E242B]">
          “Không gian ôn tập riêng tư <span class="italic text-[#3B66A8]">dành cho Đức Đào và bạn bè.</span>”
        </blockquote>
      </div>

      <div class="pt-5 border-t border-[rgba(30,36,43,0.1)] flex items-center justify-between text-xs font-mono text-[#5A6570]">
        <span>INVITE-ONLY ACCESS</span>
        <span>{{ preloadReady ? 'ASSETS READY' : 'PRELOADING HOME ASSETS' }}</span>
      </div>
    </aside>

    <main class="auth-main relative z-10 lg:col-span-7 min-h-[100dvh] flex flex-col justify-between p-5 sm:p-8 md:p-12">
      <div class="flex items-center justify-between lg:justify-end">
        <div class="lg:hidden flex items-center gap-2.5">
          <img :src="publicAssetUrl('assets/logo.webp')" alt="" class="w-8 h-8 rounded-lg object-cover" />
          <span class="font-serif-display text-2xl font-semibold text-[#1E242B]">WithĐứcĐào</span>
        </div>
        <span id="preload-status" class="font-mono text-xs text-[#4B745D] bg-[#ECFDF5] px-3 py-1 rounded-full">
          {{ preloadReady ? '✓ Tài nguyên Home đã sẵn sàng' : 'Đang chuẩn bị tài nguyên...' }}
        </span>
      </div>

      <div class="auth-card-wrap mx-auto my-auto py-8">
        <div class="bg-white border border-[rgba(30,36,43,0.12)] rounded-2xl p-6 sm:p-9 shadow-[0_20px_50px_-30px_rgba(59,102,168,0.22)]">
          <div class="grid grid-cols-2 p-1 bg-[#FAFBF7] border border-[rgba(30,36,43,0.1)] rounded-xl mb-7" role="tablist">
            <button
              type="button"
              role="tab"
              :aria-selected="mode === 'signin'"
              @click="switchMode('signin')"
              :class="mode === 'signin' ? 'bg-white text-[#1E242B] shadow-sm' : 'text-[#5A6570] hover:text-[#1E242B]'"
              class="h-10 rounded-lg font-medium text-sm transition-all cursor-pointer"
            >
              Đăng nhập
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="mode === 'signup'"
              @click="switchMode('signup')"
              :class="mode === 'signup' ? 'bg-white text-[#1E242B] shadow-sm' : 'text-[#5A6570] hover:text-[#1E242B]'"
              class="h-10 rounded-lg font-medium text-sm transition-all cursor-pointer"
            >
              Đăng ký
            </button>
          </div>

          <div v-if="mode === 'signin'">
            <h1 class="font-serif-display text-3xl font-semibold mb-1">Chào mừng quay lại</h1>
            <p class="text-sm text-[#5A6570] mb-6">Đăng nhập để vào không gian học tập WithĐứcĐào.</p>

            <form class="space-y-4" @submit.prevent="handleSignIn">
              <div>
                <label for="login-email" class="block text-sm font-medium mb-1.5">Email</label>
                <input id="login-email" v-model="loginEmail" type="email" required placeholder="ban@example.com" class="w-full h-11 px-3.5 rounded-xl border border-[rgba(30,36,43,0.18)] bg-white text-[15px]" />
              </div>
              <div>
                <label for="login-password" class="block text-sm font-medium mb-1.5">Mật khẩu</label>
                <input id="login-password" v-model="loginPassword" type="password" required placeholder="Nhập mật khẩu" class="w-full h-11 px-3.5 rounded-xl border border-[rgba(30,36,43,0.18)] bg-white text-[15px]" />
              </div>
              <p v-if="loginError" class="text-xs font-medium text-[#B91C1C]">{{ loginError }}</p>
              <button type="submit" :disabled="loginLoading" class="w-full h-11 rounded-full btn-pastel text-white font-medium text-[15px] mt-2 cursor-pointer disabled:opacity-60">
                {{ loginLoading ? 'Đang đăng nhập...' : 'Đăng nhập vào WithĐứcĐào' }}
              </button>
            </form>
          </div>

          <div v-else-if="signupStep === 1">
            <span class="inline-block font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[#EEF3F8] text-[#3B66A8] mb-3">BƯỚC 1 / 2 · MÃ MỜI BẠN BÈ</span>
            <h2 class="font-serif-display text-3xl font-semibold mb-1">Nhập mã code 4 số</h2>
            <p class="text-sm text-[#5A6570] mb-6">Web chỉ dành cho bạn bè của Đức Đào. Mỗi mã tương ứng với một nhóm bạn.</p>

            <div class="flex items-center justify-center gap-3 mb-4" role="group" aria-label="Mã mời 4 chữ số">
              <input
                v-for="(_, idx) in 4"
                :key="idx"
                :ref="(el) => { if (el) otpInputs[idx] = el as HTMLInputElement; }"
                :value="digits[idx]"
                type="text"
                inputmode="numeric"
                maxlength="1"
                class="otp-box"
                :aria-label="`Số thứ ${idx + 1}`"
                @input="handleDigitInput(idx, $event)"
                @paste="handlePaste"
                @keydown="handleKeydown(idx, $event)"
              />
            </div>

            <p v-if="codeLoading" class="text-center text-xs font-mono text-[#3B66A8] mb-3">Đang kiểm tra mã mời...</p>
            <p v-if="codeError" class="text-center text-xs font-medium text-[#B91C1C] mb-3">{{ codeError }}</p>
          </div>

          <div v-else>
            <div class="flex items-center justify-between mb-3">
              <span class="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#4B745D] font-medium">
                ✓ Nhóm: {{ verifiedGroup }}
              </span>
              <button type="button" @click="resetToStep1" class="text-xs text-[#5A6570] underline hover:text-[#1E242B] cursor-pointer">Đổi mã</button>
            </div>
            <h2 class="font-serif-display text-3xl font-semibold mb-1">Tạo tài khoản</h2>
            <p class="text-sm text-[#5A6570] mb-6">Hoàn tất thông tin để tham gia học cùng nhóm.</p>

            <form class="space-y-4" @submit.prevent="handleSignUp">
              <div>
                <label for="reg-name" class="block text-sm font-medium mb-1.5">Tên hiển thị</label>
                <input id="reg-name" v-model="regName" type="text" required placeholder="Ví dụ: Minh Anh" class="w-full h-11 px-3.5 rounded-xl border border-[rgba(30,36,43,0.18)] bg-white text-[15px]" />
              </div>
              <div>
                <label for="reg-email" class="block text-sm font-medium mb-1.5">Email</label>
                <input id="reg-email" v-model="regEmail" type="email" required placeholder="ban@example.com" class="w-full h-11 px-3.5 rounded-xl border border-[rgba(30,36,43,0.18)] bg-white text-[15px]" />
              </div>
              <div>
                <label for="reg-password" class="block text-sm font-medium mb-1.5">Mật khẩu</label>
                <input id="reg-password" v-model="regPassword" type="password" required placeholder="Tối thiểu 6 ký tự" class="w-full h-11 px-3.5 rounded-xl border border-[rgba(30,36,43,0.18)] bg-white text-[15px]" />
              </div>
              <p v-if="regError" class="text-xs font-medium text-[#B91C1C]">{{ regError }}</p>
              <p v-if="regSuccess" class="text-xs font-medium text-[#4B745D]">{{ regSuccess }}</p>
              <button type="submit" :disabled="regLoading" class="w-full h-11 rounded-full btn-pastel text-white font-medium text-[15px] mt-2 cursor-pointer disabled:opacity-60">
                {{ regLoading ? 'Đang tạo tài khoản...' : 'Hoàn tất đăng ký' }}
              </button>
            </form>
          </div>
        </div>
      </div>

      <p class="text-center text-xs font-mono text-[#5A6570]">WithĐứcĐào · Bảo vệ bởi Supabase Auth &amp; 100% RLS</p>
    </main>
  </div>
</template>

<style scoped>
.auth-main { container-type: inline-size; }
.auth-card-wrap { width: min(100%, clamp(380px, 62cqw, 700px)); }
.otp-box {
  width: clamp(52px, 15cqw, 74px);
  height: clamp(60px, 17cqw, 84px);
  text-align: center;
  font-family: 'JetBrains Mono', monospace;
  font-size: clamp(20px, 3.2cqw, 28px);
  font-weight: 600;
  border-radius: 14px;
  border: 1.5px solid rgba(30, 36, 43, 0.18);
  background: #ffffff;
  transition: border-color 150ms ease, box-shadow 150ms ease, transform 150ms ease;
}
.otp-box:focus {
  border-color: #3b66a8;
  box-shadow: 0 0 0 3px rgba(59, 102, 168, 0.18);
  transform: translateY(-2px);
  outline: none;
}
</style>
