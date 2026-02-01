// PostCSS 配置
// Tailwind CSS v4 需要使用 @tailwindcss/postcss

import tailwindcssPostcss from '@tailwindcss/postcss';
import autoprefixer from 'autoprefixer';

export default {
  plugins: {
    '@tailwindcss/postcss': tailwindcssPostcss,
    autoprefixer,
  },
}

