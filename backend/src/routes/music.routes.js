import express from 'express';
import YoutubeMusicApi from 'youtube-music-api';
import ytSearch from 'yt-search';

const router = express.Router();

let ytMusicInstance = null;
let isInitializing = false;

// Initialize YouTube Music API singleton
async function getYTMusicApi() {
  if (ytMusicInstance) return ytMusicInstance;
  if (isInitializing) {
    // Wait for in-flight init
    await new Promise((resolve) => setTimeout(resolve, 500));
    if (ytMusicInstance) return ytMusicInstance;
  }

  try {
    isInitializing = true;
    const api = new YoutubeMusicApi();
    await api.initalize();
    ytMusicInstance = api;
    return api;
  } catch (err) {
    console.error('Failed to initialize YouTube Music API:', err);
    return null;
  } finally {
    isInitializing = false;
  }
}

function formatDuration(ms) {
  if (!ms || typeof ms !== 'number') return 'Song';
  const totalSecs = Math.floor(ms / 1000);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function getThumbnail(item) {
  if (Array.isArray(item.thumbnails) && item.thumbnails.length > 0) {
    // Pick the highest resolution thumbnail available
    return item.thumbnails[item.thumbnails.length - 1].url;
  }
  if (item.videoId) {
    return `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`;
  }
  return 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=120&auto=format&fit=crop&q=80';
}

function getArtist(item) {
  if (!item.artist) return 'YouTube Music';
  if (typeof item.artist === 'string') return item.artist;
  if (typeof item.artist?.name === 'string') return item.artist.name;
  if (Array.isArray(item.artist)) return item.artist.map((a) => a.name || a).filter(Boolean).join(', ');
  return 'YouTube Music';
}

// Curated verified YouTube Music tracks for study & concentration
const CURATED_STATIONS = [
  {
    id: 'station-lofi-girl',
    title: 'Lofi Girl - Beats to Relax/Study to',
    author: 'Lofi Girl',
    category: 'lofi',
    videoId: 'jfKfPfyJRdk',
    thumbnail: 'https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg',
    duration: '24/7 Live Music',
    badge: 'YT MUSIC',
  },
  {
    id: 'station-synthwave-focus',
    title: 'Synthwave Radio - Chill Cyberpunk Beats',
    author: 'Lofi Girl Synthwave',
    category: 'synthwave',
    videoId: '4xDzrJKXOOY',
    thumbnail: 'https://i.ytimg.com/vi/4xDzrJKXOOY/hqdefault.jpg',
    duration: '24/7 Live Music',
    badge: 'YT MUSIC',
  },
  {
    id: 'station-classical-piano',
    title: 'Peaceful Classical Piano - Mozart & Chopin',
    author: 'HALIDONMUSIC',
    category: 'classical',
    videoId: 'lCOF9LN_Zxs',
    thumbnail: 'https://i.ytimg.com/vi/lCOF9LN_Zxs/hqdefault.jpg',
    duration: '3:05:12',
    badge: 'OFFICIAL AUDIO',
  },
  {
    id: 'station-gaming-chill',
    title: 'Relaxing Zelda & Nintendo Ambient Study Soundtrack',
    author: 'Materia Music',
    category: 'gaming',
    videoId: 'q76bMs-NwRk',
    thumbnail: 'https://i.ytimg.com/vi/q76bMs-NwRk/hqdefault.jpg',
    duration: '1:42:15',
    badge: 'SOUNDTRACK',
  },
  {
    id: 'station-cafe-rain',
    title: 'Rainy Night Coffee Shop Jazz with Soft Thunder',
    author: 'Cafe Music BGM',
    category: 'ambient',
    videoId: 'mPZkdNFkNps',
    thumbnail: 'https://i.ytimg.com/vi/mPZkdNFkNps/hqdefault.jpg',
    duration: '8:00:00',
    badge: 'ACOUSTIC',
  },
  {
    id: 'station-binaural-alpha',
    title: '432 Hz + 10 Hz Alpha Wave Binaural Study Beat',
    author: 'Mind Amend',
    category: 'binaural',
    videoId: 'gaGrHUekGrc',
    thumbnail: 'https://i.ytimg.com/vi/gaGrHUekGrc/hqdefault.jpg',
    duration: '3:00:00',
    badge: 'BINAURAL',
  },
  {
    id: 'station-bollywood-lofi',
    title: 'Midnight Bollywood Lo-Fi & Acoustic Songs',
    author: 'Bollywood LoFi',
    category: 'bollywood',
    videoId: 'v181H91n9U8',
    thumbnail: 'https://i.ytimg.com/vi/v181H91n9U8/hqdefault.jpg',
    duration: '1:12:44',
    badge: 'BOLLYWOOD',
  },
];

// Search endpoint: queries YouTube Music specifically for songs
router.get('/search', async (req, res) => {
  try {
    const rawQuery = String(req.query.q || '').trim();
    if (!rawQuery) {
      return res.json({
        ok: true,
        query: '',
        results: CURATED_STATIONS,
      });
    }

    // Direct YouTube Music / YouTube URL parser
    const ytRegex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/|music\.youtube\.com\/watch\?v=)([^"&?\/\s]{11})/;
    const ytMatch = rawQuery.match(ytRegex);

    if (ytMatch && ytMatch[1]) {
      const videoId = ytMatch[1];
      return res.json({
        ok: true,
        query: rawQuery,
        results: [
          {
            id: videoId,
            videoId,
            title: 'Custom YouTube Music Stream',
            author: 'Direct Track',
            duration: 'Track',
            thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            url: `https://music.youtube.com/watch?v=${videoId}`,
            badge: 'YT MUSIC',
            isDirect: true,
          },
        ],
      });
    }

    // Direct Spotify URL parser
    const spotifyRegex = /open\.spotify\.com\/(track|playlist|album)\/([a-zA-Z0-9]+)/;
    const spotifyMatch = rawQuery.match(spotifyRegex);
    if (spotifyMatch) {
      const type = spotifyMatch[1];
      const spotifyId = spotifyMatch[2];
      return res.json({
        ok: true,
        query: rawQuery,
        results: [
          {
            id: `spotify-${spotifyId}`,
            spotifyType: type,
            spotifyId,
            title: `Spotify ${type.charAt(0).toUpperCase() + type.slice(1)}`,
            author: 'Spotify Music',
            duration: 'Spotify Audio',
            thumbnail: 'https://open.spotifycdn.com/cdn/images/favicon32.8e66b099.png',
            embedUrl: `https://open.spotify.com/embed/${type}/${spotifyId}?utm_source=generator&theme=0`,
            badge: 'SPOTIFY',
            isSpotify: true,
          },
        ],
      });
    }

    // Query YouTube Music directly for SONGS ONLY
    const ytMusic = await getYTMusicApi();
    let musicSongs = [];

    if (ytMusic) {
      try {
        const searchRes = await ytMusic.search(rawQuery, 'song');
        if (Array.isArray(searchRes?.content) && searchRes.content.length > 0) {
          musicSongs = searchRes.content
            .filter((item) => item.videoId && item.name)
            .slice(0, 18)
            .map((item) => ({
              id: item.videoId,
              videoId: item.videoId,
              title: item.name,
              author: getArtist(item),
              duration: formatDuration(item.duration),
              seconds: typeof item.duration === 'number' ? Math.round(item.duration / 1000) : 0,
              thumbnail: getThumbnail(item),
              album: item.album?.name || null,
              badge: 'YT MUSIC',
              url: `https://music.youtube.com/watch?v=${item.videoId}`,
            }));
        }
      } catch (ytMusicErr) {
        console.warn('ytMusic search error, attempting music-filtered fallback:', ytMusicErr.message);
      }
    }

    // If YouTube Music returned results, send them immediately!
    if (musicSongs.length > 0) {
      return res.json({
        ok: true,
        source: 'youtube-music',
        query: rawQuery,
        results: musicSongs,
      });
    }

    // Fallback: Query yt-search specifically filtered with "official audio" or "audio song"
    const fallbackResults = await ytSearch({
      query: `${rawQuery} official audio song`,
      pageStart: 1,
      pageEnd: 1,
    });

    const filteredVideos = (fallbackResults.videos || [])
      .filter((v) => {
        const titleLower = v.title.toLowerCase();
        // Exclude typical non-music content
        const nonMusicKeywords = ['tutorial', 'gameplay', 'walkthrough', 'review', 'vlog', 'unboxing', 'course', 'lecture', 'reaction'];
        return !nonMusicKeywords.some((kw) => titleLower.includes(kw));
      })
      .slice(0, 15)
      .map((v) => ({
        id: v.videoId,
        videoId: v.videoId,
        title: v.title,
        author: v.author?.name || 'Artist',
        duration: v.timestamp || 'Music',
        seconds: v.seconds || 0,
        thumbnail: v.thumbnail || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
        badge: 'AUDIO',
        url: `https://music.youtube.com/watch?v=${v.videoId}`,
      }));

    return res.json({
      ok: true,
      source: 'youtube-audio-filtered',
      query: rawQuery,
      results: filteredVideos.length > 0 ? filteredVideos : CURATED_STATIONS,
    });
  } catch (error) {
    console.error('Music search route error:', error);
    return res.status(500).json({
      ok: false,
      message: 'Failed to search YouTube Music',
      results: CURATED_STATIONS,
    });
  }
});

// Curated stations endpoint
router.get('/curated', (_req, res) => {
  return res.json({
    ok: true,
    stations: CURATED_STATIONS,
  });
});

export default router;
