import { io } from 'socket.io-client';

const SERVER_URL = import.meta.env.VITE_SERVER_URL || undefined; // undefined = same origin

export const socket = io(SERVER_URL, {
  autoConnect: true,
});

export function getClientId() {
  let id = localStorage.getItem('rummy_client_id');
  if (!id) {
    id = 'p_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem('rummy_client_id', id);
  }
  return id;
}
