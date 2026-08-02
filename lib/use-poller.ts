"use client";

import { useEffect, useRef, useState } from "react";
import { apiFetch } from "./api";

export function usePoller<T>(path: string, intervalMs: number, initial: T) {
  const [data, setData] = useState<T>(initial);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;

    const poll = () => {
      apiFetch<T>(path)
        .then((d) => { if (mounted.current) setData(d); })
        .catch(() => {});
    };

    poll();
    if (intervalMs <= 0) return () => { mounted.current = false; };
    const id = setInterval(poll, intervalMs);
    return () => {
      mounted.current = false;
      clearInterval(id);
    };
  }, [path, intervalMs]);

  return data;
}
