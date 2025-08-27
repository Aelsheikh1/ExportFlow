
import type {NextConfig} from 'next';

const nextConfig: NextConfig = {
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
    ],
  },
  webpack: (config, { isServer }) => {
    // This is to fix the "require.extensions" warning from handlebars
    // In Next.js 15, externals are an array.
    config.externals.push({
      "handlebars": "commonjs handlebars"
    });

    return config;
  },
};

export default nextConfig;
