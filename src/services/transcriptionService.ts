import { db } from '../utils/firebase';
import { collection, doc, setDoc, onSnapshot, query, orderBy, limit, Unsubscribe } from 'firebase/firestore';

export interface TranscriptChunk {
  id: string;
  roomId: string;
  peerId: string;
  speakerName: string;
  text: string;
  timestamp: number;
  isFinal: boolean;
}

export type TranscriptCallback = (chunk: TranscriptChunk) => void;
export type InterimCallback = (speakerName: string, text: string) => void;

class TranscriptionService {
  private recognition: any = null;
  private isListening: boolean = false;
  private isMuted: boolean = false;
  private roomId: string | null = null;
  private myPeerId: string | null = null;
  private myName: string = 'Participant';

  private onTranscriptChunkCallback: TranscriptCallback | null = null;
  private onInterimCallback: InterimCallback | null = null;
  private unsubscribeFirestore: Unsubscribe | null = null;

  public isSupported(): boolean {
    if (typeof window === 'undefined') return false;
    return !!('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);
  }

  public init(
    roomId: string,
    myPeerId: string,
    myName: string,
    onChunk: TranscriptCallback,
    onInterim?: InterimCallback
  ) {
    this.roomId = roomId.toLowerCase();
    this.myPeerId = myPeerId;
    this.myName = myName;
    this.onTranscriptChunkCallback = onChunk;
    this.onInterimCallback = onInterim || null;

    // Listen to all finalized transcripts in this room from Firestore in real-time
    this.subscribeToRoomTranscripts(this.roomId);

    if (!this.isSupported()) {
      console.warn('[TranscriptionService] Web Speech API is not supported in this browser.');
      return;
    }

    const SpeechRecognitionClass =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    try {
      this.recognition = new SpeechRecognitionClass();
      this.recognition.continuous = true;
      this.recognition.interimResults = true;
      this.recognition.lang = 'en-US';
      this.recognition.maxAlternatives = 1;

      this.recognition.onresult = (event: any) => {
        if (this.isMuted) return;

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const res = event.results[i];
          const transcriptText = res[0]?.transcript?.trim();
          if (!transcriptText) continue;

          if (res.isFinal) {
            this.handleFinalTranscript(transcriptText);
          } else {
            // Live interim captions for real-time subtitle banner
            if (this.onInterimCallback) {
              this.onInterimCallback(this.myName, transcriptText);
            }
          }
        }
      };

      this.recognition.onerror = (event: any) => {
        // 'no-speech' or 'aborted' are expected during silence
        if (event.error !== 'no-speech' && event.error !== 'aborted') {
          console.warn('[TranscriptionService] Speech recognition warning:', event.error);
        }
      };

      this.recognition.onend = () => {
        // Auto restart if still supposed to be listening and not muted
        if (this.isListening && !this.isMuted) {
          try {
            this.recognition.start();
          } catch (e) {
            // Ignore if already started
          }
        }
      };
    } catch (err) {
      console.warn('[TranscriptionService] Initialization failed:', err);
    }
  }

  public startListening() {
    this.isListening = true;
    if (!this.recognition || this.isMuted) return;

    try {
      this.recognition.start();
      console.log('[TranscriptionService] Live speech recognition started.');
    } catch (e) {
      // SpeechRecognition may throw if already running
    }
  }

  public stopListening() {
    this.isListening = false;
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch (e) {}
    }
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (muted) {
      if (this.recognition && this.isListening) {
        try {
          this.recognition.stop();
        } catch (e) {}
      }
    } else {
      if (this.isListening && this.recognition) {
        try {
          this.recognition.start();
        } catch (e) {}
      }
    }
  }

  private async handleFinalTranscript(text: string) {
    if (!this.roomId || !this.myPeerId) return;

    const chunkId = `ts_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const chunk: TranscriptChunk = {
      id: chunkId,
      roomId: this.roomId,
      peerId: this.myPeerId,
      speakerName: this.myName,
      text: text,
      timestamp: Date.now(),
      isFinal: true
    };

    // 1. Notify local listener immediately
    if (this.onTranscriptChunkCallback) {
      this.onTranscriptChunkCallback(chunk);
    }

    // 2. Clear interim banner
    if (this.onInterimCallback) {
      this.onInterimCallback(this.myName, '');
    }

    // 3. Persist to Firestore under room transcripts collection
    try {
      const chunkRef = doc(db, 'video_rooms', this.roomId, 'transcripts', chunkId);
      await setDoc(chunkRef, chunk);
    } catch (err) {
      console.warn('[TranscriptionService] Could not persist transcript to Firestore:', err);
    }
  }

  private subscribeToRoomTranscripts(roomId: string) {
    if (this.unsubscribeFirestore) {
      this.unsubscribeFirestore();
      this.unsubscribeFirestore = null;
    }

    try {
      const q = query(
        collection(db, 'video_rooms', roomId, 'transcripts'),
        orderBy('timestamp', 'asc'),
        limit(300)
      );

      this.unsubscribeFirestore = onSnapshot(q, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const data = change.doc.data() as TranscriptChunk;
            // Only fire for remote peer transcripts so we don't duplicate local additions
            if (data.peerId !== this.myPeerId && this.onTranscriptChunkCallback) {
              this.onTranscriptChunkCallback(data);
            }
          }
        });
      }, (err) => {
        console.warn('[TranscriptionService] Firestore transcript listener warning:', err);
      });
    } catch (err) {
      console.warn('[TranscriptionService] Could not subscribe to Firestore transcripts:', err);
    }
  }

  public destroy() {
    this.stopListening();
    if (this.unsubscribeFirestore) {
      this.unsubscribeFirestore();
      this.unsubscribeFirestore = null;
    }
    this.recognition = null;
    this.roomId = null;
    this.myPeerId = null;
    this.onTranscriptChunkCallback = null;
    this.onInterimCallback = null;
  }
}

export const transcriptionService = new TranscriptionService();
