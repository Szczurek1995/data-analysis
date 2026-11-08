import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  // Browser tests can run beside the user's local development server.
  buildDir: process.env.NUXT_TEST_RUNTIME === 'true' ? '.nuxt-e2e' : '.nuxt',
  future: {
    compatibilityVersion: 4,
  },

  hooks: {
    'pages:extend'(pages) {
      const activities = pages.find(page => page.path === '/');
      if (!activities?.file) throw new Error('Activities page was not found');
      for (const view of ['table', 'calendar', 'charts', 'custom']) {
        pages.push({ name: 'activities-' + view, path: '/activities/' + view, file: activities.file });
      }
      const analysis = pages.find(page => page.path === '/analysis');
      if (!analysis?.file) throw new Error('Analysis page was not found');
      pages.push({ name: 'analysis-logs', path: '/analysis/logs', file: analysis.file });
      pages.push({ name: 'analysis-log', path: '/analysis/logs/:attemptId', file: analysis.file });
      const settings = pages.find(page => page.path === '/settings');
      if (!settings?.file) throw new Error('Settings page was not found');
      for (const section of ['personalization', 'ai', 'configuration']) {
        pages.push({ name: 'settings-' + section, path: '/settings/' + section, file: settings.file });
      }
    },
  },

  devtools: { enabled: process.env.NUXT_TEST_RUNTIME !== 'true' },
  devServer: { host: "127.0.0.1" },
  // Local installation keeps node_modules; a portable deployment bundle is unnecessary.
  nitro: { externals: { trace: false } },
  compatibilityDate: "2025-07-15",

  modules: [
    "@pinia/nuxt",
    "@nuxtjs/color-mode",
    "@vueuse/motion/nuxt",
    "@nuxt/eslint",
  ],

  // Module folders organize files without changing component names in templates.
  // UI primitives keep their Ui prefix; barrel files are imported explicitly.
  components: [
    { path: "~/components/ui", prefix: "Ui", extensions: ["vue"] },
    { path: "~/components", pathPrefix: false, extensions: ["vue"], ignore: ["ui/**"] },
  ],

  vite: {
    cacheDir: process.env.NUXT_TEST_RUNTIME === 'true' ? '.cache/vite-e2e' : undefined,
    server: process.env.NUXT_TEST_RUNTIME === 'true' ? { hmr: { port: 24679 } } : undefined,
    plugins: [tailwindcss()],
    // Firestore is a separately lazy-loaded vendor chunk (~550 kB minified).
    build: { chunkSizeWarningLimit: 600 },
  },

  app: {
    head: {
      link: [
        { rel: "icon", type: "image/x-icon", href: "/favicon.ico?v=2" },
        { rel: "preconnect", href: "https://fonts.googleapis.com" },
        {
          rel: "preconnect",
          href: "https://fonts.gstatic.com",
          crossorigin: "anonymous",
        },
        {
          rel: "stylesheet",
          href: "https://fonts.googleapis.com/css2?family=Karla:ital,wght@0,200..800;1,200..800&display=swap",
        },
      ],
      htmlAttrs: {
        lang: "en",
      },
    },
  },

  css: ["~/assets/styles/app.css"],

  runtimeConfig: {
    // private
    stravaClientId: process.env.STRAVA_CLIENT_ID,
    stravaClientSecret: process.env.STRAVA_CLIENT_SECRET,
    googleApiKey: process.env.GEMINI_API_KEY,
    openaiApiKey: process.env.OPENAI_API_KEY,
    firebaseServiceAccountPath: "",
    // public
    public: {
      appUrl: process.env.NUXT_PUBLIC_APP_URL || "http://localhost:3000",
      firebase: {
        apiKey: "",
        authDomain: "",
        projectId: "",
        appId: "",
        useEmulators: false,
      },
    },
  },
});
