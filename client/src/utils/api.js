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
    return null;
  }
}

export async function checkBackend() {
  const result = await safeFetch(`${BASE_URL}/health`);
  return result?.status === 'ok';
}

// ── Jugadores ─────────────────────────────────────────────
export async function registerPlayer(playerData) {
  return safeFetch(`${BASE_URL}/players`, {
    method: 'POST',
    body: JSON.stringify(playerData),
  });
}

// ── Partidas ──────────────────────────────────────────────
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

// ── Empresas ──────────────────────────────────────────────
export async function getCompanies() {
  return safeFetch(`${BASE_URL}/companies`);
}

export async function createCompany(data) {
  return safeFetch(`${BASE_URL}/companies`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateCompany(id, data) {
  return safeFetch(`${BASE_URL}/companies/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteCompany(id) {
  return safeFetch(`${BASE_URL}/companies/${id}`, { method: 'DELETE' });
}

export async function getCompanyPlayers(id) {
  return safeFetch(`${BASE_URL}/companies/${id}/players`);
}
