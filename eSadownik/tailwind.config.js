/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        background: '#0B1F17',
        card: '#122D24',
        primary: '#FAF9F6',
        muted: '#A19C8A',
        accent: '#C5A07E',
      },
    },
  },
  plugins: [],
}
