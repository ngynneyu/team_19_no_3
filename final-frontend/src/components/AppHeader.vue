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
const navOpen = ref(false)
const header = ref(null)
const accountButton = ref(null)
const navButton = ref(null)
const icons = {
  home: 'layout-dashboard', users: 'users-round', customers: 'users-round',
  orders: 'shopping-bag', reports: 'file-text', profile: 'circle-user-round',
}
const section = computed(() => {
  if (['customer', 'activity-new', 'customers/new', 'customers/edit'].includes(props.activeRoute)) return 'customers'
  if (['orders/new', 'orders/edit'].includes(props.activeRoute)) return 'orders'
  return props.activeRoute
})
const title = computed(() => navItems.value.find(item => item.route === section.value)?.label ?? 'Trang chủ')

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

function closeMenus() {
  menuOpen.value = false
  navOpen.value = false
}

function handleDocumentClick(event) {
  if (!dropdownRef.value?.contains(event.target)) menuOpen.value = false
  if (!header.value?.contains(event.target)) navOpen.value = false
}

function onEscape() {
  if (menuOpen.value) accountButton.value?.focus()
  if (navOpen.value) navButton.value?.focus()
  closeMenus()
}

function handleLogoutClick() {
  closeMenus()
  emit('logout')
}

watch(() => props.activeRoute, closeMenus)
onMounted(() => {
  document.addEventListener('click', handleDocumentClick)
  document.addEventListener('focusin', handleDocumentClick)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', handleDocumentClick)
  document.removeEventListener('focusin', handleDocumentClick)
})
</script>

