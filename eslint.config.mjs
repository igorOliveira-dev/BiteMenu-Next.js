import nextVitals from "eslint-config-next/core-web-vitals";

const config = [
  ...nextVitals,
  { ignores: [".next/**", "node_modules/**", "public/**", "graphify-out/**"] },
  {
    rules: {
      // aspas/apóstrofos em texto PT-BR: ruído, não bug
      "react/no-unescaped-entities": "off",
      // regras novas do React Compiler (react-hooks v7): avisos, não bloqueiam
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/immutability": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/preserve-manual-memoization": "warn",
      "react-hooks/static-components": "warn",
    },
  },
];

export default config;
