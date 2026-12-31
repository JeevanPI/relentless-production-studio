import { useEffect, useRef, useState } from "react";
import { Circle, Pause, Play, Square } from "lucide-react";
import { Button } from "@/components/Button";
import { clock } from "@/domain/sources";

/** Records with this device's own microphone, on a laptop or a phone's browser. */
export function Recorder({ onDone, disabled }: { onDone: (blob: Blob, seconds: number) => void; disabled: boolean }) {
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const [status, setStatus] = useState<"idle" | "asking" | "recording" | "paused">("idle");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const elapsed = useRef(0);
  const gone = useRef(false);

  useEffect(() => {
    if (status !== "recording") return;
    const timer = setInterval(() => {
      elapsed.current += 1;
      setSeconds(elapsed.current);
    }, 1000);
    return () => clearInterval(timer);
  }, [status]);

  // Leaving the page must switch the microphone off.
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      const r = recorder.current;
      if (!r) return;
      r.onstop = null;
      if (r.state !== "inactive") r.stop();
      r.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const start = async () => {
    setError("");
    setStatus("asking");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (gone.current) return stream.getTracks().forEach((t) => t.stop());
      const r = new MediaRecorder(stream);
      chunks.current = [];
      elapsed.current = 0;
      setSeconds(0);
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        recorder.current = null;
        setStatus("idle");
        const blob = new Blob(chunks.current, { type: r.mimeType || "audio/webm" });
        if (blob.size) onDone(blob, elapsed.current);
        else setError("Nothing was recorded. Check your microphone is on, then try again.");
      };
      recorder.current = r;
      r.start(1000);
      setStatus("recording");
    } catch {
      setStatus("idle");
      setError("We couldn't use the microphone. Allow it in your browser, or record on your phone and upload the file.");
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        {status === "idle" || status === "asking" ? (
          <Button disabled={disabled || status === "asking"} leadingIcon={<Circle className="fill-current" aria-hidden />} onClick={() => void start()}>
            Start recording
          </Button>
        ) : (
          <>
            <span className="flex items-center gap-2 text-title-3 tabular" role="timer" aria-label={status}>
              <span className={`size-3 rounded-full ${status === "recording" ? "animate-pulse bg-red" : "bg-gray"}`} aria-hidden />
              {clock(seconds)}
            </span>
            <Button
              variant="secondary"
              leadingIcon={status === "paused" ? <Play aria-hidden /> : <Pause aria-hidden />}
              onClick={() => {
                if (status === "paused") {
                  recorder.current?.resume();
                  setStatus("recording");
                } else {
                  recorder.current?.pause();
                  setStatus("paused");
                }
              }}
            >
              {status === "paused" ? "Resume" : "Pause"}
            </Button>
            <Button leadingIcon={<Square className="fill-current" aria-hidden />} onClick={() => recorder.current?.stop()}>
              Finish
            </Button>
          </>
        )}
      </div>
      {status === "asking" ? <p role="status" className="text-callout text-label-secondary">Allow the microphone when your browser asks.</p> : null}
      {error ? <p role="alert" className="text-callout text-red-text">{error}</p> : null}
    </div>
  );
}
