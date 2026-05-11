// Funciones para comunicarse con el backend Express
// Si el backend no está disponible, las funciones fallan silenciosamente

const BASE_URL = '/api';

async function safeFetch(url, options = {}) {
  try {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch {
    // Modo offline: retorna null sin lanzar error
    return null;
  }
}

export async function checkBackend() {
  const result = await safeFetch(`${BASE_URL}/health`);
  return result?.status === 'ok';
}

export async function registerPlayer(playerData) {
  return safeFetch(`${BASE_URL}/players`, {
    method: 'POST',
    body: JSON.stringify(playerData),
  });
}

export async function createGame(gameData) {
  return safeFetch(`${BASE_URL}/games`, {
    method: 'POST',
    body: JSON.stringify(gameData),
  });
}

export async function updateGame(gameId, gameResult) {
  return safeFetch(`${BASE_URL}/games/${gameId}`, {
    method: 'PUT',
    body: JSON.stringify(gameResult),
  });
}

export async function getGames() {
  return safeFetch(`${BASE_URL}/games`);
}

export async function clearGames() {
  return safeFetch(`${BASE_URL}/games`, { method: 'DELETE' });
}
