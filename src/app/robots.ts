import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://ka21.org';
  const aiUserAgents = [
    'GPTBot',
    'ChatGPT-User',
    'OAI-SearchBot',
    'CCBot',
    'anthropic-ai',
    'ClaudeBot',
    'Claude-Web',
    'PerplexityBot',
    'Perplexity-User',
    'Google-Extended',
    'Applebot-Extended',
    'Bytespider',
    'Amazonbot',
    'cohere-ai',
    'Meta-ExternalAgent',
    'Meta-ExternalFetcher',
  ];

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/api/',
          '/admin/',
        ],
      },
      ...aiUserAgents.map((userAgent) => ({
        userAgent,
        allow: '/',
        disallow: [
          '/api/',
          '/admin/',
        ],
      })),
    ],
    sitemap: [`${baseUrl}/sitemap.xml`, `${baseUrl}/dengxiabai/sitemap.xml`],
    host: baseUrl,
  };
}
