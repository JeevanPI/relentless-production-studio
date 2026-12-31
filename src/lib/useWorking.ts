import { useCallback, useEffect, useRef, useState } from "react";

/** Shows an agent working for a moment before its (instant, mocked) result appears. */
export function useWorking(ms = 1100) {
  const [working, setWorking] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const run = useCallback(
    (key: string, done: () => void) => {
      setWorking(key);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        setWorking(null);
        done();
      }, ms);
    },
    [ms],
  );
  return { working, run };
}
