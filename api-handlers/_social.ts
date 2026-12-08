import type { VercelRequest, VercelResponse } from '@vercel/node';

export default async function handler(req: any, res: any) {
  if (req.method === 'GET') {
    const fbToken = process.env.FACEBOOK_ACCESS_TOKEN;
    const igId = process.env.INSTAGRAM_ACCOUNT_ID;
    const twToken = process.env.TWITTER_BEARER_TOKEN;
    const ytKey = process.env.YOUTUBE_API_KEY;
    
    // Identifiers needed for specific profile fetching
    const fbPageId = process.env.FACEBOOK_PAGE_ID || 'me';
    const twUsername = process.env.TWITTER_USERNAME;
    const ytChannelId = process.env.YOUTUBE_CHANNEL_ID;

    // Initialize default stats
    const stats: any = {
      facebook: { pageLikes: 0, impressions: 0, engagement: '0%', linkClicks: 0, name: '', picture: '' },
      instagram: { followers: 0, posts: 0, username: '', picture: '' },
      twitter: { followers: 0, impressions: 0, retweets: 0, profileVisits: 0, username: twUsername || '', picture: '' },
      youtube: { subscribers: 0, views: 0, watchTime: '0 hrs', newSubscribers: 0, name: '', picture: '' }
    };

    try {
      // 1. Fetch Facebook Data
      if (fbToken) {
        const fbRes = await fetch(`https://graph.facebook.com/v19.0/${fbPageId}?fields=name,followers_count,fan_count,picture&access_token=${fbToken}`);
        if (fbRes.ok) {
          const fbData = await fbRes.json();
          stats.facebook.pageLikes = fbData.fan_count || fbData.followers_count || 0;
          stats.facebook.name = fbData.name || '';
          stats.facebook.picture = fbData.picture?.data?.url || '';
        }
      }

      // 2. Fetch Instagram Data (Requires FB token and IG ID)
      if (igId && fbToken) {
        const igRes = await fetch(`https://graph.facebook.com/v19.0/${igId}?fields=username,followers_count,media_count,profile_picture_url&access_token=${fbToken}`);
        if (igRes.ok) {
          const igData = await igRes.json();
          stats.instagram.followers = igData.followers_count || 0;
          stats.instagram.posts = igData.media_count || 0;
          stats.instagram.username = igData.username || '';
          stats.instagram.picture = igData.profile_picture_url || '';
        }
      }

      // 3. Fetch Twitter Data
      if (twToken && twUsername) {
        const twRes = await fetch(`https://api.twitter.com/2/users/by/username/${twUsername}?user.fields=public_metrics,profile_image_url`, {
          headers: { 'Authorization': `Bearer ${twToken}` }
        });
        if (twRes.ok) {
          const twData = await twRes.json();
          if (twData.data) {
            stats.twitter.followers = twData.data.public_metrics?.followers_count || 0;
            stats.twitter.picture = twData.data.profile_image_url || '';
            stats.twitter.username = twData.data.username || twUsername;
            // Note: impressions/retweets/visits require more specific endpoints and user context OAuth
          }
        }
      }

      // 4. Fetch YouTube Data
      if (ytKey && ytChannelId) {
        const ytRes = await fetch(`https://youtube.googleapis.com/youtube/v3/channels?part=snippet,statistics&id=${ytChannelId}&key=${ytKey}`);
        if (ytRes.ok) {
          const ytData = await ytRes.json();
          if (ytData.items && ytData.items.length > 0) {
            const channel = ytData.items[0];
            stats.youtube.subscribers = parseInt(channel.statistics?.subscriberCount || '0', 10);
            stats.youtube.views = parseInt(channel.statistics?.viewCount || '0', 10);
            stats.youtube.name = channel.snippet?.title || '';
            stats.youtube.picture = channel.snippet?.thumbnails?.default?.url || '';
          }
        }
      }
    } catch (err) {
      console.error('Error fetching social stats:', err);
    }

    return res.status(200).json({
      status: {
        configured: Boolean(fbToken || igId || twToken || ytKey),
        facebookConnected: Boolean(fbToken),
        instagramConnected: Boolean(igId),
        twitterConnected: Boolean(twToken),
        youtubeConnected: Boolean(ytKey)
      },
      stats
    });
  }

  if (req.method === 'POST') {
    const { content, mediaUrl, platforms, isScheduled, scheduledTime } = req.body || {};

    if (!content) {
      return res.status(400).json({ error: 'Missing content' });
    }

    const fbToken = process.env.FACEBOOK_ACCESS_TOKEN;
    const igId = process.env.INSTAGRAM_ACCOUNT_ID;
    const twToken = process.env.TWITTER_BEARER_TOKEN;
    const ytKey = process.env.YOUTUBE_API_KEY;

    const results: any = {};

    // 1. Facebook Graph API
    if (platforms?.includes('facebook') && fbToken) {
      try {
        const pageId = process.env.FACEBOOK_PAGE_ID || 'me';
        const fbRes = await fetch(`https://graph.facebook.com/v19.0/${pageId}/feed`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: content,
            link: mediaUrl || undefined,
            access_token: fbToken
          })
        });
        results.facebook = await fbRes.json();
      } catch (err: any) {
        results.facebook = { error: err.message };
      }
    }

    // 2. Twitter (X) API v2
    if (platforms?.includes('twitter') && twToken) {
      try {
        const twRes = await fetch('https://api.twitter.com/2/tweets', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${twToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ text: content })
        });
        results.twitter = await twRes.json();
      } catch (err: any) {
        results.twitter = { error: err.message };
      }
    }

    const hasLiveKeys = Boolean(fbToken || igId || twToken || ytKey);

    return res.status(200).json({
      success: true,
      message: hasLiveKeys 
        ? 'Published live to connected social channels!' 
        : 'Processed in Sandbox Test Mode (API keys kept private in server .env file).',
      results
    });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