<template>
  <header ref="header" class="app-header" @keydown.esc="onEscape">
    <button ref="navButton" class="icon-button nav-toggle" type="button" aria-controls="navigation"
      :aria-expanded="navOpen" :aria-label="navOpen ? 'Đóng menu' : 'Mở menu'"
      @click="navOpen = !navOpen">
      <span :class="['icon', navOpen ? 'i-x' : 'i-menu']" aria-hidden="true"></span>
    </button>
    <a class="brand" href="#home" aria-label="CRM Nhóm 19, trang chủ" @click="closeMenus">CRM<span>19</span></a>

    <nav id="navigation" :class="['sidebar', { open: navOpen }]" aria-label="Điều hướng chính">
      <span class="group-label">Menu chính</span>
      <template v-for="item in navItems" :key="item.route">
        <span v-if="item.route === 'profile'" class="group-label personal">Cá nhân</span>
        <a :href="`#${item.route}`" class="nav-item" :aria-current="section === item.route ? 'page' : undefined"
          @click="closeMenus">
          <span :class="['icon', 'i-' + icons[item.route]]" aria-hidden="true"></span>
          {{ item.label }}
        </a>
      </template>
    </nav>

    <div class="breadcrumb">
      <span class="icon i-panel-left" aria-hidden="true"></span>
      <span>{{ isAdmin ? 'Quản trị' : 'Không gian làm việc' }}</span>
      <span class="icon i-chevron-right" aria-hidden="true"></span>
      <strong>{{ title }}</strong>
    </div>

    <div ref="dropdownRef" class="user-menu">
      <button ref="accountButton" type="button" class="user-trigger" :aria-expanded="menuOpen"
        :aria-label="'Tài khoản của ' + displayName" @click="navOpen = false; menuOpen = !menuOpen">
        <img v-if="avatarSrc" :src="avatarSrc" alt="Ảnh đại diện" class="avatar-circle" @error="avatarFailed = true" />
        <span v-else class="avatar-circle avatar-circle--default" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
            <path d="M12 12c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm0 2c-3.33 0-10 1.67-10 5v3h20v-3c0-3.33-6.67-5-10-5z" />
          </svg>
        </span>
        <span class="identity" :class="{ 'identity--user': !isAdmin }">
          <strong>{{ displayName }}</strong>
          <span>{{ isAdmin ? 'Quản trị viên' : 'Nhân viên' }}</span>
        </span>
        <span class="icon i-chevron-down" aria-hidden="true"></span>
      </button>

      <div v-if="menuOpen" class="panel dropdown">
        <div class="meta">
          Đăng nhập lúc <strong>{{ account.last_login }}</strong>
        </div>
        <a v-if="!isAdmin" href="#profile" class="nav-item" @click="closeMenus">
          <span class="icon i-user-round" aria-hidden="true"></span>My Profile
        </a>
        <button type="button" class="nav-item sign-out" :disabled="loggingOut" @click="handleLogoutClick">
          <span class="icon i-log-out" aria-hidden="true"></span>
          {{ loggingOut ? 'Đang đăng xuất…' : 'Logout' }}
        </button>
      </div>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  --bar: 76px;
  position: sticky;
  z-index: 10;
  top: 0;
  display: flex;
  align-items: center;
  height: var(--bar);
  padding: 0 var(--gutter);
  background: white;
  border-bottom: 1px solid var(--line);
}
.brand, .sidebar {
  position: fixed;
  top: 0;
  left: 0;
  width: var(--sidebar);
  border-right: 1px solid var(--line);
  background: white;
}
.brand { height: var(--bar); padding-left: 26px; }
.brand:focus-visible { outline-offset: -4px; }
.sidebar {
  top: var(--bar);
  bottom: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 18px 16px 20px;
  overflow: auto;
}
.group-label {
  margin: 8px 14px 7px;
  font-size: .7rem;
  font-weight: 750;
  text-transform: uppercase;
  letter-spacing: .1em;
  color: #687993;
}
.personal { margin-top: 20px; padding-top: 24px; border-top: 1px solid var(--line); }
.nav-item {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 13px;
  min-height: 46px;
  width: 100%;
  padding: 10px 14px;
  border: none;
  border-radius: 10px;
  color: #52637d;
  font-size: .95rem;
  font-weight: 600;
  --icon-size: 20px;
}
.nav-item:hover { color: var(--ink); background: var(--canvas); }
.nav-item[aria-current] { color: var(--primary); background: var(--accent); font-weight: 750; }
.sign-out:enabled:hover { color: var(--danger); background: #fff2f2; }
.nav-toggle { display: none; }
.breadcrumb { display: flex; align-items: center; gap: 12px; font-size: .9rem; color: var(--muted); }
.breadcrumb .i-panel-left { --icon-size: 20px; }
.breadcrumb .i-chevron-right { --icon-size: 14px; }
.breadcrumb strong { color: var(--ink); }
.user-menu { position: relative; margin-left: auto; }
.user-trigger { text-align: left; border: none; padding: 6px; gap: 11px; }
.avatar-circle { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; }
.avatar-circle--default { display: grid; place-items: center; color: #8795aa; background: #e9eef5; }
.identity { display: grid; gap: 2px; }
.identity strong { color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 145px; }
.identity span { font-size: .79rem; color: var(--muted); font-weight: 500; }
.user-trigger .icon { --icon-size: 16px; }
.dropdown {
  position: absolute;
  right: 0;
  top: calc(100% + 8px);
  width: min(275px, 90vw);
  padding: 8px;
  box-shadow: 0 12px 40px #1d365525;
}
.meta { display: grid; gap: 4px; overflow-wrap: anywhere; padding: 10px 14px 15px; margin-bottom: 6px; border-bottom: 1px solid var(--line); color: var(--muted); font-size: .8rem; }
.meta strong { font-size: .95rem; color: var(--ink); }
@media (max-width: 900px) {
  .app-header { --bar: 66px; gap: 10px; }
  .nav-toggle { display: inline-flex; margin-left: -8px; --icon-size: 23px; }
  .brand { position: static; width: auto; height: auto; border: 0; padding: 0; font-size: 1.3rem; }
  .breadcrumb, .sidebar { display: none; }
  .sidebar.open { display: flex; bottom: auto; max-height: calc(100dvh - var(--bar)); width: 100%; box-shadow: 0 12px 22px #1d365521; border: none; padding-top: 8px; }
  .personal { margin-top: 6px; padding-top: 14px; }
}
@media (max-width: 540px) {
  .identity:not(.identity--user), .identity--user span { display: none; }
  .identity--user strong { max-width: min(30vw, 145px); }
  .user-trigger { gap: 5px; padding: 2px; }
}
</style>
