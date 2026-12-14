<script setup lang="ts">
import { ref, onMounted } from 'vue';
import AppHeader from '../components/AppHeader.vue';
import AppFooter from '../components/AppFooter.vue';
import ParallaxSky from '../components/ParallaxSky.vue';
import { supabase } from '../lib/supabase';
import { getSession, profileState } from '../services/authService';
import { publicAssetUrl } from '../lib/publicAsset';

type ContributionType = 'book' | 'syllabus' | 'quiz_pack' | 'other';
type ContributionStatus = 'pending' | 'reviewing' | 'approved' | 'rejected';

interface ContributionItem {
  id: string;
  contribution_type: ContributionType;
  title: string;
  domain_or_language: string;
  author_or_source: string;
  resource_url: string;
  notes: string;
  status: ContributionStatus;
  created_at: string;
}

const contributionType = ref<ContributionType>('book');
const title = ref('');
const domainOrLanguage = ref('');
const authorOrSource = ref('');
const resourceUrl = ref('');
const notes = ref('');

const submitting = ref(false);
const submitMessage = ref('');
const submitError = ref('');
const loadingList = ref(true);
const listError = ref('');
const myContributions = ref<ContributionItem[]>([]);

const TYPE_LABELS: Record<ContributionType, string> = {
  book: 'Sách / Giáo trình',
  syllabus: 'Đề cương / Slide',
  quiz_pack: 'Bộ Quiz / Flashcard',
  other: 'Khác',
};

const STATUS_LABELS: Record<ContributionStatus, string> = {
  pending: 'Chờ xem',
  reviewing: 'Đang xem',
  approved: 'Đã duyệt',
  rejected: 'Chưa phù hợp',
};

async function loadMyContributions() {
  loadingList.value = true;
  listError.value = '';
  try {
    const session = await getSession();
    if (!session?.user) {
      myContributions.value = [];
      return;
    }
    const { data, error } = await supabase
      .from('document_contributions')
      .select('id, contribution_type, title, domain_or_language, author_or_source, resource_url, notes, status, created_at')
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('[ContributeView] Failed to load contribution history.', error);
      listError.value = `Chưa tải được lịch sử đóng góp (mã ${error.code || 'không rõ'}). Mở Console để xem chi tiết.`;
      return;
    }
    myContributions.value = data as ContributionItem[];
  } catch (error) {
    console.error('[ContributeView] Could not connect to load contribution history.', error);
    myContributions.value = [];
    listError.value = 'Không thể kết nối để tải lịch sử đóng góp. Mở Console để xem chi tiết.';
  } finally {
    loadingList.value = false;
  }
}

async function handleSubmit() {
  submitMessage.value = '';
  submitError.value = '';

  const trimmedTitle = title.value.trim();
  if (trimmedTitle.length < 2) {
    submitError.value = 'Vui lòng nhập tên sách hoặc tài liệu (tối thiểu 2 ký tự).';
    return;
  }

  submitting.value = true;
  try {
    const session = await getSession();
    if (!session?.user) {
      submitError.value = 'Bạn cần đăng nhập để gửi đóng góp tài liệu.';
      return;
    }

    const { error } = await supabase.from('document_contributions').insert({
      user_id: session.user.id,
      contributor_name: profileState.value?.display_name || session.user.email || 'Bạn học',
      contribution_type: contributionType.value,
      title: trimmedTitle,
      domain_or_language: domainOrLanguage.value.trim(),
      author_or_source: authorOrSource.value.trim(),
      resource_url: resourceUrl.value.trim(),
      notes: notes.value.trim(),
    });

    if (error) {
      submitError.value = 'Chưa lưu được lên Supabase (hãy chắc chắn đã chạy migration 005_document_contributions.sql).';
      return;
    }

    submitMessage.value = 'Cảm ơn bạn! Đóng góp của bạn đã được ghi nhận.';
    title.value = '';
    domainOrLanguage.value = '';
    authorOrSource.value = '';
    resourceUrl.value = '';
    notes.value = '';
    await loadMyContributions();
  } catch {
    submitError.value = 'Không thể kết nối để gửi đóng góp. Vui lòng thử lại sau.';
  } finally {
    submitting.value = false;
  }
}

