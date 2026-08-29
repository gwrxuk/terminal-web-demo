/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  compiler: {
    // Gives Emotion components readable names in React DevTools and
    // enables the `css` prop transform used across the component layer.
    emotion: true,
  },
};

export default nextConfig;
