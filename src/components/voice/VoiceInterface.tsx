import React, { useEffect, useRef, useState } from "react";
import { GamingButton } from "@/components/ui/gaming-button";
import { useToast } from "@/hooks/use-toast";
import { RealtimeChatRTC } from "@/utils/RealtimeAudio";
import { Mic, PhoneOff } from "lucide-react";

interface VoiceInterfaceProps {
  onSpeakingChange?: (speaking: boolean) => void;
}

const VoiceInterface: React.FC<VoiceInterfaceProps> = ({ onSpeakingChange }) => {
  const { toast } = useToast();
  const [isConnected, setIsConnected] = useState(false);
  const chatRef = useRef<RealtimeChatRTC | null>(null);
  const rateLimitWarnedRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const handleEvent = (event: any) => {
    if (event?.type === "response.audio.delta") {
      onSpeakingChange?.(true);
    } else if (event?.type === "response.audio.done") {
      onSpeakingChange?.(false);
    }

    if (event?.type === "conversation.item.input_audio_transcription.failed" && !rateLimitWarnedRef.current) {
      rateLimitWarnedRef.current = true;
      console.warn("Whisper transcription rate-limited:", event?.error || event);
      toast({
        title: "Transcription rate-limited",
        description: "Continuing without transcripts. Voice replies still work.",
      });
    }

    if (event?.type === "response.function_call_arguments.done") {
      console.log("Tool call arguments:", event.arguments);
    }
  };

  const startConversation = async () => {
    try {
      rateLimitWarnedRef.current = false;
      chatRef.current = new RealtimeChatRTC(handleEvent, audioRef.current || undefined);
      await chatRef.current.init();
      setIsConnected(true);
      toast({ title: "Connected", description: "Voice assistant is ready." });
    } catch (error) {
      console.error("Voice start error:", error);
      toast({
        title: "Connection failed",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    }
  };

  const endConversation = () => {
    chatRef.current?.disconnect();
    chatRef.current = null;
    setIsConnected(false);
    onSpeakingChange?.(false);
    if (audioRef.current) {
      audioRef.current.srcObject = null;
    }
  };

  useEffect(() => () => endConversation(), [/* ensure cleanup */]);

  return (
    <div className="fixed bottom-5 right-5 z-50">
      <audio ref={audioRef} autoPlay playsInline className="sr-only" />
      {!isConnected ? (
        <button
          type="button"
          onClick={() => toast({ title: 'Coming soon', description: 'Voice assistant will be available soon.' })}
          aria-label="Start Voice Copilot (coming soon)"
          aria-disabled="true"
          title="Coming soon"
          className="h-14 w-14 rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 flex items-center justify-center opacity-60 cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <Mic className="h-6 w-6" />
        </button>
      ) : (
        <button
          type="button"
          onClick={endConversation}
          aria-label="End Voice Copilot"
          className="h-14 w-14 rounded-full bg-destructive text-destructive-foreground shadow-lg shadow-destructive/30 flex items-center justify-center hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <PhoneOff className="h-6 w-6" />
        </button>
      )}
    </div>
  );
};

export default VoiceInterface;
