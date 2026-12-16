import js from '@eslint/js'
import globals from 'globals'

export default [
  { ignores: ['dist/**', 'node_modules/**', 'android/app/src/main/assets/public/**', 'android/**/build/**',
    'android/.gradle/**', 'finly-pitch/**', 'finly-presentation/**', 'finly-promo/**', 'gemini-showcase-video/**'] },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node, ...globals.serviceworker },
    },
  },
]
