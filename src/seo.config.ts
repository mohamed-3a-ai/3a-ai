// Search and AI-answer-engine settings for this app, written by MonstarX's SEO/GEO settings.
//
// Change them in Preview → SEO/GEO or through the authorized builder SEO tools, not here: every save replaces this file. The managed helper
// src/lib/monstarx/seo.ts turns them into the <head> of every page, /robots.txt, /sitemap.xml and /llms.txt.

import type { SeoConfig } from '@/lib/monstarx/seo'

export const seo: SeoConfig = {
  "siteUrl": "",
  "siteName": "معايا كود برمجه تعرف تحولو",
  "defaultTitle": "3A AI | وكلاء ذكاء اصطناعي وأتمتة",
  "titleTemplate": "%s · 3A AI",
  "defaultDescription": "3A AI — وكلاء ذكاء اصطناعي وأتمتة وشات بوتس بالعربي والإنجليزي. Premium AI agents, automation and chatbots in AR & EN.",
  "keywords": [],
  "locale": "ar",
  "themeColor": "",
  "image": null,
  "imageAlt": "3A AI",
  "twitterSite": "",
  "twitterCard": "summary_large_image",
  "indexable": false,
  "robots": {
    "mode": "allow",
    "disallow": [],
    "aiCrawlers": "allow",
    "custom": ""
  },
  "sitemap": {
    "enabled": true,
    "exclude": [],
    "extra": []
  },
  "llms": {
    "enabled": true,
    "summary": "",
    "notes": ""
  },
  "organization": {
    "name": "معايا كود برمجه تعرف تحولو",
    "type": "Organization",
    "logo": null,
    "sameAs": [],
    "email": "",
    "phone": "",
    "address": ""
  },
  "verification": {
    "google": "",
    "bing": "",
    "yandex": "",
    "pinterest": ""
  },
  "faq": [],
  "pages": [
    {
      "path": "/",
      "title": "3A AI | وكلاء ذكاء اصطناعي وأتمتة",
      "description": "3A AI — وكيل وحلول ذكاء اصطناعي فاخرة وسريعة: وكلاء AI، أتمتة، شات بوتس. Premium AI agents for global clients.",
      "summary": "3A AI premium bilingual AI agency landing"
    },
    {
      "path": "/app",
      "noindex": true
    },
    {
      "path": "/llms.txt"
    },
    {
      "path": "/login",
      "noindex": true
    },
    {
      "path": "/owner",
      "title": "لوحة المالك | 3A AI",
      "noindex": true,
      "summary": "لوحة المالك الخاصة"
    },
    {
      "path": "/robots.txt"
    },
    {
      "path": "/signup",
      "noindex": true
    },
    {
      "path": "/sitemap.xml"
    },
    {
      "path": "/menu",
      "title": "منيو مطعم السفير للشاورما"
    }
  ],
  "paths": [
    "/",
    "/app",
    "/llms.txt",
    "/login",
    "/owner",
    "/robots.txt",
    "/signup",
    "/sitemap.xml"
  ],
  "privatePaths": [
    "/",
    "/app",
    "/owner"
  ]
}

export default seo
