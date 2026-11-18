import nextConfig from "eslint-config-next";

const eslintConfig = [
  { ignores: [".agent/**", ".agents/**", ".impeccable/**", ".playwright-cli/**"] },
  ...nextConfig,
];

export default eslintConfig;

