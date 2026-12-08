import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { getSeoForPath, getBaseUrl, getDefaultOgImage, buildBusinessSchema } from '../utils/seoCatalog';
import { siteConfig } from '../siteConfig';

interface SEOHeadProps {
  title?: string;
  description?: string;
  image?: string;
  ogType?: 'website' | 'article' | 'product';
  schema?: any;
}

export const SEOHead: React.FC<SEOHeadProps> = ({ title, description, image, ogType, schema }) => {
  const location = useLocation();

  useEffect(() => {
    try {
      const seo = getSeoForPath(location.pathname, {
        title,
        description,
        image,
        ogType,
        schema,
      });

      const baseUrl = getBaseUrl();
      const canonicalUrl = `${baseUrl}${location.pathname === '/' ? '' : location.pathname}`;
      const ogImg = seo.ogImage || getDefaultOgImage();

      // 1. Update Title
      document.title = seo.title;

      // Helper to set or create meta tag
      const setMeta = (attr: 'name' | 'property', attrValue: string, content: string) => {
        let meta = document.querySelector(`meta[${attr}="${attrValue}"]`) as HTMLMetaElement | null;
        if (!meta) {
          meta = document.createElement('meta');
          meta.setAttribute(attr, attrValue);
          document.head.appendChild(meta);
        }
        meta.setAttribute('content', content);
      };

      // 2. Standard Meta
      setMeta('name', 'description', seo.description);
      if (seo.keywords?.length) {
        setMeta('name', 'keywords', seo.keywords.join(', '));
      }
      setMeta('name', 'robots', 'index, follow');

      // 3. Canonical Link
      let canonicalLink = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
      if (!canonicalLink) {
        canonicalLink = document.createElement('link');
        canonicalLink.setAttribute('rel', 'canonical');
        document.head.appendChild(canonicalLink);
      }
      canonicalLink.setAttribute('href', canonicalUrl);

      // 4. OpenGraph Tags
      setMeta('property', 'og:type', seo.ogType || 'website');
      setMeta('property', 'og:site_name', siteConfig.legalName || siteConfig.name);
      setMeta('property', 'og:title', seo.title);
      setMeta('property', 'og:description', seo.description);
      setMeta('property', 'og:url', canonicalUrl);
      setMeta('property', 'og:image', ogImg);

      // 5. Twitter Card Tags
      setMeta('name', 'twitter:card', 'summary_large_image');
      setMeta('name', 'twitter:title', seo.title);
      setMeta('name', 'twitter:description', seo.description);
      setMeta('name', 'twitter:image', ogImg);

      // 6. JSON-LD Structured Data
      let scriptJsonLd = document.getElementById('seo-json-ld') as HTMLScriptElement | null;
      if (!scriptJsonLd) {
        scriptJsonLd = document.createElement('script');
        scriptJsonLd.id = 'seo-json-ld';
        scriptJsonLd.type = 'application/ld+json';
        document.head.appendChild(scriptJsonLd);
      }
      scriptJsonLd.textContent = JSON.stringify(buildBusinessSchema(seo));
    } catch (err) {
      console.warn('[SEOHead] Meta sync error:', err);
    }
  }, [location.pathname, title, description, image, ogType, schema]);

  return null;
};
