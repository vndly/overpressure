/**
 * Vue application entry point.
 * Creates the root App component, installs the router, provides the crew database, and mounts it.
 */
import {createApp} from 'vue'
import App from '@/app.vue'
import {CREW_DATABASE} from '@/net/crew_database_key'
import router from '@/router'
import '@/assets/styles.css'

const app = createApp(App).use(router)
// The live database, its SDK loaded only once the home screen's Join panel or a crew's address asks for it, so the
// main bundle and the mission screen of solo play never carry it
app.provide(CREW_DATABASE, async () => {
  const {
    openFirebaseDatabase,
  } = await import('@/net/firebase_database')
  return openFirebaseDatabase()
})
app.mount('#app')
