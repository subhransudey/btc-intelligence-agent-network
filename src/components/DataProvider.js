'use client';
import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';

const DataContext = createContext(null);

export function useData() {
  return useContext(DataContext);
}

export function DataProvider({ children }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState(null);
  const esRef = useRef(null);

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch('/api/dashboard');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setData(json);
      setLoading(false);
      setLastUpdate(new Date());
    } catch (e) {
      console.error('[Data] Fetch error:', e);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();

    const connectSSE = () => {
      if (esRef.current) esRef.current.close();

      const es = new EventSource('/api/stream');
      es.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          if (parsed.data) {
            setData(parsed.data);
            setLoading(false);
            setLastUpdate(new Date());
          }
        } catch (e) {}
      };
      es.onerror = () => {
        es.close();
        setTimeout(connectSSE, 5000);
      };
      esRef.current = es;
    };

    connectSSE();

    return () => { if (esRef.current) esRef.current.close(); };
  }, [fetchData]);

  return (
    <DataContext.Provider value={{ data, loading, lastUpdate, refresh: fetchData }}>
      {children}
    </DataContext.Provider>
  );
}
