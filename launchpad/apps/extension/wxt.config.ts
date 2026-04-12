import { defineConfig } from "wxt"
import tailwindcss from "@tailwindcss/vite"

export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: {
    name: "Launchpad",
    description: "Open a tab. Know what matters today.",
    permissions: ["storage", "activeTab", "notifications", "alarms", "identity"],
    oauth2: {
      client_id: "YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com",
      scopes: ["openid", "email", "profile"],
    },
    commands: {
      _execute_action: {
        suggested_key: {
          default: "Ctrl+Shift+S",
          mac: "Command+Shift+S",
        },
        description: "Save to Launchpad",
      },
    },
  },
})
