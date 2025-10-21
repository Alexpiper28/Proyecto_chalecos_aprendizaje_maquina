/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: "#00a8ff",
        secondary: "#1e272e",
        accent: "#4cd137",
        danger: "#e84118",
      },
    },
  },
  plugins: [],
};
