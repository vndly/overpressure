/**
 * Application routes. History mode — firebase.json rewrites all paths to /index.html,
 * and any address without a route of its own opens the home screen.
 */
import {createRouter, createWebHistory} from 'vue-router'
import GameScreen from '@/components/screens/game_screen.vue'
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
      // ?map= names the map (Kestrel trench when missing); ?crew=N (1 to 4) plays the mission balanced for a bigger,
      // harder-pressed crew
      path: '/play',
      name: 'play',
      component: GameScreen,
    },
    {
      // A crew's mission, by the crew's code: its lobby while the crew gathers, then the mission
      path: '/crew/:code',
      name: 'crew',
      component: GameScreen,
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
