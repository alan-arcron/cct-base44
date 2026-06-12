import { base44 } from '@/api/base44Client';

/**
 * Fetch all addresses for a given owner.
 * @param {string} ownerId - The entity ID
 * @param {string} ownerType - One of: project, party, organization, county_recorder, other
 * @returns {Promise<Array>} Array of Address records
 */
export async function fetchAddresses(ownerId, ownerType) {
  if (!ownerId) return [];
  const results = await base44.entities.Address.filter({ owner_id: ownerId, owner_type: ownerType });
  return results || [];
}

/**
 * Get the primary address of a given type for an owner.
 * Falls back to the first address of that type if none is marked primary.
 */
export function getPrimaryAddress(addresses, type) {
  if (!addresses || addresses.length === 0) return null;
  const ofType = addresses.filter(a => a.type === type);
  return ofType.find(a => a.is_primary) || ofType[0] || null;
}

/**
 * Format an address record into a single-line display string.
 */
export function formatAddressOneLine(addr) {
  if (!addr) return '';
  return [addr.street, addr.street2, addr.city, addr.state, addr.zip]
    .filter(Boolean)
    .join(', ');
}

/**
 * Create an Address record.
 */
export async function createAddress({ ownerId, ownerType, type, street, street2, city, state, zip, county, is_primary = true, is_verified = false }) {
  return base44.entities.Address.create({
    owner_id: ownerId,
    owner_type: ownerType,
    type,
    street: street || '',
    street2: street2 || '',
    city: city || '',
    state: state || '',
    zip: zip || '',
    county: county || '',
    is_primary,
    is_verified,
  });
}

/**
 * Upsert: find existing address by owner + type, update it; otherwise create new.
 */
export async function upsertAddress({ ownerId, ownerType, type, street, street2, city, state, zip, county, is_primary = true }) {
  const existing = await base44.entities.Address.filter({ owner_id: ownerId, owner_type: ownerType, type });
  if (existing && existing.length > 0) {
    const rec = existing[0];
    await base44.entities.Address.update(rec.id, { street, street2, city, state, zip, county, is_primary });
    return rec;
  }
  return createAddress({ ownerId, ownerType, type, street, street2, city, state, zip, county, is_primary });
}

/**
 * Convert a legacy PartyAddress record shape to the new Address entity shape.
 * Used during the transition period.
 */
export function partyAddressToNewShape(partyAddr) {
  if (!partyAddr) return null;
  return {
    street: partyAddr.line1 || partyAddr.street || '',
    street2: partyAddr.line2 || partyAddr.street2 || '',
    city: partyAddr.city || '',
    state: partyAddr.state || '',
    zip: partyAddr.zip || '',
    county: partyAddr.county || '',
  };
}