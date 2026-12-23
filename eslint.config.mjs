import nextCoreWebVitals from 'eslint-config-next/core-web-vitals'

const config = [
  { ignores: ['.next/**', 'out/**', 'build/**', 'node_modules/**', 'coverage/**', 'public/data/**', 'next-env.d.ts'] },
  ...nextCoreWebVitals,
  {
    // Newer React Compiler advice: reported as warnings until the code is refactored.
    rules: {
      'react-hooks/purity': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
]

export default config
