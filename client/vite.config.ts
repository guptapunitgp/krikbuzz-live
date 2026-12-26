import { VitePWA } from "vite-plugin-pwa";
export default {
  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "Krikbuzz Live",
        short_name: "Krikbuzz",
        theme_color: "#081511",
        background_color: "#081511",
        icons: [{ src: "/ball.svg", sizes: "any", type: "image/svg+xml" }],
      },
      workbox: {
        importScripts: ["/push.js"],
        globPatterns: ["**/*.{js,html,svg,css,jpg}"],
      },
    }),
  ],
};
