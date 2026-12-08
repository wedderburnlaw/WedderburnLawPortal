import { getAdminDb } from './utils/firebaseAdmin.js';
import { callAI } from './utils/aiCaller.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (e) {}
    }

    const { roomId, roomTitle, transcript, participants } = body || {};

    if (!roomId) {
      return res.status(400).json({ error: 'Missing roomId' });
    }

    if (!Array.isArray(transcript) || transcript.length === 0) {
      return res.status(400).json({ error: 'Transcript is empty. Speak into the microphone during the call to record speech.' });
    }

    // Format transcript into readable chronological dialogue
    const formattedDialog = transcript
      .filter((t: any) => t && t.text && t.text.trim())
      .map((t: any) => {
        const timeStr = t.timestamp
          ? new Date(t.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : '00:00';
        return `[${timeStr}] ${t.speakerName || 'Speaker'}: "${t.text.trim()}"`;
      })
      .join('\n');

    const participantList = Array.isArray(participants) && participants.length > 0
      ? participants.join(', ')
      : Array.from(new Set(transcript.map((t: any) => t.speakerName || 'Participant'))).join(', ');

    const dateStr = new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    let summary = '';
    let modelUsed = '';

    // Attempt Gemini API call if key is present
    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey && !geminiKey.includes('placeholder')) {
      try {
        const { GoogleGenAI } = await import('@google/genai');
        const ai = new GoogleGenAI({ apiKey: geminiKey });

        const prompt = `You are an expert executive meeting scribe and AI assistant.
Analyze the following video meeting transcript and generate structured, professional meeting minutes in clean GitHub-Flavored Markdown.

Meeting Title: ${roomTitle || 'Live Video Consultation'}
Date: ${dateStr}
Participants: ${participantList}

Transcript Dialogue:
"""
${formattedDialog}
"""

Please output structured meeting notes following this exact outline:
# Meeting Summary: ${roomTitle || 'Video Consultation'}
**Date:** ${dateStr}  
**Participants:** ${participantList}

## Executive Overview
(Provide a clear 2-3 paragraph executive summary of the consultation, the core discussion themes, and primary outcomes.)

## Key Discussion Points
(Provide categorized bullet points covering what was discussed, context, client questions, and considerations.)

## Action Items & Next Steps
(List explicit tasks agreed upon in checklist format. Tag with the responsible person: - [ ] **[Name]**: Task details)

## Key Decisions Made
(List clear agreements, pricing, project milestones, or policies agreed to during this session.)`;

        // Dynamic adaptive Gemini generation without hardcoded models
        let respText = '';
        try {
          respText = await callAI({
            provider: 'gemini',
            apiKey: geminiKey,
            model: process.env.GEMINI_MODEL || '',
            maxTokens: 1200,
            temperature: 0.2
          }, prompt);
          modelUsed = 'Google Gemini (Adaptive)';
        } catch (callErr: any) {
          console.warn('[VideoSummarize] Gemini callAI error:', callErr?.message);
        }

        if (respText && respText.trim()) {
          summary = respText.trim();
        }
      } catch (geminiErr: any) {
        console.warn('[VideoSummarize] Gemini API call unsuccessful, falling back to extractive engine:', geminiErr?.message || geminiErr);
      }
    }

    // Intelligent Fallback: Extractive Summarizer
    if (!summary) {
      modelUsed = 'Algorithmic Extractive Engine (Smart Heuristic)';

      // 1. Group statements by speaker
      const speakerCounts: Record<string, number> = {};
      const actionItems: string[] = [];
      const keyPoints: string[] = [];

      const actionRegex = /(?:(?:i|we|you)\s+will|going\s+to|plan\s+to|need\s+to|have\s+to|must|should|let'?s|can\s+you|please|send|email|prepare|review|schedule|invoice|by\s+(?:monday|tuesday|wednesday|thursday|friday|tomorrow|next\s+week)|follow\s+up)\b[^.!?\n]*/i;

      transcript.forEach((t: any) => {
        const name = t.speakerName || 'Participant';
        speakerCounts[name] = (speakerCounts[name] || 0) + 1;
        const text = (t.text || '').trim();

        if (text.length > 15) {
          if (actionRegex.test(text)) {
            actionItems.push(`- [ ] **${name}**: ${text}`);
          } else if (text.length > 30) {
            keyPoints.push(`- **${name}**: "${text}"`);
          }
        }
      });

      const overviewText = `During this session, ${participantList} conducted a live video consultation regarding **${roomTitle || 'Project Strategy & Consultation'}**. A total of ${transcript.length} conversational statements were recorded across the participants.`;

      summary = `# Meeting Summary: ${roomTitle || 'Video Consultation'}
**Date:** ${dateStr}  
**Participants:** ${participantList}

## Executive Overview
${overviewText}

This automated record synthesizes the transcript statements captured during the live video consultation. The parties engaged in interactive discussion regarding deliverables, project context, and operational requirements.

## Key Discussion Points
${keyPoints.length > 0 ? keyPoints.slice(0, 10).join('\n') : '- General discussion and consultation topics reviewed by attendees.'}

## Action Items & Next Steps
${actionItems.length > 0 ? actionItems.slice(0, 8).join('\n') : `- [ ] **${participants?.[0] || 'Host'}**: Follow up with meeting notes and confirm next steps with attendees.`}

## Key Decisions Made
- Confirmed meeting agenda and consultation items as discussed in transcript.
- Agreed to proceed with specified action items and project correspondence.

---
> [!NOTE]
> *This summary was generated via the Built-In Extractive Engine. To enable full generative AI reasoning, configure your Google Gemini API Key in your Dashboard Settings.*`;
    }

    // Persist summary into Firestore under video_rooms/{roomId}
    try {
      const db = getAdminDb();
      if (db) {
        await db.collection('video_rooms').doc(roomId.toLowerCase()).set({
          summary: summary,
          summaryGeneratedAt: Date.now(),
          summaryModel: modelUsed,
          transcriptCount: transcript.length
        }, { merge: true });
      }
    } catch (dbErr) {
      console.warn('[VideoSummarize] Could not persist to Firestore via Admin SDK (client fallback will handle):', dbErr);
    }

    return res.status(200).json({
      success: true,
      summary,
      modelUsed,
      transcriptCount: transcript.length
    });
  } catch (error: any) {
    console.error('[VideoSummarize] Server error:', error);
    return res.status(500).json({ error: error.message || 'Internal server error while summarizing video call.' });
  }
}
