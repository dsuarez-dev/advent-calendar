import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  logging: {
    incomingRequests: {
      // El retorno de Google incluye el código de autorización y state en la URL.
      ignore: [/^\/auth\/retorno\/?(?:\?|$)/],
    },
  },
};

export default nextConfig;
