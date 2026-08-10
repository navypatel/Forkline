import { useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { orderApi } from '../lib/api.js';
import { isComplete } from '../lib/orderStatus.js';

const SOCKET_URL = import.meta.env?.VITE_API_URL || undefined; // undefined => same origin (dev proxy)
const POLL_INTERVAL_MS = 5000;

/**
 * Live order tracking.
 *
 * Sockets are the primary channel, but they are not guaranteed — corporate
 * proxies block upgrades, mobile networks drop them, the server may restart.
 * So this hook layers two mechanisms:
 *
 *   1. One authoritative fetch on mount (also covers "opened from a link").
 *   2. A socket subscription for push updates.
 *   3. Polling that switches ON only while the socket is disconnected, and
 *      stops entirely once the order reaches a terminal status.
 *
 * The UI shows which channel is active, so "live" is never a lie.
 */
export function useOrderTracking(orderId) {
  const [order, setOrder] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isLive, setIsLive] = useState(false);

  const socketRef = useRef(null);
  // Read inside the poll timer without making it a dependency (which would
  // tear down and recreate the interval on every status change).
  const orderRef = useRef(null);
  orderRef.current = order;

  const fetchOrder = useCallback(
    async (signal) => {
      if (!orderId) return;
      try {
        const response = await orderApi.get(orderId, { signal });
        setOrder(response.data);
        setError(null);
      } catch (requestError) {
        if (requestError.name === 'AbortError') return;
        setError(requestError);
      } finally {
        setIsLoading(false);
      }
    },
    [orderId]
  );

  // 1. Initial load.
  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    fetchOrder(controller.signal);
    return () => controller.abort();
  }, [fetchOrder]);

  // 2. Socket subscription.
  useEffect(() => {
    if (!orderId) return undefined;

    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });
    socketRef.current = socket;

    const handleConnect = () => {
      setIsLive(true);
      socket.emit('order:subscribe', orderId);
    };
    const handleDisconnect = () => setIsLive(false);
    const handleUpdate = (payload) => {
      // Guard against a stray broadcast for a different order.
      if (payload?.id === orderId) setOrder(payload);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleDisconnect);
    socket.on('order:status', handleUpdate);
    socket.on('order:updated', handleUpdate);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleDisconnect);
      socket.off('order:status', handleUpdate);
      socket.off('order:updated', handleUpdate);
      socket.emit('order:unsubscribe', orderId);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [orderId]);

  // 3. Polling fallback — only while the socket is down and the order is live.
  useEffect(() => {
    if (isLive || !orderId) return undefined;

    const timer = setInterval(() => {
      if (isComplete(orderRef.current?.status)) return;
      fetchOrder();
    }, POLL_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [isLive, orderId, fetchOrder]);

  const refresh = useCallback(() => fetchOrder(), [fetchOrder]);

  return { order, isLoading, error, isLive, setOrder, refresh };
}

export default useOrderTracking;
