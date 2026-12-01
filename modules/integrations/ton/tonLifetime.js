'use strict'

// Lifetime ToN stats from a decoded save code, for when ToNSaveManager isn't
// connected (VRChat's log only has the current session).
//
// The save stores each stat as a 32-bit int holding value × K (K = the save's
// per-name key), with C#-style wraparound. Dividing only works while value × K fits
// in 31 bits; multiplying by K's modular inverse (mod 2^32) recovers the value
// exactly whenever it is below 2^32. Checked against an edited test save whose
// stats are round numbers (deaths 44,444,444, rounds won 999,999,999, playtime
// 99,999,999). An even K has no inverse, so then only clean divisions are trusted.

const M = 1n << 32n

function modInverse (a, m) {
  let [oldR, r] = [a, m]; let [oldS, s] = [1n, 0n]
  while (r) { const q = oldR / r;[oldR, r] = [r, oldR - q * r];[oldS, s] = [s, oldS - q * s] }
  return oldR === 1n ? ((oldS % m) + m) % m : null
}

function recoverStat (raw, key) {
  if (!Number.isInteger(raw) || !Number.isInteger(key) || key <= 0) return null
  const k = BigInt(key)
  const inv = modInverse(k, M)
  if (inv !== null) return Number(((BigInt(raw) % M + M) % M) * inv % M)
  return raw >= 0 && raw % key === 0 ? raw / key : null
}

// dec = tonSaveReader.decode(code) result.
function lifetimeFromDecode (dec, now = Date.now()) {
  if (!dec || !dec.ok || !dec.statsRaw) return null
  const get = k => recoverStat(dec.statsRaw[k], dec.nameKey)
  const deaths = get('deaths'); const survivals = get('roundswon')
  if (deaths === null || survivals === null) return null
  return {
    deaths,
    survivals,
    // The save has no "rounds played" counter; finished rounds are won + died.
    rounds: deaths + survivals,
    stunsAll: get('killersstunned') || 0,
    damageTaken: get('damagetaken') || 0,
    playtime: get('playtime') || 0,
    at: now
  }
}

// Log-reader state + lifetime totals: the log's counters are this session's, so
// they move to the session* fields and the save provides the lifetime ones.
function mergeLogState (logState, lifetime) {
  const s = { ...logState }
  if (!lifetime) return s
  s.sessionRounds = logState.rounds || 0
  s.sessionDeaths = logState.deaths || 0
  s.sessionSurvivals = logState.survivals || 0
  s.sessionStuns = logState.stunsAll || 0
  s.sessionDamage = logState.damageTaken || 0
  s.rounds = lifetime.rounds
  s.deaths = lifetime.deaths
  s.survivals = lifetime.survivals
  s.stunsAll = lifetime.stunsAll
  s.damageTaken = lifetime.damageTaken
  s.statsSource = 'save'
  s.statsAt = lifetime.at
  return s
}

module.exports = { recoverStat, lifetimeFromDecode, mergeLogState }
