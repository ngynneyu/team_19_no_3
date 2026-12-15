<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { resolveBackendAssetUrl } from '../services/api.js'
import { ROLE_NAV_ITEMS } from '../services/routes.js'

const props = defineProps({
  account: {
    type: Object,
    required: true,
  },
  activeRoute: {
    type: String,
    default: 'home',
  },
  loggingOut: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['logout'])

const menuOpen = ref(false)
const avatarFailed = ref(false)
const dropdownRef = ref(null)

const isAdmin = computed(() => props.account?.role === 'admin')
const navItems = computed(() => ROLE_NAV_ITEMS[props.account?.role] || [])
const displayName = computed(() => (isAdmin.value ? props.account?.login_id : props.account?.name) || '')
const resolvedAvatarUrl = computed(() => {
  if (isAdmin.value) return null
  return resolveBackendAssetUrl(props.account?.avatar_url)
})
const avatarSrc = computed(() => (!avatarFailed.value ? resolvedAvatarUrl.value : null))

watch(
  () => [
    props.account?.role,
    props.account?.id,
    props.account?.login_id,
    props.account?.email,
    props.account?.avatar_url,
  ],
  () => {
    avatarFailed.value = false
  }
)

function toggleMenu() {
  menuOpen.value = !menuOpen.value
}

function closeMenu() {
  menuOpen.value = false
}

function handleDocumentClick(event) {
  if (dropdownRef.value && !dropdownRef.value.contains(event.target)) {
    closeMenu()
  }
}

function handleLogoutClick() {
  closeMenu()
  emit('logout')
}

onMounted(() => document.addEventListener('click', handleDocumentClick))
onBeforeUnmount(() => document.removeEventListener('click', handleDocumentClick))
</script>

<template>
  <header class="app-header">
    <div class="app-header__inner">
      <div class="app-header__left">
        <a href="#home" class="brand-link" @click="closeMenu">Nhóm 19 · CRM</a>
        <nav class="main-nav" aria-label="Điều hướng chính">
          <a
            v-for="item in navItems"
            :key="item.route"
            :href="`#${item.route}`"
            :class="['nav-item', { active: activeRoute === item.route }]"
          >
            {{ item.label }}
          </a>
        </nav>
      </div>

      <div ref="dropdownRef" class="user-menu">
        <button
          type="button"
          class="user-menu__trigger"
          :aria-expanded="menuOpen"
          aria-haspopup="menu"
          @click.stop="toggleMenu"
        >
          <img
            v-if="avatarSrc"
            :src="avatarSrc"
            alt="Ảnh đại diện"
            class="avatar-circle"
            @error="avatarFailed = true"
          />
          <span v-else class="avatar-circle avatar-circle--default" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
              <path d="M12 12c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm0 2c-3.33 0-10 1.67-10 5v3h20v-3c0-3.33-6.67-5-10-5z" />
            </svg>
          </span>
          <span class="user-menu__name">{{ displayName }}</span>
          <span class="user-menu__caret" aria-hidden="true">▾</span>
        </button>

        <div v-if="menuOpen" class="user-menu__dropdown" role="menu">
          <div class="user-menu__meta">
            Đăng nhập lúc: <strong>{{ account.last_login }}</strong>
          </div>
          <a
            v-if="!isAdmin"
            href="#profile"
            class="user-menu__item"
            role="menuitem"
            @click="closeMenu"
          >
            My Profile
          </a>
          <button
            type="button"
            class="user-menu__item user-menu__item--danger"
            role="menuitem"
            :disabled="loggingOut"
            @click="handleLogoutClick"
          >
            {{ loggingOut ? 'Đang đăng xuất...' : 'Logout' }}
          </button>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  background: #ffffff;
  border-bottom: 1px solid #e5e7eb;
  font-family: system-ui, -apple-system, sans-serif;
}
.app-header__inner {
  max-width: 1120px;
  margin: 0 auto;
  padding: 10px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.app-header__left {
  display: flex;
  align-items: center;
  gap: 20px;
  flex-wrap: wrap;
}
.brand-link {
  font-weight: 700;
  font-size: 1.05rem;
  color: #111827;
  text-decoration: none;
}
.main-nav {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.nav-item {
  padding: 6px 10px;
  border-radius: 6px;
  color: #374151;
  text-decoration: none;
  font-size: 0.92rem;
  font-weight: 500;
}
.nav-item:hover {
  background: #f3f4f6;
}
.nav-item.active {
  background: #eff6ff;
  color: #1d4ed8;
  font-weight: 600;
}
.user-menu {
  position: relative;
}
.user-menu__trigger {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: transparent;
  border: 1px solid #e5e7eb;
  border-radius: 999px;
  padding: 4px 12px 4px 4px;
  cursor: pointer;
  color: #111827;
  font-size: 0.92rem;
  font-weight: 600;
}
.user-menu__trigger:hover {
  background: #f9fafb;
}
.avatar-circle {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  object-fit: cover;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.avatar-circle--default {
  background: #e5e7eb;
  color: #9ca3af;
}
.user-menu__caret {
  font-size: 0.8rem;
  color: #6b7280;
}
.user-menu__dropdown {
  position: absolute;
  right: 0;
  top: calc(100% + 6px);
  min-width: 220px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  box-shadow: 0 10px 25px rgba(15, 23, 42, 0.1);
  padding: 6px 0;
  z-index: 30;
}
.user-menu__meta {
  padding: 8px 14px;
  font-size: 0.82rem;
  color: #4b5563;
  border-bottom: 1px solid #f3f4f6;
}
.user-menu__item {
  display: block;
  width: 100%;
  text-align: left;
  padding: 9px 14px;
  background: transparent;
  border: none;
  font-size: 0.9rem;
  color: #1f2937;
  text-decoration: none;
  cursor: pointer;
  box-sizing: border-box;
}
.user-menu__item:hover {
  background: #f3f4f6;
}
.user-menu__item--danger {
  color: #b91c1c;
  font-weight: 600;
}
</style>