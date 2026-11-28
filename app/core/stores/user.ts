import { defineStore } from 'pinia'

export interface UserInfo {
  id: number
  username?: string
  nickname: string
  avatar?: string
  role?: string
  email?: string | null
  pending_nickname?: string | null
  nickname_status?: 'approved' | 'pending' | 'rejected'
  nickname_reject_reason?: string | null
  has_security_question?: boolean
  security_question?: string | null
}

export interface UserState {
  token: string
  userInfo: UserInfo | null
  showAuthModal: boolean
  authTab: 'login' | 'register'
  webRegistrationEnabled: boolean
}

export const useUserStore = defineStore('user', {
  state: (): UserState => {
    return {
      token: '',
      userInfo: null,
      showAuthModal: false,
      authTab: 'login',
      webRegistrationEnabled: true,
    }
  },
  getters: {
    isLoggedIn: state => !!state.token && !!state.userInfo,
  },
  actions: {
    init() {
      if (typeof window === 'undefined') return
      const token = localStorage.getItem('tw_token')
      const userStr = localStorage.getItem('tw_user')
      if (token && userStr) {
        try {
          this.token = token
          const userObj = JSON.parse(userStr)
          if (userObj?.nickname && userObj.nickname.includes('学员')) {
            userObj.nickname = userObj.nickname.replace(/学员/g, '用户')
          }
          this.userInfo = userObj
        } catch (e) {
          this.logout()
        }
      }
    },
    setLogin(token: string, user: UserInfo) {
      if (user?.nickname && user.nickname.includes('学员')) {
        user.nickname = user.nickname.replace(/学员/g, '用户')
      }
      this.token = token
      this.userInfo = user
      this.showAuthModal = false
      if (typeof window !== 'undefined') {
        localStorage.setItem('tw_token', token)
        localStorage.setItem('tw_user', JSON.stringify(user))
      }
    },
    logout() {
      this.token = ''
      this.userInfo = null
      if (typeof window !== 'undefined') {
        localStorage.removeItem('tw_token')
        localStorage.removeItem('tw_user')
      }
    },
    openLogin() {
      this.authTab = 'login'
      this.showAuthModal = true
    },
    openRegister() {
      if (!this.webRegistrationEnabled) {
        this.openLogin()
        return
      }
      this.authTab = 'register'
      this.showAuthModal = true
    },
  },
})
