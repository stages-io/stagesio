/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class', // Enable manual dark mode toggling
  theme: {
    extend: {
      colors: {
        primary: '#02A9F7',
        'primary-hover': '#0290d3',
      },
    },
  },
  plugins: [],
}

