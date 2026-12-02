import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'People Pilot HRM & Payroll',
    short_name: 'People Pilot',
    description: 'People Pilot human resource management and payroll platform.',
    start_url: '/',
    display: 'standalone',
    background_color: '#061D3B',
    theme_color: '#061D3B',
    icons: [
      {
        src: '/brand/people-pilot-logo.png',
        sizes: 'any',
        type: 'image/png',
      },
    ],
  };
}
