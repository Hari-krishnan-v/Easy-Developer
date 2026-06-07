import { useEffect, useRef, useCallback, useState } from 'react';

interface ClapDetectionOptions {
  threshold?: number;
  minInterval?: number;
  maxInterval?: number;
  onDoubleClapDetected: () => void;
  enabled?: boolean;
  /** Pass an existing stream to share mic access with other hooks */
  sharedStream?: MediaStream | null;
}

export function useClapDetection({
  threshold = 0.7,
  minInterval = 200,
  maxInterval = 700,
  onDoubleClapDetected,
  enabled = true,
  sharedStream,
}: ClapDetectionOptions) {
  const [isActive, setIsActive] = useState(false);
  const [sensitivity, setSensitivity] = useState(threshold);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number>(0);
  const lastClapRef = useRef<number>(0);
  const clapCountRef = useRef<number>(0);
  const cooldownRef = useRef<boolean>(false);
  const ownsStreamRef = useRef(false);

  const startDetection = useCallback(async () => {
    if (isActive || !enabled) return;

    try {
      let stream: MediaStream;
      if (sharedStream) {
        stream = sharedStream;
        ownsStreamRef.current = false;
      } else {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        ownsStreamRef.current = true;
      }
      streamRef.current = stream;

      const audioContext = new AudioContext();
      audioContextRef.current = audioContext;

      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.1;
      source.connect(analyser);
      analyserRef.current = analyser;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      let wasAboveThreshold = false;

      const detectClap = () => {
        analyser.getByteFrequencyData(dataArray);

        const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length / 255;
        const now = Date.now();

        if (avg > sensitivity && !wasAboveThreshold && !cooldownRef.current) {
          wasAboveThreshold = true;

          const timeSinceLastClap = now - lastClapRef.current;

          if (timeSinceLastClap >= minInterval && timeSinceLastClap <= maxInterval) {
            clapCountRef.current = 0;
            lastClapRef.current = 0;
            cooldownRef.current = true;

            onDoubleClapDetected();

            setTimeout(() => {
              cooldownRef.current = false;
            }, 1500);
          } else {
            clapCountRef.current = 1;
            lastClapRef.current = now;
          }
        }

        if (avg < sensitivity * 0.5) {
          wasAboveThreshold = false;
        }

        if (now - lastClapRef.current > maxInterval && clapCountRef.current > 0) {
          clapCountRef.current = 0;
        }

        animFrameRef.current = requestAnimationFrame(detectClap);
      };

      detectClap();
      setIsActive(true);
      console.log('[Clap Detection] Started');
    } catch (err) {
      console.error('[Clap Detection] Failed to start:', err);
    }
  }, [enabled, isActive, sensitivity, minInterval, maxInterval, onDoubleClapDetected, sharedStream]);

  const stopDetection = useCallback(() => {
    cancelAnimationFrame(animFrameRef.current);
    // Only stop the stream if we own it (didn't receive a shared one)
    if (ownsStreamRef.current && streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
    }
    streamRef.current = null;
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    analyserRef.current = null;
    setIsActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopDetection();
    };
  }, [stopDetection]);

  return {
    isActive,
    startDetection,
    stopDetection,
    sensitivity,
    setSensitivity,
  };
}
