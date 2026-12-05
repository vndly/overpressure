/**
 * Application routes. History mode — firebase.json rewrites all paths to /index.html,
 * and any address without a route of its own opens the home screen.
 */
import {createRouter, createWebHistory} from 'vue-router'
import HomeScreen from '@/components/screens/home_screen.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeScreen,
    },
    {
      // Empty params, or the router hands the unknown address's pathMatch to home and warns
      path: '/:pathMatch(.*)*',
      redirect: {
        name: 'home',
        params: {},
      },
    },
  ],
})

export default router