onMounted(loadMyContributions);
</script>

<template>
  <div class="min-h-[100dvh] flex flex-col">
    <ParallaxSky variant="subpage" />
    <AppHeader />

    <main class="relative z-10 flex-1 fluid-wrap py-8 md:py-12">
      <nav aria-label="Breadcrumb" class="flex items-center gap-2 text-xs font-mono text-[#5A6570] mb-6">
        <RouterLink to="/" class="hover:text-[#1E242B] no-underline text-[#5A6570]">TRANG CHỦ</RouterLink>
        <span>/</span>
        <span class="text-[#3B66A8]">ĐÓNG GÓP TÀI LIỆU</span>
      </nav>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section class="lg:col-span-7 bg-white/95 border border-[rgba(30,36,43,0.12)] rounded-[24px] p-6 sm:p-8 shadow-[0_20px_48px_-28px_rgba(30,36,43,0.22)]">
          <span class="inline-block font-mono text-xs uppercase tracking-widest px-3 py-1 rounded-full bg-[#EEF3F8] text-[#3B66A8] font-medium mb-3">
            COMMUNITY CONTRIBUTION
          </span>
          <h1 class="font-serif-display font-bold text-[#1E242B] text-3xl sm:text-4xl mb-2">
            Đóng góp tài liệu học tập
          </h1>
          <p class="text-sm sm:text-base text-[#5A6570] mb-6">
            Chia sẻ tên sách, đề cương, link tài liệu hợp lệ hoặc bộ câu hỏi bạn muốn tụi mình biên soạn thêm vào thư viện.
          </p>

          <form @submit.prevent="handleSubmit" class="space-y-4">
            <div>
              <label class="block font-mono text-xs uppercase text-[#5A6570] mb-1.5">Loại tài liệu</label>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  v-for="(label, key) in TYPE_LABELS"
                  :key="key"
                  type="button"
                  @click="contributionType = key as ContributionType"
                  :class="contributionType === key
                    ? 'bg-[#3B66A8] text-white border-[#3B66A8]'
                    : 'bg-white text-[#1E242B] border-[rgba(30,36,43,0.14)] hover:border-[#3B66A8]'"
                  class="px-3 py-2 rounded-xl border text-xs font-medium transition cursor-pointer"
                >
                  {{ label }}
                </button>
              </div>
            </div>

            <div>
              <label for="contrib-title" class="block font-mono text-xs uppercase text-[#5A6570] mb-1.5">
                Tên sách / Tài liệu *
              </label>
              <input
                id="contrib-title"
                v-model="title"
                type="text"
                required
                placeholder="Ví dụ: Designing Data-Intensive Applications"
                class="w-full px-4 py-2.5 rounded-xl border border-[rgba(30,36,43,0.16)] bg-[#FAFBF7] text-sm focus:outline-none focus:border-[#3B66A8]"
              />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label for="contrib-domain" class="block font-mono text-xs uppercase text-[#5A6570] mb-1.5">
                  Lĩnh vực / Ngôn ngữ
                </label>
                <input
                  id="contrib-domain"
                  v-model="domainOrLanguage"
                  type="text"
                  placeholder="Ví dụ: SQL, System Design, Tiếng Nhật..."
                  class="w-full px-4 py-2.5 rounded-xl border border-[rgba(30,36,43,0.16)] bg-[#FAFBF7] text-sm focus:outline-none focus:border-[#3B66A8]"
                />
              </div>
              <div>
                <label for="contrib-author" class="block font-mono text-xs uppercase text-[#5A6570] mb-1.5">
                  Tác giả / Nguồn
                </label>
                <input
                  id="contrib-author"
                  v-model="authorOrSource"
                  type="text"
                  placeholder="Ví dụ: Martin Kleppmann"
                  class="w-full px-4 py-2.5 rounded-xl border border-[rgba(30,36,43,0.16)] bg-[#FAFBF7] text-sm focus:outline-none focus:border-[#3B66A8]"
                />
              </div>
            </div>

            <div>
              <label for="contrib-url" class="block font-mono text-xs uppercase text-[#5A6570] mb-1.5">
                Link tham khảo / Trang NXB (nếu có)
              </label>
              <input
                id="contrib-url"
                v-model="resourceUrl"
                type="url"
                placeholder="https://..."
                class="w-full px-4 py-2.5 rounded-xl border border-[rgba(30,36,43,0.16)] bg-[#FAFBF7] text-sm focus:outline-none focus:border-[#3B66A8]"
              />
            </div>

            <div>
              <label for="contrib-notes" class="block font-mono text-xs uppercase text-[#5A6570] mb-1.5">
                Ghi chú thêm
              </label>
              <textarea
                id="contrib-notes"
                v-model="notes"
                rows="3"
                placeholder="Bạn muốn tập trung vào chương nào, hoặc có lưu ý gì cho tụi mình..."
                class="w-full px-4 py-2.5 rounded-xl border border-[rgba(30,36,43,0.16)] bg-[#FAFBF7] text-sm focus:outline-none focus:border-[#3B66A8]"
              />
            </div>

            <p v-if="submitError" class="text-sm text-[#B91C1C] font-medium">{{ submitError }}</p>
            <p v-if="submitMessage" class="text-sm text-[#4B745D] font-medium">{{ submitMessage }}</p>

            <button
              type="submit"
              :disabled="submitting"
              class="btn-pastel px-7 py-3 rounded-full text-white font-semibold text-sm shadow-sm cursor-pointer disabled:opacity-60"
            >
              {{ submitting ? 'Đang gửi...' : 'Gửi đóng góp tài liệu →' }}
            </button>
          </form>
        </section>

        <aside class="lg:col-span-5 space-y-5">
          <div class="overflow-hidden rounded-[24px] border border-[rgba(30,36,43,0.12)] bg-white/95 shadow-sm">
            <img
              :src="publicAssetUrl('assets/banner góp tài liệu.png')"
              alt="Đóng góp tài liệu"
              class="w-full aspect-[16/10] object-cover block"
            />
            <div class="p-5">
              <h2 class="font-serif-display font-semibold text-xl text-[#1E242B] mb-1">
                Lịch sử đóng góp của bạn
              </h2>
              <p class="text-xs text-[#5A6570] mb-4">
                Các đề xuất bạn đã gửi sẽ hiển thị tại đây.
              </p>

              <div v-if="loadingList" class="text-xs font-mono text-[#5A6570] py-4">Đang tải...</div>
              <p v-else-if="listError" role="alert" class="text-xs text-[#B91C1C] py-4">{{ listError }}</p>
              <div v-else-if="myContributions.length === 0" class="text-xs text-[#5A6570] py-4 border border-dashed border-[rgba(30,36,43,0.14)] rounded-xl text-center">
                Bạn chưa gửi đóng góp nào.
              </div>
              <ul v-else class="space-y-2.5">
                <li
                  v-for="item in myContributions"
                  :key="item.id"
                  class="p-3 rounded-xl bg-[#FAFBF7] border border-[rgba(30,36,43,0.1)]"
                >
                  <div class="flex items-center justify-between gap-2 mb-1">
                    <span class="font-mono text-[10px] px-2 py-0.5 rounded-full bg-[#EEF3F8] text-[#3B66A8]">
                      {{ TYPE_LABELS[item.contribution_type] || item.contribution_type }}
                    </span>
                    <span class="font-mono text-[10px] uppercase text-[#5A6570]">{{ STATUS_LABELS[item.status] }}</span>
                  </div>
                  <div class="font-medium text-sm text-[#1E242B]">{{ item.title }}</div>
                  <div v-if="item.domain_or_language" class="text-xs text-[#5A6570]">{{ item.domain_or_language }}</div>
                </li>
              </ul>
            </div>
          </div>
        </aside>
      </div>
    </main>

    <AppFooter />
  </div>
</template>
