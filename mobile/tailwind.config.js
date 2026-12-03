/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
    "./hooks/**/*.{js,jsx,ts,tsx}",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        canvas: "#FAF7F2",
        surface: {
          DEFAULT: "#FFFFFF",
          subtle: "#F5F0E6",
        },
        border: {
          DEFAULT: "#E8E2D8",
          subtle: "#F0ECE4",
        },
        espresso: {
          DEFAULT: "#231F1C",
          light: "#6A635B",
          muted: "#9C948A",
        },
        terracotta: {
          DEFAULT: "#C4593E",
          deep: "#B04A30",
          light: "#FAECE8",
          subtle: "#FDF7F5",
        },
        olive: {
          DEFAULT: "#5D6C52",
          light: "#F0F3EE",
          deep: "#4A5741",
        },
        burgundy: {
          DEFAULT: "#73222B",
          light: "#F9ECEE",
          deep: "#5A1920",
        },
        status: {
          error: "#D92D20",
          errorLight: "#FEF3F2",
          warning: "#B54708",
          warningLight: "#FFFAEB",
          success: "#027A48",
          successLight: "#ECFDF3",
        },
      },
      fontFamily: {
        serif: ["Fraunces_600SemiBold"],
        sans: ["Outfit_400Regular"],
        "sans-medium": ["Outfit_500Medium"],
        "sans-semibold": ["Outfit_600SemiBold"],
        indic: ["NotoSansDevanagari_400Regular"],
        "indic-medium": ["NotoSansDevanagari_500Medium"],
      },
      borderRadius: {
        card: "12px",
        button: "12px",
        sheet: "20px",
      },
      aspectRatio: {
        "3/4": "3 / 4",
      },
      minHeight: {
        touch: "48px",
      },
      minWidth: {
        touch: "48px",
      },
    },
  },
  plugins: [],
};
