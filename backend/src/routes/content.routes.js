import { Router } from 'express';
import {
  modules,
  breakZoneActivities,
  motivationalQuotes,
} from '../constants/content.js';

const router = Router();

function normalizeWebResults(results = []) {
  return results
    .filter((item) => item && item.title && item.link)
    .map((item) => ({
      title: String(item.title),
      snippet: String(item.snippet || item.description || 'No summary available.'),
      link: String(item.link),
      displayLink: String(item.displayLink || ''),
    }));
}

router.get('/modules', (_req, res) => {
  return res.json({ modules });
});

router.get('/break-zone/activities', (_req, res) => {
  return res.json({ items: breakZoneActivities });
});

router.get('/quotes/random', (_req, res) => {
  const randomQuote = motivationalQuotes[Math.floor(Math.random() * motivationalQuotes.length)];
  return res.json({ quote: randomQuote });
});

router.get('/search', async (req, res) => {
  const q = String(req.query.q || '').trim();

  if (!q) {
    return res.status(400).json({ message: 'Query parameter q is required' });
  }

  const url = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(q)}&limit=8&namespace=0&format=json&origin=*`;

  const response = await fetch(url);
  if (!response.ok) {
    return res.status(502).json({ message: 'Upstream search provider failed' });
  }

  const data = await response.json();
  const titles = data?.[1] || [];
  const descriptions = data?.[2] || [];
  const links = data?.[3] || [];

  const results = titles.map((title, idx) => ({
    title,
    description: descriptions[idx] || 'No summary available.',
    link: links[idx] || '',
  }));

  return res.json({ query: q, results });
});

router.get('/search/web', async (req, res) => {
  const q = String(req.query.q || '').trim();

  if (!q) {
    return res.status(400).json({ message: 'Query parameter q is required' });
  }

  let results = [];
  let provider = 'none';
  let answer = null;
  let snippet = null;
  let knowledge = null;
  const serperApiKey = String(process.env.SERPER_API_KEY || '').trim();

  if (serperApiKey) {
    try {
      const serperResponse = await fetch('https://google.serper.dev/search', {
        method: 'POST',
        headers: {
          'X-API-KEY': serperApiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ q }),
      });

      if (serperResponse.ok) {
        const serperData = await serperResponse.json();
        const organic = Array.isArray(serperData?.organic) ? serperData.organic : [];

        answer = serperData?.answerBox?.answer || serperData?.answerBox?.result || null;
        snippet = serperData?.answerBox?.snippet || null;
        knowledge = serperData?.knowledgeGraph || null;
        results = organic.slice(0, 10);

        if (answer || knowledge || results.length) {
          provider = 'google-serper';
        }
      }
    } catch {
      results = [];
    }
  }

  const googleApiKey = String(process.env.GOOGLE_CSE_API_KEY || '').trim();
  const googleCx = String(process.env.GOOGLE_CSE_CX || '').trim();

  if (!results.length && googleApiKey && googleCx) {
    try {
      const googleUrl = `https://www.googleapis.com/customsearch/v1?key=${encodeURIComponent(googleApiKey)}&cx=${encodeURIComponent(googleCx)}&q=${encodeURIComponent(q)}&num=8`;
      const googleResponse = await fetch(googleUrl);

      if (googleResponse.ok) {
        const googleData = await googleResponse.json();
        const googleItems = Array.isArray(googleData?.items) ? googleData.items : [];

        const mapped = googleItems.map((item) => ({
          title: item?.title || q,
          snippet: item?.snippet || `Web result for ${q}`,
          link: item?.link || '',
          displayLink: item?.displayLink || '',
        }));

        results = normalizeWebResults(mapped).slice(0, 8);
        if (results.length) {
          provider = 'google-cse';
        }
      }
    } catch {
      results = [];
    }
  }

  if (!results.length) {
    try {
    const duckUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_html=1&skip_disambig=1`;
    const response = await fetch(duckUrl);

    if (response.ok) {
      const data = await response.json();
      const related = Array.isArray(data?.RelatedTopics) ? data.RelatedTopics : [];

      const flattened = [];
      for (const item of related) {
        if (item?.FirstURL && item?.Text) {
          flattened.push({
            title: item.Text.split(' - ')[0] || item.Text,
            snippet: item.Text,
            link: item.FirstURL,
          });
          continue;
        }

        if (Array.isArray(item?.Topics)) {
          for (const topic of item.Topics) {
            if (topic?.FirstURL && topic?.Text) {
              flattened.push({
                title: topic.Text.split(' - ')[0] || topic.Text,
                snippet: topic.Text,
                link: topic.FirstURL,
              });
            }
          }
        }
      }

      if (!flattened.length && data?.AbstractURL) {
        flattened.push({
          title: data?.Heading || q,
          snippet: data?.AbstractText || `Web result for ${q}`,
          link: data.AbstractURL,
        });
      }

      results = normalizeWebResults(flattened).slice(0, 8);
      if (results.length) {
        provider = 'duckduckgo';
      }
    }
    } catch {
    results = [];
    }
  }

  if (!results.length) {
    try {
      const wikiUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(q)}&limit=8&namespace=0&format=json&origin=*`;
      const wikiResponse = await fetch(wikiUrl);

      if (wikiResponse.ok) {
        const wikiData = await wikiResponse.json();
        const titles = wikiData?.[1] || [];
        const descriptions = wikiData?.[2] || [];
        const links = wikiData?.[3] || [];

        const wikiResults = titles.map((title, idx) => ({
          title,
          snippet: descriptions[idx] || `Web result for ${q}`,
          link: links[idx] || '',
        }));

        results = normalizeWebResults(wikiResults).slice(0, 8);
        if (results.length) {
          provider = 'wikipedia';
        }
      }
    } catch {
      results = [];
    }
  }

  return res.json({
    query: q,
    source: 'web',
    provider,
    answer,
    snippet,
    knowledge,
    results,
    googleSearchUrl: `https://www.google.com/search?q=${encodeURIComponent(q)}`,
  });
});

export default router;
